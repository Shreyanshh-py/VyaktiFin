import { NextResponse } from "next/server";
import { recommendationActionSchema } from "@/lib/validation/schemas";
import { authorizeCustomerRequestStrict } from "@/lib/security/session";
import { getSupabaseAdmin } from "@/lib/supabase/server";
import { getCustomerBundleFromDb } from "@/services/customer/customer-data-service";

export async function POST(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    const auth = await authorizeCustomerRequestStrict(req, id);
    if (!auth.allowed) return auth.response;

    const body = await req.json();
    const parsed = recommendationActionSchema.safeParse({ ...body, customerId: id });
    if (!parsed.success) {
      return NextResponse.json({ error: "Invalid recommendation action" }, { status: 400 });
    }

    const admin = getSupabaseAdmin();
    if (!admin) {
      return NextResponse.json({ error: "Database unavailable" }, { status: 503 });
    }

    // Parse productId from synthetic ID format `rec_<customerId>_<productId>`
    const prefix = `rec_${id}_`;
    const productId = parsed.data.recommendationId.startsWith(prefix)
      ? parsed.data.recommendationId.slice(prefix.length)
      : parsed.data.recommendationId;

    const status = parsed.data.action;
    const lifecycleStatus =
      status === "saved"
        ? "SAVED"
        : status === "dismissed"
        ? "DISMISSED"
        : status === "explored"
        ? "EXPLORED"
        : "ELIGIBLE";

    const { data: existing } = await admin
      .from("recommendations")
      .select("id")
      .eq("customer_id", id)
      .eq("product_id", productId)
      .maybeSingle();

    if (existing) {
      await admin
        .from("recommendations")
        .update({
          status,
          lifecycle_status: lifecycleStatus,
          updated_at: new Date().toISOString(),
        })
        .eq("id", String(existing.id));
    } else {
      await admin.from("recommendations").insert({
        tenant_id: auth.session.tenantId,
        customer_id: id,
        product_id: productId,
        relevance_score: 70,
        reason_code: "RECOMMENDED",
        status,
        lifecycle_status: lifecycleStatus,
      });
    }

    await admin.from("audit_logs").insert({
      tenant_id: auth.session.tenantId,
      customer_id: id,
      category: "recommendation",
      actor: `customer:${id.slice(0, 8)}`,
      action: `recommendation_${status}`,
      description: `Customer marked product ${productId} as ${status}.`,
      outcome: "success",
    });

    const data = await getCustomerBundleFromDb({ customerId: id, tenantId: auth.session.tenantId });
    return NextResponse.json({
      recommendations: data?.bundle.recommendations ?? [],
      suppressedRecommendations: data?.bundle.suppressedRecommendations ?? [],
    });
  } catch (err) {
    console.error("[recommendations POST] error:", err);
    return NextResponse.json({ error: "Failed to update recommendation" }, { status: 500 });
  }
}
