import { NextResponse } from "next/server";
import { z } from "zod";
import { getSupabaseAdmin, getSupabaseAnon } from "@/lib/supabase/server";
import { DemoRepository } from "@/repositories/demo-repository";
import {
  attachCustomerCookie,
  buildCustomerSession,
  createPersistedSession,
} from "@/lib/security/session";
import { DEFAULT_TENANT_ID } from "@/lib/security/permissions";
import { apiError, getCorrelationId } from "@/lib/security/http";

const DEMO_PERSONA_IDS = new Set([
  "22222222-2222-4222-8222-222222222201",
  "22222222-2222-4222-8222-222222222202",
  "22222222-2222-4222-8222-222222222203",
  "22222222-2222-4222-8222-222222222204",
  "22222222-2222-4222-8222-222222222205",
  "cust_riya",
  "cust_meera",
  "cust_arjun",
  "cust_kavita",
  "cust_aman",
]);

const LEGACY_TO_UUID: Record<string, string> = {
  cust_riya: "22222222-2222-4222-8222-222222222201",
  cust_meera: "22222222-2222-4222-8222-222222222202",
  cust_arjun: "22222222-2222-4222-8222-222222222203",
  cust_kavita: "22222222-2222-4222-8222-222222222204",
  cust_aman: "22222222-2222-4222-8222-222222222205",
};

const loginSchema = z.object({
  email: z.string().trim().email().optional(),
  password: z.string().min(1).optional(),
  personaCustomerId: z.string().min(1).max(80).optional(),
});

export async function POST(req: Request) {
  const correlationId = getCorrelationId(req);
  try {
    const body = await req.json();
    const parsed = loginSchema.safeParse(body);
    if (!parsed.success) {
      return apiError("Enter a valid email and password.", 400, "INVALID_LOGIN_INPUT", correlationId);
    }

    const admin = getSupabaseAdmin();

    // 1. Controlled synthetic persona sign-in (strictly allowlisted demo personas only!)
    if (parsed.data.personaCustomerId) {
      const requestedId = parsed.data.personaCustomerId.trim();
      if (!DEMO_PERSONA_IDS.has(requestedId)) {
        return apiError(
          "Direct login is restricted to approved simulated personas.",
          403,
          "PERSONA_NOT_ALLOWLISTED",
          correlationId
        );
      }

      if (admin) {
        const dbId = LEGACY_TO_UUID[requestedId] ?? requestedId;
        const { data: prof } = await admin
          .from("customer_profiles")
          .select("id,user_id,tenant_id,full_name,preferred_locale,scenario_id,city,tier,occupation,account_number_masked")
          .eq("id", dbId)
          .maybeSingle();

        if (prof) {
          const tenantId = String(prof.tenant_id ?? DEFAULT_TENANT_ID);
          const sessionPayload = buildCustomerSession({
            customerId: String(prof.id),
            userId: prof.user_id ? String(prof.user_id) : undefined,
            tenantId,
          });
          const token = await createPersistedSession({ payload: sessionPayload });
          await admin.from("audit_logs").insert({
            tenant_id: tenantId,
            customer_id: String(prof.id),
            category: "system",
            actor: String(prof.full_name),
            action: "customer_persona_login",
            description: `Simulated persona session started for ${String(prof.full_name)}.`,
            outcome: "success",
            correlation_id: correlationId,
          });

          const res = NextResponse.json({
            ok: true,
            profile: {
              id: String(prof.id),
              fullName: String(prof.full_name),
              preferredLocale: String(prof.preferred_locale),
              scenarioId: String(prof.scenario_id),
              city: String(prof.city),
              tier: String(prof.tier),
              occupation: String(prof.occupation),
              accountNumberMasked: String(prof.account_number_masked),
            },
            dataSource: "supabase",
            correlationId,
          });
          attachCustomerCookie(res, token);
          res.headers.set("x-correlation-id", correlationId);
          return res;
        }
      }

      // Offline fallback when Supabase isn't configured
      const demoRepo = new DemoRepository();
      const switched = await demoRepo.switchSession({
        customerId: requestedId,
        role: "customer",
      });
      const sessionPayload = buildCustomerSession({
        customerId: switched.profile.id,
        tenantId: DEFAULT_TENANT_ID,
      });
      const token = await createPersistedSession({ payload: sessionPayload });
      const res = NextResponse.json({
        ok: true,
        profile: switched.profile,
        dataSource: "local_demo",
        correlationId,
      });
      attachCustomerCookie(res, token);
      return res;
    }

    // 2. Standard email + password sign-in via Supabase Auth
    if (!parsed.data.email || !parsed.data.password) {
      return apiError("Enter both email and password.", 400, "MISSING_CREDENTIALS", correlationId);
    }

    const email = parsed.data.email.toLowerCase();
    const anon = getSupabaseAnon();

    if (anon && admin) {
      const { data: authData, error: authError } = await anon.auth.signInWithPassword({
        email,
        password: parsed.data.password,
      });

      if (!authError && authData.user) {
        const { data: prof } = await admin
          .from("customer_profiles")
          .select("id,user_id,tenant_id,full_name,preferred_locale,city,tier,occupation,account_number_masked")
          .eq("user_id", authData.user.id)
          .maybeSingle();

        const targetId = prof ? String(prof.id) : authData.user.id;
        const tenantId = prof ? String(prof.tenant_id ?? DEFAULT_TENANT_ID) : DEFAULT_TENANT_ID;

        const sessionPayload = buildCustomerSession({
          customerId: targetId,
          userId: authData.user.id,
          tenantId,
        });
        const token = await createPersistedSession({ payload: sessionPayload });

        await admin.from("audit_logs").insert({
          tenant_id: tenantId,
          customer_id: prof ? targetId : null,
          category: "system",
          actor: email,
          action: "customer_login_succeeded",
          description: `Customer signed in via Supabase Auth.`,
          outcome: "success",
          correlation_id: correlationId,
        });

        const res = NextResponse.json({
          ok: true,
          profile: {
            id: targetId,
            fullName: prof ? String(prof.full_name) : email,
            preferredLocale: prof ? String(prof.preferred_locale) : "en",
          },
          supabaseAuth: true,
          correlationId,
        });
        attachCustomerCookie(res, token);
        res.headers.set("x-correlation-id", correlationId);
        return res;
      }

      return apiError("Incorrect email or password.", 401, "INVALID_CREDENTIALS", correlationId);
    }

    // Offline fallback only when Supabase isn't configured
    const demoRepo = new DemoRepository();
    const localProfile = await demoRepo.verifyCustomerLogin(email, parsed.data.password);
    if (!localProfile) {
      return apiError("Incorrect email or password.", 401, "INVALID_CREDENTIALS", correlationId);
    }

    const sessionPayload = buildCustomerSession({
      customerId: localProfile.id,
      tenantId: DEFAULT_TENANT_ID,
    });
    const token = await createPersistedSession({ payload: sessionPayload });
    const res = NextResponse.json({
      ok: true,
      profile: localProfile,
      supabaseAuth: false,
      correlationId,
    });
    attachCustomerCookie(res, token);
    return res;
  } catch (err) {
    console.error("[customer-login] unexpected error:", err);
    return apiError("Sign-in failed. Please try again.", 500, "AUTH_ERROR", correlationId);
  }
}
