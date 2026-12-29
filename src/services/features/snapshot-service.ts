import { getSupabaseAdmin } from "@/lib/supabase/server";
import { computeFinancialFeatures } from "@/services/intelligence/transaction-intelligence";
import { DEFAULT_TENANT_ID } from "@/lib/security/permissions";
import type { FinancialFeatures, TransactionRecord } from "@/types/domain";

export const FEATURE_WINDOWS = [7, 30, 90, 180] as const;

export interface MappedDbTransaction extends TransactionRecord {
  status: "PENDING" | "POSTED" | "REVERSED";
  source: "DEMO" | "BANK" | "ACCOUNT_AGGREGATOR";
  isOwnAccountTransfer: boolean;
  isRefund: boolean;
  sourceTransactionId?: string;
}

export function mapDbTransactionRow(row: Record<string, unknown>): MappedDbTransaction {
  return {
    id: String(row.id),
    customerId: String(row.customer_id),
    accountId: String(row.account_id),
    amount: Number(row.amount),
    type: String(row.type) as TransactionRecord["type"],
    category: String(row.category) as TransactionRecord["category"],
    merchant: String(row.merchant),
    description: String(row.description),
    timestamp: String(row.occurred_at),
    isRecurring: Boolean(row.is_recurring),
    isNewMerchant: Boolean(row.is_new_merchant),
    deviceTag: (row.device_tag ?? "known_mobile") as TransactionRecord["deviceTag"],
    locationCity: row.location_city ? String(row.location_city) : undefined,
    status: (row.status ?? "POSTED") as "PENDING" | "POSTED" | "REVERSED",
    source: (row.source ?? "DEMO") as "DEMO" | "BANK" | "ACCOUNT_AGGREGATOR",
    isOwnAccountTransfer: Boolean(row.is_own_account_transfer),
    isRefund: Boolean(row.is_refund),
    sourceTransactionId: row.source_transaction_id ? String(row.source_transaction_id) : undefined,
    createdAt: String(row.created_at),
  };
}

/**
 * Computes and persists rolling-window feature snapshots (7d / 30d / 90d / 180d)
 * into `public.feature_snapshots` and updates `public.financial_features`.
 * Returns the 180-day snapshot ID + computed features.
 */
export async function recalculateCustomerFeatureSnapshots(params: {
  customerId: string;
  tenantId?: string;
}): Promise<{ snapshotId: string | null; featuresByWindow: Record<number, FinancialFeatures> }> {
  const admin = getSupabaseAdmin();
  const tenantId = params.tenantId ?? DEFAULT_TENANT_ID;
  const featuresByWindow: Record<number, FinancialFeatures> = {};

  if (!admin) {
    return { snapshotId: null, featuresByWindow };
  }

  const [{ data: accRows }, { data: profRow }, { data: txRows }] = await Promise.all([
    admin
      .from("accounts")
      .select("balance")
      .eq("customer_id", params.customerId)
      .eq("tenant_id", tenantId),
    admin
      .from("customer_profiles")
      .select("monthly_emi_commitment")
      .eq("id", params.customerId)
      .eq("tenant_id", tenantId)
      .maybeSingle(),
    admin
      .from("transactions")
      .select("id,customer_id,account_id,amount,type,category,merchant,description,occurred_at,is_recurring,is_new_merchant,device_tag,location_city,status,source,is_own_account_transfer,is_refund,source_transaction_id,created_at")
      .eq("customer_id", params.customerId)
      .eq("tenant_id", tenantId)
      .order("occurred_at", { ascending: false }),
  ]);

  const currentBalance = (accRows ?? []).reduce((sum, r) => sum + Number(r.balance ?? 0), 0);
  const emiFallback = Number(profRow?.monthly_emi_commitment ?? 0);
  const transactions = (txRows ?? []).map((r) => mapDbTransactionRow(r as Record<string, unknown>));

  let primarySnapshotId: string | null = null;
  const now = new Date().toISOString();

  for (const w of FEATURE_WINDOWS) {
    const f = computeFinancialFeatures({
      customerId: params.customerId,
      currentBalance,
      transactions,
      monthlyEmiFallback: emiFallback,
      windowDays: w,
    });
    featuresByWindow[w] = f;

    const { data: snap } = await admin
      .from("feature_snapshots")
      .insert({
        tenant_id: tenantId,
        customer_id: params.customerId,
        window_days: w,
        avg_monthly_income: f.avgMonthlyIncome,
        income_variability_cv: f.incomeVariabilityCv,
        avg_monthly_expenses: f.avgMonthlyExpenses,
        expense_growth_pct: f.expenseGrowthPct,
        monthly_savings: f.monthlySavings,
        savings_rate_pct: f.savingsRatePct,
        emi_commitments: f.emiCommitments,
        emi_to_income_ratio_pct: f.emiToIncomeRatioPct,
        balance_trend_pct: f.balanceTrendPct,
        available_balance_months: f.availableBalanceMonths,
        payload: f,
        computed_at: now,
      })
      .select("id")
      .single();

    if (w === 180 && snap) {
      primarySnapshotId = String(snap.id);
    }

    if (w === 30) {
      await admin.from("financial_features").insert({
        customer_id: params.customerId,
        window_days: 30,
        avg_monthly_income: f.avgMonthlyIncome,
        income_variability_cv: f.incomeVariabilityCv,
        avg_monthly_expenses: f.avgMonthlyExpenses,
        expense_growth_pct: f.expenseGrowthPct,
        savings_rate_pct: f.savingsRatePct,
        emi_to_income_ratio_pct: f.emiToIncomeRatioPct,
        balance_trend_pct: f.balanceTrendPct,
        payload: f,
        computed_at: now,
      });
    }
  }

  return { snapshotId: primarySnapshotId, featuresByWindow };
}
