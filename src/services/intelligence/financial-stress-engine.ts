import type {
  FinancialFeatures,
  ReviewStatus,
  StressAlert,
  StressIndicator,
  StressLevel,
} from "@/types/domain";
import { clamp, formatINR, formatPct, round2 } from "@/lib/utils";
import { buildExplanation } from "./explainability-engine";

export const STRESS_MODEL_VERSION = "vyaktifin-stress-v1.4.0";

export interface StressThresholds {
  expenseGrowthPct: number;
  savingsDeclinePct: number;
  emiBurdenPct: number;
  lowBalanceMonths: number;
  incomeVariabilityCv: number;
  lowSavingsRatePct: number;
}

export const DEFAULT_STRESS_THRESHOLDS: StressThresholds = {
  expenseGrowthPct: 25,
  savingsDeclinePct: -10,
  emiBurdenPct: 35,
  lowBalanceMonths: 0.85,
  incomeVariabilityCv: 0.35,
  lowSavingsRatePct: 8,
};

/**
 * Interpretable early-warning financial stress engine (vyaktifin-stress-v1.3.2).
 *
 * Key design safeguards:
 * - A single isolated indicator (e.g., irregular freelance income alone) NEVER triggers Elevated.
 * - Supportive, non-judgmental wording; never a credit default or medical/psychological diagnosis.
 */
