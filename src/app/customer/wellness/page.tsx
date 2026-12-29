"use client";

import React, { useState } from "react";
import Link from "next/link";
import { HeartPulse, CheckCircle2, LifeBuoy, Info } from "lucide-react";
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
import { formatINR } from "@/lib/utils";
import { Badge, Button, Card, Modal, PageSkeleton } from "@/components/ui/primitives";
import { ExplanationPanel } from "@/components/shared/explanation-panel";

export default function FinancialWellnessPage() {
  const { ready, bundle, activeCustomerId, toast } = useVyaktiFin();
  const [explainOpen, setExplainOpen] = useState(false);
  const [supportOpen, setSupportOpen] = useState(false);
  const [supportMsg, setSupportMsg] = useState("");
  const [submitting, setSubmitting] = useState(false);

  if (!ready || !bundle) return <PageSkeleton />;

  const { stressAlert, features, profile } = bundle;

  async function submitSupport(e: React.FormEvent) {
    e.preventDefault();
    if (supportMsg.trim().length < 5) return;
    setSubmitting(true);
    try {
      const res = await fetch(`/api/customer/${activeCustomerId}/support`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          topic: "wellness",
          subject: `Supportive budget & EMI check-in (${profile.displayFirstName})`,
          message: supportMsg,
        }),
      });
      if (!res.ok) throw new Error();
      toast("Support request submitted. A demo wellness advisor will review it.");
      setSupportOpen(false);
      setSupportMsg("");
    } catch {
      toast("Unable to submit support request.", "error");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-end">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-foreground">
            Financial Wellness
          </h1>
          <p className="text-sm text-muted-foreground">
            Supportive early-warning insights focused on stability, breathing room, and upcoming obligations.
          </p>
        </div>
        <div className="flex gap-2">
          <Button variant="outline" size="sm" onClick={() => setExplainOpen(true)}>
            <Info className="h-3.5 w-3.5" /> Explain logic
          </Button>
          <Button size="sm" onClick={() => setSupportOpen(true)}>
            <LifeBuoy className="h-3.5 w-3.5" /> Request support
          </Button>
        </div>
      </div>

      {/* Status Summary Banner */}
      <Card
        className={`p-5 ${
          stressAlert.level === "elevated"
            ? "border-amber-300 bg-amber-50/70 dark:border-amber-900 dark:bg-amber-950/30"
            : stressAlert.level === "watch"
              ? "border-sky-300 bg-sky-50/60 dark:border-sky-900 dark:bg-sky-950/30"
              : "border-emerald-200 bg-emerald-50/60 dark:border-emerald-900 dark:bg-emerald-950/30"
        }`}
      >
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <HeartPulse className="h-6 w-6 text-primary" />
            <div>
              <div className="flex items-center gap-2">
                <h2 className="text-base font-semibold text-foreground">
                  Current Wellness Band: {stressAlert.level.toUpperCase()}
                </h2>
                <Badge
                  tone={
                    stressAlert.level === "elevated"
                      ? "warning"
                      : stressAlert.level === "watch"
                        ? "info"
                        : "success"
                  }
                >
                  Score {stressAlert.compositeScore}/100
                </Badge>
              </div>
              <p className="mt-1 text-sm text-muted-foreground">{stressAlert.summary}</p>
            </div>
          </div>
          {stressAlert.level === "elevated" && (
            <Badge tone="warning">Lending promotions paused</Badge>
          )}
        </div>
        <p className="mt-3 text-[11px] text-muted-foreground">
          Important: Financial wellness indicators are early supportive signals only—never a medical,
          psychological, or definitive credit-risk diagnosis.
        </p>
      </Card>

      {/* Indicators Grid */}
      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
        {stressAlert.indicators.map((ind) => (
          <Card key={ind.code} className="p-4">
            <div className="flex items-start justify-between gap-2">
              <div className="text-sm font-semibold text-foreground">{ind.label}</div>
              <Badge tone={ind.triggered ? "warning" : "success"}>
                {ind.triggered ? "Attention" : "Steady"}
              </Badge>
            </div>
            <div className="mt-2 text-lg font-semibold tabular-nums text-foreground">
              {ind.observedValue}
            </div>
            <div className="text-[11px] text-muted-foreground">Baseline: {ind.baseline}</div>
            <p className="mt-2 text-xs leading-relaxed text-muted-foreground">{ind.detail}</p>
            <div className="mt-2 border-t border-border pt-2 text-[11px] text-primary">
              Tip: {ind.supportiveSuggestion}
            </div>
          </Card>
        ))}
      </div>

      {/* Balance Trend + Supportive Actions */}
      <div className="grid gap-4 lg:grid-cols-12">
        <Card className="p-5 lg:col-span-7">
          <h2 className="mb-3 text-sm font-semibold text-foreground">Available Balance Trend</h2>
          <div className="h-56 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={features.monthlySeries}>
                <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" />
                <XAxis dataKey="label" tick={{ fontSize: 11, fill: "hsl(var(--muted-foreground))" }} />
                <YAxis tick={{ fontSize: 11, fill: "hsl(var(--muted-foreground))" }} tickFormatter={(v: number) => `₹${Math.round(v / 1000)}k`} />
                <Tooltip formatter={(v: number) => formatINR(v)} />
                <Area type="monotone" dataKey="endBalance" name="Ending Balance" stroke="#197B62" fill="#D8EEE0" strokeWidth={2} />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </Card>

        <Card className="p-5 lg:col-span-5">
          <h2 className="mb-3 text-sm font-semibold text-foreground">Suggested Next Steps</h2>
          <ul className="space-y-2.5 text-xs text-foreground">
            {stressAlert.supportiveInterventions.map((step, i) => (
              <li key={i} className="flex items-start gap-2 rounded-lg border border-border p-2.5">
                <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-primary" />
                <span>{step}</span>
              </li>
            ))}
          </ul>
          <div className="mt-4 flex flex-wrap gap-2">
            <Link href="/customer/financial-life">
              <Button variant="outline" size="sm">Review budget &amp; EMIs</Button>
            </Link>
            <Link href="/customer/assistant">
              <Button variant="secondary" size="sm">Build budget with assistant</Button>
            </Link>
          </div>
        </Card>
      </div>

      <Modal
        open={explainOpen}
        onClose={() => setExplainOpen(false)}
        title="Financial Wellness Engine Explanation"
        subtitle="Multi-signal heuristic requiring corroboration across indicators"
      >
        <ExplanationPanel explanation={stressAlert.explanation} mode="customer" />
      </Modal>

      <Modal
        open={supportOpen}
        onClose={() => setSupportOpen(false)}
        title="Request Supportive Check-in"
        subtitle="Demo only — no real credit bureau or lender record is affected."
        maxWidth="max-w-md"
      >
        <form onSubmit={submitSupport} className="space-y-3">
          <label className="block text-xs font-medium text-foreground">
            How can we help you review your budget or upcoming EMIs?
          </label>
          <textarea
            value={supportMsg}
            onChange={(e) => setSupportMsg(e.target.value)}
            rows={4}
            required
            placeholder="e.g., Please share options to plan for next month's medical and school expenses."
            className="w-full rounded-lg border border-input bg-background p-2.5 text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-ring"
          />
          <div className="flex justify-end gap-2">
            <Button type="button" variant="ghost" size="sm" onClick={() => setSupportOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" size="sm" disabled={submitting}>
              {submitting ? "Sending..." : "Submit request"}
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
