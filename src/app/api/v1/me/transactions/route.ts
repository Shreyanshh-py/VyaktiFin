import crypto from "node:crypto";
import { NextResponse } from "next/server";
import { z } from "zod";
import { authorizeCustomerRequestStrict } from "@/lib/security/session";
import { apiError, getCorrelationId } from "@/lib/security/http";
import { getSupabaseAdmin } from "@/lib/supabase/server";
import { ingestTransactionsBatch } from "@/services/transactions/ingestion";
import { runCustomerIntelligencePipeline } from "@/services/intelligence/orchestrator";
import { getCustomerBundleFromDb } from "@/services/customer/customer-data-service";

const bodySchema = z.discriminatedUnion("mode", [
  z.object({
    mode: z.literal("custom"),
    amount: z.coerce.number().finite().positive().max(1_000_000),
    direction: z.enum(["CREDIT", "DEBIT"]),
    category: z.enum([
      "salary",
      "housing",
      "groceries",
      "transport",
      "utilities",
      "healthcare",
      "education",
      "entertainment",
      "shopping",
      "emi",
      "savings",
      "business_income",
      "transfers",
      "other",
    ]),
    merchantName: z.string().trim().min(2).max(120),
    description: z.string().trim().max(240).optional(),
    isRecurring: z.boolean().optional(),
    isOwnAccountTransfer: z.boolean().optional(),
    isRefund: z.boolean().optional(),
    daysAgo: z.coerce.number().min(0).max(180).default(0),
  }),
  z.object({
    mode: z.literal("sample_month"),
  }),
  z.object({
    mode: z.literal("suspicious_debit"),
    amount: z.coerce.number().positive().max(500_000).optional(),
  }),
  z.object({
    mode: z.literal("salary_credit"),
    amount: z.coerce.number().positive().max(500_000).optional(),
  }),
]);

/**
 * Allows an authenticated customer (including newly onboarded Supabase Auth accounts)
 * to record simulated transactions or load a realistic sample month straight through
 * the real PostgreSQL ingestion pipeline + intelligence orchestrator.
 */
