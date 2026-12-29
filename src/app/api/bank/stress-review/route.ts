import { NextResponse } from "next/server";
import { stressReviewSchema } from "@/lib/validation/schemas";
import { authorizeBankRequestStrict } from "@/lib/security/session";
import { getSupabaseAdmin } from "@/lib/supabase/server";
import { getCustomerBundleFromDb } from "@/services/customer/customer-data-service";

export async function POST(req: Request) {
  const auth = await authorizeBankRequestStrict(req, "wellness:review");
  if (!auth.allowed) return auth.response;

  try {
    const body = await req.json();
    const parsed = stressReviewSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "Invalid stress review payload" }, { status: 400 });
    }

    const admin = getSupabaseAdmin();
    if (!admin) {
      return NextResponse.json({ error: "Database unavailable" }, { status: 503 });
    }

    const now = new Date().toISOString();
    const { data: existing } = await admin
      .from("stress_alerts")
      .select("id")
      .eq("customer_id", parsed.data.customerId)
      .eq("tenant_id", auth.session.tenantId)
      .limit(1)
      .maybeSingle();

    if (existing) {
      await admin
        .from("stress_alerts")
        .update({
          review_status: parsed.data.status,
          reviewer_notes: parsed.data.notes ?? null,
          updated_at: now,
        })
        .eq("id", String(existing.id));
    }

    await admin.from("audit_logs").insert({
      tenant_id: auth.session.tenantId,
      customer_id: parsed.data.customerId,
      category: "stress",
      actor: auth.session.employeeCode,
      action: "stress_review_updated",
      description: `Wellness review updated to ${parsed.data.status}.`,
      outcome: "info",
    });

    const data = await getCustomerBundleFromDb({
      customerId: parsed.data.customerId,
      tenantId: auth.session.tenantId,
    });
    return NextResponse.json({ stressAlert: data?.bundle.stressAlert ?? null });
  } catch (err) {
    console.error("[bank/stress-review POST] error:", err);
    return NextResponse.json({ error: "Failed to update stress review" }, { status: 500 });
  }
}
