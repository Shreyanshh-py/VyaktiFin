import { NextResponse } from "next/server";
import { scenarioSwitchSchema } from "@/lib/validation/schemas";
import {
  attachCustomerCookie,
  buildCustomerSession,
  createPersistedSession,
  getCustomerSessionFromRequest,
} from "@/lib/security/session";
import { DEFAULT_TENANT_ID } from "@/lib/security/permissions";
import { getSupabaseAdmin } from "@/lib/supabase/server";
import { createInitialDemoState } from "@/data/seed-data";
import { apiError } from "@/lib/security/http";

const PERSONA_UUID_MAP: Record<string, string> = {
  cust_riya: "22222222-2222-4222-8222-222222222201",
  cust_meera: "22222222-2222-4222-8222-222222222202",
  cust_arjun: "22222222-2222-4222-8222-222222222203",
  cust_kavita: "22222222-2222-4222-8222-222222222204",
  cust_aman: "22222222-2222-4222-8222-222222222205",
};

const ALLOWLISTED_DEMO_UUIDS = new Set(Object.values(PERSONA_UUID_MAP));

/**
 * Returns only public synthetic persona catalog summaries (zero real customer PII,
 * zero balances, zero transactions, zero cross-customer financial data).
 */
export async function GET(req: Request) {
  const existing = getCustomerSessionFromRequest(req);
  const seeded = createInitialDemoState().profiles.map((p) => ({
    ...p,
    id: PERSONA_UUID_MAP[p.id] ?? p.id,
    accountNumberMasked: "XXXX XXXX XXXX",
    goals: [],
    monthlyEmiCommitment: 0,
  }));

  return NextResponse.json({
    session: {
      activeCustomerId: existing?.customerId ?? PERSONA_UUID_MAP.cust_riya,
      activeRole: existing ? "customer" : null,
      authenticated: Boolean(existing),
    },
    customers: seeded,
  });
}

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const parsed = scenarioSwitchSchema.safeParse(body);
    if (!parsed.success) {
      return apiError("Invalid scenario switch payload", 400, "INVALID_PAYLOAD");
    }

    // Never allow switching into a bank_admin session via the public demo endpoint!
    if (parsed.data.role === "bank_admin") {
      return apiError(
        "Bank employee sessions require /api/auth/bank-login.",
        403,
        "BANK_LOGIN_REQUIRED"
      );
    }

    const seeded = createInitialDemoState().profiles;
    let targetSeed = seeded[0]!;
    if (parsed.data.customerId) {
      const normalized = parsed.data.customerId;
      const found = seeded.find(
        (p) => p.id === normalized || PERSONA_UUID_MAP[p.id] === normalized
      );
      if (!found) {
        return apiError(
          "Only approved simulated personas can be selected here.",
          403,
          "PERSONA_NOT_ALLOWLISTED"
        );
      }
      targetSeed = found;
    } else if (parsed.data.scenarioId) {
      const found = seeded.find((p) => p.scenarioId === parsed.data.scenarioId);
      if (found) targetSeed = found;
    }

    const targetUuid = PERSONA_UUID_MAP[targetSeed.id] ?? targetSeed.id;
    const admin = getSupabaseAdmin();
    let userId: string | undefined;
    let tenantId = DEFAULT_TENANT_ID;

    if (admin && ALLOWLISTED_DEMO_UUIDS.has(targetUuid)) {
      const { data: prof } = await admin
        .from("customer_profiles")
        .select("user_id,tenant_id")
        .eq("id", targetUuid)
        .maybeSingle();
      if (prof) {
        userId = prof.user_id ? String(prof.user_id) : undefined;
        tenantId = String(prof.tenant_id ?? DEFAULT_TENANT_ID);
      }
    }

    const sessionPayload = buildCustomerSession({
      customerId: targetUuid,
      userId,
      tenantId,
    });
    const token = await createPersistedSession({ payload: sessionPayload });

    const res = NextResponse.json({
      activeCustomerId: targetUuid,
      activeRole: "customer",
      profile: {
        ...targetSeed,
        id: targetUuid,
      },
    });
    attachCustomerCookie(res, token);
    return res;
  } catch (err) {
    console.error("[demo/state POST] error:", err);
    return apiError("Failed to switch persona", 500, "SWITCH_ERROR");
  }
}
