"use client";

import React from "react";
import Link from "next/link";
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
} from "recharts";
import { Users, Sparkles, HeartPulse, ShieldAlert, ArrowRight } from "lucide-react";
import { useBankData } from "@/lib/hooks/use-bank-data";
import { formatDateTime } from "@/lib/utils";
import { Badge, Card, MetricCard, PageSkeleton } from "@/components/ui/primitives";

const PIE_COLORS = ["#2A9D6F", "#C27803", "#B91C1C"];

export default function BankOverviewPage() {
  const { data, loading } = useBankData();

  if (loading && !data) return <PageSkeleton />;
  if (!data) return <div className="text-sm text-red-600">Failed to load overview.</div>;

  const { overview } = data;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-foreground">
            Bank Intelligence Overview
          </h1>
          <p className="text-sm text-muted-foreground">
            Live metrics computed directly from the 5 seeded demo customer profiles and intelligence engines.
          </p>
        </div>
        <Badge tone="info">Actual demo metrics (no synthetic projections)</Badge>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <MetricCard
          label="Total Demo Customers"
          value={String(overview.totalCustomers)}
          subtext={`${overview.activeCustomerProfiles} active profiles`}
          icon={<Users className="h-4 w-4" />}
        />
        <MetricCard
          label="Recommendations Generated"
          value={String(overview.recommendationsGenerated)}
          subtext={`${overview.recommendationsSuppressed} suppressed by safeguards`}
          tone="success"
          icon={<Sparkles className="h-4 w-4" />}
        />
        <MetricCard
          label="Stress Alerts (Elevated)"
          value={String(overview.stressAlertsElevated)}
          subtext={`${overview.stressAlertsWatch} in Watch band`}
          tone={overview.stressAlertsElevated > 0 ? "warning" : "default"}
          icon={<HeartPulse className="h-4 w-4" />}
        />
        <MetricCard
          label="Suspicious Transactions"
          value={String(overview.suspiciousTransactions)}
          subtext={`${overview.openFraudCases} open investigation case(s)`}
          tone={overview.suspiciousTransactions > 0 ? "danger" : "default"}
          icon={<ShieldAlert className="h-4 w-4" />}
        />
      </div>

      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <MetricCard
          label="Onboarding Completion"
          value={`${overview.onboardingCompletionRate}%`}
          subtext={`KYC demo completion: ${overview.kycCompletionRate}%`}
        />
        <MetricCard
          label="Loan Enquiries"
          value={String(overview.loanEnquiryCount)}
          subtext="Illustrative journeys initiated"
        />
        <MetricCard
          label="Consent Withdrawals"
          value={String(overview.consentWithdrawalCount)}
          subtext="Granular opt-outs honored"
        />
        <MetricCard
          label="Assistant Conversations"
          value={String(overview.assistantConversationCount)}
          subtext="Grounded EN/HI/GU sessions"
        />
      </div>

      {/* Charts */}
      <div className="grid gap-4 lg:grid-cols-12">
        <Card className="p-5 lg:col-span-5">
          <h2 className="text-sm font-semibold text-foreground">Recommendation Outcomes</h2>
          <p className="mb-3 text-xs text-muted-foreground">Active vs Saved/Explored vs Suppressed</p>
          <div className="h-56 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={overview.recommendationOutcomes}>
                <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" />
                <XAxis dataKey="status" tick={{ fontSize: 11, fill: "hsl(var(--muted-foreground))" }} />
                <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: "hsl(var(--muted-foreground))" }} />
                <Tooltip />
                <Bar dataKey="count" fill="#2A9D6F" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </Card>

        <Card className="p-5 lg:col-span-4">
          <h2 className="text-sm font-semibold text-foreground">Financial Stress Distribution</h2>
          <p className="mb-3 text-xs text-muted-foreground">Across demo customer cohort</p>
          <div className="h-56 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie data={overview.stressDistribution} dataKey="count" nameKey="level" innerRadius={45} outerRadius={75}>
                  {overview.stressDistribution.map((_, i) => (
                    <Cell key={i} fill={PIE_COLORS[i % PIE_COLORS.length]} />
                  ))}
                </Pie>
                <Tooltip />
              </PieChart>
            </ResponsiveContainer>
          </div>
        </Card>

        <Card className="p-5 lg:col-span-3">
          <h2 className="text-sm font-semibold text-foreground">Language Preferences</h2>
          <p className="mb-3 text-xs text-muted-foreground">Active customer locales</p>
          <div className="space-y-3 pt-2">
            {overview.languageDistribution.map((item) => (
              <div key={item.language} className="space-y-1">
                <div className="flex justify-between text-xs">
                  <span className="font-medium text-foreground">{item.language}</span>
                  <span className="tabular-nums text-muted-foreground">{item.count}</span>
                </div>
                <div className="h-2 rounded-full bg-muted">
                  <div
                    className="h-2 rounded-full bg-primary"
                    style={{ width: `${Math.round((item.count / Math.max(1, overview.totalCustomers)) * 100)}%` }}
                  />
                </div>
              </div>
            ))}
          </div>
        </Card>
      </div>

      {/* Segment Summary + Activity Timeline */}
      <div className="grid gap-4 lg:grid-cols-12">
        <Card className="p-5 lg:col-span-5">
          <div className="mb-3 flex items-center justify-between">
            <h2 className="text-sm font-semibold text-foreground">Behavioural Segments</h2>
            <Link href="/bank/customers" className="inline-flex items-center gap-1 text-xs font-medium text-primary hover:underline">
              Customer 360 <ArrowRight className="h-3 w-3" />
            </Link>
          </div>
          <div className="space-y-2">
            {overview.segmentDistribution.map((seg) => (
              <div key={seg.name} className="flex items-center justify-between rounded-lg border border-border px-3 py-2 text-xs">
                <span className="font-medium text-foreground">{seg.name}</span>
                <Badge tone="teal">{seg.count} customer(s)</Badge>
              </div>
            ))}
          </div>
        </Card>

        <Card className="p-5 lg:col-span-7">
          <div className="mb-3 flex items-center justify-between">
            <h2 className="text-sm font-semibold text-foreground">Recent Activity Timeline</h2>
            <Link href="/bank/audit" className="inline-flex items-center gap-1 text-xs font-medium text-primary hover:underline">
              Full Audit Log <ArrowRight className="h-3 w-3" />
            </Link>
          </div>
          <div className="divide-y divide-border text-xs">
            {overview.recentActivity.slice(0, 7).map((log) => (
              <div key={log.id} className="flex items-start justify-between gap-3 py-2.5">
                <div className="min-w-0">
                  <div className="font-medium text-foreground">{log.action.replace(/_/g, " ")}</div>
                  <div className="truncate text-muted-foreground">{log.description}</div>
                </div>
                <div className="shrink-0 text-right">
                  <Badge
                    tone={
                      log.outcome === "suppressed"
                        ? "warning"
                        : log.outcome === "flagged"
                          ? "danger"
                          : log.outcome === "success"
                            ? "success"
                            : "neutral"
                    }
                  >
                    {log.outcome}
                  </Badge>
                  <div className="mt-0.5 text-[10px] text-muted-foreground">
                    {formatDateTime(log.timestamp)}
                  </div>
                </div>
              </div>
            ))}
          </div>
        </Card>
      </div>
    </div>
  );
}
