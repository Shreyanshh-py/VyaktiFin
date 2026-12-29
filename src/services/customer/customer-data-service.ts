import { getSupabaseAdmin } from "@/lib/supabase/server";
import { DEFAULT_TENANT_ID } from "@/lib/security/permissions";
import { mapDbTransactionRow } from "@/services/features/snapshot-service";
import { mapDbConsents } from "@/services/intelligence/orchestrator";
import { computeFinancialFeatures } from "@/services/intelligence/transaction-intelligence";
import { segmentCustomer } from "@/services/intelligence/customer-segmentation";
import { assessFinancialStress } from "@/services/intelligence/financial-stress-engine";
import { generateRecommendations } from "@/services/intelligence/recommendation-engine";
import { detectFraudAnomalies } from "@/services/intelligence/fraud-detection-engine";
import { PRODUCT_CATALOG } from "@/data/product-catalog";
import type {
  BankAccount,
  CustomerIntelligenceBundle,
  CustomerPreferences,
  CustomerProfile,
  DemoScenarioId,
  FraudCase,
  JourneyRecord,
  SupportedLocale,
  SupportRequest,
  TransactionRecord,
} from "@/types/domain";

export interface CustomerNotification {
  id: string;
  category: string;
  severity: string;
  title: string;
  body: string;
  href: string | null;
  readAt: string | null;
  createdAt: string;
}

export function mapDbProfileRow(row: Record<string, unknown>): CustomerProfile {
  const fullName = String(row.full_name ?? "Customer");
  const scenarioId = String(row.scenario_id ?? "healthy_savings") as DemoScenarioId;
  const scenarioLabels: Record<DemoScenarioId, { title: string; summary: string; badge: string }> = {
    healthy_savings: {
      title: "Healthy Savings & Goal Tracking",
      summary: "Consistent monthly income with regular savings surplus.",
      badge: "Consistent Saver",
    },
    financial_stress: {
      title: "Financial Stress & Budget Support",
      summary: "Rising household expenses and higher EMI ratio; lending offers paused.",
      badge: "Wellness Watch",
    },
    irregular_income: {
      title: "Irregular Freelance Income",
      summary: "Variable monthly receipts with cautious affordability assessment.",
      badge: "Freelancer",
    },
    vernacular_banking: {
      title: "Vernacular Business Banking (Gujarati)",
      summary: "Small-business cashflow experience in Gujarati.",
      badge: "Small Business",
    },
    suspicious_transaction: {
      title: "Unusual Transaction Alert",
      summary: "Suraksha flagged an atypical payment for customer confirmation.",
      badge: "Security Alert",
    },
  };
  const meta = scenarioLabels[scenarioId] ?? scenarioLabels.healthy_savings;
  return {
    id: String(row.id),
    userId: String(row.user_id),
    fullName,
    displayFirstName: fullName.split(" ")[0] ?? fullName,
    age: Number(row.age ?? 30),
    occupation: String(row.occupation ?? "Professional"),
    employmentType: String(row.employment_type ?? "salaried") as CustomerProfile["employmentType"],
    city: String(row.city ?? "Mumbai"),
    tier: String(row.tier ?? "Tier 1") as CustomerProfile["tier"],
    preferredLocale: String(row.preferred_locale ?? "en") as SupportedLocale,
    scenarioId,
    scenarioTitle: meta.title,
    scenarioSummary: meta.summary,
    accountNumberMasked: String(row.account_number_masked ?? "XXXX XXXX 0000"),
    memberSince: String(row.created_at ?? new Date().toISOString()).slice(0, 10),
    goals: Array.isArray(row.goals) ? (row.goals as CustomerProfile["goals"]) : [],
    monthlyEmiCommitment: Number(row.monthly_emi_commitment ?? 0),
    upcomingEmiDate: "5th of every month",
    avatarInitials: fullName
      .split(" ")
      .map((p) => p[0] ?? "")
      .join("")
      .slice(0, 2)
      .toUpperCase(),
    personaBadge: meta.badge,
    createdAt: String(row.created_at ?? new Date().toISOString()),
    updatedAt: String(row.updated_at ?? new Date().toISOString()),
  };
}

