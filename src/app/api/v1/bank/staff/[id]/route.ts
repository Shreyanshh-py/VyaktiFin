import { NextResponse } from "next/server";
import { z } from "zod";
import { authorizeBankRequestStrict } from "@/lib/security/session";
import { apiError, getCorrelationId } from "@/lib/security/http";
import { getSupabaseAdmin } from "@/lib/supabase/server";

const patchStaffSchema = z.object({
  roleCode: z
    .enum([
      "SUPER_ADMIN",
      "RISK_ANALYST",
      "FRAUD_ANALYST",
      "COMPLIANCE_AUDITOR",
      "READ_ONLY_ANALYST",
    ])
    .optional(),
  department: z.string().trim().min(2).max(100).optional(),
  isActive: z.boolean().optional(),
  revokeSessions: z.boolean().optional(),
});

export async function PATCH(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  const correlationId = getCorrelationId(req);
  const auth = await authorizeBankRequestStrict(req, "staff:manage");
  if (!auth.allowed) return auth.response;

  try {
    const { id } = await context.params;
    const body = await req.json();
    const parsed = patchStaffSchema.safeParse(body);
    if (!parsed.success) {
      return apiError(
        parsed.error.issues[0]?.message ?? "Invalid staff update payload.",
        400,
        "INVALID_UPDATE",
        correlationId
      );
    }

    const admin = getSupabaseAdmin();
    if (!admin) {
      return apiError("Database unavailable.", 503, "DB_UNAVAILABLE", correlationId);
    }

    // Prevent admins from locking themselves out accidentally
    if (id === auth.session.staffId && parsed.data.isActive === false) {
      return apiError(
        "You cannot deactivate your own active administrator account.",
        400,
        "SELF_DEACTIVATE_BLOCKED",
        correlationId
      );
    }

    const updates: Record<string, unknown> = { updated_at: new Date().toISOString() };
    if (parsed.data.roleCode) updates.role_code = parsed.data.roleCode;
    if (parsed.data.department) updates.department = parsed.data.department;
    if (typeof parsed.data.isActive === "boolean") updates.is_active = parsed.data.isActive;

    const { data: updated, error } = await admin
      .from("staff_users")
      .update(updates)
      .eq("id", id)
      .eq("tenant_id", auth.session.tenantId)
      .select("id,employee_code,display_name,email,department,role_code,is_active,last_login_at,created_at")
      .maybeSingle();

    if (error || !updated) {
      return apiError("Staff record not found.", 404, "STAFF_NOT_FOUND", correlationId);
    }

    // Immediately revoke active sessions if deactivated or explicitly requested
    if (parsed.data.isActive === false || parsed.data.revokeSessions) {
      await admin
        .from("app_sessions")
        .update({ revoked_at: new Date().toISOString() })
        .eq("subject_id", id)
        .eq("session_type", "bank")
        .is("revoked_at", null);
    }

    await admin.from("audit_logs").insert({
      tenant_id: auth.session.tenantId,
      category: "system",
      actor: auth.session.employeeCode,
      action: "staff_member_updated",
      description: `Updated ${String(updated.employee_code)}: role=${String(updated.role_code)}, active=${String(updated.is_active)}${parsed.data.revokeSessions ? ", sessions revoked" : ""}.`,
      outcome: "success",
      correlation_id: correlationId,
    });

    const res = NextResponse.json({ ok: true, employee: updated, correlationId });
    res.headers.set("x-correlation-id", correlationId);
    return res;
  } catch (err) {
    console.error("[v1/bank/staff/[id] PATCH] error:", err);
    return apiError("Failed to update staff account.", 500, "STAFF_UPDATE_ERROR", correlationId);
  }
}
