import { NextResponse } from "next/server";
import { z } from "zod";
import { authorizeInternalRequest } from "@/lib/security/session";
import { apiError, getCorrelationId } from "@/lib/security/http";
import { runCustomerIntelligencePipeline } from "@/services/intelligence/orchestrator";
import { recalculateCustomerFeatureSnapshots } from "@/services/features/snapshot-service";
import { DEFAULT_TENANT_ID } from "@/lib/security/permissions";
import { getSupabaseAdmin } from "@/lib/supabase/server";

const recalcSchema = z.object({
  customerId: z.string().uuid().optional(),
  tenantId: z.string().uuid().optional(),
  runFullIntelligence: z.boolean().default(true),
});

export async function POST(req: Request) {
  const correlationId = getCorrelationId(req);
  const auth = authorizeInternalRequest(req);
  if (!auth.allowed) return auth.response;

  try {
    const body = await req.json().catch(() => ({}));
    const parsed = recalcSchema.safeParse(body);
    if (!parsed.success) {
      return apiError("Invalid recalculation request.", 400, "INVALID_PAYLOAD", correlationId);
    }

    const tenantId = parsed.data.tenantId ?? DEFAULT_TENANT_ID;
    const admin = getSupabaseAdmin();
    let targetIds: string[] = [];

    if (parsed.data.customerId) {
      targetIds = [parsed.data.customerId];
    } else if (admin) {
      const { data } = await admin
        .from("customer_profiles")
        .select("id")
        .eq("tenant_id", tenantId);
      targetIds = (data ?? []).map((r) => String(r.id));
    }

    const results = [];
    for (const cid of targetIds) {
      if (parsed.data.runFullIntelligence) {
        results.push({
          customerId: cid,
          ...(await runCustomerIntelligencePipeline({ customerId: cid, tenantId, correlationId })),
        });
      } else {
        const snap = await recalculateCustomerFeatureSnapshots({ customerId: cid, tenantId });
        results.push({ customerId: cid, snapshotId: snap.snapshotId });
      }
    }

    const res = NextResponse.json({ ok: true, count: results.length, results, correlationId });
    res.headers.set("x-correlation-id", correlationId);
    return res;
  } catch (err) {
    console.error("[internal/features/recalculate] error:", err);
    return apiError("Feature recalculation failed.", 500, "RECALC_ERROR", correlationId);
  }
}
