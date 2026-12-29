import { NextResponse } from "next/server";
import { z } from "zod";
import { authorizeInternalRequest } from "@/lib/security/session";
import { apiError, getCorrelationId } from "@/lib/security/http";
import { ingestTransactionsBatch } from "@/services/transactions/ingestion";
import { DEFAULT_TENANT_ID } from "@/lib/security/permissions";

const ingestRequestSchema = z.object({
  source: z.enum(["DEMO", "BANK", "ACCOUNT_AGGREGATOR"]).default("DEMO"),
  tenantId: z.string().uuid().optional(),
  transactions: z.array(z.unknown()).min(1).max(200),
});

export async function POST(req: Request) {
  const correlationId = getCorrelationId(req);
  const auth = authorizeInternalRequest(req);
  if (!auth.allowed) return auth.response;

  try {
    const body = await req.json();
    const parsed = ingestRequestSchema.safeParse(body);
    if (!parsed.success) {
      return apiError(
        parsed.error.issues[0]?.message ?? "Invalid ingestion payload.",
        400,
        "INVALID_INGEST_PAYLOAD",
        correlationId
      );
    }

    const result = await ingestTransactionsBatch({
      transactions: parsed.data.transactions,
      source: parsed.data.source,
      tenantId: parsed.data.tenantId ?? DEFAULT_TENANT_ID,
      correlationId,
      actor: auth.actor,
    });

    const res = NextResponse.json(result, { status: result.acceptedCount > 0 ? 201 : 200 });
    res.headers.set("x-correlation-id", correlationId);
    return res;
  } catch (err) {
    console.error("[internal/transactions/ingest] error:", err);
    return apiError("Transaction ingestion failed.", 500, "INGEST_ERROR", correlationId);
  }
}