/**
 * Loads a customer's complete financial bundle strictly from PostgreSQL (zero /tmp JSON,
 * zero internal bank review notes or other customers' data).
 */
export async function getCustomerBundleFromDb(params: {
  customerId: string;
  tenantId?: string;
  windowDays?: number;
}): Promise<{
  bundle: CustomerIntelligenceBundle;
  transactions: TransactionRecord[];
  notifications: CustomerNotification[];
} | null> {
  const admin = getSupabaseAdmin();
  const tenantId = params.tenantId ?? DEFAULT_TENANT_ID;
  const windowDays = params.windowDays ?? 180;
  if (!admin) return null;

  const [
    { data: profRow },
    { data: accRows },
    { data: prefRow },
    { data: consentRows },
    { data: txRows },
    { data: recRows },
    { data: stressRow },
    { data: fraudAlertRows },
    { data: fraudCaseRows },
    { data: journeyRows },
    { data: supportRows },
    { data: notifRows },
  ] = await Promise.all([
    admin.from("customer_profiles").select("*").eq("id", params.customerId).eq("tenant_id", tenantId).maybeSingle(),
    admin.from("accounts").select("*").eq("customer_id", params.customerId).eq("tenant_id", tenantId),
    admin.from("customer_preferences").select("*").eq("customer_id", params.customerId).maybeSingle(),
    admin.from("consents").select("*").eq("customer_id", params.customerId),
    admin.from("transactions").select("*").eq("customer_id", params.customerId).eq("tenant_id", tenantId).order("occurred_at", { ascending: false }),
    admin.from("recommendations").select("*").eq("customer_id", params.customerId),
    admin.from("stress_alerts").select("*").eq("customer_id", params.customerId).order("created_at", { ascending: false }).limit(1).maybeSingle(),
    admin.from("fraud_alerts").select("*").eq("customer_id", params.customerId).order("created_at", { ascending: false }),
    admin.from("fraud_cases").select("*").eq("customer_id", params.customerId).order("created_at", { ascending: false }),
    admin.from("onboarding_journeys").select("*").eq("customer_id", params.customerId),
    admin.from("support_requests").select("*").eq("customer_id", params.customerId).order("created_at", { ascending: false }),
    admin.from("notifications").select("*").eq("customer_id", params.customerId).order("created_at", { ascending: false }).limit(20),
  ]);

  if (!profRow) return null;

  const profile = mapDbProfileRow(profRow as Record<string, unknown>);
  const firstAcc = (accRows ?? [])[0];
  const totalBalance = (accRows ?? []).reduce((s, r) => s + Number(r.balance ?? 0), 0);
  const account: BankAccount = {
    id: firstAcc ? String(firstAcc.id) : `acc_${profile.id}`,
    customerId: profile.id,
    accountType: (firstAcc?.account_type ?? "savings") as BankAccount["accountType"],
    accountNumberMasked: firstAcc ? String(firstAcc.account_number_masked) : profile.accountNumberMasked,
    balance: Math.round(totalBalance * 100) / 100,
    currency: "INR",
    updatedAt: String(firstAcc?.updated_at ?? profile.updatedAt),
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
    updatedAt: String(prefRow?.updated_at ?? profile.updatedAt),
  };

  const transactions = (txRows ?? []).map((r) => mapDbTransactionRow(r as Record<string, unknown>));
  const consents = mapDbConsents(profile.id, (consentRows ?? []) as Record<string, unknown>[]);
  const features = computeFinancialFeatures({
    customerId: profile.id,
    currentBalance: account.balance,
    transactions,
    monthlyEmiFallback: profile.monthlyEmiCommitment,
    windowDays,
  });

  const segments = segmentCustomer(profile, features);
  // Customer view intentionally omits internal `reviewerNotes`!
  const stressAlert = assessFinancialStress({
    features,
    reviewStatus: (stressRow?.review_status ?? "new") as "new" | "under_review" | "contacted" | "resolved",
  });

  const overrides: Record<string, { status: "active" | "saved" | "dismissed" | "explored" | "suppressed"; updatedAt: string }> = {};
  for (const r of recRows ?? []) {
    if (r.status === "saved" || r.status === "dismissed" || r.status === "explored") {
      overrides[`rec_${profile.id}_${String(r.product_id)}`] = {
        status: r.status as "saved" | "dismissed" | "explored",
        updatedAt: String(r.updated_at),
      };
    }
  }

  const recs = generateRecommendations({
    profile,
    preferences,
    features,
    segments,
    consents,
    stressAlert,
    catalog: PRODUCT_CATALOG,
    overrides,
  });

  // Merge DB fraud alert statuses (never expose internal analyst notes to consumer!)
  const computedFraud = detectFraudAnomalies(transactions.filter((t) => t.status !== "REVERSED"));
  const dbFraudByTx = new Map<string, Record<string, unknown>>();
  for (const f of fraudAlertRows ?? []) {
    dbFraudByTx.set(String(f.transaction_id), f as Record<string, unknown>);
  }
  const fraudAlerts = computedFraud.map((a) => {
    const db = dbFraudByTx.get(a.transactionId);
    if (!db) return a;
    return {
      ...a,
      id: String(db.id),
      status: String(db.status) as typeof a.status,
      updatedAt: String(db.updated_at ?? a.updatedAt),
    };
  });

  const fraudCases: FraudCase[] = (fraudCaseRows ?? []).map((c) => ({
    id: String(c.id),
    alertId: String(c.alert_id),
    customerId: String(c.customer_id),
    status: String(c.status) as FraudCase["status"],
    customerFeedback: c.customer_feedback ? String(c.customer_feedback) : undefined,
    // Strictly NEVER return internal `analyst_notes` to the consumer application!
    createdAt: String(c.created_at),
    updatedAt: String(c.updated_at),
  }));

  const journeys: JourneyRecord[] = (journeyRows ?? []).map((j) => ({
    id: String(j.id),
    customerId: String(j.customer_id),
    type: "onboarding",
    currentStep: Number(j.current_step),
    totalSteps: Number(j.total_steps),
    status: String(j.status) as JourneyRecord["status"],
    locale: ((j.payload as Record<string, unknown> | null)?.locale ?? profile.preferredLocale) as SupportedLocale,
    data: (j.payload ?? {}) as Record<string, string | boolean | number>,
    startedAt: String(j.created_at),
    updatedAt: String(j.updated_at),
  }));

  const supportRequests: SupportRequest[] = (supportRows ?? []).map((s) => ({
    id: String(s.id),
    customerId: String(s.customer_id),
    topic: String(s.topic) as SupportRequest["topic"],
    subject: String(s.subject),
    message: String(s.message),
    status: String(s.status) as SupportRequest["status"],
    createdAt: String(s.created_at),
  }));

  const notifications: CustomerNotification[] = (notifRows ?? []).map((n) => ({
    id: String(n.id),
    category: String(n.category),
    severity: String(n.severity),
    title: String(n.title),
    body: String(n.body),
    href: n.href ? String(n.href) : null,
    readAt: n.read_at ? String(n.read_at) : null,
    createdAt: String(n.created_at),
  }));

  return {
    bundle: {
      profile,
      account,
      preferences,
      features,
      segments,
      consents,
      recommendations: recs.active,
      suppressedRecommendations: recs.suppressed,
      stressAlert,
      fraudAlerts,
      fraudCases,
      journeys,
      supportRequests,
    },
    transactions,
    notifications,
  };
}
