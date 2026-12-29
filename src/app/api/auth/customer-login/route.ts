import { NextResponse } from "next/server";
import { z } from "zod";
import { getSupabaseAdmin, getSupabaseAnon } from "@/lib/supabase/server";
import { DemoRepository } from "@/repositories/demo-repository";
import { attachSessionCookie } from "@/lib/security/session";

const loginSchema = z.object({
  email: z.string().trim().email().optional(),
  password: z.string().min(1).optional(),
  personaCustomerId: z.string().min(1).max(80).optional(),
});

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const parsed = loginSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "Enter a valid email and password." }, { status: 400 });
    }

    const demoRepo = new DemoRepository();

    if (parsed.data.personaCustomerId) {
      const switched = await demoRepo.switchSession({
        customerId: parsed.data.personaCustomerId,
        role: "customer",
      });
      const res = NextResponse.json({ ok: true, profile: switched.profile });
      attachSessionCookie(res, {
        role: "customer",
        customerId: switched.profile.id,
        issuedAt: Date.now(),
      });
      return res;
    }

    if (!parsed.data.email || !parsed.data.password) {
      return NextResponse.json({ error: "Enter both email and password." }, { status: 400 });
    }

    const email = parsed.data.email.toLowerCase();
    const anon = getSupabaseAnon();
    const admin = getSupabaseAdmin();

    // 1. Try real Supabase Auth first when configured
    if (anon && admin) {
      const { data: authData, error: authError } = await anon.auth.signInWithPassword({
        email,
        password: parsed.data.password,
      });

      if (!authError && authData.user) {
        const { data: prof } = await admin
          .from("customer_profiles")
          .select("id,user_id,full_name,occupation,city,tier,preferred_locale,account_number_masked,goals,employment_type")
          .eq("user_id", authData.user.id)
          .maybeSingle();

        const targetId = prof ? String(prof.id) : authData.user.id;
        // Ensure local intelligence engine store has this profile ready
        const existingLocal = await demoRepo.listCustomers();
        if (prof && !existingLocal.some((c) => c.id === targetId)) {
          const { data: acc } = await admin
            .from("accounts")
            .select("balance,account_type")
            .eq("customer_id", targetId)
            .maybeSingle();
          const goalsArr = Array.isArray(prof.goals) ? (prof.goals as { title?: string }[]) : [];
          await demoRepo
            .createCustomerAccount({
              fullName: String(prof.full_name),
              email,
              password: parsed.data.password,
              city: String(prof.city),
              tier: (prof.tier ?? "Tier 2") as "Tier 1" | "Tier 2" | "Tier 3",
              accountType: (acc?.account_type ?? "savings") as "savings" | "current",
              occupation: String(prof.occupation),
              locale: (prof.preferred_locale ?? "en") as "en" | "hi" | "gu",
              goalTitle: goalsArr[0]?.title ?? "Emergency Savings Buffer",
              initialDeposit: Number(acc?.balance ?? 25000),
              consentsGranted: [
                "transaction_analysis",
                "personalised_recommendations",
                "financial_wellness",
                "assistant_context",
                "fraud_analysis",
                "communication_preferences",
              ],
              kycSimulated: true,
              forcedId: targetId,
              forcedUserId: authData.user.id,
              maskedAccount: String(prof.account_number_masked),
            })
            .catch(() => {});
        } else {
          await demoRepo.switchSession({ customerId: targetId, role: "customer" }).catch(() => {});
        }

        const res = NextResponse.json({
          ok: true,
          profile: {
            id: targetId,
            fullName: prof ? String(prof.full_name) : email,
          },
          supabaseAuth: true,
        });
        attachSessionCookie(res, {
          role: "customer",
          customerId: targetId,
          issuedAt: Date.now(),
        });
        return res;
      }
    }

    // 2. Fallback to local credential check for accounts created offline
    const localProfile = await demoRepo.verifyCustomerLogin(email, parsed.data.password);
    if (!localProfile) {
      return NextResponse.json(
        { error: "Incorrect email or password." },
        { status: 401 }
      );
    }

    const res = NextResponse.json({ ok: true, profile: localProfile, supabaseAuth: false });
    attachSessionCookie(res, {
      role: "customer",
      customerId: localProfile.id,
      issuedAt: Date.now(),
    });
    return res;
  } catch (err) {
    console.error("[customer-login] unexpected error:", err);
    return NextResponse.json(
      { error: "Sign-in failed. Please try again." },
      { status: 500 }
    );
  }
}
