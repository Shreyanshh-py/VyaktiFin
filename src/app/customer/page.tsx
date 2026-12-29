"use client";

import React, { useState } from "react";
import Link from "next/link";
import {
  ShieldAlert,
  HeartPulse,
  Sparkles,
  Info,
  MessageSquareText,
} from "lucide-react";
import {
  ResponsiveContainer,
  AreaChart,
  Area,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
} from "recharts";
import { useVyaktiFin } from "@/components/providers/vyaktifin-provider";
import { getTranslations } from "@/lib/i18n/translations";
import { formatCategoryLabel, formatDateShort, formatINR, formatPct } from "@/lib/utils";
import {
  Badge,
  Button,
  Card,
  Modal,
  PageSkeleton,
} from "@/components/ui/primitives";
import { ExplanationPanel } from "@/components/shared/explanation-panel";
import { ActivityStudioButton } from "@/components/customer/activity-studio";
import type { RecommendationItem } from "@/types/domain";

export default function CustomerDashboardPage() {
  const { ready, bundle, transactions, locale } = useVyaktiFin();
  const t = getTranslations(locale);
  const [inspectRec, setInspectRec] = useState<RecommendationItem | null>(null);

  if (!ready || !bundle) return <PageSkeleton />;

  const { profile, account, features, recommendations, stressAlert, fraudAlerts, segments } = bundle;
  const visibleRecs = recommendations.filter((r) => r.status !== "dismissed");
  const topRec = visibleRecs[0] ?? null;
  const pendingFraud = fraudAlerts.filter((a) => a.status === "customer_confirmation_pending");
  const latestMonth = features.monthlySeries[features.monthlySeries.length - 1];

  return (
    <div className="space-y-8">
      {/* Clean Header */}
      <div className="flex flex-col justify-between gap-3 border-b border-border pb-5 sm:flex-row sm:items-end">
        <div>
          <h1 className="font-display text-3xl font-medium tracking-[-0.025em] text-foreground">
            {t.dashboard.greetingPrefix} {profile.displayFirstName}
          </h1>
          <p className="mt-1 text-xs text-muted-foreground">
            {profile.occupation}, {profile.city} ({profile.tier})
          </p>
          <div className="mt-2.5 flex flex-wrap gap-1.5">
            {segments.slice(0, 3).map((seg) => (
              <Badge key={seg.code} tone={seg.code === "financially_stretched" ? "warning" : "neutral"}>
                {seg.label}
              </Badge>
            ))}
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <ActivityStudioButton label="Log activity" variant="outline" size="sm" />
          <Link href="/customer/assistant">
            <Button size="sm">
              <MessageSquareText className="h-3.5 w-3.5" />
              Ask {t.nav.assistant}
            </Button>
          </Link>
        </div>
      </div>

      {/* Onboarding Empty Activity Helper for newly registered accounts */}
      {transactions.length <= 2 && (
        <div className="flex flex-col justify-between gap-4 rounded-lg border border-border bg-card p-5 sm:flex-row sm:items-center">
          <div>
            <h2 className="text-sm font-semibold text-foreground">
              Your account is ready — add activity to see live insights
            </h2>
            <p className="mt-1 max-w-[60ch] text-xs leading-relaxed text-muted-foreground">
              Record a custom expense or load one realistic sample month (salary, rent, groceries, utilities, commute, and savings) to populate charts, wellness trends, and recommendations.
            </p>
          </div>
          <ActivityStudioButton label="Add sample activity" variant="primary" size="sm" />
        </div>
      )}

      {/* Urgent Alert */}
      {pendingFraud.length > 0 && (
        <div className="flex flex-col justify-between gap-3 rounded-md border border-red-600/35 bg-red-500/10 p-4 sm:flex-row sm:items-center">
          <div className="flex items-start gap-3">
            <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-red-600 dark:text-red-400" />
            <div>
              <div className="text-sm font-semibold text-foreground">
                Unusual payment: {formatINR(pendingFraud[0]!.amount)} at {pendingFraud[0]!.merchant}
              </div>
              <p className="mt-0.5 text-xs text-muted-foreground">
                Anomaly score {pendingFraud[0]!.anomalyScore}/100. {t.security.alertPrompt}
              </p>
            </div>
          </div>
          <Link href="/customer/security" className="shrink-0">
            <Button variant="danger" size="sm">Verify now</Button>
          </Link>
        </div>
      )}

      {/* Flat Hairline KPI Strip (no padded box-in-box soup) */}
      <div className="grid grid-cols-2 divide-y divide-border border-y border-border md:grid-cols-5 md:divide-x md:divide-y-0">
        <div className="py-4 pr-4">
          <div className="text-xs text-muted-foreground">{t.dashboard.currentBalance}</div>
          <div className="mt-1.5 text-2xl font-semibold tracking-tight tabular-nums text-foreground">
            {formatINR(account.balance)}
          </div>
          <div className="mt-0.5 text-[11px] text-muted-foreground tabular-nums">
            {account.accountNumberMasked}
          </div>
        </div>
        <div className="py-4 pl-4 md:px-4">
          <div className="text-xs text-muted-foreground">{t.dashboard.monthlyIncome}</div>
          <div className="mt-1.5 text-xl font-semibold tracking-tight tabular-nums text-foreground">
            {formatINR(latestMonth?.income ?? features.avgMonthlyIncome)}
          </div>
          <div className="mt-0.5 text-[11px] text-muted-foreground tabular-nums">
            Avg {formatINR(features.avgMonthlyIncome)}
          </div>
        </div>
        <div className="py-4 pr-4 md:px-4">
          <div className="text-xs text-muted-foreground">{t.dashboard.monthlyExpenses}</div>
          <div className="mt-1.5 text-xl font-semibold tracking-tight tabular-nums text-foreground">
            {formatINR(features.recent30DayExpenses)}
          </div>
          <div className={`mt-0.5 text-[11px] tabular-nums ${features.expenseGrowthPct >= 25 ? "text-amber-600 dark:text-amber-400" : "text-muted-foreground"}`}>
            {features.expenseGrowthPct >= 0 ? "+" : ""}{features.expenseGrowthPct}% vs baseline
          </div>
        </div>
        <div className="py-4 pl-4 md:px-4">
          <div className="text-xs text-muted-foreground">{t.dashboard.monthlySavings}</div>
          <div className="mt-1.5 text-xl font-semibold tracking-tight tabular-nums text-foreground">
            {formatINR(features.monthlySavings)}
          </div>
          <div className={`mt-0.5 text-[11px] tabular-nums ${features.savingsRatePct >= 18 ? "text-primary" : "text-amber-600 dark:text-amber-400"}`}>
            {formatPct(features.savingsRatePct)} rate
          </div>
        </div>
        <div className="col-span-2 py-4 md:col-span-1 md:pl-4">
          <div className="text-xs text-muted-foreground">Health score</div>
          <div className="mt-1.5 text-xl font-semibold tracking-tight tabular-nums text-foreground">
            {features.healthScore ?? 0}
            <span className="text-xs font-normal text-muted-foreground">/100</span>
          </div>
          <div className="mt-0.5 text-[11px] text-muted-foreground tabular-nums">
            {features.projectedMonthEndBalance !== undefined
              ? `Proj. ${formatINR(features.projectedMonthEndBalance)}`
              : features.emiCommitments > 0
                ? `${formatPct(features.emiToIncomeRatioPct)} EMI`
                : "No active EMI"}
          </div>
        </div>
      </div>

      {/* Main Chart + Side Status */}
      <div className="grid gap-8 lg:grid-cols-12">
        <div className="lg:col-span-8">
          <div className="mb-4 flex items-center justify-between">
            <div>
              <h2 className="text-sm font-semibold text-foreground">{t.dashboard.financialActivity}</h2>
              <p className="text-xs text-muted-foreground">6-month income and expenditure</p>
            </div>
            <Link href="/customer/financial-life" className="text-xs font-medium text-primary hover:underline">
              {t.dashboard.viewAll}
            </Link>
          </div>
          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={features.monthlySeries}>
                <defs>
                  <linearGradient id="incClean" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#2A9D6F" stopOpacity={0.2} />
                    <stop offset="95%" stopColor="#2A9D6F" stopOpacity={0.01} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="2 4" stroke="var(--line-hairline)" vertical={false} />
                <XAxis dataKey="label" tick={{ fontSize: 11, fill: "var(--ink-secondary)" }} axisLine={false} tickLine={false} />
                <YAxis
                  tick={{ fontSize: 11, fill: "var(--ink-secondary)" }}
                  axisLine={false}
                  tickLine={false}
                  tickFormatter={(v: number) => `₹${Math.round(v / 1000)}k`}
                />
                <Tooltip
                  formatter={(value: number) => formatINR(value)}
                  contentStyle={{
                    borderRadius: 6,
                    borderColor: "var(--line-hairline)",
                    backgroundColor: "var(--surface-panel)",
                    color: "var(--ink-primary)",
                    fontSize: 12,
                  }}
                />
                <Area type="monotone" dataKey="income" name="Income" stroke="#2A9D6F" strokeWidth={2} fill="url(#incClean)" />
                <Area type="monotone" dataKey="expenses" name="Expenses" stroke="#7A868C" strokeWidth={1.75} fill="transparent" strokeDasharray="4 3" />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="divide-y divide-border border-t border-border lg:col-span-4 lg:border-l lg:border-t-0 lg:pl-7">
          <div className="py-5 lg:pt-0">
            <div className="flex items-center justify-between">
              <span className="inline-flex items-center gap-1.5 text-sm font-semibold text-foreground">
                <HeartPulse className="h-4 w-4 text-muted-foreground" />
                {t.dashboard.wellnessStatus}
              </span>
              <Badge
                tone={
                  stressAlert.level === "elevated"
                    ? "warning"
                    : stressAlert.level === "watch"
                      ? "info"
                      : "success"
                }
              >
                {stressAlert.level}
              </Badge>
            </div>
            <p className="mt-2 text-xs leading-relaxed text-muted-foreground">
              {stressAlert.summary}
            </p>
            <Link href="/customer/wellness" className="mt-3 inline-block text-xs font-medium text-primary hover:underline">
              Open wellness details
            </Link>
          </div>

          <div className="py-5">
            <div className="flex items-center justify-between">
              <span className="inline-flex items-center gap-1.5 text-sm font-semibold text-foreground">
                <ShieldAlert className="h-4 w-4 text-muted-foreground" />
                {t.dashboard.securityAlerts}
              </span>
              <Badge tone={pendingFraud.length > 0 ? "danger" : "success"}>
                {pendingFraud.length > 0 ? `${pendingFraud.length} pending` : "Clear"}
              </Badge>
            </div>
            <p className="mt-2 text-xs leading-relaxed text-muted-foreground">
              {pendingFraud.length > 0
                ? `${pendingFraud[0]!.merchant} (${formatINR(pendingFraud[0]!.amount)}) needs confirmation.`
                : t.dashboard.noSecurityAlerts}
            </p>
            <Link href="/customer/security" className="mt-3 inline-block text-xs font-medium text-primary hover:underline">
              Open Suraksha Security
            </Link>
          </div>
        </div>
      </div>

      {/* Recommendation + Transactions */}
      <div className="grid gap-8 border-t border-border pt-7 lg:grid-cols-12">
        <div className="lg:col-span-5">
          <div className="mb-3 flex items-center justify-between">
            <span className="inline-flex items-center gap-1.5 text-sm font-semibold text-foreground">
              <Sparkles className="h-4 w-4 text-muted-foreground" />
              {t.nav.recommendations}
            </span>
            <Link href="/customer/recommendations" className="text-xs font-medium text-primary hover:underline">
              {t.dashboard.viewAll}
            </Link>
          </div>

          {topRec ? (
            <Card className="p-5">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <div className="text-[11px] font-medium uppercase tracking-[0.1em] text-muted-foreground">
                    {topRec.productCategory.replace(/_/g, " ")}
                  </div>
                  <h3 className="mt-1 text-base font-semibold text-foreground">{topRec.productName}</h3>
                </div>
                <span className="text-sm font-semibold tabular-nums text-primary">
                  {topRec.relevanceScore}/100
                </span>
              </div>
              <p className="mt-2 text-xs leading-relaxed text-muted-foreground">
                {topRec.shortExplanation}
              </p>
              <div className="mt-4 flex flex-wrap gap-2">
                <Button size="sm" onClick={() => setInspectRec(topRec)}>
                  <Info className="h-3.5 w-3.5" />
                  {t.dashboard.whySeeingThis}
                </Button>
                <Link href="/customer/recommendations">
                  <Button variant="outline" size="sm">Manage</Button>
                </Link>
              </div>
            </Card>
          ) : (
            <Card className="p-5">
              <h3 className="text-sm font-semibold text-foreground">{t.dashboard.noRecTitle}</h3>
              <p className="mt-1.5 text-xs leading-relaxed text-muted-foreground">
                {t.dashboard.noRecBody}
              </p>
              <Link href="/customer/recommendations" className="mt-3 inline-block text-xs font-medium text-primary hover:underline">
                See why offers are paused
              </Link>
            </Card>
          )}
        </div>

        <div className="lg:col-span-7">
          <div className="mb-3 flex items-center justify-between">
            <h2 className="text-sm font-semibold text-foreground">{t.dashboard.recentTransactions}</h2>
            <Link href="/customer/financial-life" className="text-xs font-medium text-primary hover:underline">
              {t.dashboard.viewAll}
            </Link>
          </div>
          <div className="divide-y divide-border border-t border-border">
            {transactions.slice(0, 6).map((txn) => (
              <div key={txn.id} className="flex items-center justify-between gap-3 py-3">
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <span className="truncate text-sm font-medium text-foreground">
                      {txn.merchant}
                    </span>
                    {txn.flaggedForReview && <Badge tone="danger">Flagged</Badge>}
                  </div>
                  <div className="text-xs text-muted-foreground">
                    {formatCategoryLabel(txn.category)}, {formatDateShort(txn.timestamp)}
                  </div>
                </div>
                <div
                  className={`shrink-0 text-sm font-semibold tabular-nums ${
                    txn.type === "credit" ? "text-primary" : "text-foreground"
                  }`}
                >
                  {txn.type === "credit" ? "+" : "-"}
                  {formatINR(txn.amount)}
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>

      <Modal
        open={Boolean(inspectRec)}
        onClose={() => setInspectRec(null)}
        title={inspectRec ? `Why am I seeing "${inspectRec.productName}"?` : ""}
        subtitle="Derived directly from the hybrid recommendation engine"
      >
        {inspectRec && <ExplanationPanel explanation={inspectRec.explanation} mode="customer" />}
      </Modal>
    </div>
  );
}
