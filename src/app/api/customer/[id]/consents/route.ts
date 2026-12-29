import { NextResponse } from "next/server";
import { consentUpdateSchema, privacyRequestSchema } from "@/lib/validation/schemas";
import { authorizeCustomerRequestStrict } from "@/lib/security/session";
import { getSupabaseAdmin } from "@/lib/supabase/server";
import { getCustomerBundleFromDb } from "@/services/customer/customer-data-service";
import { runCustomerIntelligencePipeline } from "@/services/intelligence/orchestrator";

export async function GET(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    const auth = await authorizeCustomerRequestStrict(req, id);
    if (!auth.allowed) return auth.response;

    const admin = getSupabaseAdmin();
    if (!admin) {
      return NextResponse.json({ error: "Database unavailable" }, { status: 503 });
    }

    const [data, { data: historyRows }] = await Promise.all([
      getCustomerBundleFromDb({ customerId: id, tenantId: auth.session.tenantId }),
      admin
        .from("consent_history")
        .select("id,customer_id,purpose,action,actor,notes,created_at")
        .eq("customer_id", id)
        .order("created_at", { ascending: false })
        .limit(50),
    ]);

    const history = (historyRows ?? []).map((r) => ({
      id: String(r.id),
      customerId: String(r.customer_id),
      purpose: String(r.purpose),
      action: String(r.action),
      actor: String(r.actor),
      notes: String(r.notes ?? ""),
      timestamp: String(r.created_at),
    }));

    return NextResponse.json({
      consents: data?.bundle.consents ?? [],
      history,
      dataSharing: [
        {
          id: "ds_internal_engine",
          customerId: id,
          recipient: "VyaktiFin Intelligence Engine (Internal)",
          purpose: "Spending insights, wellness checks, and recommendation suppression",
          date: new Date().toISOString().slice(0, 10),
          status: "Active (Consent-Gated)",
        },
      ],
    });
  } catch (err) {
    console.error("[consents GET] error:", err);
    return NextResponse.json({ error: "Failed to load privacy records" }, { status: 500 });
  }
}

export async function POST(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    const auth = await authorizeCustomerRequestStrict(req, id);
    if (!auth.allowed) return auth.response;

    const body = await req.json();
    const parsed = consentUpdateSchema.safeParse({ ...body, customerId: id });
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Invalid consent update", details: parsed.error.flatten() },
        { status: 400 }
      );
    }

    const admin = getSupabaseAdmin();
    if (!admin) {
      return NextResponse.json({ error: "Database unavailable" }, { status: 503 });
    }

    const now = new Date().toISOString();
    await admin.from("consents").upsert(
      {
        tenant_id: auth.session.tenantId,
        customer_id: id,
        purpose: parsed.data.purpose,
        status: parsed.data.status,
        granted_at: parsed.data.status === "granted" ? now : null,
        withdrawn_at: parsed.data.status === "withdrawn" ? now : null,
        updated_at: now,
      },
      { onConflict: "customer_id,purpose" }
    );

    await Promise.all([
      admin.from("consent_history").insert({
        customer_id: id,
        purpose: parsed.data.purpose,
        action: parsed.data.status,
        actor: `customer:${id.slice(0, 8)}`,
        notes: parsed.data.notes ?? `Customer ${parsed.data.status} ${parsed.data.purpose}.`,
      }),
      admin.from("audit_logs").insert({
        tenant_id: auth.session.tenantId,
        customer_id: id,
        category: "consent",
        actor: `customer:${id.slice(0, 8)}`,
        action: parsed.data.status === "granted" ? "consent_granted" : "consent_withdrawn",
        description: `Consent for ${parsed.data.purpose} set to ${parsed.data.status}.`,
        outcome: parsed.data.status === "withdrawn" ? "suppressed" : "success",
      }),
      admin.from("event_outbox").insert({
        tenant_id: auth.session.tenantId,
        event_type: parsed.data.status === "granted" ? "consent.granted" : "consent.withdrawn",
        aggregate_type: "consent",
        aggregate_id: `${id}:${parsed.data.purpose}`,
        payload: { customerId: id, purpose: parsed.data.purpose, status: parsed.data.status },
        correlation_id: `vf_cns_${Date.now()}`,
        status: "PENDING",
      }),
    ]);

    // Immediately re-evaluate persisted recommendations/alerts so withdrawal takes effect right away
    await runCustomerIntelligencePipeline({
      customerId: id,
      tenantId: auth.session.tenantId,
      correlationId: `vf_cns_${Date.now()}`,
    });

    const [data, { data: historyRows }] = await Promise.all([
      getCustomerBundleFromDb({ customerId: id, tenantId: auth.session.tenantId }),
      admin
        .from("consent_history")
        .select("id,customer_id,purpose,action,actor,notes,created_at")
        .eq("customer_id", id)
        .order("created_at", { ascending: false })
        .limit(50),
    ]);

    const history = (historyRows ?? []).map((r) => ({
      id: String(r.id),
      customerId: String(r.customer_id),
      purpose: String(r.purpose),
      action: String(r.action),
      actor: String(r.actor),
      notes: String(r.notes ?? ""),
      timestamp: String(r.created_at),
    }));

    return NextResponse.json({
      consents: data?.bundle.consents ?? [],
      history,
      bundle: data?.bundle,
    });
  } catch (err) {
    console.error("[consents POST] error:", err);
    return NextResponse.json({ error: "Failed to update consent" }, { status: 500 });
  }
}

export async function PUT(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    const auth = await authorizeCustomerRequestStrict(req, id);
    if (!auth.allowed) return auth.response;

    const body = await req.json();
    const parsed = privacyRequestSchema.safeParse({ ...body, customerId: id });
    if (!parsed.success) {
      return NextResponse.json({ error: "Invalid privacy request" }, { status: 400 });
    }

    const admin = getSupabaseAdmin();
    if (!admin) {
      return NextResponse.json({ error: "Database unavailable" }, { status: 503 });
    }

    const { data: row } = await admin
      .from("consent_history")
      .insert({
        customer_id: id,
        purpose: "transaction_analysis",
        action: parsed.data.requestType,
        actor: `customer:${id.slice(0, 8)}`,
        notes: parsed.data.details,
      })
      .select("id,customer_id,purpose,action,actor,notes,created_at")
      .single();

    await admin.from("audit_logs").insert({
      tenant_id: auth.session.tenantId,
      customer_id: id,
      category: "privacy_request",
      actor: `customer:${id.slice(0, 8)}`,
      action: parsed.data.requestType,
      description: parsed.data.details,
      outcome: "info",
    });

    return NextResponse.json({
      entry: row
        ? {
            id: String(row.id),
            customerId: String(row.customer_id),
            purpose: String(row.purpose),
            action: String(row.action),
            actor: String(row.actor),
            notes: String(row.notes ?? ""),
            timestamp: String(row.created_at),
          }
        : null,
    });
  } catch (err) {
    console.error("[consents PUT] error:", err);
    return NextResponse.json({ error: "Failed to submit privacy request" }, { status: 500 });
  }
}
