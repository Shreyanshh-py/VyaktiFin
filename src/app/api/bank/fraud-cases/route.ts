import { NextResponse } from "next/server";
import { getActiveRepository } from "@/repositories";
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
    if (admin && /^[0-9a-f-]{36}$/i.test(parsed.data.caseId)) {
      await admin
        .from("fraud_cases")
        .update({
          status: parsed.data.status,
          analyst_notes: parsed.data.analystNotes ?? null,
          updated_at: new Date().toISOString(),
        })
        .eq("id", parsed.data.caseId)
        .eq("tenant_id", auth.session.tenantId);

      await admin.from("audit_logs").insert({
        tenant_id: auth.session.tenantId,
        category: "fraud",
        actor: auth.session.employeeCode,
        action: "fraud_case_updated",
        description: `Case ${parsed.data.caseId.slice(0, 8)} moved to ${parsed.data.status}.`,
        outcome: "info",
      });
    }
    const repo = getActiveRepository();
    const fraudCase = await repo.updateFraudCase({
      ...parsed.data,
      actor: auth.session.employeeCode,
    });
    return NextResponse.json({ fraudCase });
  } catch {
    return NextResponse.json({ error: "Failed to update fraud case" }, { status: 500 });
  }
}
