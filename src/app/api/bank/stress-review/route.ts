import { NextResponse } from "next/server";
import { getActiveRepository } from "@/repositories";
import { stressReviewSchema } from "@/lib/validation/schemas";
import { authorizeBankRequestStrict } from "@/lib/security/session";
import { getSupabaseAdmin } from "@/lib/supabase/server";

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
    if (admin && /^[0-9a-f-]{36}$/i.test(parsed.data.customerId)) {
      await admin
        .from("stress_alerts")
        .update({
          review_status: parsed.data.status,
          reviewer_notes: parsed.data.notes ?? null,
          updated_at: new Date().toISOString(),
        })
        .eq("customer_id", parsed.data.customerId)
        .eq("tenant_id", auth.session.tenantId);

      await admin.from("audit_logs").insert({
        tenant_id: auth.session.tenantId,
        customer_id: parsed.data.customerId,
        category: "stress",
        actor: auth.session.employeeCode,
        action: "stress_review_updated",
        description: `Wellness review updated to ${parsed.data.status}.`,
        outcome: "info",
      });
    }
    const repo = getActiveRepository();
    await repo.updateStressReview({
      ...parsed.data,
      actor: auth.session.employeeCode,
    });
    const bundle = await repo.getCustomerBundle(parsed.data.customerId);
    return NextResponse.json({ stressAlert: bundle.stressAlert });
  } catch {
    return NextResponse.json({ error: "Failed to update stress review" }, { status: 500 });
  }
}
