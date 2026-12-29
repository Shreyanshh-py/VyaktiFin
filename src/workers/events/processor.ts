import { getSupabaseAdmin } from "@/lib/supabase/server";
import { runCustomerIntelligencePipeline } from "@/services/intelligence/orchestrator";
import { DEFAULT_TENANT_ID } from "@/lib/security/permissions";

export const DOMAIN_EVENT_TYPES = [
  "transaction.ingested",
  "transaction.reversed",
  "features.recalculated",
  "recommendation.generated",
  "recommendation.suppressed",
  "stress.alert.created",
  "stress.alert.resolved",
  "fraud.anomaly.detected",
  "fraud.case.updated",
  "consent.granted",
  "consent.withdrawn",
  "journey.completed",
] as const;

export interface ProcessOutboxResult {
  claimed: number;
  processed: number;
  failed: number;
  deadLettered: number;
  skippedDuplicate: number;
}

/**
 * Exponential backoff delay calculation (base 15s, capped at 15 min).
 */
export function computeRetryBackoffMs(attempts: number): number {
  const base = 15_000;
  const max = 15 * 60_000;
  return Math.min(max, base * 2 ** Math.max(0, attempts - 1));
}

/**
 * PostgreSQL Transactional Outbox Processor.
 * - Claims eligible `PENDING`/`FAILED` events ready for retry
 * - Tracks consumer execution idempotently in `public.event_inbox`
 * - Dispatches downstream handlers (intelligence recalculation, audit logging)
 * - Moves permanently failing events to `DEAD_LETTER` after `max_attempts`
 */
export async function processOutboxBatch(params?: {
  limit?: number;
  workerId?: string;
  tenantId?: string;
}): Promise<ProcessOutboxResult> {
  const admin = getSupabaseAdmin();
  const limit = Math.min(50, Math.max(1, params?.limit ?? 20));
  const workerId = params?.workerId ?? `worker_${process.pid}`;
  const result: ProcessOutboxResult = {
    claimed: 0,
    processed: 0,
    failed: 0,
    deadLettered: 0,
    skippedDuplicate: 0,
  };

  if (!admin) return result;

  const nowIso = new Date().toISOString();
  let query = admin
    .from("event_outbox")
    .select("*")
    .in("status", ["PENDING", "FAILED"])
    .lte("next_attempt_at", nowIso)
    .order("created_at", { ascending: true })
    .limit(limit);

  if (params?.tenantId) {
    query = query.eq("tenant_id", params.tenantId);
  }

  const { data: candidates } = await query;
  if (!candidates || candidates.length === 0) return result;

  for (const evt of candidates) {
    const eventId = String(evt.id);
    const attempts = Number(evt.attempts ?? 0) + 1;
    const maxAttempts = Number(evt.max_attempts ?? 5);
    const eventType = String(evt.event_type);
    const tenantId = String(evt.tenant_id ?? DEFAULT_TENANT_ID);
    const correlationId = String(evt.correlation_id ?? `vf_evt_${eventId.slice(0, 8)}`);
    const payload = (evt.payload ?? {}) as Record<string, unknown>;
    const consumerName = "vyaktifin-intelligence-consumer";

    // Optimistic claim
    const { data: claimed } = await admin
      .from("event_outbox")
      .update({
        status: "PROCESSING",
        attempts,
        locked_at: new Date().toISOString(),
        locked_by: workerId,
      })
      .eq("id", eventId)
      .in("status", ["PENDING", "FAILED"])
      .select("id")
      .maybeSingle();

    if (!claimed) continue;
    result.claimed += 1;

    try {
      // Idempotency check via event_inbox
      const { data: seen } = await admin
        .from("event_inbox")
        .select("id")
        .eq("event_id", eventId)
        .eq("consumer_name", consumerName)
        .maybeSingle();

      if (seen) {
        result.skippedDuplicate += 1;
        await admin
          .from("event_outbox")
          .update({ status: "PROCESSED", processed_at: new Date().toISOString() })
          .eq("id", eventId);
        continue;
      }

      const customerId = payload.customerId ? String(payload.customerId) : null;
      if (
        customerId &&
        (eventType === "transaction.ingested" ||
          eventType === "transaction.reversed" ||
          eventType === "consent.granted" ||
          eventType === "consent.withdrawn")
      ) {
        await runCustomerIntelligencePipeline({ customerId, tenantId, correlationId });
      }

      await admin.from("event_inbox").insert({
        event_id: eventId,
        consumer_name: consumerName,
      });

      await admin
        .from("event_outbox")
        .update({
          status: "PROCESSED",
          processed_at: new Date().toISOString(),
          locked_at: null,
          locked_by: null,
          last_error: null,
        })
        .eq("id", eventId);

      await admin.from("audit_logs").insert({
        tenant_id: tenantId,
        customer_id: customerId,
        category: "system",
        actor: consumerName,
        action: `event_processed:${eventType}`,
        description: `Processed outbox event ${eventType} (attempt ${attempts}).`,
        outcome: "success",
        correlation_id: correlationId,
      });

      result.processed += 1;
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Unknown consumer error";
      const isDead = attempts >= maxAttempts;
      await admin
        .from("event_outbox")
        .update({
          status: isDead ? "DEAD_LETTER" : "FAILED",
          next_attempt_at: new Date(Date.now() + computeRetryBackoffMs(attempts)).toISOString(),
          locked_at: null,
          locked_by: null,
          last_error: msg.slice(0, 500),
        })
        .eq("id", eventId);

      if (isDead) {
        result.deadLettered += 1;
      } else {
        result.failed += 1;
      }
    }
  }

  return result;
}
