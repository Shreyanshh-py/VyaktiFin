import { NextResponse } from "next/server";
import { fraudCaseUpdateSchema } from "@/lib/validation/schemas";
import { authorizeBankRequestStrict } from "@/lib/security/session";
import { getSupabaseAdmin } from "@/lib/supabase/server";

export async function POST(req: Request) {
  const auth = await authorizeBankRequestStrict(req, "fraud:manage");
  if (!auth.allowed) return auth.response;

  try {
    const body = await req.json();
    const parsed = fraudCaseUpdateSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "Invalid fraud case update" }, { status: 400 });
    }

    const admin = getSupabaseAdmin();
    if (!admin) {
      return NextResponse.json({ error: "Database unavailable" }, { status: 503 });
    }

    const now = new Date().toISOString();
    const { data: updated, error } = await admin
      .from("fraud_cases")
      .update({
        status: parsed.data.status,
        analyst_notes: parsed.data.analystNotes ?? null,
        updated_at: now,
      })
      .eq("id", parsed.data.caseId)
      .eq("tenant_id", auth.session.tenantId)
      .select("id,alert_id,customer_id,status,customer_feedback,analyst_notes,created_at,updated_at")
      .maybeSingle();

    if (error || !updated) {
      return NextResponse.json({ error: "Fraud case not found" }, { status: 404 });
    }

    await admin.from("audit_logs").insert({
      tenant_id: auth.session.tenantId,
      customer_id: String(updated.customer_id),
      category: "fraud",
      actor: auth.session.employeeCode,
      action: "fraud_case_updated",
      description: `Case ${parsed.data.caseId.slice(0, 8)} moved to ${parsed.data.status}.`,
      outcome: "info",
    });

    return NextResponse.json({
      fraudCase: {
        id: String(updated.id),
        alertId: String(updated.alert_id),
        customerId: String(updated.customer_id),
        status: String(updated.status),
        customerFeedback: updated.customer_feedback ? String(updated.customer_feedback) : undefined,
        analystNotes: updated.analyst_notes ? String(updated.analyst_notes) : undefined,
        createdAt: String(updated.created_at),
        updatedAt: String(updated.updated_at),
      },
    });
  } catch (err) {
    console.error("[bank/fraud-cases POST] error:", err);
    return NextResponse.json({ error: "Failed to update fraud case" }, { status: 500 });
  }
}
