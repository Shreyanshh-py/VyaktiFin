import { NextResponse } from "next/server";
import { supportRequestSchema } from "@/lib/validation/schemas";
import { authorizeCustomerRequestStrict } from "@/lib/security/session";
import { getSupabaseAdmin } from "@/lib/supabase/server";

export async function POST(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    const auth = await authorizeCustomerRequestStrict(req, id);
    if (!auth.allowed) return auth.response;

    const body = await req.json();
    const parsed = supportRequestSchema.safeParse({ ...body, customerId: id });
    if (!parsed.success) {
      return NextResponse.json({ error: "Invalid support request" }, { status: 400 });
    }

    const admin = getSupabaseAdmin();
    if (!admin) {
      return NextResponse.json({ error: "Database unavailable" }, { status: 503 });
    }

    const { data: row, error } = await admin
      .from("support_requests")
      .insert({
        tenant_id: auth.session.tenantId,
        customer_id: id,
        topic: parsed.data.topic,
        subject: parsed.data.subject,
        message: parsed.data.message,
        status: "open",
      })
      .select("id,customer_id,topic,subject,message,status,created_at")
      .single();

    if (error || !row) {
      return NextResponse.json({ error: error?.message ?? "Insert failed" }, { status: 500 });
    }

    await admin.from("audit_logs").insert({
      tenant_id: auth.session.tenantId,
      customer_id: id,
      category: "system",
      actor: `customer:${id.slice(0, 8)}`,
      action: "support_request_created",
      description: `Support ticket opened: ${parsed.data.subject} (${parsed.data.topic}).`,
      outcome: "info",
    });

    return NextResponse.json({
      supportRequest: {
        id: String(row.id),
        customerId: String(row.customer_id),
        topic: String(row.topic),
        subject: String(row.subject),
        message: String(row.message),
        status: String(row.status),
        createdAt: String(row.created_at),
      },
    });
  } catch (err) {
    console.error("[support POST] error:", err);
    return NextResponse.json({ error: "Failed to create support request" }, { status: 500 });
  }
}
