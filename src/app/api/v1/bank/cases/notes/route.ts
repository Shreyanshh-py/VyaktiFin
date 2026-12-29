import { NextResponse } from "next/server";
import { z } from "zod";
import { authorizeBankRequestStrict } from "@/lib/security/session";
import { apiError, getCorrelationId } from "@/lib/security/http";
import { getSupabaseAdmin } from "@/lib/supabase/server";

const noteSchema = z.object({
  caseType: z.enum(["wellness", "fraud"]),
  caseId: z.string().uuid(),
  customerId: z.string().uuid(),
  note: z.string().trim().min(3).max(1500),
});

/**
 * Adds an internal bank-only reviewer/investigation note.
 * Strictly NEVER exposed in any consumer API response.
 * Requires `wellness:review` for wellness cases, or `fraud:manage` for fraud cases.
 */
export async function POST(req: Request) {
  const correlationId = getCorrelationId(req);
  try {
    const body = await req.json();
    const parsed = noteSchema.safeParse(body);
    if (!parsed.success) {
      return apiError(
        parsed.error.issues[0]?.message ?? "Invalid note payload.",
        400,
        "INVALID_NOTE",
        correlationId
      );
    }

    const requiredPermission =
      parsed.data.caseType === "fraud" ? "fraud:manage" : "wellness:review";
    const auth = await authorizeBankRequestStrict(req, requiredPermission);
    if (!auth.allowed) return auth.response;

    const admin = getSupabaseAdmin();
    if (!admin) {
      return apiError("Database unavailable.", 503, "DB_UNAVAILABLE", correlationId);
    }

    const { data: inserted, error } = await admin
      .from("review_notes")
      .insert({
        tenant_id: auth.session.tenantId,
        case_type: parsed.data.caseType,
        case_id: parsed.data.caseId,
        customer_id: parsed.data.customerId,
        author_staff_id: auth.session.staffId,
        author_name: `${auth.session.displayName} (${auth.session.employeeCode})`,
        note: parsed.data.note,
      })
      .select("*")
      .single();

    if (error) {
      return apiError(error.message, 500, "NOTE_INSERT_FAILED", correlationId);
    }

    await admin.from("audit_logs").insert({
      tenant_id: auth.session.tenantId,
      customer_id: parsed.data.customerId,
      category: parsed.data.caseType === "fraud" ? "fraud" : "stress",
      actor: auth.session.employeeCode,
      action: `${parsed.data.caseType}_internal_note_added`,
      description: `Internal reviewer note recorded on ${parsed.data.caseType} case ${parsed.data.caseId.slice(0, 8)}.`,
      outcome: "info",
      correlation_id: correlationId,
    });

    const res = NextResponse.json({ ok: true, note: inserted, correlationId }, { status: 201 });
    res.headers.set("x-correlation-id", correlationId);
    return res;
  } catch (err) {
    console.error("[v1/bank/cases/notes POST] error:", err);
    return apiError("Failed to record internal note.", 500, "NOTE_ERROR", correlationId);
  }
}