export function assessFinancialStress(params: {
  features: FinancialFeatures;
  reviewStatus?: ReviewStatus;
  reviewerNotes?: string;
  thresholds?: Partial<StressThresholds>;
}): StressAlert {
  const { features, reviewStatus = "new", reviewerNotes } = params;
  const th: StressThresholds = { ...DEFAULT_STRESS_THRESHOLDS, ...params.thresholds };

  const indicators: StressIndicator[] = [
    {
      code: "expense_growth",
      label: "Recent Expense Increase",
      observedValue: `+${round2(features.expenseGrowthPct)}%`,
      baseline: `< +${th.expenseGrowthPct}% vs prior avg`,
      trend:
        features.expenseGrowthPct >= 15
          ? "rising"
          : features.expenseGrowthPct <= -5
            ? "falling"
            : "stable",
      triggered: features.expenseGrowthPct >= th.expenseGrowthPct,
      severityPoints:
        features.expenseGrowthPct >= th.expenseGrowthPct
          ? clamp(Math.round(18 + (features.expenseGrowthPct - th.expenseGrowthPct) * 0.5), 18, 28)
          : features.expenseGrowthPct >= 12
            ? 8
            : 0,
      maxPoints: 28,
      detail:
        features.expenseGrowthPct >= th.expenseGrowthPct
          ? `Your recent monthly expenses (${formatINR(features.recent30DayExpenses)}) increased compared to your earlier average (${formatINR(features.prior30DayExpenses)}).`
          : `Recent spending is within a comfortable range relative to your prior monthly baseline.`,
      supportiveSuggestion:
        "Review groceries, utilities, and one-off healthcare costs to see which expenses are temporary.",
    },
    {
      code: "savings_decline",
      label: "Savings Rate Trend",
      observedValue: `${formatPct(features.savingsRatePct)} (Δ ${features.savingsRateDeltaPct >= 0 ? "+" : ""}${round2(features.savingsRateDeltaPct)} pts)`,
      baseline: `Prior avg ${formatPct(features.previousSavingsRatePct)}`,
      trend:
        features.savingsRateDeltaPct <= -6
          ? "falling"
          : features.savingsRateDeltaPct >= 4
            ? "rising"
            : "stable",
      triggered:
        features.savingsRateDeltaPct <= th.savingsDeclinePct ||
        features.savingsRatePct < th.lowSavingsRatePct,
      severityPoints:
        features.savingsRateDeltaPct <= th.savingsDeclinePct &&
        features.savingsRatePct < th.lowSavingsRatePct
          ? 24
          : features.savingsRateDeltaPct <= th.savingsDeclinePct
            ? 15
            : features.savingsRatePct < th.lowSavingsRatePct
              ? 12
              : 0,
      maxPoints: 24,
      detail:
        features.savingsRateDeltaPct <= th.savingsDeclinePct
          ? `Your savings rate declined from ${formatPct(features.previousSavingsRatePct)} to ${formatPct(features.savingsRatePct)}.`
          : `Your monthly savings trend remains steady relative to recent months.`,
      supportiveSuggestion:
        "Temporarily setting a smaller, realistic monthly budget target can help rebuild breathing room.",
    },
    {
      code: "emi_burden",
      label: "EMI Commitments",
      observedValue: `${formatPct(features.emiToIncomeRatioPct)} of income (${formatINR(features.emiCommitments)})`,
      baseline: `< ${th.emiBurdenPct}% of monthly income`,
      trend: features.emiToIncomeRatioPct >= th.emiBurdenPct ? "rising" : "stable",
      triggered: features.emiToIncomeRatioPct >= th.emiBurdenPct,
      severityPoints:
        features.emiToIncomeRatioPct >= 42
          ? 26
          : features.emiToIncomeRatioPct >= th.emiBurdenPct
            ? 18
            : features.emiToIncomeRatioPct >= 25
              ? 6
              : 0,
      maxPoints: 26,
      detail:
        features.emiToIncomeRatioPct >= th.emiBurdenPct
          ? `Upcoming EMI commitments take up ${formatPct(features.emiToIncomeRatioPct)} of your average monthly income and may need attention.`
          : `Your EMI commitments stay manageable relative to monthly income.`,
      supportiveSuggestion:
        "Avoid adding new credit commitments right now and mark upcoming EMI due dates ahead of salary credit.",
    },
    {
      code: "balance_buffer",
      label: "Available Balance Buffer",
      observedValue: `${features.availableBalanceMonths.toFixed(1)} months of expenses`,
      baseline: `≥ ${th.lowBalanceMonths} months cushion`,
      trend: features.availableBalanceMonths < th.lowBalanceMonths ? "falling" : "stable",
      triggered: features.availableBalanceMonths < th.lowBalanceMonths,
      severityPoints:
        features.availableBalanceMonths < 0.5
          ? 20
          : features.availableBalanceMonths < th.lowBalanceMonths
            ? 12
            : 0,
      maxPoints: 20,
      detail:
        features.availableBalanceMonths < th.lowBalanceMonths
          ? `Your current available balance (${formatINR(features.currentBalance)}) covers under ${th.lowBalanceMonths} months of recent expenses.`
          : `Available balance provides a reasonable short-term cushion.`,
      supportiveSuggestion:
        "Keep essential bill money separated from discretionary spending until your buffer reaches at least 2 months.",
    },
    {
      code: "income_variability",
      label: "Income Consistency",
      observedValue: `CV ${features.incomeVariabilityCv.toFixed(2)}`,
      baseline: `< ${th.incomeVariabilityCv} (typical salaried pattern)`,
      trend: features.incomeVariabilityCv >= th.incomeVariabilityCv ? "volatile" : "stable",
      triggered: features.incomeVariabilityCv >= th.incomeVariabilityCv,
      severityPoints: features.incomeVariabilityCv >= th.incomeVariabilityCv ? 10 : 0,
      maxPoints: 10,
      detail:
        features.incomeVariabilityCv >= th.incomeVariabilityCv
          ? `Your monthly inflows fluctuate noticeably — common for self-employed earners, so affordability checks stay extra cautious.`
          : `Your monthly income pattern has been consistent.`,
      supportiveSuggestion:
        "Base recurring commitments on your lowest typical income month rather than peak months.",
    },
  ];

  const triggeredCount = indicators.filter((i) => i.triggered).length;
  const compositeScore = clamp(
    indicators.reduce((sum, i) => sum + i.severityPoints, 0),
    0,
    100
  );

  // Safeguard: require >= 2 triggered indicators (and score >= 50) for Elevated
  const insufficientData = features.avgMonthlyIncome === 0 && features.recent30DayExpenses === 0;
  let level: StressLevel = "normal";
  if (!insufficientData) {
    if (triggeredCount >= 3 || (triggeredCount >= 2 && compositeScore >= 50)) {
      level = "elevated";
    } else if (triggeredCount >= 2 || compositeScore >= 24) {
      level = "watch";
    }
  }

  const summary = insufficientData
    ? "Add a sample month of activity or record transactions to unlock personalised wellness tracking."
    : level === "elevated"
      ? "Several recent indicators suggest your monthly budget and upcoming commitments may need extra attention. Promotional lending offers are paused automatically."
      : level === "watch"
        ? "One or two patterns, such as variable income or modest spending shifts, are worth keeping an eye on so your cushion stays comfortable."
        : "Your recent income, expenses, and savings patterns look steady with healthy breathing room.";

  const supportiveInterventions =
    level === "elevated"
      ? [
          "Review your monthly budget and separate essential vs one-off costs.",
          "Check upcoming EMI dates so no payment catches you by surprise.",
          "Pause discretionary recurring subscriptions temporarily.",
          "Request a supportive, no-obligation check-in from VyaktiFin support.",
        ]
      : level === "watch"
        ? [
            "Keep a flexible 2-month dry-spell buffer for quieter income months.",
            "Review recurring payments and set gentle spending reminders.",
            "Continue tracking monthly goals without taking on unnecessary fixed EMIs.",
          ]
        : [
            "Keep up your consistent monthly savings habit.",
            "Consider reviewing long-term goals once a quarter.",
          ];

  const explanation = buildExplanation({
    engine: "stress",
    entityId: `stress_${features.customerId}`,
    customerSummary: summary,
    bankTechnicalSummary: `Early-warning band=${level.toUpperCase()} (score=${compositeScore}/100, triggered=${triggeredCount}/5). Multi-signal corroboration enforced; never used as a default score.`,
    triggeringFeatures: indicators.map((i) => ({
      feature: i.label,
      observedValue: i.observedValue,
      baseline: i.baseline,
      contribution: i.severityPoints,
      impact: i.triggered ? "negative" : "neutral",
      note: i.detail,
    })),
    rulesApplied: [
      "Single indicator cannot classify Elevated",
      "Supportive non-judgmental copy enforced",
      level === "elevated"
        ? "Credit/lending promotion suppression activated"
        : "Standard monitoring band",
    ],
    scoreBreakdown: Object.fromEntries(indicators.map((i) => [i.code, i.severityPoints])),
    finalOutcome: `${level.toUpperCase()} (${compositeScore}/100)`,
    suppressionReasons: level === "elevated" ? ["SUPPRESSED_STRESS"] : [],
    modelVersion: STRESS_MODEL_VERSION,
  });

  return {
    id: `stress_${features.customerId}`,
    customerId: features.customerId,
    level,
    compositeScore,
    indicators,
    triggeredCount,
    summary,
    supportiveInterventions,
    reviewStatus,
    reviewerNotes,
    explanation,
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  };
}
