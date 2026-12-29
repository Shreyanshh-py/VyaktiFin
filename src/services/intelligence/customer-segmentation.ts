import type {
  CustomerProfile,
  FinancialFeatures,
  SegmentAssignment,
} from "@/types/domain";

/**
 * Behavioural customer segmentation using strictly derived financial features
 * and explicit goals/preferences. Never uses protected characteristics.
 */
export function segmentCustomer(
  profile: CustomerProfile,
  features: FinancialFeatures
): SegmentAssignment[] {
  const segments: SegmentAssignment[] = [];

  if (features.savingsRatePct >= 20 && features.incomeVariabilityCv < 0.25) {
    segments.push({
      code: "consistent_saver",
      label: "Consistent Saver",
      description: "Maintains a steady monthly surplus with predictable income.",
      confidence: Math.min(96, Math.round(65 + features.savingsRatePct * 0.9)),
      reasons: [
        `Current savings rate is ${features.savingsRatePct.toFixed(1)}% (target ≥ 20%).`,
        `Income variability (CV ${features.incomeVariabilityCv.toFixed(2)}) is low and stable.`,
      ],
    });
  }

  if (features.expenseGrowthPct >= 18) {
    segments.push({
      code: "growing_spender",
      label: "Growing Spender",
      description: "Recent monthly expenses rose noticeably compared to earlier months.",
      confidence: Math.min(95, Math.round(58 + features.expenseGrowthPct * 0.9)),
      reasons: [
        `Recent spending increased by ${features.expenseGrowthPct.toFixed(1)}% versus historical average.`,
      ],
    });
  }

  if (features.incomeVariabilityCv >= 0.28 || profile.employmentType === "self_employed") {
    segments.push({
      code: "irregular_income_earner",
      label: "Irregular Income Earner",
      description: "Variable month-to-month cash inflows requiring flexible buffers rather than rigid commitments.",
      confidence: Math.min(96, Math.round(62 + features.incomeVariabilityCv * 70)),
      reasons: [
        `Income coefficient of variation is ${features.incomeVariabilityCv.toFixed(2)} (threshold ≥ 0.28).`,
        `Employment profile: ${profile.employmentType.replace("_", " ")}.`,
      ],
    });
  }

  if (profile.goals.length > 0 && features.monthlySavings > 0) {
    segments.push({
      code: "goal_oriented_planner",
      label: "Goal-Oriented Planner",
      description: "Actively tracks one or more personal or business savings goals with positive monthly surplus.",
      confidence: 86,
      reasons: [
        `Tracks ${profile.goals.length} active financial goal(s) including "${profile.goals[0]!.title}".`,
        `Positive recent monthly surplus of ₹${Math.round(features.monthlySavings).toLocaleString("en-IN")}.`,
      ],
    });
  }

  const stressTriggerCount = [
    features.expenseGrowthPct >= 25,
    features.savingsRateDeltaPct <= -10,
    features.emiToIncomeRatioPct >= 35,
    features.availableBalanceMonths < 0.8,
  ].filter(Boolean).length;

  if (stressTriggerCount >= 2) {
    segments.push({
      code: "financially_stretched",
      label: "Financially Stretched",
      description: "Currently experiencing multiple simultaneous cash-flow pressures; supportive care prioritised over sales.",
      confidence: Math.min(95, 65 + stressTriggerCount * 8),
      reasons: [
        `${stressTriggerCount} simultaneous pressure signals detected (EMI ratio ${features.emiToIncomeRatioPct.toFixed(1)}%, expense growth ${features.expenseGrowthPct.toFixed(1)}%).`,
      ],
    });
  }

  const latestMonthIso =
    features.monthlySeries[features.monthlySeries.length - 1]?.month ?? null;
  const anchorMs = latestMonthIso
    ? new Date(`${latestMonthIso}-28T12:00:00Z`).getTime()
    : Date.now();
  const memberAgeDays = (anchorMs - new Date(profile.memberSince).getTime()) / (1000 * 60 * 60 * 24);
  const txnCount = features.totalTransactionCount ?? 99;
  if (txnCount < 12 || memberAgeDays < 90 || segments.length === 0) {
    segments.push({
      code: "new_digital_user",
      label: "New Digital User",
      description: "Benefits from clear explanations, guided banking journeys, and simple visual cues.",
      confidence: txnCount < 5 ? 88 : 78,
      reasons: [
        txnCount < 12
          ? `Early transaction history (${txnCount} recorded transactions) — keeping guidance clear and approachable.`
          : `Account relationship started on ${profile.memberSince}.`,
      ],
    });
  }

  return segments.sort((a, b) => b.confidence - a.confidence);
}
