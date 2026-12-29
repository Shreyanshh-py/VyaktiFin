"use client";

import React from "react";
import { ShieldCheck, Scale, CheckCircle2, AlertCircle } from "lucide-react";
import { useBankData } from "@/lib/hooks/use-bank-data";
import { Badge, Card, MetricCard, PageSkeleton } from "@/components/ui/primitives";

const REGULATORY_MATRIX = [
  { area: "DPDP Act, 2023 and Rules, 2025", status: "Technical readiness simulated", detail: "Granular, revocable purpose consent toggles wired to engine gates; formal legal notices and DPO governance require banking partner review." },
  { area: "RBI Digital Lending Directions, 2025", status: "Partial demo safeguard", detail: "Suppresses lending offers under elevated stress and avoids fabricated approvals; KFS, LSP registration, and bureau flows require regulated lender." },
  { area: "RBI Account Aggregator Framework", status: "Architecture-ready", detail: "Repository abstraction supports consent-driven FIU ingestion later; zero live AA connections in this demo." },
  { area: "RBI KYC Master Directions", status: "Simulation only", detail: "Walkthrough explains KYC safely without collecting Aadhaar, PAN, or biometrics." },
  { area: "Payment Data Residency", status: "Future deployment requirement", detail: "Production deployments must pin storage inside Indian regions (e.g., ap-south-1 / Mumbai) per applicable mandates." },
];

export default function ResponsibleAIPage() {
  const { data, loading } = useBankData();

  if (loading && !data) return <PageSkeleton />;
  if (!data) return null;

  const { overview, modelVersions, bundles } = data;
  const acceptanceRate =
    overview.recommendationsActive + overview.recommendationsAccepted + overview.recommendationsDismissed > 0
      ? Math.round(
          (overview.recommendationsAccepted /
            (overview.recommendationsActive +
              overview.recommendationsAccepted +
              overview.recommendationsDismissed)) *
            100
        )
      : 0;

  // Fairness cohort breakdown (live from seeded n=5 cohort)
  const tierGroups = ["Tier 1", "Tier 2", "Tier 3"].map((tier) => {
    const group = bundles.filter((b) => b.profile.tier === tier);
    const activeCount = group.reduce((s, b) => s + b.recommendations.length, 0);
    const suppressedCount = group.reduce((s, b) => s + b.suppressedRecommendations.length, 0);
    const elevatedCount = group.filter((b) => b.stressAlert.level === "elevated").length;
    return { tier, count: group.length, activeCount, suppressedCount, elevatedCount };
  });

  return (
    <div className="space-y-6">
      <div className="border-b border-border pb-4">
        <h1 className="font-display text-3xl font-medium tracking-tight text-foreground">
          Responsible AI and Regulatory Readiness
        </h1>
        <p className="mt-1 text-xs text-muted-foreground">
          Operational transparency, active model safeguards, fairness cohort breakdown, and compliance boundaries.
        </p>
      </div>

      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <MetricCard
          label="Recommendations suppressed"
          value={String(overview.recommendationsSuppressed)}
          subtext="Stress, consent, affordability gates"
          tone="warning"
        />
        <MetricCard
          label="Human review rate"
          value={`${overview.humanReviewRate}%`}
          subtext="Non-normal stress alerts reviewed"
        />
        <MetricCard
          label="Recommendation engagement"
          value={`${acceptanceRate}%`}
          subtext={`${overview.recommendationsDismissed} dismissed`}
        />
        <MetricCard
          label="Consent withdrawals"
          value={String(overview.consentWithdrawalCount)}
          subtext="Enforced in real time"
        />
      </div>

      {/* Live Fairness Cohort Table */}
      <Card className="p-5">
        <div className="mb-1 flex items-center justify-between gap-2">
          <h2 className="text-sm font-semibold text-foreground">
            Cohort monitoring table (illustrative demo sample, n={bundles.length})
          </h2>
          <Badge tone="neutral">No protected attributes used</Badge>
        </div>
        <p className="mb-3 text-xs text-muted-foreground">
          Tracks whether recommendations and suppressions behave transparently across city tiers.
          Statistical parity claims require a large production cohort.
        </p>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-border bg-muted/40 text-muted-foreground">
              <tr>
                <th className="px-3 py-2 font-medium">City tier</th>
                <th className="px-3 py-2 text-right font-medium">Profiles</th>
                <th className="px-3 py-2 text-right font-medium">Eligible recs</th>
                <th className="px-3 py-2 text-right font-medium">Suppressed recs</th>
                <th className="px-3 py-2 text-right font-medium">Elevated stress</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {tierGroups.map((row) => (
                <tr key={row.tier}>
                  <td className="px-3 py-2.5 font-medium text-foreground">{row.tier}</td>
                  <td className="px-3 py-2.5 text-right tabular-nums">{row.count}</td>
                  <td className="px-3 py-2.5 text-right tabular-nums text-primary">{row.activeCount}</td>
                  <td className="px-3 py-2.5 text-right tabular-nums text-amber-700 dark:text-amber-400">{row.suppressedCount}</td>
                  <td className="px-3 py-2.5 text-right tabular-nums">{row.elevatedCount}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>

      <Card className="p-5">
        <div className="mb-3 flex items-center gap-2">
          <Scale className="h-4 w-4 text-primary" />
          <h2 className="text-sm font-semibold text-foreground">
            Active engine versions and implemented safeguards
          </h2>
        </div>
        <div className="grid gap-3 md:grid-cols-2">
          {modelVersions.map((mv) => (
            <div key={mv.id} className="rounded-md border border-border p-4">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <div className="text-sm font-semibold text-foreground">{mv.component}</div>
                  <div className="text-[11px] text-muted-foreground">{mv.algorithm}</div>
                </div>
                <Badge tone="teal">{mv.version}</Badge>
              </div>
              <ul className="mt-3 space-y-1 text-xs text-muted-foreground">
                {mv.safeguards.map((sg) => (
                  <li key={sg} className="flex items-start gap-1.5">
                    <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-primary" />
                    <span>{sg}</span>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
      </Card>

      <Card className="p-5">
        <div className="mb-3 flex items-center gap-2">
          <ShieldCheck className="h-4 w-4 text-primary" />
          <h2 className="text-sm font-semibold text-foreground">
            Indian regulatory readiness matrix (not certified)
          </h2>
        </div>
        <p className="mb-3 text-xs text-muted-foreground">
          Demonstrates technical readiness only. Not RBI-certified, DPDP-certified, a licensed bank, or an authorised Account Aggregator.
        </p>
        <div className="divide-y divide-border text-xs">
          {REGULATORY_MATRIX.map((row) => (
            <div key={row.area} className="grid gap-2 py-3 md:grid-cols-12 md:items-center">
              <div className="font-semibold text-foreground md:col-span-4">{row.area}</div>
              <div className="md:col-span-3">
                <Badge tone="info">{row.status}</Badge>
              </div>
              <div className="text-muted-foreground md:col-span-5">{row.detail}</div>
            </div>
          ))}
        </div>
      </Card>

      <Card className="border-amber-600/30 bg-amber-500/10 p-4">
        <div className="flex items-start gap-2.5 text-xs">
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-amber-700 dark:text-amber-400" />
          <div className="text-foreground">
            <strong>Fairness methodology:</strong> Segmentation and recommendation scoring explicitly
            exclude religion, caste, gender, and marital status. Production rollout requires
            scheduled fairness audits across urban/rural cohorts and regional languages.
          </div>
        </div>
      </Card>
    </div>
  );
}
