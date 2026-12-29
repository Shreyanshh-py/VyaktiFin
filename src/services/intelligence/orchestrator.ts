import { getSupabaseAdmin } from "@/lib/supabase/server";
import { DEFAULT_TENANT_ID } from "@/lib/security/permissions";
import { PRODUCT_CATALOG } from "@/data/product-catalog";
import { recalculateCustomerFeatureSnapshots, mapDbTransactionRow } from "@/services/features/snapshot-service";
import { segmentCustomer } from "./customer-segmentation";
import { assessFinancialStress, STRESS_MODEL_VERSION } from "./financial-stress-engine";
import { generateRecommendations, RECOMMENDATION_MODEL_VERSION } from "./recommendation-engine";
import { detectFraudAnomalies, FRAUD_MODEL_VERSION } from "./fraud-detection-engine";
import { canAssessWellness, canRunFraudAnalysis } from "./consent-and-suppression-engine";
import type {
  ConsentPurpose,
  ConsentRecord,
  CustomerPreferences,
  CustomerProfile,
  DemoScenarioId,
  SupportedLocale,
} from "@/types/domain";

const POLICY_VERSION = "vyaktifin-policy-v1.0.0";

const CONSENT_TITLES: Record<ConsentPurpose, { title: string; description: string; cats: string[] }> = {
  transaction_analysis: {
    title: "Transaction Analysis",
    description: "Analyse categorised transaction history to show spending patterns, cash-flow trends, and savings rates.",
    cats: ["Transaction amounts", "Categories", "Timestamps", "Merchant labels"],
  },
  personalised_recommendations: {
    title: "Personalised Recommendations",
    description: "Match illustrative banking products and educational guides to your financial goals and affordability.",
    cats: ["Derived financial features", "Explicit goals", "Product preferences"],
  },
  financial_wellness: {
    title: "Financial Wellness Insights",
    description: "Generate supportive early alerts when expenses spike, savings decline, or EMI commitments rise.",
    cats: ["Expense growth", "Savings trend", "EMI-to-income ratio", "Balance buffer"],
  },
  assistant_context: {
    title: "Conversational Assistant Context",
    description: "Allow VyaktiFin Assistant to answer questions using your current balance, EMIs, and spending summaries.",
    cats: ["Account balance summary", "Monthly totals", "Upcoming EMI schedule"],
  },
  fraud_analysis: {
    title: "Fraud & Security Analysis",
    description: "Monitor transactions for unusual amounts, unfamiliar merchants, and atypical timing to surface Suraksha alerts.",
    cats: ["Transaction amounts", "Merchant novelty", "Time of day", "Device tag"],
  },
  communication_preferences: {
    title: "Optional Communication Preferences",
    description: "Receive helpful monthly summaries and educational nudges in your preferred Indian language.",
    cats: ["Preferred language", "Notification frequency"],
  },
};

export function mapDbConsents(
  customerId: string,
  rows: Record<string, unknown>[]
): ConsentRecord[] {
  const byPurpose = new Map<string, Record<string, unknown>>();
  for (const r of rows) {
    byPurpose.set(String(r.purpose), r);
  }
  const purposes = Object.keys(CONSENT_TITLES) as ConsentPurpose[];
  return purposes.map((purpose) => {
    const row = byPurpose.get(purpose);
    const meta = CONSENT_TITLES[purpose];
    return {
      id: row ? String(row.id) : `cns_${customerId}_${purpose}`,
      customerId,
      purpose,
      title: meta.title,
      description: meta.description,
      dataCategories: meta.cats,
      status: (row?.status === "withdrawn" ? "withdrawn" : "granted"),
      grantedAt: row?.granted_at ? String(row.granted_at) : null,
      withdrawnAt: row?.withdrawn_at ? String(row.withdrawn_at) : null,
      updatedAt: row?.updated_at ? String(row.updated_at) : new Date().toISOString(),
    };
  });
}

/**
 * Coordinates all deterministic intelligence engines for a persisted customer in PostgreSQL:
 * - Persists rolling feature snapshots (7d/30d/90d/180d)
 * - Upserts customer segments
 * - Evaluates Financial Stress (with dedupe_key so unchanged conditions don't spam alerts)
 * - Evaluates Suraksha Fraud anomalies (with dedupe_key per transactionId)
 * - Evaluates Hybrid Recommendations with full lifecycle & policy version
 * - Writes immutable `decision_records`
 * - Emits domain outbox events & customer notifications
 */
