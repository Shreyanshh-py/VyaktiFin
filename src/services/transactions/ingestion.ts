import { z } from "zod";
import { getSupabaseAdmin } from "@/lib/supabase/server";
import { DEFAULT_TENANT_ID } from "@/lib/security/permissions";
import type { TransactionCategory } from "@/types/domain";

export const TRANSACTION_CATEGORIES = [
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
] as const;

export const normalizedTransactionSchema = z.object({
  tenantId: z.string().uuid().default(DEFAULT_TENANT_ID),
  customerId: z.string().uuid(),
  accountId: z.string().uuid(),
  sourceTransactionId: z.string().trim().min(2).max(120),
  amount: z.number().finite().positive().max(100_000_000),
  currency: z.literal("INR").default("INR"),
  direction: z.enum(["CREDIT", "DEBIT"]),
  category: z.string().trim().optional(),
  merchantName: z.string().trim().max(160).optional(),
  description: z.string().trim().max(300).optional(),
  transactionTimestamp: z.string().datetime({ offset: true }),
  status: z.enum(["PENDING", "POSTED", "REVERSED"]).default("POSTED"),
  source: z.enum(["DEMO", "BANK", "ACCOUNT_AGGREGATOR"]).default("DEMO"),
  isRecurring: z.boolean().optional(),
  isNewMerchant: z.boolean().optional(),
  isOwnAccountTransfer: z.boolean().optional(),
  isRefund: z.boolean().optional(),
  deviceTag: z.enum(["known_mobile", "known_web", "new_device"]).optional(),
  locationCity: z.string().trim().max(80).optional(),
  idempotencyKey: z.string().trim().max(140).optional(),
});

export type NormalizedTransactionInput = z.input<typeof normalizedTransactionSchema>;
export type NormalizedTransaction = z.output<typeof normalizedTransactionSchema>;

export function inferCategory(
  explicitCategory: string | undefined,
  merchant: string,
  description: string,
  direction: "CREDIT" | "DEBIT"
): TransactionCategory {
  if (
    explicitCategory &&
    (TRANSACTION_CATEGORIES as readonly string[]).includes(explicitCategory.toLowerCase())
  ) {
    return explicitCategory.toLowerCase() as TransactionCategory;
  }
  const text = `${merchant} ${description}`.toLowerCase();
  if (/salary|payroll|stipend/.test(text)) return "salary";
  if (/rent|residency|lease|housing/.test(text)) return "housing";
  if (/dmart|grocery|groceries|blinkit|bigbasket|reliance fresh/.test(text)) return "groceries";
  if (/emi|loan|auto-debit|repayment/.test(text)) return "emi";
  if (/electricity|power|gas|broadband|jio|airtel|msedcl|torrent|dgvcl/.test(text)) return "utilities";
  if (/clinic|hospital|apollo|pharmacy|medical|health/.test(text)) return "healthcare";
  if (/school|college|tuition|education|course/.test(text)) return "education";
  if (/uber|ola|metro|fuel|petrol|indigo|irctc|travel/.test(text)) return "transport";
  if (/netflix|spotify|bookmyshow|movie|subscription/.test(text)) return "entertainment";
  if (/amazon|myntra|flipkart|shopping|electrolux/.test(text)) return "shopping";
  if (/sweep|rd|fd|savings|reserve/.test(text)) return "savings";
  if (direction === "CREDIT" && /invoice|client|retainer|wholesale|sales/.test(text)) return "business_income";
  if (/transfer|own account|self/.test(text)) return "transfers";
  return "other";
}

export function detectOwnAccountTransfer(tx: NormalizedTransaction): boolean {
  if (typeof tx.isOwnAccountTransfer === "boolean") return tx.isOwnAccountTransfer;
  const text = `${tx.merchantName ?? ""} ${tx.description ?? ""}`.toLowerCase();
  return /own account|self transfer|auto-sweep|reserve sweep/.test(text);
}

