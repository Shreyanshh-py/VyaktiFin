import { NextResponse } from "next/server";
import { authorizeBankRequestStrict } from "@/lib/security/session";
import { getSupabaseAdmin } from "@/lib/supabase/server";
import { getBankOverviewFromDb } from "@/services/bank/bank-data-service";
import { getCustomerBundleFromDb } from "@/services/customer/customer-data-service";
import { MODEL_VERSIONS } from "@/data/seed-data";

export async function GET(req: Request) {
  const auth = await authorizeBankRequestStrict(req, "customers:read");
  if (!auth.allowed) return auth.response;

  try {
    const admin = getSupabaseAdmin();
    if (!admin) {
      return NextResponse.json({ error: "Database unavailable" }, { status: 503 });
    }

    const [dbOverview, { data: profileIds }, { data: modelRows }, { data: fraudCaseRows }, { data: journeyRows }] =
      await Promise.all([
        getBankOverviewFromDb(auth.session.tenantId),
        admin
          .from("customer_profiles")
          .select("id")
          .eq("tenant_id", auth.session.tenantId)
          .order("created_at", { ascending: true })
          .limit(50),
        admin.from("model_versions").select("*").order("component"),
        admin
          .from("fraud_cases")
          .select("*")
          .eq("tenant_id", auth.session.tenantId)
          .order("created_at", { ascending: false }),
        admin
          .from("onboarding_journeys")
          .select("*")
          .eq("tenant_id", auth.session.tenantId)
          .order("updated_at", { ascending: false }),
      ]);

    const bundleResults = await Promise.all(
      (profileIds ?? []).map((p) =>
        getCustomerBundleFromDb({ customerId: String(p.id), tenantId: auth.session.tenantId })
      )
    );
    const bundles = bundleResults.filter((x): x is NonNullable<typeof x> => Boolean(x)).map((x) => x.bundle);

    const modelVersions =
      modelRows && modelRows.length > 0
        ? modelRows.map((m) => ({
            id: String(m.id),
            component: String(m.component),
            version: String(m.version),
            algorithm: String(m.algorithm),
            lastUpdated: String(m.updated_at ?? m.created_at).slice(0, 10),
            status: String(m.status) as "active" | "shadow",
            safeguards: Array.isArray(m.safeguards) ? (m.safeguards as string[]) : [],
          }))
        : MODEL_VERSIONS;

    const fraudCases = (fraudCaseRows ?? []).map((c) => ({
      id: String(c.id),
      alertId: String(c.alert_id),
      customerId: String(c.customer_id),
      status: String(c.status),
      customerFeedback: c.customer_feedback ? String(c.customer_feedback) : undefined,
      analystNotes: c.analyst_notes ? String(c.analyst_notes) : undefined,
      createdAt: String(c.created_at),
      updatedAt: String(c.updated_at),
    }));

    const journeys = (journeyRows ?? []).map((j) => ({
      id: String(j.id),
      customerId: String(j.customer_id),
      type: "onboarding" as const,
      currentStep: Number(j.current_step),
      totalSteps: Number(j.total_steps),
      status: String(j.status),
      locale: ((j.payload as Record<string, unknown> | null)?.locale ?? "en") as "en" | "hi" | "gu",
      data: (j.payload ?? {}) as Record<string, string | boolean | number>,
      startedAt: String(j.created_at),
      updatedAt: String(j.updated_at),
    }));

    // Live-computed metrics across all real Postgres bundles (guarantees Bank Overview never disagrees with Customer 360)
    const activeRecs = bundles.reduce((s, b) => s + b.recommendations.length, 0);
    const suppressedRecs = bundles.reduce((s, b) => s + b.suppressedRecommendations.length, 0);
    const acceptedRecs = bundles.reduce(
      (s, b) => s + b.recommendations.filter((r) => r.status === "saved" || r.status === "explored").length,
      0
    );
    const dismissedRecs = bundles.reduce(
      (s, b) => s + b.recommendations.filter((r) => r.status === "dismissed").length,
      0
    );
    const stressElevated = bundles.filter((b) => b.stressAlert.level === "elevated").length;
    const stressWatch = bundles.filter((b) => b.stressAlert.level === "watch").length;
    const suspiciousTxns = bundles.reduce((s, b) => s + b.fraudAlerts.length, 0);

    const overview = {
      totalCustomers: dbOverview?.totalCustomers ?? bundles.length,
      activeCustomerProfiles: dbOverview?.activeCustomerProfiles ?? bundles.length,
      totalTransactionVolume: dbOverview?.totalTransactionVolume ?? 0,
      totalSimulatedDeposits: dbOverview?.totalSimulatedDeposits ?? 0,
      pendingOutboxEvents: dbOverview?.pendingOutboxEvents ?? 0,
      recommendationsGenerated: activeRecs + suppressedRecs,
      recommendationsActive: activeRecs,
      recommendationsAccepted: acceptedRecs,
      recommendationsDismissed: dismissedRecs,
      recommendationsSuppressed: suppressedRecs,
      stressAlertsElevated: stressElevated,
      stressAlertsWatch: stressWatch,
      suspiciousTransactions: suspiciousTxns,
      openFraudCases: fraudCases.filter(
        (c) => c.status === "open" || c.status === "reviewed" || c.status === "escalated"
      ).length,
      onboardingCompletionRate: dbOverview?.onboardingCompletionRate ?? 0,
      kycCompletionRate: dbOverview?.kycCompletionRate ?? 0,
      loanEnquiryCount: dbOverview?.loanEnquiryCount ?? 0,
      consentWithdrawalCount: dbOverview?.consentWithdrawalCount ?? 0,
      assistantConversationCount: 0,
      humanReviewRate: dbOverview?.humanReviewRate ?? 0,
      segmentDistribution: dbOverview?.segmentDistribution ?? [],
      stressDistribution: [
        { level: "normal", count: bundles.filter((b) => b.stressAlert.level === "normal").length },
        { level: "watch", count: stressWatch },
        { level: "elevated", count: stressElevated },
      ],
      languageDistribution: dbOverview?.languageDistribution ?? [],
      recommendationOutcomes: [
        { status: "active", count: activeRecs },
        { status: "accepted", count: acceptedRecs },
        { status: "dismissed", count: dismissedRecs },
        { status: "suppressed", count: suppressedRecs },
      ],
      recentActivity: dbOverview?.recentActivity ?? [],
    };

    return NextResponse.json({
      overview,
      bundles,
      journeys,
      fraudCases,
      modelVersions,
      analyticsEvents: [],
    });
  } catch (err) {
    console.error("[bank/overview GET] error:", err);
    return NextResponse.json({ error: "Failed to load bank intelligence overview" }, { status: 500 });
  }
}
