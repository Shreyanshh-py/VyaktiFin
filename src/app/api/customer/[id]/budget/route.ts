import { NextResponse } from "next/server";
import { budgetTargetSchema } from "@/lib/validation/schemas";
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
    const parsed = budgetTargetSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "Budget allocations must total 100%." }, { status: 400 });
    }

    const admin = getSupabaseAdmin();
    if (!admin) {
      return NextResponse.json({ error: "Database unavailable" }, { status: 503 });
    }

    const now = new Date().toISOString();
    const budgetTarget = { ...parsed.data, updatedAt: now };

    await admin
      .from("customer_preferences")
      .upsert(
        { customer_id: id, updated_at: now },
        { onConflict: "customer_id", ignoreDuplicates: false }
      );

    await admin.from("audit_logs").insert({
      tenant_id: auth.session.tenantId,
      customer_id: id,
      category: "system",
      actor: `customer:${id.slice(0, 8)}`,
      action: "budget_target_updated",
      description: `Updated budget split: ${parsed.data.essentialsPct}% essentials, ${parsed.data.savingsPct}% savings, ${parsed.data.flexiblePct}% flexible.`,
      outcome: "success",
      metadata: parsed.data,
    });

    return NextResponse.json({
      preferences: {
        customerId: id,
        budgetTarget,
        updatedAt: now,
      },
    });
  } catch (err) {
    console.error("[budget POST] error:", err);
    return NextResponse.json({ error: "Failed to save budget plan" }, { status: 500 });
  }
}
