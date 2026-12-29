import type {
  CategorySpend,
  FinancialFeatures,
  MonthlyCashflow,
  TransactionCategory,
  TransactionRecord,
} from "@/types/domain";
import { clamp, round2 } from "@/lib/utils";

export const TXN_MODEL_VERSION = "vyaktifin-txn-v1.5.0";

const DISCRETIONARY_CATEGORIES: Set<TransactionCategory> = new Set([
  "entertainment",
  "shopping",
  "other",
]);

function monthKey(iso: string): string {
  const d = new Date(iso);
  const y = d.getUTCFullYear();
  const m = String(d.getUTCMonth() + 1).padStart(2, "0");
  return `${y}-${m}`;
}

function monthLabel(key: string): string {
  const [y, m] = key.split("-");
  const d = new Date(Date.UTC(Number(y), Number(m) - 1, 15));
  return d.toLocaleDateString("en-IN", { month: "short", year: "2-digit", timeZone: "UTC" });
}

function mean(values: number[]): number {
  if (values.length === 0) return 0;
  return values.reduce((a, b) => a + b, 0) / values.length;
}

function stdDev(values: number[]): number {
  if (values.length <= 1) return 0;
  const avg = mean(values);
  const variance = values.reduce((acc, v) => acc + (v - avg) ** 2, 0) / values.length;
  return Math.sqrt(variance);
}

function isOpeningDeposit(t: TransactionRecord): boolean {
  if (t.type !== "credit") return false;
  if (t.category === "transfers" && /opening balance|initial deposit/i.test(`${t.merchant} ${t.description}`)) {
    return true;
  }
  return false;
}

/**
 * Deterministic rolling-window feature extraction engine (vyaktifin-txn-v1.5.0).
 * Pure arithmetic — never delegates calculations to an LLM.
 *
 * Accounting invariants:
 * - REVERSED transactions are excluded completely.
 * - Own-account transfers & savings sweeps are excluded from income/expense totals.
 * - Opening balance deposits are treated as liquidity, not recurring earned income.
 * - Refunds offset expenses instead of inflating income.
 * - UTC month bucketing ensures identical outputs across cloud regions (Vercel iad1) and local IST.
 */
