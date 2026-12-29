import crypto from "node:crypto";
import { NextResponse } from "next/server";
import { goalCreateSchema, goalDeleteSchema } from "@/lib/validation/schemas";
import { authorizeCustomerRequestStrict } from "@/lib/security/session";
import { getSupabaseAdmin } from "@/lib/supabase/server";
import { getCustomerBundleFromDb } from "@/services/customer/customer-data-service";

export async function POST(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    const auth = await authorizeCustomerRequestStrict(req, id);
    if (!auth.allowed) return auth.response;

    const body = await req.json();
    const parsed = goalCreateSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Invalid goal payload", details: parsed.error.flatten() },
        { status: 400 }
      );
    }

    const admin = getSupabaseAdmin();
    if (!admin) {
      return NextResponse.json({ error: "Database unavailable" }, { status: 503 });
    }

    const { data: prof } = await admin
      .from("customer_profiles")
      .select("goals,full_name")
      .eq("id", id)
      .eq("tenant_id", auth.session.tenantId)
      .maybeSingle();

    if (!prof) {
      return NextResponse.json({ error: "Customer not found" }, { status: 404 });
    }

    const currentGoals = Array.isArray(prof.goals) ? [...(prof.goals as Record<string, unknown>[])] : [];
    const newGoal = {
      id: `goal_${crypto.randomUUID().slice(0, 8)}`,
      ...parsed.data,
    };
    currentGoals.push(newGoal);

    await admin
      .from("customer_profiles")
      .update({ goals: currentGoals, updated_at: new Date().toISOString() })
      .eq("id", id);

    await admin.from("audit_logs").insert({
      tenant_id: auth.session.tenantId,
      customer_id: id,
      category: "system",
      actor: String(prof.full_name ?? id),
      action: "goal_created",
      description: `Created savings goal "${parsed.data.title}" (target ₹${parsed.data.targetAmount.toLocaleString("en-IN")}).`,
      outcome: "success",
    });

    const data = await getCustomerBundleFromDb({ customerId: id, tenantId: auth.session.tenantId });
    return NextResponse.json({ profile: data?.bundle.profile, bundle: data?.bundle });
  } catch (err) {
    console.error("[goals POST] error:", err);
    return NextResponse.json({ error: "Failed to create savings goal" }, { status: 500 });
  }
}

export async function DELETE(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    const auth = await authorizeCustomerRequestStrict(req, id);
    if (!auth.allowed) return auth.response;

    const body = await req.json();
    const parsed = goalDeleteSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "Invalid goal delete payload" }, { status: 400 });
    }

    const admin = getSupabaseAdmin();
    if (!admin) {
      return NextResponse.json({ error: "Database unavailable" }, { status: 503 });
    }

    const { data: prof } = await admin
      .from("customer_profiles")
      .select("goals,full_name")
      .eq("id", id)
      .eq("tenant_id", auth.session.tenantId)
      .maybeSingle();

    if (!prof) {
      return NextResponse.json({ error: "Customer not found" }, { status: 404 });
    }

    const nextGoals = (Array.isArray(prof.goals) ? (prof.goals as { id?: string }[]) : []).filter(
      (g) => g.id !== parsed.data.goalId
    );

    await admin
      .from("customer_profiles")
      .update({ goals: nextGoals, updated_at: new Date().toISOString() })
      .eq("id", id);

    await admin.from("audit_logs").insert({
      tenant_id: auth.session.tenantId,
      customer_id: id,
      category: "system",
      actor: String(prof.full_name ?? id),
      action: "goal_deleted",
      description: `Removed savings goal ${parsed.data.goalId}.`,
      outcome: "info",
    });

    const data = await getCustomerBundleFromDb({ customerId: id, tenantId: auth.session.tenantId });
    return NextResponse.json({ profile: data?.bundle.profile });
  } catch (err) {
    console.error("[goals DELETE] error:", err);
    return NextResponse.json({ error: "Failed to delete savings goal" }, { status: 500 });
  }
}
