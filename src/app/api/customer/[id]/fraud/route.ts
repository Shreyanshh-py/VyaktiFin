import crypto from "node:crypto";
import { NextResponse } from "next/server";
import { fraudResponseSchema } from "@/lib/validation/schemas";
import { checkRateLimit } from "@/lib/security/rate-limit";
import { authorizeCustomerRequestStrict } from "@/lib/security/session";
import { getSupabaseAdmin } from "@/lib/supabase/server";
import { getCustomerBundleFromDb } from "@/services/customer/customer-data-service";
import { ingestTransactionsBatch } from "@/services/transactions/ingestion";
import { runCustomerIntelligencePipeline } from "@/services/intelligence/orchestrator";

export async function POST(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    const auth = await authorizeCustomerRequestStrict(req, id);
    if (!auth.allowed) return auth.response;

    const rl = checkRateLimit(`fraud:${id}`, 30, 60_000);
    if (!rl.allowed) {
      return NextResponse.json(
        { error: "Rate limit exceeded. Please try again shortly." },
        { status: 429 }
      );
    }

    const body = await req.json();
    const parsed = fraudResponseSchema.safeParse({ ...body, customerId: id });
    if (!parsed.success) {
      return NextResponse.json({ error: "Invalid fraud verification action" }, { status: 400 });
    }

    const admin = getSupabaseAdmin();
    if (!admin) {
      return NextResponse.json({ error: "Database unavailable" }, { status: 503 });
    }

    const now = new Date().toISOString();
    const isUuid = /^[0-9a-f-]{36}$/i.test(parsed.data.alertId);
    let alertId = parsed.data.alertId;
    let fraudCase = null;
    let supportRequest = null;

    // Ensure alert row exists in Postgres before attaching a fraud case
    if (isUuid) {
      const nextStatus =
        parsed.data.action === "recognised"
          ? "recognised"
          : parsed.data.action === "not_recognised"
          ? "under_investigation"
          : "customer_confirmation_pending";

      await admin
        .from("fraud_alerts")
        .update({ status: nextStatus, updated_at: now })
        .eq("id", alertId)
        .eq("customer_id", id);
    } else {
      // Find first alert for customer if client passed synthetic computed ID
      const { data: firstAlert } = await admin
        .from("fraud_alerts")
        .select("id")
        .eq("customer_id", id)
        .order("created_at", { ascending: false })
        .limit(1)
        .maybeSingle();
      if (firstAlert) {
        alertId = String(firstAlert.id);
        await admin
          .from("fraud_alerts")
          .update({
            status: parsed.data.action === "recognised" ? "recognised" : "under_investigation",
            updated_at: now,
          })
          .eq("id", alertId);
      }
    }

    if (parsed.data.action === "not_recognised" && /^[0-9a-f-]{36}$/i.test(alertId)) {
      const { data: insertedCase } = await admin
        .from("fraud_cases")
        .insert({
          tenant_id: auth.session.tenantId,
          alert_id: alertId,
          customer_id: id,
          status: "open",
          customer_feedback: parsed.data.feedback ?? "Customer reported transaction as unrecognised.",
        })
        .select("id,alert_id,customer_id,status,customer_feedback,created_at,updated_at")
        .single();

      if (insertedCase) {
        fraudCase = {
          id: String(insertedCase.id),
          alertId: String(insertedCase.alert_id),
          customerId: String(insertedCase.customer_id),
          status: String(insertedCase.status),
          customerFeedback: String(insertedCase.customer_feedback ?? ""),
          createdAt: String(insertedCase.created_at),
          updatedAt: String(insertedCase.updated_at),
        };
      }
    }

    if (parsed.data.action === "contact_support") {
      const { data: sr } = await admin
        .from("support_requests")
        .insert({
          tenant_id: auth.session.tenantId,
          customer_id: id,
          topic: "fraud",
          subject: "Security verification support request",
          message: parsed.data.feedback ?? "Customer requested help reviewing an unusual transaction.",
          status: "open",
        })
        .select("id,customer_id,topic,subject,message,status,created_at")
        .single();
      if (sr) {
        supportRequest = {
          id: String(sr.id),
          customerId: String(sr.customer_id),
          topic: String(sr.topic),
          subject: String(sr.subject),
          message: String(sr.message),
          status: String(sr.status),
          createdAt: String(sr.created_at),
        };
      }
    }

    await admin.from("audit_logs").insert({
      tenant_id: auth.session.tenantId,
      customer_id: id,
      category: "fraud",
      actor: `customer:${id.slice(0, 8)}`,
      action: `fraud_verification_${parsed.data.action}`,
      description: `Customer responded "${parsed.data.action}" on security alert ${alertId.slice(0, 8)}.`,
      outcome: parsed.data.action === "not_recognised" ? "flagged" : "success",
    });

    const data = await getCustomerBundleFromDb({ customerId: id, tenantId: auth.session.tenantId });
    return NextResponse.json({
      fraudCase,
      supportRequest,
      fraudAlerts: data?.bundle.fraudAlerts ?? [],
      fraudCases: data?.bundle.fraudCases ?? [],
    });
  } catch (err) {
    console.error("[fraud POST] error:", err);
    return NextResponse.json({ error: "Failed to record verification" }, { status: 500 });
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

    const admin = getSupabaseAdmin();
    if (!admin) {
      return NextResponse.json({ error: "Database unavailable" }, { status: 503 });
    }

    const { data: acc } = await admin
      .from("accounts")
      .select("id")
      .eq("customer_id", id)
      .eq("tenant_id", auth.session.tenantId)
      .limit(1)
      .maybeSingle();

    if (!acc) {
      return NextResponse.json({ error: "Account not found" }, { status: 404 });
    }

    const dNow = new Date();
    const correlationId = `vf_susp_${crypto.randomUUID().slice(0, 8)}`;
    await ingestTransactionsBatch({
      transactions: [
        {
          tenantId: auth.session.tenantId,
          customerId: id,
          accountId: String(acc.id),
          sourceTransactionId: `susp_${crypto.randomUUID().slice(0, 8)}`,
          amount: 46500,
          currency: "INR",
          direction: "DEBIT",
          category: "shopping",
          merchantName: "ElectroLux Overseas Direct",
          description: "Late-night unfamiliar high-value purchase",
          transactionTimestamp: new Date(
            Date.UTC(dNow.getUTCFullYear(), dNow.getUTCMonth(), dNow.getUTCDate(), 20, 45, 0)
          ).toISOString(),
          status: "POSTED",
          source: "DEMO",
          isNewMerchant: true,
          deviceTag: "new_device",
          locationCity: "Remote",
        },
      ],
      source: "DEMO",
      tenantId: auth.session.tenantId,
      correlationId,
      actor: `customer:${id.slice(0, 8)}`,
    });

    await runCustomerIntelligencePipeline({
      customerId: id,
      tenantId: auth.session.tenantId,
      correlationId,
    });

    const data = await getCustomerBundleFromDb({ customerId: id, tenantId: auth.session.tenantId });
    return NextResponse.json({
      transaction: data?.transactions[0] ?? null,
      fraudAlerts: data?.bundle.fraudAlerts ?? [],
    });
  } catch (err) {
    console.error("[fraud PUT] error:", err);
    return NextResponse.json({ error: "Failed to simulate suspicious transaction" }, { status: 500 });
  }
}