export function computeFinancialFeatures(params: {
  customerId: string;
  currentBalance: number;
  transactions: TransactionRecord[];
  monthlyEmiFallback?: number;
  windowDays?: number;
}): FinancialFeatures {
  const { customerId, currentBalance, monthlyEmiFallback = 0, windowDays = 180 } = params;

  const activeTransactions = params.transactions.filter((t) => t.status !== "REVERSED");
  const sorted = [...activeTransactions].sort(
    (a, b) => new Date(a.timestamp).getTime() - new Date(b.timestamp).getTime()
  );

  const anchorTime =
    sorted.length > 0
      ? new Date(sorted[sorted.length - 1]!.timestamp).getTime()
      : Date.now();
  const windowCutoff = anchorTime - windowDays * 24 * 60 * 60 * 1000;
  const filtered = sorted.filter((t) => new Date(t.timestamp).getTime() >= windowCutoff);

  const monthBuckets = new Map<
    string,
    { income: number; expenses: number; savings: number; emi: number; recurringDebits: number; txns: TransactionRecord[] }
  >();

  for (const t of sorted) {
    const key = monthKey(t.timestamp);
    const bucket = monthBuckets.get(key) ?? {
      income: 0,
      expenses: 0,
      savings: 0,
      emi: 0,
      recurringDebits: 0,
      txns: [],
    };
    if (t.isOwnAccountTransfer || t.category === "savings") {
      if (t.category === "savings" && t.type === "debit") {
        bucket.savings += t.amount;
      }
    } else if (isOpeningDeposit(t)) {
      // Account liquidity deposit — intentionally excluded from earned income.
    } else if (t.type === "credit") {
      if (t.isRefund) {
        bucket.expenses = Math.max(0, bucket.expenses - t.amount);
      } else {
        bucket.income += t.amount;
      }
    } else {
      bucket.expenses += t.amount;
      if (t.category === "emi") {
        bucket.emi += t.amount;
      }
      if (t.isRecurring) {
        bucket.recurringDebits += t.amount;
      }
    }
    bucket.txns.push(t);
    monthBuckets.set(key, bucket);
  }

  const orderedMonthKeys = Array.from(monthBuckets.keys()).sort();

  const monthlySeriesRaw: MonthlyCashflow[] = [];
  let runningBalance = currentBalance;
  for (let i = orderedMonthKeys.length - 1; i >= 0; i--) {
    const key = orderedMonthKeys[i]!;
    const b = monthBuckets.get(key)!;
    const netSavings = b.income - b.expenses;
    const savingsRate = b.income > 0 ? round2((netSavings / b.income) * 100) : 0;
    monthlySeriesRaw.unshift({
      month: key,
      label: monthLabel(key),
      income: round2(b.income),
      expenses: round2(b.expenses),
      savings: round2(netSavings),
      savingsRate,
      emi: round2(b.emi),
      endBalance: round2(Math.max(0, runningBalance)),
    });
    runningBalance = runningBalance - netSavings;
  }

  const monthsToKeep = windowDays <= 30 ? 2 : windowDays <= 90 ? 3 : 6;
  const monthlySeries = monthlySeriesRaw.slice(-Math.max(1, monthsToKeep));

  const allIncomes = monthlySeriesRaw.map((m) => m.income).filter((v) => v > 0);
  const allExpenses = monthlySeriesRaw.map((m) => m.expenses);
  const avgMonthlyIncome = round2(mean(allIncomes));
  const incomeStd = stdDev(allIncomes);
  const incomeVariabilityCv = avgMonthlyIncome > 0 ? round2(incomeStd / avgMonthlyIncome) : 0;

  const latestMonth = monthlySeriesRaw[monthlySeriesRaw.length - 1];
  const priorMonths = monthlySeriesRaw.slice(0, -1);
  const recent30DayExpenses = round2(latestMonth?.expenses ?? 0);
  const prior30DayExpenses = round2(
    priorMonths.length > 0 ? mean(priorMonths.map((m) => m.expenses)) : recent30DayExpenses
  );
  const avgMonthlyExpenses = round2(mean(allExpenses));
  const expenseGrowthPct =
    prior30DayExpenses > 0
      ? round2(((recent30DayExpenses - prior30DayExpenses) / prior30DayExpenses) * 100)
      : 0;

  const latestIncome = latestMonth?.income ?? avgMonthlyIncome;
  const monthlySavings = round2(latestIncome - recent30DayExpenses);
  const savingsRatePct =
    latestIncome > 0 ? round2((monthlySavings / latestIncome) * 100) : 0;

  const previousSavingsRatePct =
    priorMonths.length > 0
      ? round2(mean(priorMonths.map((m) => m.savingsRate)))
      : savingsRatePct;
  const savingsRateDeltaPct = round2(savingsRatePct - previousSavingsRatePct);

  const emiCommitments = round2(
    latestMonth && latestMonth.emi > 0 ? latestMonth.emi : monthlyEmiFallback
  );
  const emiToIncomeRatioPct =
    avgMonthlyIncome > 0 ? round2((emiCommitments / avgMonthlyIncome) * 100) : 0;

  const latestBucket = orderedMonthKeys.length
    ? monthBuckets.get(orderedMonthKeys[orderedMonthKeys.length - 1]!)
    : undefined;
  const fixedExpenseRatioPct =
    avgMonthlyIncome > 0 && latestBucket
      ? round2((latestBucket.recurringDebits / avgMonthlyIncome) * 100)
      : 0;

  const startBalance =
    monthlySeriesRaw.length >= 2 ? monthlySeriesRaw[0]!.endBalance : currentBalance;
  const balanceTrendPct =
    startBalance > 0 ? round2(((currentBalance - startBalance) / startBalance) * 100) : 0;

  const availableBalanceMonths =
    recent30DayExpenses > 0 ? round2(currentBalance / recent30DayExpenses) : 6;

  // Daily burn rate & conservative month-end projection
  const burnRateDaily = round2(recent30DayExpenses / 30);
  const anchorDate = new Date(anchorTime);
  const daysInMonth = new Date(Date.UTC(anchorDate.getUTCFullYear(), anchorDate.getUTCMonth() + 1, 0)).getUTCDate();
  const remainingDays = Math.max(0, daysInMonth - anchorDate.getUTCDate());
  const projectedMonthEndBalance = round2(Math.max(0, currentBalance - burnRateDaily * remainingDays));

  // Category breakdown inside filtered window
  const catMap = new Map<TransactionCategory, { amount: number; count: number }>();
  let totalDebitForBreakdown = 0;
  let discretionaryTotal = 0;

  for (const t of filtered) {
    if (t.type !== "debit" || t.category === "savings" || t.isOwnAccountTransfer) continue;
    const prev = catMap.get(t.category) ?? { amount: 0, count: 0 };
    prev.amount += t.amount;
    prev.count += 1;
    catMap.set(t.category, prev);
    totalDebitForBreakdown += t.amount;
    if (DISCRETIONARY_CATEGORIES.has(t.category)) {
      discretionaryTotal += t.amount;
    }
  }

  const categoryBreakdown: CategorySpend[] = Array.from(catMap.entries())
    .map(([category, info]) => ({
      category,
      amount: round2(info.amount),
      percentage:
        totalDebitForBreakdown > 0
          ? round2((info.amount / totalDebitForBreakdown) * 100)
          : 0,
      transactionCount: info.count,
    }))
    .sort((a, b) => b.amount - a.amount);

  const discretionarySpendPct =
    totalDebitForBreakdown > 0
      ? round2((discretionaryTotal / totalDebitForBreakdown) * 100)
      : 0;

  const recurringPaymentCount = new Set(
    sorted.filter((t) => t.type === "debit" && t.isRecurring).map((t) => t.merchant)
  ).size;

  const monthCount = Math.max(1, monthlySeriesRaw.length);
  const transactionFrequencyPerMonth = round2(sorted.length / monthCount);

  const lowBalanceDaysCount = monthlySeriesRaw.filter(
    (m) => m.endBalance < Math.max(25000, avgMonthlyExpenses * 0.5)
  ).length;

  // Transparent composite Financial Health Score (0–100)
  // Components: Savings Rate (35), Buffer Months (25), EMI Headroom (25), Expense Stability (15)
  const hasHistory = avgMonthlyIncome > 0 || recent30DayExpenses > 0;
  const savingsPts = hasHistory ? clamp((savingsRatePct / 30) * 35, 0, 35) : 18;
  const bufferPts = clamp((availableBalanceMonths / 3) * 25, 0, 25);
  const emiPts = hasHistory ? clamp(((50 - emiToIncomeRatioPct) / 50) * 25, 0, 25) : 20;
  const stabPts = hasHistory ? clamp(15 - Math.max(0, expenseGrowthPct) * 0.4, 0, 15) : 10;
  const healthScore = Math.round(clamp(savingsPts + bufferPts + emiPts + stabPts, 0, 100));

  return {
    customerId,
    windowDays,
    computedAt: new Date().toISOString(),
    currentBalance: round2(currentBalance),
    avgMonthlyIncome,
    incomeVariabilityCv,
    avgMonthlyExpenses,
    recent30DayExpenses,
    prior30DayExpenses,
    expenseGrowthPct,
    monthlySavings,
    savingsRatePct,
    previousSavingsRatePct,
    savingsRateDeltaPct,
    emiCommitments,
    emiToIncomeRatioPct,
    balanceTrendPct,
    availableBalanceMonths,
    recurringPaymentCount,
    transactionFrequencyPerMonth,
    categoryBreakdown,
    monthlySeries,
    hasUpcomingEmi: emiCommitments > 0,
    discretionarySpendPct,
    lowBalanceDaysCount,
    burnRateDaily,
    projectedMonthEndBalance,
    fixedExpenseRatioPct,
    healthScore,
    totalTransactionCount: sorted.length,
  };
}
