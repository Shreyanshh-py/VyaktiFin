import { NextResponse } from "next/server";
import { journeyUpdateSchema } from "@/lib/validation/schemas";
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
    const parsed = journeyUpdateSchema.safeParse({ ...body, customerId: id });
    if (!parsed.success) {
      return NextResponse.json({ error: "Invalid journey payload" }, { status: 400 });
    }

    const admin = getSupabaseAdmin();
    if (!admin) {
      return NextResponse.json({ error: "Database unavailable" }, { status: 503 });
    }

    const totalSteps =
      parsed.data.type === "onboarding" ? 6 : parsed.data.type === "kyc" ? 4 : 5;
    const step = Math.min(parsed.data.currentStep, totalSteps);
    const now = new Date().toISOString();

    let journeyId = `jrn_${parsed.data.type}`;
    if (parsed.data.type === "onboarding") {
      const { data: existing } = await admin
        .from("onboarding_journeys")
        .select("id")
        .eq("customer_id", id)
        .limit(1)
        .maybeSingle();

      if (existing) {
        await admin
          .from("onboarding_journeys")
          .update({
            current_step: step,
            total_steps: totalSteps,
            status: parsed.data.status,
            payload: parsed.data.data,
            updated_at: now,
          })
          .eq("id", String(existing.id));
        journeyId = String(existing.id);
      } else {
        const { data: created } = await admin
          .from("onboarding_journeys")
          .insert({
            tenant_id: auth.session.tenantId,
            customer_id: id,
            current_step: step,
            total_steps: totalSteps,
            status: parsed.data.status,
            payload: parsed.data.data,
          })
          .select("id")
          .single();
        if (created) journeyId = String(created.id);
      }
    } else if (parsed.data.type === "kyc") {
      const { data: existing } = await admin
        .from("kyc_sessions")
        .select("id")
        .eq("customer_id", id)
        .limit(1)
        .maybeSingle();

      if (existing) {
        await admin
          .from("kyc_sessions")
          .update({
            current_step: step,
            status: parsed.data.status,
            verification_method: String(parsed.data.data.method ?? "simulated_ekyc"),
            updated_at: now,
          })
          .eq("id", String(existing.id));
        journeyId = String(existing.id);
      } else {
        const { data: created } = await admin
          .from("kyc_sessions")
          .insert({
            tenant_id: auth.session.tenantId,
            customer_id: id,
            current_step: step,
            status: parsed.data.status,
            verification_method: String(parsed.data.data.method ?? "simulated_ekyc"),
          })
          .select("id")
          .single();
        if (created) journeyId = String(created.id);
      }
    } else {
      const { data: created } = await admin
        .from("loan_enquiries")
        .insert({
          tenant_id: auth.session.tenantId,
          customer_id: id,
          product_category: String(parsed.data.data.category ?? "personal_loan"),
          requested_amount: Number(parsed.data.data.amount ?? 100000) || null,
          tenure_months: Number(parsed.data.data.tenureMonths ?? 24) || null,
          status: parsed.data.status,
        })
        .select("id")
        .single();
      if (created) journeyId = String(created.id);
    }

    await admin.from("audit_logs").insert({
      tenant_id: auth.session.tenantId,
      customer_id: id,
      category: "journey",
      actor: `customer:${id.slice(0, 8)}`,
      action: `journey_${parsed.data.type}_${parsed.data.status}`,
      description: `${parsed.data.type} journey updated to step ${step}/${totalSteps} (${parsed.data.status}).`,
      outcome: "info",
    });

    if (parsed.data.status === "completed") {
      await admin.from("event_outbox").insert({
        tenant_id: auth.session.tenantId,
        event_type: "journey.completed",
        aggregate_type: "journey",
        aggregate_id: journeyId,
        payload: { customerId: id, type: parsed.data.type },
        correlation_id: `vf_jrn_${Date.now()}`,
        status: "PENDING",
      });
    }

    return NextResponse.json({
      journey: {
        id: journeyId,
        customerId: id,
        type: parsed.data.type,
        currentStep: step,
        totalSteps,
        status: parsed.data.status,
        data: parsed.data.data,
        startedAt: now,
        updatedAt: now,
      },
    });
  } catch (err) {
    console.error("[journeys POST] error:", err);
    return NextResponse.json({ error: "Failed to save journey progress" }, { status: 500 });
  }
}
