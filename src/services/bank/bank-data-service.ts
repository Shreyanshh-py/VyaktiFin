import { getSupabaseAdmin } from "@/lib/supabase/server";
import { DEFAULT_TENANT_ID } from "@/lib/security/permissions";
import { getCustomerBundleFromDb, mapDbProfileRow } from "@/services/customer/customer-data-service";
import type { BankSessionPayload } from "@/lib/security/session";

/**
 * Bank Operations PostgreSQL Data Service (tenant-scoped, strictly RBAC-enforced at API layer).
 * All KPIs, directories, Customer 360 views, notes, and audit logs come straight from Postgres.
 */
export async function getBankOverviewFromDb(tenantId = DEFAULT_TENANT_ID) {
  const admin = getSupabaseAdmin();
  if (!admin) return null;

  const [
    { data: profiles },
    { data: accounts },
    { count: txnCount },
    { data: recs },
    { data: stress },
    { data: fraudAlerts },
    { data: fraudCases },
    { data: consents },
    { data: journeys },
    { data: kycRows },
    { data: loanRows },
    { data: auditRows },
    { data: segments },
    { count: outboxPending },
  ] = await Promise.all([
    admin.from("customer_profiles").select("id,preferred_locale,account_status,city,tier,created_at").eq("tenant_id", tenantId),
    admin.from("accounts").select("balance").eq("tenant_id", tenantId),
    admin.from("transactions").select("id", { count: "exact", head: true }).eq("tenant_id", tenantId),
    admin.from("recommendations").select("status,reason_code,lifecycle_status").eq("tenant_id", tenantId),
    admin.from("stress_alerts").select("level,review_status").eq("tenant_id", tenantId),
    admin.from("fraud_alerts").select("status,severity").eq("tenant_id", tenantId),
    admin.from("fraud_cases").select("status").eq("tenant_id", tenantId),
    admin.from("consents").select("purpose,status").eq("tenant_id", tenantId),
    admin.from("onboarding_journeys").select("status").eq("tenant_id", tenantId),
    admin.from("kyc_sessions").select("status").eq("tenant_id", tenantId),
    admin.from("loan_enquiries").select("status").eq("tenant_id", tenantId),
    admin.from("audit_logs").select("id,category,customer_id,actor,action,description,outcome,correlation_id,created_at").eq("tenant_id", tenantId).order("created_at", { ascending: false }).limit(25),
    admin.from("customer_segments").select("segment_code"),
    admin.from("event_outbox").select("id", { count: "exact", head: true }).eq("tenant_id", tenantId).in("status", ["PENDING", "FAILED"]),
  ]);

  const totalCustomers = (profiles ?? []).length;
  const activeCustomerProfiles = (profiles ?? []).filter((p) => p.account_status !== "closed").length;
  const totalSimulatedDeposits = Math.round(
    (accounts ?? []).reduce((s, a) => s + Number(a.balance ?? 0), 0) * 100
  ) / 100;

  const recsArr = recs ?? [];
  const recommendationsGenerated = recsArr.length;
  const recommendationsActive = recsArr.filter((r) => r.status === "active").length;
  const recommendationsAccepted = recsArr.filter((r) => r.status === "saved" || r.status === "explored").length;
  const recommendationsDismissed = recsArr.filter((r) => r.status === "dismissed").length;
  const recommendationsSuppressed = recsArr.filter((r) => r.status === "suppressed").length;

  const stressArr = stress ?? [];
  const stressAlertsElevated = stressArr.filter((s) => s.level === "elevated").length;
  const stressAlertsWatch = stressArr.filter((s) => s.level === "watch").length;
  const reviewedStress = stressArr.filter((s) => s.review_status !== "new").length;
  const humanReviewRate =
    stressArr.length > 0 ? Math.round((reviewedStress / stressArr.length) * 100) : 0;

  const fraudArr = fraudAlerts ?? [];
  const openFraudCases = (fraudCases ?? []).filter(
    (c) => c.status === "open" || c.status === "reviewed" || c.status === "escalated"
  ).length;

  const journeysArr = journeys ?? [];
  const onboardingDone = journeysArr.filter((j) => j.status === "completed").length;
  const onboardingCompletionRate =
    journeysArr.length > 0 ? Math.round((onboardingDone / journeysArr.length) * 100) : 0;

  const kycArr = kycRows ?? [];
  const kycDone = kycArr.filter((k) => k.status === "completed").length;
  const kycCompletionRate = kycArr.length > 0 ? Math.round((kycDone / kycArr.length) * 100) : 0;

  const consentWithdrawalCount = (consents ?? []).filter((c) => c.status === "withdrawn").length;

  const countMap = (items: string[]) => {
    const m = new Map<string, number>();
    for (const i of items) m.set(i, (m.get(i) ?? 0) + 1);
    return m;
  };

  const langMap = countMap((profiles ?? []).map((p) => String(p.preferred_locale ?? "en").toUpperCase()));
  const segMap = countMap((segments ?? []).map((s) => String(s.segment_code)));
  const stressMap = countMap(stressArr.map((s) => String(s.level)));
  const recStatusMap = countMap(recsArr.map((r) => String(r.status)));

  return {
    totalCustomers,
    activeCustomerProfiles,
    totalAccounts: (accounts ?? []).length,
    totalSimulatedDeposits,
    totalTransactionVolume: txnCount ?? 0,
    recommendationsGenerated,
    recommendationsActive,
    recommendationsAccepted,
    recommendationsDismissed,
    recommendationsSuppressed,
    stressAlertsElevated,
    stressAlertsWatch,
    suspiciousTransactions: fraudArr.length,
    openFraudCases,
    onboardingCompletionRate,
    kycCompletionRate,
    loanEnquiryCount: (loanRows ?? []).length,
    consentWithdrawalCount,
    humanReviewRate,
    pendingOutboxEvents: outboxPending ?? 0,
    languageDistribution: Array.from(langMap.entries()).map(([language, count]) => ({ language, count })),
    segmentDistribution: Array.from(segMap.entries()).map(([name, count]) => ({ name, count })),
    stressDistribution: Array.from(stressMap.entries()).map(([level, count]) => ({ level, count })),
    recommendationOutcomes: Array.from(recStatusMap.entries()).map(([status, count]) => ({ status, count })),
    recentActivity: (auditRows ?? []).map((a) => ({
      id: String(a.id),
      category: String(a.category),
      customerId: a.customer_id ? String(a.customer_id) : undefined,
      actor: String(a.actor),
      action: String(a.action),
      description: String(a.description),
      outcome: String(a.outcome),
      correlationId: a.correlation_id ? String(a.correlation_id) : undefined,
      timestamp: String(a.created_at),
    })),
  };
}

