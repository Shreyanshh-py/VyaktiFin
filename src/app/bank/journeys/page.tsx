"use client";

import React from "react";
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
} from "recharts";
import { useBankData } from "@/lib/hooks/use-bank-data";
import { Badge, Card, MetricCard, PageSkeleton } from "@/components/ui/primitives";

export default function JourneyAnalyticsPage() {
  const { data, loading } = useBankData();

  if (loading && !data) return <PageSkeleton />;
  if (!data) return null;

  const { journeys, overview, analyticsEvents } = data;
  const byType = ["onboarding", "kyc", "loan_enquiry"].map((t) => {
    const items = journeys.filter((j) => j.type === t);
    return {
      type: t.replace("_", " "),
      completed: items.filter((i) => i.status === "completed").length,
      in_progress: items.filter((i) => i.status === "in_progress").length,
      abandoned: items.filter((i) => i.status === "abandoned").length,
    };
  });

  const abandonedCount = journeys.filter((j) => j.status === "abandoned").length;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight text-foreground">
          Journey Analytics
        </h1>
        <p className="text-sm text-muted-foreground">
          Measured progression across onboarding, simulated KYC, loan enquiries, and vernacular usage.
        </p>
      </div>

      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <MetricCard label="Onboarding Completion" value={`${overview.onboardingCompletionRate}%`} subtext="Measured demo journeys" />
        <MetricCard label="KYC Completion" value={`${overview.kycCompletionRate}%`} subtext="Simulated KYC flows" />
        <MetricCard label="Abandoned Journeys" value={String(abandonedCount)} subtext="Drop-off review candidates" tone={abandonedCount > 0 ? "warning" : "default"} />
        <MetricCard label="Interaction Events" value={String(analyticsEvents.length)} subtext="Locale & journey telemetry" />
      </div>

      <div className="grid gap-4 lg:grid-cols-12">
        <Card className="p-5 lg:col-span-7">
          <h2 className="mb-3 text-sm font-semibold text-foreground">Journey Funnel Status</h2>
          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={byType}>
                <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" />
                <XAxis dataKey="type" tick={{ fontSize: 11, fill: "hsl(var(--muted-foreground))" }} />
                <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: "hsl(var(--muted-foreground))" }} />
                <Tooltip />
                <Bar dataKey="completed" name="Completed" fill="#197B62" radius={[4, 4, 0, 0]} />
                <Bar dataKey="in_progress" name="In Progress" fill="#5C8A9E" radius={[4, 4, 0, 0]} />
                <Bar dataKey="abandoned" name="Abandoned" fill="#C27803" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </Card>

        <Card className="p-5 lg:col-span-5">
          <h2 className="mb-3 text-sm font-semibold text-foreground">Accessibility Observations</h2>
          <p className="text-xs leading-relaxed text-muted-foreground">
            Tracking where customers pause helps teams decide where Hindi/Gujarati assistance and
            step simplification may help. Note: No uplift percentages are claimed without real A/B
            experiment data.
          </p>
          <div className="mt-4 space-y-2 text-xs">
            {journeys.map((j) => (
              <div key={j.id} className="flex items-center justify-between rounded-lg border border-border px-3 py-2">
                <div>
                  <div className="font-medium text-foreground capitalize">{j.type.replace("_", " ")}</div>
                  <div className="text-[11px] text-muted-foreground">
                    Step {j.currentStep}/{j.totalSteps} · Locale: {j.locale.toUpperCase()}
                  </div>
                </div>
                <Badge
                  tone={
                    j.status === "completed"
                      ? "success"
                      : j.status === "abandoned"
                        ? "warning"
                        : "info"
                  }
                >
                  {j.status.replace("_", " ")}
                </Badge>
              </div>
            ))}
          </div>
        </Card>
      </div>
    </div>
  );
}
