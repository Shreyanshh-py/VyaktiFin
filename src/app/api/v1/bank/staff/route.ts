import { NextResponse } from "next/server";
import { authorizeBankRequestStrict } from "@/lib/security/session";
import { apiError, getCorrelationId } from "@/lib/security/http";
import { getSupabaseAdmin } from "@/lib/supabase/server";

export async function GET(req: Request) {
  const correlationId = getCorrelationId(req);
  const auth = await authorizeBankRequestStrict(req, "staff:manage");
  if (!auth.allowed) return auth.response;

  try {
    const admin = getSupabaseAdmin();
    if (!admin) {
      return apiError("Database unavailable.", 503, "DB_UNAVAILABLE", correlationId);
    }

    const [{ data: staff }, { data: roles }, { data: perms }, { data: sessions }] = await Promise.all([
      admin
        .from("staff_users")
        .select("id,employee_code,display_name,email,department,role_code,is_active,last_login_at,created_at")
        .eq("tenant_id", auth.session.tenantId)
        .order("employee_code", { ascending: true }),
      admin.from("staff_roles").select("*").order("code"),
      admin.from("staff_permissions").select("*"),
      admin
        .from("app_sessions")
        .select("id,session_type,subject_id,role_code,expires_at,revoked_at,created_at")
        .eq("tenant_id", auth.session.tenantId)
        .is("revoked_at", null)
        .order("created_at", { ascending: false })
        .limit(30),
    ]);

    const res = NextResponse.json({
      staff: staff ?? [],
      roles: roles ?? [],
      permissions: perms ?? [],
      activeSessions: sessions ?? [],
      correlationId,
    });
    res.headers.set("x-correlation-id", correlationId);
    return res;
  } catch (err) {
    console.error("[v1/bank/staff GET] error:", err);
    return apiError("Failed to load staff directory.", 500, "STAFF_LOAD_ERROR", correlationId);
  }
}
