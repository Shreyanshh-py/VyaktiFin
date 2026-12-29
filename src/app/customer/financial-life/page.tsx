"use client";

import React, { useEffect, useMemo, useState } from "react";
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
  PieChart,
  Pie,
  Cell,
  LineChart,
  Line,
} from "recharts";
import { Target, Repeat, Activity, Download } from "lucide-react";
import { useVyaktiFin } from "@/components/providers/vyaktifin-provider";
import { getLocalizedCategoryLabel, getPageCopy } from "@/lib/i18n/page-labels";
import { formatDateShort, formatINR, formatPct } from "@/lib/utils";
import { Badge, Button, Card, MetricCard, PageSkeleton } from "@/components/ui/primitives";
import { ActivityStudioButton } from "@/components/customer/activity-studio";
import type { CustomerIntelligenceBundle, TransactionRecord } from "@/types/domain";

const COLORS = ["#2A9D6F", "#475569", "#64748B", "#C27803", "#1E6F5C", "#94A3B8", "#334155"];

const WINDOWS = [
  { label: "7 days", days: 7 },
  { label: "30 days", days: 30 },
  { label: "90 days", days: 90 },
  { label: "6 months", days: 180 },
];

export default function FinancialLifePage() {
  const { activeCustomerId, ready, locale } = useVyaktiFin();
  const copy = getPageCopy(locale).financialLife;
  const formatCategoryLabel = (cat: TransactionRecord["category"]) =>
    getLocalizedCategoryLabel(cat, locale);
  const [windowDays, setWindowDays] = useState(180);
  const [selectedCategory, setSelectedCategory] = useState<string>("all");
  const [bundle, setBundle] = useState<CustomerIntelligenceBundle | null>(null);
  const [transactions, setTransactions] = useState<TransactionRecord[]>([]);

  const loadWindow = React.useCallback((days: number) => {
    fetch(`/api/v1/me?windowDays=${days}`, { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : null))
      .then((d: { bundle: CustomerIntelligenceBundle; transactions: TransactionRecord[] } | null) => {
        if (!d) return;
        setBundle(d.bundle);
        setTransactions(d.transactions);
      })
      .catch(() => {});
  }, []);

  useEffect(() => {
    loadWindow(windowDays);
  }, [activeCustomerId, windowDays, loadWindow]);

  function exportStatementCsv() {
    const header = "date,merchant,category,type,amount_inr,description";
    const rows = transactions.map((t) =>
      [t.timestamp.slice(0, 10), t.merchant, t.category, t.type, t.amount, t.description]
        .map((v) => `"${String(v).replace(/"/g, '""')}"`)
        .join(",")
    );
    const blob = new Blob([[header, ...rows].join("\n")], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "vyaktifin-statement.csv";
    a.click();
    URL.revokeObjectURL(url);
  }

  const filteredTxns = useMemo(() => {
    if (selectedCategory === "all") return transactions;
    return transactions.filter((t) => t.category === selectedCategory);
  }, [transactions, selectedCategory]);

  if (!ready || !bundle) return <PageSkeleton />;

  const { features, profile } = bundle;
  const recurringTxns = transactions.filter((t) => t.isRecurring && t.type === "debit");
  const uniqueRecurring = Array.from(new Map(recurringTxns.map((t) => [t.merchant, t])).values());

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
        <div>
          <h1 className="font-display text-3xl font-medium tracking-tight text-foreground">
            {copy.title}
          </h1>
          <p className="text-xs text-muted-foreground">{copy.subtitle}</p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <ActivityStudioButton label="Log activity" size="sm" onComplete={() => loadWindow(windowDays)} />
          <Button variant="outline" size="sm" onClick={exportStatementCsv} disabled={transactions.length === 0}>
            <Download className="h-3.5 w-3.5" />
            Export CSV
          </Button>
          <div className="flex items-center gap-1 rounded-md border border-border bg-card p-1">
            {WINDOWS.map((w) => (
              <button
                key={w.days}
                type="button"
                onClick={() => setWindowDays(w.days)}
                className={`rounded px-2.5 py-1 text-xs font-medium transition-colors ${
                  windowDays === w.days
                    ? "bg-foreground text-background"
                    : "text-muted-foreground hover:bg-muted hover:text-foreground"
                }`}
              >
                {w.label}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* KPI Row */}
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <MetricCard
          label="Avg Monthly Income"
          value={formatINR(features.avgMonthlyIncome)}
          subtext={`Consistency CV: ${features.incomeVariabilityCv.toFixed(2)}`}
          icon={<Activity className="h-4 w-4" />}
        />
        <MetricCard
          label="Avg Monthly Expenses"
          value={formatINR(features.avgMonthlyExpenses)}
          subtext={`Recent change: ${features.expenseGrowthPct >= 0 ? "+" : ""}${features.expenseGrowthPct}%`}
          tone={features.expenseGrowthPct >= 25 ? "warning" : "default"}
        />
        <MetricCard
          label="Savings Rate"
          value={formatPct(features.savingsRatePct)}
          subtext={`Prior avg: ${formatPct(features.previousSavingsRatePct)}`}
          tone={features.savingsRatePct >= 20 ? "success" : "warning"}
        />
        <MetricCard
          label="Recurring Obligations"
          value={`${features.recurringPaymentCount} items`}
          subtext={`EMI: ${formatINR(features.emiCommitments)} / mo`}
          icon={<Repeat className="h-4 w-4" />}
        />
      </div>

      {/* Charts Row 1 */}
      <div className="grid gap-4 lg:grid-cols-12">
        <Card className="p-5 lg:col-span-7">
          <h2 className="text-sm font-semibold text-foreground">Monthly Income vs Expenses</h2>
          <p className="mb-4 text-xs text-muted-foreground">Derived cash-flow comparison</p>
          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={features.monthlySeries}>
                <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" />
                <XAxis dataKey="label" tick={{ fontSize: 11, fill: "hsl(var(--muted-foreground))" }} />
                <YAxis tick={{ fontSize: 11, fill: "hsl(var(--muted-foreground))" }} tickFormatter={(v: number) => `₹${Math.round(v / 1000)}k`} />
                <Tooltip formatter={(v: number) => formatINR(v)} />
                <Bar dataKey="income" name="Income" fill="#2A9D6F" radius={[4, 4, 0, 0]} />
                <Bar dataKey="expenses" name="Expenses" fill="#64748B" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </Card>

        <Card className="p-5 lg:col-span-5">
          <h2 className="text-sm font-semibold text-foreground">Spending Distribution</h2>
          <p className="mb-2 text-xs text-muted-foreground">Click a category pill below to filter timeline</p>
          <div className="h-52 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={features.categoryBreakdown}
                  dataKey="amount"
                  nameKey="category"
                  cx="50%"
                  cy="50%"
                  innerRadius={48}
                  outerRadius={78}
                >
                  {features.categoryBreakdown.map((_, i) => (
                    <Cell key={i} fill={COLORS[i % COLORS.length]} />
                  ))}
                </Pie>
                <Tooltip formatter={(v: number) => formatINR(v)} />
              </PieChart>
            </ResponsiveContainer>
          </div>
          <div className="flex flex-wrap gap-1.5">
            <button
              type="button"
              onClick={() => setSelectedCategory("all")}
              className={`rounded-full border px-2.5 py-0.5 text-[11px] font-medium ${
                selectedCategory === "all" ? "border-foreground bg-foreground text-background" : "border-border text-muted-foreground hover:text-foreground"
              }`}
            >
              All
            </button>
            {features.categoryBreakdown.slice(0, 6).map((c) => (
              <button
                key={c.category}
                type="button"
                onClick={() => setSelectedCategory(c.category)}
                className={`rounded-full border px-2.5 py-0.5 text-[11px] font-medium ${
                  selectedCategory === c.category ? "border-foreground bg-foreground text-background" : "border-border text-muted-foreground hover:text-foreground"
                }`}
              >
                {formatCategoryLabel(c.category)} ({c.percentage}%)
              </button>
            ))}
          </div>
        </Card>
      </div>

      {/* Savings Trend + Financial Goals */}
      <div className="grid gap-4 lg:grid-cols-12">
        <Card className="p-5 lg:col-span-7">
          <h2 className="text-sm font-semibold text-foreground">Savings &amp; Balance Trend</h2>
          <p className="mb-4 text-xs text-muted-foreground">Monthly surplus trajectory</p>
          <div className="h-56 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={features.monthlySeries}>
                <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" />
                <XAxis dataKey="label" tick={{ fontSize: 11, fill: "hsl(var(--muted-foreground))" }} />
                <YAxis tick={{ fontSize: 11, fill: "hsl(var(--muted-foreground))" }} tickFormatter={(v: number) => `₹${Math.round(v / 1000)}k`} />
                <Tooltip formatter={(v: number) => formatINR(v)} />
                <Line type="monotone" dataKey="savings" name="Net Savings" stroke="#197B62" strokeWidth={2.5} dot={{ r: 3 }} />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </Card>

        <Card className="p-5 lg:col-span-5">
          <h2 className="mb-3 flex items-center gap-1.5 text-sm font-semibold text-foreground">
            <Target className="h-4 w-4 text-primary" /> Financial Goals
          </h2>
          <div className="space-y-4">
            {profile.goals.map((g) => {
              const pct = Math.min(100, Math.round((g.currentAmount / g.targetAmount) * 100));
              return (
                <div key={g.id} className="rounded-lg border border-border p-3">
                  <div className="flex items-center justify-between text-xs font-semibold">
                    <span className="text-foreground">{g.title}</span>
                    <span className="tabular-nums text-primary">{pct}%</span>
                  </div>
                  <div className="mt-2 h-2 overflow-hidden rounded-full bg-muted">
                    <div className="h-full rounded-full bg-primary" style={{ width: `${pct}%` }} />
                  </div>
                  <div className="mt-1.5 flex justify-between text-[11px] text-muted-foreground tabular-nums">
                    <span>{formatINR(g.currentAmount)} saved</span>
                    <span>Target {formatINR(g.targetAmount)}</span>
                  </div>
                </div>
              );
            })}
          </div>
        </Card>
      </div>

      {/* Recurring & EMI Overview */}
      <Card className="p-5">
        <h2 className="mb-3 text-sm font-semibold text-foreground">
          EMI &amp; Recurring Payments Overview
        </h2>
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {uniqueRecurring.map((r) => (
            <div key={r.id} className="flex items-center justify-between rounded-lg border border-border p-3">
              <div className="min-w-0">
                <div className="truncate text-xs font-semibold text-foreground">{r.merchant}</div>
                <div className="text-[11px] text-muted-foreground">{formatCategoryLabel(r.category)}</div>
              </div>
              <div className="text-right">
                <div className="text-xs font-semibold tabular-nums text-foreground">{formatINR(r.amount)}</div>
                <Badge tone="neutral">Monthly</Badge>
              </div>
            </div>
          ))}
        </div>
      </Card>

      {/* Transaction Timeline */}
      <Card className="p-5">
        <div className="mb-3 flex items-center justify-between">
          <h2 className="text-sm font-semibold text-foreground">
            Transaction Timeline ({filteredTxns.length})
          </h2>
          {selectedCategory !== "all" && (
            <button
              type="button"
              onClick={() => setSelectedCategory("all")}
              className="text-xs font-medium text-primary hover:underline"
            >
              Clear filter
            </button>
          )}
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-border text-muted-foreground">
              <tr>
                <th className="py-2 pr-3 font-medium">Date</th>
                <th className="py-2 pr-3 font-medium">Merchant</th>
                <th className="py-2 pr-3 font-medium">Category</th>
                <th className="py-2 text-right font-medium">Amount</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {filteredTxns.slice(0, 25).map((t) => (
                <tr key={t.id}>
                  <td className="py-2.5 pr-3 text-muted-foreground whitespace-nowrap">
                    {formatDateShort(t.timestamp)}
                  </td>
                  <td className="py-2.5 pr-3 font-medium text-foreground">
                    {t.merchant}
                    {t.flaggedForReview && <Badge tone="danger" className="ml-2">Flagged</Badge>}
                  </td>
                  <td className="py-2.5 pr-3 text-muted-foreground">
                    {formatCategoryLabel(t.category)}
                  </td>
                  <td
                    className={`py-2.5 text-right font-semibold tabular-nums whitespace-nowrap ${
                      t.type === "credit" ? "text-emerald-700 dark:text-emerald-400" : "text-foreground"
                    }`}
                  >
                    {t.type === "credit" ? "+" : "-"}
                    {formatINR(t.amount)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>
    </div>
  );
}
