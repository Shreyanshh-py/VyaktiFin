"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
} from "recharts";
import { formatCategoryLabel, formatINR, formatPct } from "@/lib/utils";
import { Badge, Card, MetricCard, PageSkeleton } from "@/components/ui/primitives";
import { ExplanationPanel } from "@/components/shared/explanation-panel";
import type { CustomerIntelligenceBundle } from "@/types/domain";

export default function Customer360DetailPage() {
  const params = useParams<{ id: string }>();
  const [bundle, setBundle] = useState<CustomerIntelligenceBundle | null>(null);

  useEffect(() => {
    fetch(`/api/customer/${params.id}`, { cache: "no-store" })
      .then((r) => r.json())
      .then((d: { bundle: CustomerIntelligenceBundle }) => setBundle(d.bundle))
      .catch(() => {});
  }, [params.id]);

  if (!bundle) return <PageSkeleton />;

  const { profile, account, features, segments, consents, recommendations, suppressedRecommendations, stressAlert, fraudAlerts } = bundle;

  return (
    <div className="space-y-6">
      <div>
        <Link href="/bank/customers" className="inline-flex items-center gap-1 text-xs font-medium text-muted-foreground hover:text-foreground">
          <ArrowLeft className="h-3.5 w-3.5" /> Back to Customer 360
        </Link>
        <div className="mt-2 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="flex h-12 w-12 items-center justify-center rounded-full bg-brand-teal text-sm font-semibold text-white">
              {profile.avatarInitials}
            </div>
            <div>
              <h1 className="text-2xl font-semibold tracking-tight text-foreground">{profile.fullName}</h1>
              <p className="text-xs text-muted-foreground">
                {profile.occupation} · {profile.city} ({profile.tier}) · Locale: {profile.preferredLocale.toUpperCase()} · {profile.scenarioTitle}
              </p>
            </div>
          </div>
          <div className="flex flex-wrap gap-1.5">
            {segments.map((s) => (
              <Badge key={s.code} tone="teal">{s.label} ({s.confidence}%)</Badge>
            ))}
          </div>
        </div>
      </div>

      {/* KPI Summary */}
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <MetricCard label="Current Balance" value={formatINR(account.balance)} subtext={account.accountNumberMasked} />
        <MetricCard label="Avg Monthly Income" value={formatINR(features.avgMonthlyIncome)} subtext={`CV ${features.incomeVariabilityCv.toFixed(2)}`} />
        <MetricCard label="Recent Expenses" value={formatINR(features.recent30DayExpenses)} subtext={`${features.expenseGrowthPct >= 0 ? "+" : ""}${features.expenseGrowthPct}% vs baseline`} tone={features.expenseGrowthPct >= 25 ? "warning" : "default"} />
        <MetricCard label="EMI / Income" value={formatPct(features.emiToIncomeRatioPct)} subtext={`${formatINR(features.emiCommitments)} / mo`} tone={features.emiToIncomeRatioPct >= 35 ? "warning" : "default"} />
      </div>

      {/* Cash-flow & Categories */}
      <div className="grid gap-4 lg:grid-cols-12">
        <Card className="p-5 lg:col-span-7">
          <h2 className="mb-3 text-sm font-semibold text-foreground">Income vs Expense History</h2>
          <div className="h-56 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={features.monthlySeries}>
                <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" />
                <XAxis dataKey="label" tick={{ fontSize: 11, fill: "hsl(var(--muted-foreground))" }} />
                <YAxis tick={{ fontSize: 11, fill: "hsl(var(--muted-foreground))" }} tickFormatter={(v: number) => `₹${Math.round(v / 1000)}k`} />
                <Tooltip formatter={(v: number) => formatINR(v)} />
                <Bar dataKey="income" fill="#197B62" radius={[4, 4, 0, 0]} />
                <Bar dataKey="expenses" fill="#102B38" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </Card>

        <Card className="p-5 lg:col-span-5">
          <h2 className="mb-3 text-sm font-semibold text-foreground">Granular Consent Status</h2>
          <div className="space-y-2 text-xs">
            {consents.map((c) => (
              <div key={c.id} className="flex items-center justify-between rounded-lg border border-border px-3 py-2">
                <span className="font-medium text-foreground">{c.title}</span>
                <Badge tone={c.status === "granted" ? "success" : "warning"}>{c.status}</Badge>
              </div>
            ))}
          </div>
        </Card>
      </div>

      {/* Recommendations & Categories */}
      <div className="grid gap-4 lg:grid-cols-2">
        <Card className="p-5">
          <h2 className="mb-3 text-sm font-semibold text-foreground">
            Recommendations ({recommendations.length} eligible · {suppressedRecommendations.length} suppressed)
          </h2>
          <div className="space-y-2 text-xs">
            {recommendations.map((r) => (
              <div key={r.id} className="flex items-center justify-between rounded-lg border border-border p-2.5">
                <div>
                  <div className="font-semibold text-foreground">{r.productName}</div>
                  <div className="text-muted-foreground">{r.reasonCode} · {r.status}</div>
                </div>
                <Badge tone="success">{r.relevanceScore}/100</Badge>
              </div>
            ))}
            {suppressedRecommendations.slice(0, 4).map((r) => (
              <div key={r.id} className="flex items-center justify-between rounded-lg border border-border bg-muted/40 p-2.5">
                <div>
                  <div className="font-medium text-foreground">{r.productName}</div>
                  <div className="text-muted-foreground">{r.reasonCode}</div>
                </div>
                <Badge tone="warning">Suppressed</Badge>
              </div>
            ))}
          </div>
        </Card>

        <Card className="p-5">
          <h2 className="mb-3 text-sm font-semibold text-foreground">Top Transaction Categories</h2>
          <div className="space-y-2 text-xs">
            {features.categoryBreakdown.slice(0, 6).map((c) => (
              <div key={c.category} className="flex items-center justify-between border-b border-border pb-1.5">
                <span className="text-foreground">{formatCategoryLabel(c.category)}</span>
                <span className="font-semibold tabular-nums">
                  {formatINR(c.amount)} ({c.percentage}%)
                </span>
              </div>
            ))}
          </div>
          {fraudAlerts.length > 0 && (
            <div className="mt-4 rounded-lg border border-red-200 bg-red-50 p-3 text-xs text-red-900 dark:border-red-900 dark:bg-red-950/30 dark:text-red-200">
              Active Fraud Alert: {fraudAlerts[0]!.merchant} ({formatINR(fraudAlerts[0]!.amount)}, Score {fraudAlerts[0]!.anomalyScore}/100)
            </div>
          )}
        </Card>
      </div>

      {/* Stress Explanation */}
      <Card className="p-5">
        <h2 className="mb-3 text-sm font-semibold text-foreground">
          Financial Stress Engine Breakdown ({stressAlert.level.toUpperCase()})
        </h2>
        <ExplanationPanel explanation={stressAlert.explanation} mode="bank" />
      </Card>
    </div>
  );
}
