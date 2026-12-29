import crypto from "node:crypto";
import { NextResponse } from "next/server";
import { z } from "zod";
import { authorizeCustomerRequestStrict } from "@/lib/security/session";
import { apiError, getCorrelationId } from "@/lib/security/http";
import { getSupabaseAdmin } from "@/lib/supabase/server";
import { ingestTransactionsBatch } from "@/services/transactions/ingestion";
import { runCustomerIntelligencePipeline } from "@/services/intelligence/orchestrator";

const simulateSchema = z.object({
  event: z.enum(["salary_credit", "suspicious_debit"]),
  amount: z.number().positive().max(500_000).optional(),
});

/**
 * Triggers a simulated transaction strictly for the authenticated customer,
 * routed end-to-end through the REAL ingestion pipeline -> outbox -> intelligence orchestrator.
 * Immediately visible in BOTH Consumer App and Bank Customer 360.
 */
export async function POST(req: Request) {
  const correlationId = getCorrelationId(req);
  const auth = await authorizeCustomerRequestStrict(req);
  if (!auth.allowed) return auth.response;

  try {
    const body = await req.json();
    const parsed = simulateSchema.safeParse(body);
    if (!parsed.success) {
      return apiError("Invalid simulation event.", 400, "INVALID_SIMULATION", correlationId);
    }

    const admin = getSupabaseAdmin();
    if (!admin) {
      return apiError("Database unavailable.", 503, "DB_UNAVAILABLE", correlationId);
    }

    const { data: acc } = await admin
      .from("accounts")
      .select("id")
      .eq("customer_id", auth.session.customerId)
      .eq("tenant_id", auth.session.tenantId)
      .limit(1)
      .maybeSingle();

    if (!acc) {
      return apiError("Account not found.", 404, "ACCOUNT_NOT_FOUND", correlationId);
    }

    const now = new Date();
    const suffix = crypto.randomUUID().slice(0, 8);
    const txPayload =
      parsed.data.event === "salary_credit"
        ? {
            tenantId: auth.session.tenantId,
            customerId: auth.session.customerId,
            accountId: String(acc.id),
            sourceTransactionId: `sim_sal_${suffix}`,
            amount: parsed.data.amount ?? 75000,
            currency: "INR" as const,
            direction: "CREDIT" as const,
            category: "salary",
            merchantName: "Simulated Employer Payroll",
            description: "Simulated monthly salary credit",
            transactionTimestamp: now.toISOString(),
            status: "POSTED" as const,
            source: "DEMO" as const,
            isRecurring: true,
          }
        : {
            tenantId: auth.session.tenantId,
            customerId: auth.session.customerId,
            accountId: String(acc.id),
            sourceTransactionId: `sim_susp_${suffix}`,
            amount: parsed.data.amount ?? 46500,
            currency: "INR" as const,
            direction: "DEBIT" as const,
            category: "shopping",
            merchantName: "Unknown Overseas Electronics",
            description: "Unusual late-night unfamiliar merchant purchase (simulated)",
            // 02:15 AM IST to ensure timing anomaly fires deterministically
            transactionTimestamp: new Date(
              Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate(), 20, 45, 0)
            ).toISOString(),
            status: "POSTED" as const,
            source: "DEMO" as const,
            isNewMerchant: true,
            deviceTag: "new_device" as const,
            locationCity: "Remote",
          };

    const ingestion = await ingestTransactionsBatch({
      transactions: [txPayload],
      source: "DEMO",
      tenantId: auth.session.tenantId,
      correlationId,
      actor: `customer:${auth.session.customerId.slice(0, 8)}`,
    });

    const intelligence = await runCustomerIntelligencePipeline({
      customerId: auth.session.customerId,
      tenantId: auth.session.tenantId,
      correlationId,
    });

    const res = NextResponse.json({
      ok: true,
      ingestion,
      intelligence,
      correlationId,
    });
    res.headers.set("x-correlation-id", correlationId);
    return res;
  } catch (err) {
    console.error("[v1/me/simulate POST] error:", err);
    return apiError("Simulation failed.", 500, "SIMULATION_ERROR", correlationId);
  }
}