export async function runCustomerIntelligencePipeline(params: {
  customerId: string;
  tenantId?: string;
  correlationId: string;
}): Promise<{
  ok: boolean;
  snapshotId: string | null;
  segmentsCount: number;
  stressLevel: string;
  fraudAlertsCount: number;
  activeRecsCount: number;
  suppressedRecsCount: number;
}> {
  const admin = getSupabaseAdmin();
  const tenantId = params.tenantId ?? DEFAULT_TENANT_ID;
  if (!admin) {
    return {
      ok: false,
      snapshotId: null,
      segmentsCount: 0,
      stressLevel: "normal",
      fraudAlertsCount: 0,
      activeRecsCount: 0,
      suppressedRecsCount: 0,
    };
  }

  const [{ data: profRow }, { data: prefRow }, { data: consentRows }, { data: txRows }] =
    await Promise.all([
      admin
        .from("customer_profiles")
        .select("*")
        .eq("id", params.customerId)
        .eq("tenant_id", tenantId)
        .maybeSingle(),
      admin
        .from("customer_preferences")
        .select("*")
        .eq("customer_id", params.customerId)
        .maybeSingle(),
      admin
        .from("consents")
        .select("*")
        .eq("customer_id", params.customerId),
      admin
        .from("transactions")
        .select("id,customer_id,account_id,amount,type,category,merchant,description,occurred_at,is_recurring,is_new_merchant,device_tag,location_city,status,source,is_own_account_transfer,is_refund,source_transaction_id,created_at")
        .eq("customer_id", params.customerId)
        .eq("tenant_id", tenantId)
        .order("occurred_at", { ascending: false }),
    ]);

  if (!profRow) {
    return {
      ok: false,
      snapshotId: null,
      segmentsCount: 0,
      stressLevel: "normal",
      fraudAlertsCount: 0,
      activeRecsCount: 0,
      suppressedRecsCount: 0,
    };
  }

  const { snapshotId, featuresByWindow } = await recalculateCustomerFeatureSnapshots({
    customerId: params.customerId,
    tenantId,
  });
  const features = featuresByWindow[180] ?? featuresByWindow[30];
  if (!features) {
    return {
      ok: false,
      snapshotId,
      segmentsCount: 0,
      stressLevel: "normal",
      fraudAlertsCount: 0,
      activeRecsCount: 0,
      suppressedRecsCount: 0,
    };
  }

  const fullName = String(profRow.full_name ?? "Customer");
  const profile: CustomerProfile = {
    id: String(profRow.id),
    userId: String(profRow.user_id),
    fullName,
    displayFirstName: fullName.split(" ")[0] ?? fullName,
    age: Number(profRow.age ?? 30),
    occupation: String(profRow.occupation ?? "Professional"),
    employmentType: String(profRow.employment_type ?? "salaried") as CustomerProfile["employmentType"],
    city: String(profRow.city ?? "Mumbai"),
    tier: String(profRow.tier ?? "Tier 1") as CustomerProfile["tier"],
    preferredLocale: String(profRow.preferred_locale ?? "en") as SupportedLocale,
    scenarioId: String(profRow.scenario_id ?? "healthy_savings") as DemoScenarioId,
    scenarioTitle: "Personal Account",
    scenarioSummary: "Persisted banking profile.",
    accountNumberMasked: String(profRow.account_number_masked ?? "XXXX XXXX 0000"),
    memberSince: String(profRow.created_at ?? new Date().toISOString()).slice(0, 10),
    goals: Array.isArray(profRow.goals) ? (profRow.goals as CustomerProfile["goals"]) : [],
    monthlyEmiCommitment: Number(profRow.monthly_emi_commitment ?? 0),
    upcomingEmiDate: "5th of every month",
    avatarInitials: fullName
      .split(" ")
      .map((s) => s[0] ?? "")
      .join("")
      .slice(0, 2)
      .toUpperCase(),
    personaBadge: "Account Holder",
    createdAt: String(profRow.created_at ?? new Date().toISOString()),
    updatedAt: String(profRow.updated_at ?? new Date().toISOString()),
  };

  const preferences: CustomerPreferences = {
    id: prefRow ? String(prefRow.id) : `pref_${profile.id}`,
    customerId: profile.id,
    preferredLocale: (prefRow?.preferred_locale ?? profile.preferredLocale) as SupportedLocale,
    riskComfort: (prefRow?.risk_comfort ?? "conservative") as CustomerPreferences["riskComfort"],
    interestedCategories: Array.isArray(prefRow?.interested_categories)
      ? (prefRow.interested_categories as CustomerPreferences["interestedCategories"])
      : ["savings_account", "recurring_deposit"],
    excludedCategories: Array.isArray(prefRow?.excluded_categories)
      ? (prefRow.excluded_categories as CustomerPreferences["excludedCategories"])
      : [],
    communicationFrequency: (prefRow?.communication_frequency ?? "monthly") as CustomerPreferences["communicationFrequency"],
    maxActiveRecommendations: Number(prefRow?.max_active_recommendations ?? 3),
    darkMode: Boolean(prefRow?.dark_mode),
    updatedAt: String(prefRow?.updated_at ?? new Date().toISOString()),
  };

  const consents = mapDbConsents(profile.id, (consentRows ?? []) as Record<string, unknown>[]);
  const activeTxns = (txRows ?? [])
    .map((r) => mapDbTransactionRow(r as Record<string, unknown>))
    .filter((t) => t.status !== "REVERSED");

  // 1. Segmentation
  const segments = segmentCustomer(profile, features);
  await admin.from("customer_segments").delete().eq("customer_id", profile.id);
  if (segments.length > 0) {
    await admin.from("customer_segments").insert(
      segments.map((s) => ({
        customer_id: profile.id,
        segment_code: s.code,
        confidence: s.confidence,
        reasons: s.reasons,
      }))
    );
  }

  // 2. Financial Stress Assessment (with dedupe key so unchanged state doesn't create duplicate alerts)
  const stressAlert = assessFinancialStress({ features });
  const stressDedupeKey = `stress:${stressAlert.level}:${stressAlert.indicators
    .filter((i) => i.triggered)
    .map((i) => i.code)
    .sort()
    .join(",")}`;

  const { data: existingStress } = await admin
    .from("stress_alerts")
    .select("id,review_status")
    .eq("customer_id", profile.id)
    .eq("dedupe_key", stressDedupeKey)
    .maybeSingle();

  if (canAssessWellness(consents) && !existingStress) {
    const { data: createdStress } = await admin
      .from("stress_alerts")
      .insert({
        tenant_id: tenantId,
        customer_id: profile.id,
        level: stressAlert.level,
        composite_score: stressAlert.compositeScore,
        indicators: stressAlert.indicators,
        review_status: "new",
        explanation: stressAlert.explanation,
        dedupe_key: stressDedupeKey,
      })
      .select("id")
      .single();

    await admin.from("decision_records").insert({
      tenant_id: tenantId,
      customer_id: profile.id,
      decision_type: "stress",
      engine_version: STRESS_MODEL_VERSION,
      policy_version: POLICY_VERSION,
      feature_snapshot_id: snapshotId,
      entity_ref: createdStress ? String(createdStress.id) : `stress_${profile.id}`,
      outcome: stressAlert.level,
      customer_summary: stressAlert.summary,
      technical_summary: stressAlert.explanation.bankTechnicalSummary,
      evidence: stressAlert.explanation.triggeringFeatures,
      rules_applied: stressAlert.explanation.rulesApplied,
      score_breakdown: stressAlert.explanation.scoreBreakdown,
      suppression_reasons: [],
      correlation_id: params.correlationId,
    });

    if (stressAlert.level === "elevated" || stressAlert.level === "watch") {
      await admin.from("notifications").insert({
        tenant_id: tenantId,
        customer_id: profile.id,
        category: "wellness",
        severity: stressAlert.level === "elevated" ? "warning" : "info",
        title:
          stressAlert.level === "elevated"
            ? "Financial wellness check-in"
            : "Spending rhythm update",
        body: stressAlert.summary,
        href: "/customer/wellness",
      });

      await admin.from("event_outbox").insert({
        tenant_id: tenantId,
        event_type: "stress.alert.created",
        aggregate_type: "stress_alert",
        aggregate_id: createdStress ? String(createdStress.id) : profile.id,
        payload: { customerId: profile.id, level: stressAlert.level, score: stressAlert.compositeScore },
        correlation_id: params.correlationId,
        status: "PENDING",
      });
    }
  }

  // 3. Suraksha Fraud Detection (dedupe per transactionId)
  const detectedAnomalies = canRunFraudAnalysis(consents)
    ? detectFraudAnomalies(activeTxns)
    : [];

  let newFraudCount = 0;
  for (const alert of detectedAnomalies) {
    const fDedupe = `fraud:${alert.transactionId}`;
    const { data: existingFraud } = await admin
      .from("fraud_alerts")
      .select("id")
      .eq("customer_id", profile.id)
      .eq("dedupe_key", fDedupe)
      .maybeSingle();

    if (!existingFraud) {
      const { data: createdFraud } = await admin
        .from("fraud_alerts")
        .insert({
          tenant_id: tenantId,
          customer_id: profile.id,
          transaction_id: alert.transactionId,
          anomaly_score: alert.anomalyScore,
          severity: alert.severity,
          status: alert.status,
          triggered_signals: alert.triggeredSignals,
          explanation: alert.explanation,
          dedupe_key: fDedupe,
        })
        .select("id")
        .single();

      newFraudCount += 1;

      await admin.from("decision_records").insert({
        tenant_id: tenantId,
        customer_id: profile.id,
        decision_type: "fraud",
        engine_version: FRAUD_MODEL_VERSION,
        policy_version: POLICY_VERSION,
        feature_snapshot_id: snapshotId,
        entity_ref: createdFraud ? String(createdFraud.id) : alert.transactionId,
        outcome: `${alert.severity}:${alert.anomalyScore}`,
        customer_summary: alert.customerExplanation,
        technical_summary: alert.explanation.bankTechnicalSummary,
        evidence: alert.explanation.triggeringFeatures,
        rules_applied: alert.explanation.rulesApplied,
        score_breakdown: alert.explanation.scoreBreakdown,
        suppression_reasons: [],
        correlation_id: params.correlationId,
      });

      await admin.from("notifications").insert({
        tenant_id: tenantId,
        customer_id: profile.id,
        category: "security",
        severity: alert.severity === "high" ? "critical" : "warning",
        title: "Suraksha: Verify unusual payment",
        body: `₹${alert.amount.toLocaleString("en-IN")} at ${alert.merchant} differed from your usual activity.`,
        href: "/customer/security",
      });

      await admin.from("event_outbox").insert({
        tenant_id: tenantId,
        event_type: "fraud.anomaly.detected",
        aggregate_type: "fraud_alert",
        aggregate_id: createdFraud ? String(createdFraud.id) : alert.transactionId,
        payload: {
          customerId: profile.id,
          transactionId: alert.transactionId,
          anomalyScore: alert.anomalyScore,
          severity: alert.severity,
        },
        correlation_id: params.correlationId,
        status: "PENDING",
      });
    }
  }

  // 4. Hybrid Recommendation Engine (preserving customer saved/dismissed/explored states)
  const { data: existingRecs } = await admin
    .from("recommendations")
    .select("id,product_id,status,updated_at")
    .eq("customer_id", profile.id);

  const overrides: Record<string, { status: "active" | "saved" | "dismissed" | "explored" | "suppressed"; updatedAt: string }> = {};
  for (const r of existingRecs ?? []) {
    if (r.status === "saved" || r.status === "dismissed" || r.status === "explored") {
      overrides[`rec_${profile.id}_${String(r.product_id)}`] = {
        status: r.status as "saved" | "dismissed" | "explored",
        updatedAt: String(r.updated_at),
      };
    }
  }

  const recResult = generateRecommendations({
    profile,
    preferences,
    features,
    segments,
    consents,
    stressAlert,
    catalog: PRODUCT_CATALOG,
    overrides,
  });

  // Refresh persisted recommendations while preserving lifecycle transitions
  const allEvaluated = [...recResult.active, ...recResult.suppressed];
  const expiresAt = new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString();

  await admin.from("recommendations").delete().eq("customer_id", profile.id);
  for (const rec of allEvaluated) {
    const lifecycle =
      rec.status === "suppressed"
        ? "SUPPRESSED"
        : rec.status === "saved"
        ? "SAVED"
        : rec.status === "dismissed"
        ? "DISMISSED"
        : rec.status === "explored"
        ? "EXPLORED"
        : "ELIGIBLE";

    const { data: insertedRec } = await admin
      .from("recommendations")
      .insert({
        tenant_id: tenantId,
        customer_id: profile.id,
        product_id: rec.productId,
        relevance_score: rec.relevanceScore,
        reason_code: rec.reasonCode,
        status: rec.status,
        lifecycle_status: lifecycle,
        engine_version: RECOMMENDATION_MODEL_VERSION,
        policy_version: POLICY_VERSION,
        expires_at: expiresAt,
        explanation: rec.explanation,
      })
      .select("id")
      .single();

    if (insertedRec) {
      await admin.from("recommendation_reasons").insert({
        recommendation_id: insertedRec.id,
        reason_code: rec.reasonCode,
        detail: rec.shortExplanation,
        contribution: rec.relevanceScore,
      });

      await admin.from("decision_records").insert({
        tenant_id: tenantId,
        customer_id: profile.id,
        decision_type: "recommendation",
        engine_version: RECOMMENDATION_MODEL_VERSION,
        policy_version: POLICY_VERSION,
        feature_snapshot_id: snapshotId,
        entity_ref: String(insertedRec.id),
        outcome: rec.reasonCode,
        customer_summary: rec.shortExplanation,
        technical_summary: rec.explanation.bankTechnicalSummary,
        evidence: rec.explanation.triggeringFeatures,
        rules_applied: rec.explanation.rulesApplied,
        score_breakdown: rec.componentScores,
        suppression_reasons: rec.explanation.suppressionReasons,
        correlation_id: params.correlationId,
      });
    }
  }

  return {
    ok: true,
    snapshotId,
    segmentsCount: segments.length,
    stressLevel: stressAlert.level,
    fraudAlertsCount: newFraudCount + detectedAnomalies.length,
    activeRecsCount: recResult.active.length,
    suppressedRecsCount: recResult.suppressed.length,
  };
}
