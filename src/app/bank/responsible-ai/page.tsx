"use client";

import React from "react";
import { ShieldCheck, Scale, CheckCircle2, AlertCircle } from "lucide-react";
import { useBankData } from "@/lib/hooks/use-bank-data";
import { Badge, Card, MetricCard, PageSkeleton } from "@/components/ui/primitives";

const REGULATORY_MATRIX = [
  { area: "DPDP Act, 2023 & Rules, 2025", status: "Technical readiness simulated", detail: "Granular, revocable purpose consent toggles wired to engine gates; formal legal notices & DPO governance require banking partner review." },
  { area: "RBI Digital Lending Directions, 2025", status: "Partial demo safeguard", detail: "Suppresses lending offers under elevated stress and avoids fabricated approvals; KFS, LSP registration, and bureau flows require regulated lender." },
  { area: "RBI Account Aggregator Framework", status: "Architecture-ready", detail: "Repository abstraction supports consent-driven FIU ingestion later; zero live AA connections in this demo." },
  { area: "RBI KYC Master Directions", status: "Simulation only", detail: "Walkthrough explains KYC safely without collecting Aadhaar, PAN, or biometrics." },
  { area: "Payment Data Residency", status: "Future deployment requirement", detail: "Production deployments must pin storage inside Indian regions (e.g., ap-south-1 / Mumbai) per applicable mandates." },
];

export default function ResponsibleAIPage() {
  const { data, loading } = useBankData();

  if (loading && !data) return <PageSkeleton />;
  if (!data) return null;

  const { overview, modelVersions } = data;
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

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight text-foreground">
          Responsible AI &amp; Regulatory Readiness
        </h1>
        <p className="text-sm text-muted-foreground">
          Operational transparency, active model safeguards, fairness methodology, and compliance boundaries.
        </p>
      </div>

      {/* Transparency KPIs */}
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <MetricCard
          label="Recommendations Suppressed"
          value={String(overview.recommendationsSuppressed)}
          subtext="Stress, consent & affordability gates"
          tone="warning"
        />
        <MetricCard
          label="Human Review Rate"
          value={`${overview.humanReviewRate}%`}
          subtext="Non-normal stress alerts reviewed"
        />
        <MetricCard
          label="Recommendation Engagement"
          value={`${acceptanceRate}%`}
          subtext={`${overview.recommendationsDismissed} dismissed`}
        />
        <MetricCard
          label="Consent Withdrawals"
          value={String(overview.consentWithdrawalCount)}
          subtext="Enforced in real time"
        />
      </div>

      {/* Model Versions & Safeguards */}
      <Card className="p-5">
        <div className="mb-3 flex items-center gap-2">
          <Scale className="h-4 w-4 text-primary" />
          <h2 className="text-sm font-semibold text-foreground">
            Active Engine Versions &amp; Implemented Safeguards
          </h2>
        </div>
        <div className="grid gap-3 md:grid-cols-2">
          {modelVersions.map((mv) => (
            <div key={mv.id} className="rounded-xl border border-border p-4">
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
                    <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-600" />
                    <span>{sg}</span>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
      </Card>

      {/* Regulatory Readiness vs Future Compliance */}
      <Card className="p-5">
        <div className="mb-3 flex items-center gap-2">
          <ShieldCheck className="h-4 w-4 text-primary" />
          <h2 className="text-sm font-semibold text-foreground">
            Indian Regulatory Readiness Matrix (Not Certified)
          </h2>
        </div>
        <p className="mb-3 text-xs text-muted-foreground">
          VyaktiFin demonstrates technical readiness only. It is NOT RBI-certified, DPDP-certified, a licensed bank, or an authorised Account Aggregator.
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

      {/* Fairness Note */}
      <Card className="border-amber-200 bg-amber-50/50 p-4 dark:border-amber-900 dark:bg-amber-950/20">
        <div className="flex items-start gap-2.5 text-xs">
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-amber-700" />
          <div className="text-amber-900 dark:text-amber-200">
            <strong>Fairness Monitoring Methodology:</strong> Behavioural segmentation and
            recommendation scoring explicitly exclude protected attributes (religion, caste, gender,
            marital status). Production rollout requires ongoing statistical parity audits across
            urban/rural cohorts, income stability tiers, and regional languages.
          </div>
        </div>
      </Card>
    </div>
  );
}
