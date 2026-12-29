import { NextResponse } from "next/server";
import { authorizeInternalRequest } from "@/lib/security/session";
import { apiError, getCorrelationId } from "@/lib/security/http";
import { processOutboxBatch } from "@/workers/events/processor";

export async function POST(req: Request) {
  const correlationId = getCorrelationId(req);
  const auth = authorizeInternalRequest(req);
  if (!auth.allowed) return auth.response;

  try {
    const body = (await req.json().catch(() => ({}))) as { limit?: number };
    const result = await processOutboxBatch({
      limit: typeof body.limit === "number" ? body.limit : 20,
      workerId: `api_${correlationId.slice(0, 12)}`,
    });
    const res = NextResponse.json({ ok: true, ...result, correlationId });
    res.headers.set("x-correlation-id", correlationId);
    return res;
  } catch (err) {
    console.error("[internal/events/process] error:", err);
    return apiError("Event processing failed.", 500, "OUTBOX_ERROR", correlationId);
  }
}
