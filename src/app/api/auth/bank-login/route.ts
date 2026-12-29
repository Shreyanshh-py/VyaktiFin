import { NextResponse } from "next/server";
import { z } from "zod";
import { getSupabaseAdmin } from "@/lib/supabase/server";
import {
  attachBankCookie,
  buildBankSession,
  createPersistedSession,
} from "@/lib/security/session";
import { hashPassword, safeEqualString, verifyPassword } from "@/lib/security/password";
import { DEFAULT_TENANT_ID, ROLE_PERMISSIONS, type StaffRoleCode } from "@/lib/security/permissions";
import { apiError, getCorrelationId } from "@/lib/security/http";

const bankLoginSchema = z.object({
  employeeId: z.string().trim().min(3).max(80),
  email: z.string().trim().email().max(150),
  password: z.string().min(4).max(120),
});

export async function POST(req: Request) {
  const correlationId = getCorrelationId(req);
  try {
    const body = await req.json();
    const parsed = bankLoginSchema.safeParse(body);
    if (!parsed.success) {
      return apiError(
        "Enter Employee ID, official email, and password.",
        400,
        "INVALID_CREDENTIALS_FORMAT",
        correlationId
      );
    }

    const empCode = parsed.data.employeeId.trim();
    const email = parsed.data.email.trim().toLowerCase();
    const password = parsed.data.password;

    const admin = getSupabaseAdmin();
    if (admin) {
      const { data: staff } = await admin
        .from("staff_users")
        .select("id,user_id,tenant_id,role_code,employee_code,email,display_name,department,is_active,password_hash")
        .eq("employee_code", empCode)
        .maybeSingle();

      if (staff && staff.is_active && String(staff.email ?? "").toLowerCase() === email) {
        const storedHash = staff.password_hash ? String(staff.password_hash) : "";
        let passwordValid = false;

        if (storedHash) {
          passwordValid = verifyPassword(password, storedHash);
        } else {
          // One-time bootstrap check for pre-004 seeded EMP-VF-001 row: upgrade to scrypt hash immediately.
          const bootstrapPass = process.env.VYAKTIFIN_ADMIN_PASSWORD || "VyaktiFin@2026";
          if (empCode === "EMP-VF-001" && safeEqualString(password, bootstrapPass)) {
            passwordValid = true;
            await admin
              .from("staff_users")
              .update({ password_hash: hashPassword(password) })
              .eq("id", String(staff.id));
          }
        }

        if (!passwordValid) {
          await admin.from("audit_logs").insert({
            tenant_id: String(staff.tenant_id ?? DEFAULT_TENANT_ID),
            category: "system",
            actor: empCode,
            action: "staff_login_failed",
            description: `Failed login attempt for employee ${empCode}.`,
            outcome: "denied",
            correlation_id: correlationId,
          });
          return apiError("Invalid employee credentials.", 401, "INVALID_BANK_CREDENTIALS", correlationId);
        }

        const roleCode = (String(staff.role_code ?? "SUPER_ADMIN") as StaffRoleCode);
        const tenantId = String(staff.tenant_id ?? DEFAULT_TENANT_ID);

        const sessionPayload = buildBankSession({
          staffId: String(staff.id),
          userId: staff.user_id ? String(staff.user_id) : undefined,
          employeeCode: String(staff.employee_code),
          displayName: String(staff.display_name),
          email: String(staff.email),
          department: String(staff.department),
          roleCode,
          tenantId,
        });

        const token = await createPersistedSession({ payload: sessionPayload });

        await Promise.all([
          admin
            .from("staff_users")
            .update({ last_login_at: new Date().toISOString() })
            .eq("id", String(staff.id)),
          admin.from("audit_logs").insert({
            tenant_id: tenantId,
            category: "system",
            actor: String(staff.employee_code),
            action: "staff_login_succeeded",
            description: `${String(staff.display_name)} (${roleCode}) signed in to Bank Intelligence Portal.`,
            outcome: "success",
            correlation_id: correlationId,
          }),
        ]);

        const res = NextResponse.json({
          ok: true,
          employee: {
            staffId: String(staff.id),
            employeeId: String(staff.employee_code),
            email: String(staff.email),
            name: String(staff.display_name),
            department: String(staff.department),
            roleCode,
            permissions: ROLE_PERMISSIONS[roleCode] ?? [],
            tenantId,
          },
          correlationId,
        });
        attachBankCookie(res, token);
        res.headers.set("x-correlation-id", correlationId);
        return res;
      }

      if (staff && !staff.is_active) {
        return apiError("This employee account is inactive.", 403, "STAFF_INACTIVE", correlationId);
      }

      return apiError("Invalid employee credentials.", 401, "INVALID_BANK_CREDENTIALS", correlationId);
    }

    // Fallback when Supabase is completely unconfigured (local offline mode only)
    const expectedId = process.env.VYAKTIFIN_ADMIN_EMP_ID || "EMP-VF-001";
    const expectedEmail = process.env.VYAKTIFIN_ADMIN_EMAIL || "analyst@vyaktifin.demo";
    const expectedPass = process.env.VYAKTIFIN_ADMIN_PASSWORD || "VyaktiFin@2026";
    const ok =
      safeEqualString(empCode, expectedId) &&
      safeEqualString(email, expectedEmail.toLowerCase()) &&
      safeEqualString(password, expectedPass);

    if (!ok) {
      return apiError("Invalid employee credentials.", 401, "INVALID_BANK_CREDENTIALS", correlationId);
    }

    const sessionPayload = buildBankSession({
      staffId: "11111111-1111-4111-8111-111111111199",
      employeeCode: expectedId,
      displayName: "Demo Bank Analyst",
      email: expectedEmail,
      department: "Responsible AI & Risk Ops",
      roleCode: "SUPER_ADMIN",
      tenantId: DEFAULT_TENANT_ID,
    });
    const token = await createPersistedSession({ payload: sessionPayload });
    const res = NextResponse.json({
      ok: true,
      employee: {
        staffId: sessionPayload.staffId,
        employeeId: expectedId,
        email: expectedEmail,
        name: "Demo Bank Analyst",
        department: "Responsible AI & Risk Ops",
        roleCode: "SUPER_ADMIN",
        permissions: ROLE_PERMISSIONS.SUPER_ADMIN,
        tenantId: DEFAULT_TENANT_ID,
      },
      correlationId,
    });
    attachBankCookie(res, token);
    return res;
  } catch (err) {
    console.error("[bank-login] unexpected error:", err);
    return apiError("Employee authentication failed.", 500, "AUTH_ERROR", correlationId);
  }
}
