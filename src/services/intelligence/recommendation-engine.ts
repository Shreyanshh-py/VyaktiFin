import type {
  ConsentRecord,
  CustomerPreferences,
  CustomerProfile,
  FinancialFeatures,
  ProductCatalogItem,
  RecommendationItem,
  RecommendationReasonCode,
  RecommendationStatus,
  SegmentAssignment,
  StressAlert,
} from "@/types/domain";
import { clamp, formatINR, formatPct, round2 } from "@/lib/utils";
import { canRecommendProducts } from "./consent-and-suppression-engine";
import { buildExplanation } from "./explainability-engine";

export const RECOMMENDATION_MODEL_VERSION = "vyaktifin-rec-v1.5.0";

export interface RecommendationEngineResult {
  active: RecommendationItem[];
  suppressed: RecommendationItem[];
  noRecommendationMessage: string | null;
}

/**
 * Transparent hybrid recommendation engine (vyaktifin-rec-v1.4.0).
 *
 * Hard suitability, consent, and stress gates run BEFORE scoring.
 * Formula: S = 0.30R + 0.25A + 0.20G + 0.15T + 0.10P (normalized 0–100)
 * Relevance score is strictly a product-fit score — NEVER a loan approval probability or credit score.
 */
export function generateRecommendations(params: {
  profile: CustomerProfile;
  preferences: CustomerPreferences;
  features: FinancialFeatures;
  segments: SegmentAssignment[];
  consents: ConsentRecord[];
  stressAlert: StressAlert;
  catalog: ProductCatalogItem[];
  overrides?: Record<string, { status: RecommendationStatus; updatedAt: string }>;
}): RecommendationEngineResult {
  const {
    profile,
    preferences,
    features,
    segments,
    consents,
    stressAlert,
    catalog,
    overrides = {},
  } = params;

  const hasConsent = canRecommendProducts(consents);
  const segmentCodes = new Set(segments.map((s) => s.code));
  const now = new Date().toISOString();

  const evaluated: RecommendationItem[] = [];

  for (const product of catalog) {
    const recId = `rec_${profile.id}_${product.id}`;
    const override = overrides[recId];

    // Calculate component scores (0..100) for explainability even if gated
    const segmentOverlap = product.targetSegments.filter((sc) => segmentCodes.has(sc)).length;
    const relevance = clamp(
      Math.round(
        30 +
          segmentOverlap * 20 +
          (product.category === "business_toolkit" && profile.employmentType === "small_business"
            ? 24
            : 0) +
          (product.category === "recurring_deposit" && features.savingsRatePct >= 20 ? 18 : 0) +
          (product.category === "fixed_deposit" && features.incomeVariabilityCv >= 0.28 ? 20 : 0) +
          (product.category === "insurance" &&
          features.categoryBreakdown.some((c) => c.category === "healthcare" && c.percentage >= 8)
            ? 20
            : 0)
      ),
      0,
      100
    );

    const savingsRatio =
      product.minMonthlySavings > 0
        ? Math.min(1.5, Math.max(0, features.monthlySavings / product.minMonthlySavings))
        : 1;
    const emiHeadroom =
      product.maxEmiToIncomeRatio > 0
        ? Math.max(0, (product.maxEmiToIncomeRatio - features.emiToIncomeRatioPct) / product.maxEmiToIncomeRatio)
        : 1;
    const affordability = clamp(Math.round(savingsRatio * 52 + emiHeadroom * 38), 0, 100);

    const goalText = profile.goals.map((g) => `${g.title} ${g.category}`).join(" ").toLowerCase();
    let goalAlignment = 42;
    if (product.category === "recurring_deposit" && (goalText.includes("long") || goalText.includes("home") || goalText.includes("savings"))) {
      goalAlignment = 92;
    } else if (product.category === "fixed_deposit" && (goalText.includes("emergency") || goalText.includes("buffer") || goalText.includes("business"))) {
      goalAlignment = 90;
    } else if (product.category === "mutual_fund_education" && goalText.includes("wealth")) {
      goalAlignment = 94;
    } else if (product.category === "business_toolkit" && goalText.includes("business")) {
      goalAlignment = 95;
    } else if (product.category === "savings_account" && (goalText.includes("buffer") || goalText.includes("family") || goalText.includes("upgrade"))) {
      goalAlignment = 82;
    } else if (product.category === "insurance" && goalText.includes("family")) {
      goalAlignment = 84;
    }

    const timing = clamp(
      Math.round(
        (stressAlert.level === "normal" ? 84 : stressAlert.level === "watch" ? 64 : 26) +
          (product.category === "insurance" && features.expenseGrowthPct >= 15 ? 10 : 0) -
          (product.isCreditOrLending && stressAlert.level !== "normal" ? 45 : 0)
      ),
      0,
      100
    );

    const isInterested = preferences.interestedCategories.includes(product.category);
    const isExcluded = preferences.excludedCategories.includes(product.category);
    const preference = isExcluded ? 0 : isInterested ? 95 : 52;

    const weightedScore = round2(
      0.3 * relevance + 0.25 * affordability + 0.2 * goalAlignment + 0.15 * timing + 0.1 * preference
    );

    // ---- HARD ELIGIBILITY & SAFETY GATES ----
    let reasonCode: RecommendationReasonCode = "RECOMMENDED";
    let status: RecommendationStatus = override?.status ?? "active";
    const suppressionReasons: RecommendationReasonCode[] = [];
    const rulesApplied: string[] = [];

    if (!hasConsent) {
      reasonCode = "SUPPRESSED_CONSENT";
      status = "suppressed";
      suppressionReasons.push("SUPPRESSED_CONSENT");
      rulesApplied.push("Gate 1: Personalised recommendation consent missing or withdrawn");
    } else if (isExcluded) {
      reasonCode = "NOT_SUITABLE";
      status = "suppressed";
      suppressionReasons.push("NOT_SUITABLE");
      rulesApplied.push("Gate 2: Customer explicitly excluded this product category");
    } else if (
      product.isCreditOrLending &&
      (stressAlert.level === "elevated" ||
        (stressAlert.level === "watch" && features.emiToIncomeRatioPct >= 30))
    ) {
      reasonCode = "SUPPRESSED_STRESS";
      status = "suppressed";
      suppressionReasons.push("SUPPRESSED_STRESS");
      rulesApplied.push(
        "Gate 3: Lending/credit product suppressed due to Elevated stress or Watch band with high EMI burden"
      );
    } else if (product.requiresLowStress && stressAlert.level !== "normal") {
      reasonCode = "SUPPRESSED_STRESS";
      status = "suppressed";
      suppressionReasons.push("SUPPRESSED_STRESS");
      rulesApplied.push("Gate 3: Product requires normal stress band before surfacing");
    } else if (
      features.avgMonthlyIncome < product.minMonthlyIncome ||
      features.monthlySavings < product.minMonthlySavings ||
      features.emiToIncomeRatioPct > product.maxEmiToIncomeRatio ||
      features.availableBalanceMonths < product.minBalanceBufferMonths
    ) {
      reasonCode = "SUPPRESSED_AFFORDABILITY";
      status = "suppressed";
      suppressionReasons.push("SUPPRESSED_AFFORDABILITY");
      rulesApplied.push("Gate 4: Affordability or balance-buffer suitability threshold not met");
    } else if (weightedScore < 58 || segmentOverlap === 0) {
      reasonCode = "NO_RELEVANT_PRODUCT";
      status = "suppressed";
      suppressionReasons.push("NO_RELEVANT_PRODUCT");
      rulesApplied.push("Gate 5: Below relevance threshold (58/100) or no matching behavioural segment");
    } else {
      rulesApplied.push("Passed consent, preference, stress-suppression, and affordability gates");
    }

    const shortExplanation =
      reasonCode === "RECOMMENDED"
        ? `Based on your ${formatPct(features.savingsRatePct)} savings rate, ${formatINR(features.monthlySavings)} monthly surplus, and active goal, you may benefit from exploring ${product.name}.`
        : reasonCode === "SUPPRESSED_STRESS"
          ? `Suppressed automatically to protect your cash flow while financial wellness signals are ${stressAlert.level}.`
          : reasonCode === "SUPPRESSED_CONSENT"
            ? `Suppressed because your personalised recommendation consent is currently withdrawn.`
            : reasonCode === "SUPPRESSED_AFFORDABILITY"
              ? `Suppressed because current savings (${formatINR(features.monthlySavings)}) or EMI ratio (${formatPct(features.emiToIncomeRatioPct)}) falls outside suitability guidelines.`
              : `Not surfaced because another option fits your goals and preferences better.`;

    const whySeeingThis =
      status === "dismissed"
        ? `Previously dismissed on your account. You can re-enable suggestions anytime in Preferences.`
        : reasonCode === "RECOMMENDED"
          ? `Matched your ${segments[0]?.label ?? "financial"} profile with relevance score ${Math.round(weightedScore)}/100 (R:${relevance}, A:${affordability}, G:${goalAlignment}, T:${timing}, P:${preference}).`
          : `Gate result: ${reasonCode}. See technical breakdown below.`;

    const explanation = buildExplanation({
      engine: "recommendation",
      entityId: recId,
      customerSummary: shortExplanation,
      bankTechnicalSummary: `S = 0.30(${relevance}) + 0.25(${affordability}) + 0.20(${goalAlignment}) + 0.15(${timing}) + 0.10(${preference}) = ${weightedScore}. Outcome=${reasonCode}.`,
      triggeringFeatures: [
        {
          feature: "Monthly Savings",
          observedValue: formatINR(features.monthlySavings),
          baseline: `≥ ${formatINR(product.minMonthlySavings)}`,
          contribution: round2(0.25 * affordability),
          impact: features.monthlySavings >= product.minMonthlySavings ? "positive" : "negative",
          note: "Affordability suitability component (weight 25%)",
        },
        {
          feature: "EMI-to-Income Ratio",
          observedValue: formatPct(features.emiToIncomeRatioPct),
          baseline: `≤ ${product.maxEmiToIncomeRatio}%`,
          contribution: round2(0.15 * timing),
          impact: features.emiToIncomeRatioPct <= product.maxEmiToIncomeRatio ? "positive" : "negative",
          note: "Timing & repayment headroom check (weight 15%)",
        },
        {
          feature: "Goal Alignment",
          observedValue: profile.goals[0]?.title ?? "General stability",
          baseline: product.category.replace(/_/g, " "),
          contribution: round2(0.2 * goalAlignment),
          impact: goalAlignment >= 75 ? "positive" : "neutral",
          note: "Goal-matching component (weight 20%)",
        },
        {
          feature: "Segment Relevance",
          observedValue: segments.map((s) => s.label).slice(0, 2).join(", ") || "None",
          baseline: product.targetSegments.join(", "),
          contribution: round2(0.3 * relevance),
          impact: segmentOverlap > 0 ? "positive" : "neutral",
          note: "Behavioural relevance component (weight 30%)",
        },
        {
          feature: "Customer Preference",
          observedValue: isExcluded ? "Excluded" : isInterested ? "Opted-in" : "Neutral",
          baseline: "Explicit preferences",
          contribution: round2(0.1 * preference),
          impact: isInterested ? "positive" : isExcluded ? "negative" : "neutral",
          note: "Preference alignment component (weight 10%)",
        },
      ],
      rulesApplied,
      scoreBreakdown: {
        relevance_R: relevance,
        affordability_A: affordability,
        goal_G: goalAlignment,
        timing_T: timing,
        preference_P: preference,
        weighted_S: weightedScore,
      },
      finalOutcome: reasonCode,
      suppressionReasons,
      modelVersion: RECOMMENDATION_MODEL_VERSION,
    });

    evaluated.push({
      id: recId,
      customerId: profile.id,
      productId: product.id,
      productName: product.name,
      productCategory: product.category,
      relevanceScore: Math.round(weightedScore),
      componentScores: {
        relevance,
        affordability,
        goalAlignment,
        timing,
        preference,
      },
      reasonCode,
      status,
      shortExplanation,
      whySeeingThis,
      suitabilityConsiderations: product.suitabilityNotes,
      illustrativeTerms: product.illustrativeTerms,
      disclaimer: product.disclaimer,
      isCreditOrLending: product.isCreditOrLending,
      explanation,
      generatedAt: now,
      updatedAt: override?.updatedAt ?? now,
    });
  }

  // Apply frequency cap on eligible non-suppressed recommendations
  const eligible = evaluated
    .filter((r) => r.reasonCode === "RECOMMENDED")
    .sort((a, b) => b.relevanceScore - a.relevanceScore);

  const cap = preferences.maxActiveRecommendations || 3;
  const active: RecommendationItem[] = [];
  const suppressed: RecommendationItem[] = evaluated.filter((r) => r.reasonCode !== "RECOMMENDED");

  let activeCount = 0;
  for (const item of eligible) {
    if (item.status === "dismissed" || item.status === "saved" || item.status === "explored") {
      active.push(item);
      continue;
    }
    if (activeCount < cap) {
      active.push(item);
      activeCount += 1;
    } else {
      suppressed.push({
        ...item,
        status: "suppressed",
        reasonCode: "SUPPRESSED_FREQUENCY_LIMIT",
        shortExplanation: `Held back by your recommendation frequency cap (${cap} active suggestions max) to avoid clutter.`,
        explanation: {
          ...item.explanation,
          finalOutcome: "SUPPRESSED_FREQUENCY_LIMIT",
          suppressionReasons: ["SUPPRESSED_FREQUENCY_LIMIT"],
          rulesApplied: [...item.explanation.rulesApplied, `Gate 6: Frequency cap (${cap}) reached`],
        },
      });
    }
  }

  const visibleActive = active.filter((a) => a.status !== "dismissed");
  const noRecommendationMessage =
    !hasConsent
      ? "Personalised recommendations are paused because you withdrew consent for recommendation processing. You can manage this anytime in Privacy & Consent."
      : stressAlert.level === "elevated" && visibleActive.length === 0
        ? "No product recommendation at this time. Your current financial needs are better served by focusing on your existing savings and upcoming commitments."
        : visibleActive.length === 0
          ? "No product recommendation at this time. Your current financial needs are better served by focusing on your existing savings and upcoming commitments."
          : null;

  return {
    active,
    suppressed,
    noRecommendationMessage,
  };
}
