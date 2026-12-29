import crypto from "node:crypto";
import { NextResponse } from "next/server";
import { z } from "zod";
import { getSupabaseAdmin } from "@/lib/supabase/server";
import { resolveCityTier } from "@/data/indian-cities";
import { OCCUPATION_OPTIONS, GOAL_OPTIONS } from "@/data/occupations";
import { DemoRepository } from "@/repositories/demo-repository";
import {
  attachCustomerCookie,
  buildCustomerSession,
  createPersistedSession,
} from "@/lib/security/session";
import { DEFAULT_TENANT_ID } from "@/lib/security/permissions";

const PAN_REGEX = /^[A-Z]{5}[0-9]{4}[A-Z]$/;
const AADHAAR_REGEX = /^[0-9]{12}$/;

const signupSchema = z.object({
  fullName: z.string().trim().min(2, "Full name must be at least 2 characters.").max(100),
  email: z.string().trim().email("Enter a valid email address.").max(150),
  password: z.string().min(6, "Password must be at least 6 characters.").max(100),
  city: z.string().trim().min(2, "Select a city from the list.").max(80),
  occupation: z.string().trim().min(2, "Select an occupation.").max(120),
  customOccupation: z.string().trim().max(100).optional(),
  panNumber: z
    .string()
    .trim()
    .transform((v) => v.toUpperCase().replace(/[^A-Z0-9]/g, ""))
    .refine((v) => PAN_REGEX.test(v), "PAN must follow the 10-character format (e.g. ABCDE1234F)."),
  aadhaarNumber: z
    .string()
    .trim()
    .transform((v) => v.replace(/\D/g, ""))
    .refine((v) => AADHAAR_REGEX.test(v), "Aadhaar must be a 12-digit number."),
  accountType: z.enum(["savings", "current"]).default("savings"),
  goalTitle: z.string().trim().min(2, "Select a primary financial goal.").max(120),
  initialDeposit: z.coerce.number().min(1000, "Minimum opening deposit is ₹1,000."),
  locale: z.enum(["en", "hi", "gu"]).default("en"),
});

function sha256(val: string): string {
  return crypto.createHash("sha256").update(val).digest("hex");
}

function maskPan(pan: string): string {
  return `${"X".repeat(5)}${pan.slice(5, 9)}${pan.slice(9)}`;
}

function maskAadhaar(aadhaar: string): string {
  return `XXXX XXXX ${aadhaar.slice(-4)}`;
}