export async function listBankCustomersPaginated(params: {
  tenantId: string;
  search?: string;
  locale?: string;
  accountStatus?: string;
  page?: number;
  pageSize?: number;
}) {
  const admin = getSupabaseAdmin();
  if (!admin) return { items: [], total: 0, page: 1, pageSize: 20 };

  const page = Math.max(1, params.page ?? 1);
  const pageSize = Math.min(50, Math.max(1, params.pageSize ?? 20));
  const from = (page - 1) * pageSize;
  const to = from + pageSize - 1;

  let query = admin
    .from("customer_profiles")
    .select("*", { count: "exact" })
    .eq("tenant_id", params.tenantId)
    .order("created_at", { ascending: false })
    .range(from, to);

  if (params.search && params.search.trim().length > 0) {
    const q = params.search.trim();
    query = query.or(`full_name.ilike.%${q}%,city.ilike.%${q}%,occupation.ilike.%${q}%`);
  }
  if (params.locale) query = query.eq("preferred_locale", params.locale);
  if (params.accountStatus) query = query.eq("account_status", params.accountStatus);

  const { data: rows, count } = await query;
  const ids = (rows ?? []).map((r) => String(r.id));

  const [{ data: accs }, { data: segs }, { data: stresses }, { data: frauds }] = ids.length
    ? await Promise.all([
        admin.from("accounts").select("customer_id,account_type,balance").in("customer_id", ids),
        admin.from("customer_segments").select("customer_id,segment_code").in("customer_id", ids),
        admin.from("stress_alerts").select("customer_id,level,review_status").in("customer_id", ids),
        admin.from("fraud_alerts").select("customer_id,status").in("customer_id", ids),
      ])
    : [{ data: [] }, { data: [] }, { data: [] }, { data: [] }];

  const items = (rows ?? []).map((r) => {
    const prof = mapDbProfileRow(r as Record<string, unknown>);
    const myAcc = (accs ?? []).find((a) => String(a.customer_id) === prof.id);
    const mySegs = (segs ?? []).filter((s) => String(s.customer_id) === prof.id).map((s) => String(s.segment_code));
    const myStress = (stresses ?? []).find((s) => String(s.customer_id) === prof.id);
    const activeFraudCount = (frauds ?? []).filter(
      (f) => String(f.customer_id) === prof.id && f.status !== "recognised" && f.status !== "closed"
    ).length;

    return {
      ...prof,
      accountStatus: String(r.account_status ?? "active"),
      accountType: myAcc ? String(myAcc.account_type) : "savings",
      balance: myAcc ? Number(myAcc.balance ?? 0) : 0,
      segments: mySegs,
      stressLevel: myStress ? String(myStress.level) : "normal",
      activeFraudCount,
    };
  });

  return { items, total: count ?? items.length, page, pageSize };
}

export async function getBankCustomer360(params: {
  tenantId: string;
  customerId: string;
  staff: BankSessionPayload;
  correlationId: string;
}) {
  const admin = getSupabaseAdmin();
  if (!admin) return null;

  const base = await getCustomerBundleFromDb({
    customerId: params.customerId,
    tenantId: params.tenantId,
  });
  if (!base) return null;

  const [{ data: notes }, { data: assignments }, { data: decisions }, { data: snapshots }] =
    await Promise.all([
      admin
        .from("review_notes")
        .select("*")
        .eq("customer_id", params.customerId)
        .eq("tenant_id", params.tenantId)
        .order("created_at", { ascending: false }),
      admin
        .from("review_assignments")
        .select("*")
        .eq("customer_id", params.customerId)
        .eq("tenant_id", params.tenantId)
        .order("created_at", { ascending: false }),
      admin
        .from("decision_records")
        .select("*")
        .eq("customer_id", params.customerId)
        .eq("tenant_id", params.tenantId)
        .order("created_at", { ascending: false })
        .limit(30),
      admin
        .from("feature_snapshots")
        .select("id,window_days,avg_monthly_income,avg_monthly_expenses,savings_rate_pct,emi_to_income_ratio_pct,computed_at")
        .eq("customer_id", params.customerId)
        .eq("tenant_id", params.tenantId)
        .order("computed_at", { ascending: false })
        .limit(12),
    ]);

  // Mandatory sensitive-access logging!
  await admin.from("data_access_logs").insert({
    tenant_id: params.tenantId,
    staff_user_id: params.staff.staffId,
    actor_code: params.staff.employeeCode,
    customer_id: params.customerId,
    resource: "customer_360",
    purpose: "authorised_bank_review",
    correlation_id: params.correlationId,
  });

  return {
    ...base,
    internalNotes: notes ?? [],
    assignments: assignments ?? [],
    decisionRecords: decisions ?? [],
    featureSnapshots: snapshots ?? [],
  };
}