export function detectRefund(tx: NormalizedTransaction): boolean {
  if (typeof tx.isRefund === "boolean") return tx.isRefund;
  if (tx.direction !== "CREDIT") return false;
  const text = `${tx.merchantName ?? ""} ${tx.description ?? ""}`.toLowerCase();
  return /refund|reversal|cashback return|chargeback/.test(text);
}

export interface IngestionBatchResult {
  batchId: string | null;
  correlationId: string;
  receivedCount: number;
  acceptedCount: number;
  duplicateCount: number;
  rejectedCount: number;
  acceptedIds: string[];
  errors: { index: number; sourceTransactionId?: string; reason: string }[];
}

/**
 * Canonical Transaction Ingestion Pipeline:
 * 1. Zod schema validation
 * 2. Idempotency & duplicate detection (tenant + source + source_transaction_id)
 * 3. Normalisation & categorisation
 * 4. Refund & own-account transfer detection
 * 5. Persistence into public.transactions + account balance update (POSTED non-duplicate)
 * 6. Outbox event emission (`transaction.ingested` / `transaction.reversed`)
 * 7. Batch reconciliation record (`ingestion_batches`) + audit log
 */
export async function ingestTransactionsBatch(params: {
  transactions: unknown[];
  source?: "DEMO" | "BANK" | "ACCOUNT_AGGREGATOR";
  tenantId?: string;
  correlationId: string;
  actor: string;
}): Promise<IngestionBatchResult> {
  const tenantId = params.tenantId ?? DEFAULT_TENANT_ID;
  const source = params.source ?? "DEMO";
  const admin = getSupabaseAdmin();

  const result: IngestionBatchResult = {
    batchId: null,
    correlationId: params.correlationId,
    receivedCount: params.transactions.length,
    acceptedCount: 0,
    duplicateCount: 0,
    rejectedCount: 0,
    acceptedIds: [],
    errors: [],
  };

  if (!admin) {
    result.errors.push({ index: -1, reason: "Database adapter not configured." });
    result.rejectedCount = params.transactions.length;
    return result;
  }

  const { data: batchRow } = await admin
    .from("ingestion_batches")
    .insert({
      tenant_id: tenantId,
      source,
      correlation_id: params.correlationId,
      received_count: params.transactions.length,
      status: "PROCESSING",
    })
    .select("id")
    .single();
  result.batchId = batchRow ? String(batchRow.id) : null;

  for (let i = 0; i < params.transactions.length; i++) {
    const raw = params.transactions[i];
    const parsed = normalizedTransactionSchema.safeParse(raw);
    if (!parsed.success) {
      result.rejectedCount += 1;
      result.errors.push({
        index: i,
        reason: parsed.error.issues[0]?.message ?? "Schema validation failed.",
      });
      continue;
    }

    const tx = parsed.data;
    if (tx.tenantId !== tenantId) {
      result.rejectedCount += 1;
      result.errors.push({
        index: i,
        sourceTransactionId: tx.sourceTransactionId,
        reason: "Tenant mismatch.",
      });
      continue;
    }

    // Duplicate check (source + source_transaction_id or idempotencyKey)
    const { data: dupBySource } = await admin
      .from("transactions")
      .select("id")
      .eq("tenant_id", tenantId)
      .eq("source", tx.source)
      .eq("source_transaction_id", tx.sourceTransactionId)
      .maybeSingle();

    if (dupBySource) {
      result.duplicateCount += 1;
      continue;
    }

    if (tx.idempotencyKey) {
      const { data: dupByKey } = await admin
        .from("transactions")
        .select("id")
        .eq("tenant_id", tenantId)
        .eq("idempotency_key", tx.idempotencyKey)
        .maybeSingle();
      if (dupByKey) {
        result.duplicateCount += 1;
        continue;
      }
    }

    const merchant = tx.merchantName && tx.merchantName.length > 0 ? tx.merchantName : "Unknown Merchant";
    const description = tx.description ?? `${tx.direction === "CREDIT" ? "Credit" : "Debit"} via ${tx.source}`;
    const category = inferCategory(tx.category, merchant, description, tx.direction);
    const isOwnTransfer = detectOwnAccountTransfer(tx);
    const isRefund = detectRefund(tx);

    const { data: inserted, error: insertErr } = await admin
      .from("transactions")
      .insert({
        tenant_id: tenantId,
        customer_id: tx.customerId,
        account_id: tx.accountId,
        amount: tx.amount,
        type: tx.direction === "CREDIT" ? "credit" : "debit",
        category,
        merchant,
        description,
        occurred_at: tx.transactionTimestamp,
        is_recurring: Boolean(tx.isRecurring),
        is_new_merchant: Boolean(tx.isNewMerchant),
        device_tag: tx.deviceTag ?? "known_mobile",
        location_city: tx.locationCity ?? null,
        source_transaction_id: tx.sourceTransactionId,
        status: tx.status,
        source: tx.source,
        is_own_account_transfer: isOwnTransfer,
        is_refund: isRefund,
        idempotency_key: tx.idempotencyKey ?? `${tx.source}:${tx.sourceTransactionId}`,
        ingestion_batch_id: result.batchId,
      })
      .select("id")
      .single();

    if (insertErr || !inserted) {
      result.rejectedCount += 1;
      result.errors.push({
        index: i,
        sourceTransactionId: tx.sourceTransactionId,
        reason: insertErr?.message ?? "Insert failed.",
      });
      continue;
    }

    const txId = String(inserted.id);
    result.acceptedIds.push(txId);
    result.acceptedCount += 1;

    // Update simulated account balance only for POSTED non-own-account transactions
    if (tx.status === "POSTED") {
      const { data: acc } = await admin
        .from("accounts")
        .select("balance")
        .eq("id", tx.accountId)
        .eq("tenant_id", tenantId)
        .maybeSingle();
      if (acc) {
        const current = Number(acc.balance ?? 0);
        const delta = tx.direction === "CREDIT" ? tx.amount : -tx.amount;
        const nextBalance = Math.max(0, Math.round((current + delta) * 100) / 100);
        await admin
          .from("accounts")
          .update({ balance: nextBalance, updated_at: new Date().toISOString() })
          .eq("id", tx.accountId);
      }
    }

    // Emit outbox event for downstream feature & intelligence processing
    const eventType = tx.status === "REVERSED" ? "transaction.reversed" : "transaction.ingested";
    await admin.from("event_outbox").insert({
      tenant_id: tenantId,
      event_type: eventType,
      aggregate_type: "transaction",
      aggregate_id: txId,
      payload: {
        transactionId: txId,
        customerId: tx.customerId,
        accountId: tx.accountId,
        amount: tx.amount,
        direction: tx.direction,
        category,
        merchant,
        status: tx.status,
      },
      correlation_id: params.correlationId,
      status: "PENDING",
    });
  }

  const finalStatus =
    result.rejectedCount === 0
      ? "COMPLETED"
      : result.acceptedCount > 0
      ? "PARTIAL"
      : "FAILED";

  if (result.batchId) {
    await admin
      .from("ingestion_batches")
      .update({
        accepted_count: result.acceptedCount,
        duplicate_count: result.duplicateCount,
        rejected_count: result.rejectedCount,
        status: finalStatus,
        error_summary: result.errors,
        completed_at: new Date().toISOString(),
      })
      .eq("id", result.batchId);
  }

  await admin.from("audit_logs").insert({
    tenant_id: tenantId,
    category: "system",
    actor: params.actor,
    action: "transactions_ingested",
    description: `Ingestion batch (${source}): ${result.acceptedCount} accepted, ${result.duplicateCount} duplicate, ${result.rejectedCount} rejected.`,
    outcome: result.rejectedCount > 0 ? "flagged" : "success",
    correlation_id: params.correlationId,
    metadata: {
      batchId: result.batchId ?? "",
      accepted: result.acceptedCount,
      duplicates: result.duplicateCount,
      rejected: result.rejectedCount,
    },
  });

  return result;
}