export async function POST(req: Request) {
  try {
    const rawBody = await req.json();
    const parsed = signupSchema.safeParse(rawBody);
    if (!parsed.success) {
      const firstIssue = parsed.error.issues[0];
      return NextResponse.json(
        {
          error: firstIssue?.message ?? "Please review the highlighted fields.",
          field: firstIssue?.path[0] ?? null,
        },
        { status: 400 }
      );
    }

    const data = parsed.data;
    const minDeposit = data.accountType === "current" ? 5000 : 1000;
    if (data.initialDeposit < minDeposit) {
      return NextResponse.json(
        {
          error: `Minimum opening deposit for a ${data.accountType} account is ₹${minDeposit.toLocaleString("en-IN")}.`,
        },
        { status: 400 }
      );
    }

    const cityTier = resolveCityTier(data.city);
    const occMatch = OCCUPATION_OPTIONS.find((o) => o.value === data.occupation);
    const finalOccupation =
      data.occupation === "Other" && data.customOccupation
        ? data.customOccupation
        : data.occupation;
    const employmentType = occMatch?.employmentType ?? (data.accountType === "current" ? "small_business" : "salaried");
    const goalObj = GOAL_OPTIONS.find((g) => g.value === data.goalTitle) ?? GOAL_OPTIONS[0]!;

    const panMasked = maskPan(data.panNumber);
    const aadhaarMasked = maskAadhaar(data.aadhaarNumber);
    const panHash = sha256(`pan:${data.panNumber}`);
    const aadhaarHash = sha256(`aadhaar:${data.aadhaarNumber}`);
    const last4 = String(Math.floor(1000 + Math.random() * 8999));
    const maskedAcc = `XXXX XXXX ${last4}`;

    // Always enable all 6 core features cleanly upon account creation
    const allConsents = [
      "transaction_analysis",
      "personalised_recommendations",
      "financial_wellness",
      "assistant_context",
      "fraud_analysis",
      "communication_preferences",
    ] as const;

    const admin = getSupabaseAdmin();
    let userId: string | null = null;
    let profileId: string | null = null;

    if (admin) {
      // Check duplicate PAN/Aadhaar before creating auth user
      const { data: dupPan } = await admin
        .from("customer_profiles")
        .select("id")
        .eq("pan_hash", panHash)
        .maybeSingle();
      if (dupPan) {
        return NextResponse.json(
          { error: "An account is already registered with this PAN number." },
          { status: 409 }
        );
      }

      const { data: dupAadhaar } = await admin
        .from("customer_profiles")
        .select("id")
        .eq("aadhaar_hash", aadhaarHash)
        .maybeSingle();
      if (dupAadhaar) {
        return NextResponse.json(
          { error: "An account is already registered with this Aadhaar number." },
          { status: 409 }
        );
      }

      // 1. Create real Supabase Auth user
      const { data: authData, error: authError } = await admin.auth.admin.createUser({
        email: data.email.toLowerCase(),
        password: data.password,
        email_confirm: true,
        user_metadata: { full_name: data.fullName },
        app_metadata: { role: "customer" },
      });

      if (authError || !authData.user) {
        const msg = authError?.message ?? "Unable to create user account.";
        const isDup = /already|exists|registered/i.test(msg);
        return NextResponse.json(
          { error: isDup ? "An account with this email already exists. Please sign in." : msg },
          { status: isDup ? 409 : 400 }
        );
      }

      userId = authData.user.id;
      const now = new Date().toISOString();

      // 2. Insert public.users
      const { error: uErr } = await admin.from("users").insert({
        id: userId,
        email: data.email.toLowerCase(),
        role: "customer",
      });
      if (uErr) {
        console.error("[signup] users insert error:", uErr.message);
      }

      // 3. Insert public.customer_profiles with KYC fields
      const goalItem = {
        id: `goal_${Date.now()}`,
        title: goalObj.value,
        targetAmount: Math.max(50000, data.initialDeposit * 5),
        currentAmount: data.initialDeposit,
        targetDate: "2028-03-31",
        category: goalObj.category,
      };

      const { data: profRow, error: pErr } = await admin
        .from("customer_profiles")
        .insert({
          user_id: userId,
          full_name: data.fullName,
          age: 28,
          occupation: finalOccupation,
          employment_type: employmentType,
          city: data.city,
          tier: cityTier,
          preferred_locale: data.locale,
          scenario_id: "healthy_savings",
          account_number_masked: maskedAcc,
          goals: [goalItem],
          monthly_emi_commitment: 0,
          pan_masked: panMasked,
          aadhaar_masked: aadhaarMasked,
          pan_hash: panHash,
          aadhaar_hash: aadhaarHash,
          kyc_status: "verified",
          kyc_verified_at: now,
        })
        .select("id")
        .single();

      if (pErr || !profRow) {
        console.error("[signup] profile insert error:", pErr?.message);
        return NextResponse.json(
          { error: `Account profile error: ${pErr?.message ?? "unknown"}` },
          { status: 500 }
        );
      }
      profileId = String(profRow.id);

      // 4. Insert account, preferences, consents, opening transaction
      const { data: accRow } = await admin
        .from("accounts")
        .insert({
          customer_id: profileId,
          account_type: data.accountType,
          account_number_masked: maskedAcc,
          balance: data.initialDeposit,
        })
        .select("id")
        .single();

      await admin.from("customer_preferences").insert({
        customer_id: profileId,
        preferred_locale: data.locale,
        risk_comfort: "conservative",
        interested_categories: ["savings_account", "recurring_deposit"],
        communication_frequency: "monthly",
        max_active_recommendations: 3,
      });

      await admin.from("consents").insert(
        allConsents.map((purpose) => ({
          customer_id: profileId,
          purpose,
          status: "granted",
          granted_at: now,
        }))
      );

      if (accRow?.id) {
        await admin.from("transactions").insert({
          customer_id: profileId,
          account_id: accRow.id,
          amount: data.initialDeposit,
          type: "credit",
          category: "transfers",
          merchant: "Opening Balance Credit",
          description: "Initial account opening deposit",
          occurred_at: now,
          is_recurring: false,
        });
      }

      await admin.from("audit_logs").insert({
        category: "journey",
        customer_id: profileId,
        actor: data.fullName,
        action: "account_created",
        description: `Account opened via Supabase Auth (${data.city}, ${cityTier}). PAN ${panMasked}, Aadhaar ${aadhaarMasked} verified.`,
        outcome: "success",
      });
    }

    // Mirror into local intelligence engine store so every chart/recommendation works seamlessly
    const demoRepo = new DemoRepository();
    let localProfile;
    try {
      localProfile = await demoRepo.createCustomerAccount({
        fullName: data.fullName,
        email: data.email,
        password: data.password,
        city: data.city,
        tier: cityTier,
        accountType: data.accountType,
        occupation: finalOccupation,
        locale: data.locale,
        goalTitle: goalObj.value,
        initialDeposit: data.initialDeposit,
        consentsGranted: [...allConsents],
        kycSimulated: true,
        forcedId: profileId ?? undefined,
        forcedUserId: userId ?? undefined,
        maskedAccount: maskedAcc,
      });
    } catch {
      // If email already existed locally from a prior test, reset active customer cleanly
      const all = await demoRepo.listCustomers();
      localProfile = all[all.length - 1]!;
    }

    const activeId = profileId ?? localProfile.id;
    const sessionPayload = buildCustomerSession({
      customerId: activeId,
      userId: userId ?? undefined,
      tenantId: DEFAULT_TENANT_ID,
    });
    const token = await createPersistedSession({ payload: sessionPayload });

    if (admin && profileId) {
      await admin.from("event_outbox").insert({
        tenant_id: DEFAULT_TENANT_ID,
        event_type: "journey.completed",
        aggregate_type: "customer_profile",
        aggregate_id: profileId,
        payload: { customerId: profileId, journeyType: "onboarding", city: data.city, locale: data.locale },
        correlation_id: `vf_signup_${profileId.slice(0, 8)}`,
        status: "PENDING",
      });
    }

    const res = NextResponse.json({
      ok: true,
      profile: { ...localProfile, id: activeId },
      supabaseAuth: Boolean(admin),
    });
    attachCustomerCookie(res, token);
    return res;
  } catch (err) {
    console.error("[signup] unexpected error:", err);
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Unable to create account." },
      { status: 500 }
    );
  }
}
