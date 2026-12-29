import crypto from "node:crypto";
import { NextResponse } from "next/server";
import { z } from "zod";
import { authorizeBankRequestStrict } from "@/lib/security/session";
import { apiError, getCorrelationId } from "@/lib/security/http";
import { getSupabaseAdmin } from "@/lib/supabase/server";
import { hashPassword } from "@/lib/security/password";

const createStaffSchema = z.object({
  displayName: z.string().trim().min(2, "Full name must be at least 2 characters.").max(100),
  email: z.string().trim().email("Enter a valid official email.").max(150),
  employeeCode: z
    .string()
    .trim()
    .toUpperCase()
    .regex(/^[A-Z0-9-]{4,24}$/, "Use 4-24 characters (letters, numbers, hyphens, e.g. EMP-VF-005)."),
  department: z.string().trim().min(2, "Enter a department name.").max(100),
  roleCode: z.enum([
    "SUPER_ADMIN",
    "RISK_ANALYST",
    "FRAUD_ANALYST",
    "COMPLIANCE_AUDITOR",
    "READ_ONLY_ANALYST",
  ]),
  password: z.string().min(8, "Initial password must be at least 8 characters.").max(120),
});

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
        .limit(50),
    ]);

    const res = NextResponse.json({
      staff: staff ?? [],
      roles: roles ?? [],
      permissions: perms ?? [],
      activeSessions: sessions ?? [],
      currentStaffId: auth.session.staffId,
      correlationId,
    });
    res.headers.set("x-correlation-id", correlationId);
    return res;
  } catch (err) {
    console.error("[v1/bank/staff GET] error:", err);
    return apiError("Failed to load staff directory.", 500, "STAFF_LOAD_ERROR", correlationId);
  }
}

export async function POST(req: Request) {
  const correlationId = getCorrelationId(req);
  const auth = await authorizeBankRequestStrict(req, "staff:manage");
  if (!auth.allowed) return auth.response;

  try {
    const body = await req.json();
    const parsed = createStaffSchema.safeParse(body);
    if (!parsed.success) {
      return apiError(
        parsed.error.issues[0]?.message ?? "Please review the employee fields.",
        400,
        "INVALID_STAFF_INPUT",
        correlationId
      );
    }

    const admin = getSupabaseAdmin();
    if (!admin) {
      return apiError("Database unavailable.", 503, "DB_UNAVAILABLE", correlationId);
    }

    const data = parsed.data;
    const email = data.email.toLowerCase();

    // Check duplicate employee code or email
    const [{ data: dupCode }, { data: dupEmail }] = await Promise.all([
      admin.from("staff_users").select("id").eq("employee_code", data.employeeCode).maybeSingle(),
      admin.from("staff_users").select("id").ilike("email", email).maybeSingle(),
    ]);

    if (dupCode) {
      return apiError(
        `Employee ID ${data.employeeCode} is already registered.`,
        409,
        "DUPLICATE_EMPLOYEE_CODE",
        correlationId
      );
    }
    if (dupEmail) {
      return apiError(
        `Email ${email} is already assigned to a staff account.`,
        409,
        "DUPLICATE_STAFF_EMAIL",
        correlationId
      );
    }

    // Create public.users row (separate bank staff user record)
    const userId = crypto.randomUUID();
    const { error: uErr } = await admin.from("users").insert({
      id: userId,
      email,
      role: "bank_admin",
      tenant_id: auth.session.tenantId,
    });
    if (uErr) {
      return apiError(uErr.message, 409, "USER_CREATE_FAILED", correlationId);
    }

    const { data: staffRow, error: sErr } = await admin
      .from("staff_users")
      .insert({
        user_id: userId,
        tenant_id: auth.session.tenantId,
        employee_code: data.employeeCode,
        display_name: data.displayName,
        email,
        department: data.department,
        role_code: data.roleCode,
        is_active: true,
        password_hash: hashPassword(data.password),
      })
      .select("id,employee_code,display_name,email,department,role_code,is_active,last_login_at,created_at")
      .single();

    if (sErr || !staffRow) {
      await admin.from("users").delete().eq("id", userId);
      return apiError(sErr?.message ?? "Failed to create employee record.", 500, "STAFF_CREATE_FAILED", correlationId);
    }

    await admin.from("tenant_memberships").insert({
      tenant_id: auth.session.tenantId,
      user_id: userId,
      member_type: "staff",
      role_code: data.roleCode,
      is_active: true,
    });

    await admin.from("audit_logs").insert({
      tenant_id: auth.session.tenantId,
      category: "system",
      actor: auth.session.employeeCode,
      action: "staff_member_created",
      description: `Added employee ${data.displayName} (${data.employeeCode}) with role ${data.roleCode} in ${data.department}.`,
      outcome: "success",
      correlation_id: correlationId,
    });

    const res = NextResponse.json({ ok: true, employee: staffRow, correlationId }, { status: 201 });
    res.headers.set("x-correlation-id", correlationId);
    return res;
  } catch (err) {
    console.error("[v1/bank/staff POST] error:", err);
    return apiError("Unable to create staff account.", 500, "STAFF_CREATE_ERROR", correlationId);
  }
}