export async function POST(req: Request) {
  const correlationId = getCorrelationId(req);
  const auth = await authorizeCustomerRequestStrict(req);
  if (!auth.allowed) return auth.response;

  try {
    const raw = await req.json();
    const parsed = bodySchema.safeParse(raw);
    if (!parsed.success) {
      return apiError(
        parsed.error.issues[0]?.message ?? "Please check transaction fields.",
        400,
        "INVALID_TRANSACTION",
        correlationId
      );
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

    const accountId = String(acc.id);
    const now = Date.now();
    const suffix = crypto.randomUUID().slice(0, 8);
    const dayMs = 24 * 60 * 60 * 1000;
    const txBatch: Record<string, unknown>[] = [];

    if (parsed.data.mode === "custom") {
      const d = parsed.data;
      txBatch.push({
        tenantId: auth.session.tenantId,
        customerId: auth.session.customerId,
        accountId,
        sourceTransactionId: `cust_tx_${suffix}`,
        amount: d.amount,
        currency: "INR",
        direction: d.direction,
        category: d.category,
        merchantName: d.merchantName,
        description: d.description || `${d.direction === "CREDIT" ? "Credit" : "Debit"} — ${d.merchantName}`,
        transactionTimestamp: new Date(now - d.daysAgo * dayMs).toISOString(),
        status: "POSTED",
        source: "DEMO",
        isRecurring: Boolean(d.isRecurring),
        isOwnAccountTransfer: Boolean(d.isOwnAccountTransfer),
        isRefund: Boolean(d.isRefund),
      });
    } else if (parsed.data.mode === "sample_month") {
      const sample = [
        { daysAgo: 28, amount: 72000, direction: "CREDIT", category: "salary", merchantName: "Employer Payroll Credit", description: "Monthly salary (simulated)", isRecurring: true },
        { daysAgo: 25, amount: 15000, direction: "DEBIT", category: "housing", merchantName: "Residential Rent UPI", description: "Monthly rent", isRecurring: true },
        { daysAgo: 21, amount: 6400, direction: "DEBIT", category: "groceries", merchantName: "DMart Superstore", description: "Monthly household groceries", isRecurring: false },
        { daysAgo: 18, amount: 2850, direction: "DEBIT", category: "utilities", merchantName: "Electricity & Broadband", description: "Utility bills", isRecurring: true },
        { daysAgo: 15, amount: 4200, direction: "DEBIT", category: "transport", merchantName: "Metro & Fuel UPI", description: "Daily commute", isRecurring: false },
        { daysAgo: 11, amount: 1199, direction: "DEBIT", category: "entertainment", merchantName: "Streaming Subscriptions", description: "Monthly media bundle", isRecurring: true },
        { daysAgo: 7, amount: 3600, direction: "DEBIT", category: "shopping", merchantName: "Online Retail Store", description: "Personal items", isRecurring: false },
        { daysAgo: 3, amount: 12000, direction: "DEBIT", category: "savings", merchantName: "Goal Reserve Sweep", description: "Own-account savings transfer", isRecurring: true, isOwnAccountTransfer: true },
      ];
      sample.forEach((item, idx) => {
        txBatch.push({
          tenantId: auth.session.tenantId,
          customerId: auth.session.customerId,
          accountId,
          sourceTransactionId: `sample_${suffix}_${idx}`,
          amount: item.amount,
          currency: "INR",
          direction: item.direction,
          category: item.category,
          merchantName: item.merchantName,
          description: item.description,
          transactionTimestamp: new Date(now - item.daysAgo * dayMs).toISOString(),
          status: "POSTED",
          source: "DEMO",
          isRecurring: item.isRecurring,
          isOwnAccountTransfer: Boolean(item.isOwnAccountTransfer),
        });
      });
    } else if (parsed.data.mode === "salary_credit") {
      txBatch.push({
        tenantId: auth.session.tenantId,
        customerId: auth.session.customerId,
        accountId,
        sourceTransactionId: `sal_${suffix}`,
        amount: parsed.data.amount ?? 75000,
        currency: "INR",
        direction: "CREDIT",
        category: "salary",
        merchantName: "Simulated Employer Payroll",
        description: "Monthly salary credit",
        transactionTimestamp: new Date(now).toISOString(),
        status: "POSTED",
        source: "DEMO",
        isRecurring: true,
      });
    } else {
      const dNow = new Date();
      txBatch.push({
        tenantId: auth.session.tenantId,
        customerId: auth.session.customerId,
        accountId,
        sourceTransactionId: `susp_${suffix}`,
        amount: parsed.data.amount ?? 46500,
        currency: "INR",
        direction: "DEBIT",
        category: "shopping",
        merchantName: "ElectroLux Overseas Direct",
        description: "Late-night unfamiliar high-value purchase",
        transactionTimestamp: new Date(
          Date.UTC(dNow.getUTCFullYear(), dNow.getUTCMonth(), dNow.getUTCDate(), 20, 45, 0)
        ).toISOString(),
        status: "POSTED",
        source: "DEMO",
        isNewMerchant: true,
        deviceTag: "new_device",
        locationCity: "Remote",
      });
    }

    const ingestion = await ingestTransactionsBatch({
      transactions: txBatch,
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

    const updated = await getCustomerBundleFromDb({
      customerId: auth.session.customerId,
      tenantId: auth.session.tenantId,
      windowDays: 180,
    });

    const res = NextResponse.json({
      ok: true,
      ingestion,
      intelligence,
      ...updated,
      correlationId,
    });
    res.headers.set("x-correlation-id", correlationId);
    return res;
  } catch (err) {
    console.error("[v1/me/transactions POST] error:", err);
    return apiError("Unable to record transaction.", 500, "TX_RECORD_ERROR", correlationId);
  }
}
