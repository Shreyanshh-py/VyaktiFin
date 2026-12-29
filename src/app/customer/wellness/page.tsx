"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { HeartPulse, CheckCircle2, LifeBuoy, Info, Plus, Trash2 } from "lucide-react";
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
import { getPageCopy } from "@/lib/i18n/page-labels";
import { formatINR } from "@/lib/utils";
import { Badge, Button, Card, Modal, PageSkeleton } from "@/components/ui/primitives";
import { ExplanationPanel } from "@/components/shared/explanation-panel";
import { WhatIfSimulator } from "@/components/customer/what-if-simulator";

export default function FinancialWellnessPage() {
  const { ready, bundle, activeCustomerId, locale, refreshCustomer, toast } = useVyaktiFin();
  const copy = getPageCopy(locale).wellness;

  const [explainOpen, setExplainOpen] = useState(false);
  const [supportOpen, setSupportOpen] = useState(false);
  const [goalOpen, setGoalOpen] = useState(false);
  const [supportMsg, setSupportMsg] = useState("");
  const [submitting, setSubmitting] = useState(false);

  // Goal form
  const [goalTitle, setGoalTitle] = useState("");
  const [goalTarget, setGoalTarget] = useState(100000);
  const [goalCurrent, setGoalCurrent] = useState(10000);
  const [goalDate, setGoalDate] = useState("2027-12-31");
  const [goalCategory, setGoalCategory] = useState<
    "emergency" | "long_term" | "education" | "business" | "home" | "family"
  >("emergency");

  // Budget planner sliders (total = 100%)
  const [essentialsPct, setEssentialsPct] = useState(55);
  const [savingsPct, setSavingsPct] = useState(25);

  useEffect(() => {
    const bt = bundle?.preferences.budgetTarget;
    if (bt) {
      setEssentialsPct(bt.essentialsPct);
      setSavingsPct(bt.savingsPct);
    }
  }, [bundle?.preferences.budgetTarget]);

  if (!ready || !bundle) return <PageSkeleton />;

  const { stressAlert, features, profile } = bundle;
  const flexiblePct = Math.max(0, 100 - essentialsPct - savingsPct);
  const inc = Math.max(1, Math.round(features.avgMonthlyIncome));

  async function saveBudget() {
    if (essentialsPct + savingsPct > 100) {
      toast("Essentials + Savings cannot exceed 100%.", "warning");
      return;
    }
    setSubmitting(true);
    try {
      const res = await fetch(`/api/customer/${activeCustomerId}/budget`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ essentialsPct, savingsPct, flexiblePct }),
      });
      if (!res.ok) throw new Error();
      await refreshCustomer();
      toast("Monthly budget targets saved.");
    } catch {
      toast("Could not save budget targets.", "error");
    } finally {
      setSubmitting(false);
    }
  }

  async function createGoal(e: React.FormEvent) {
    e.preventDefault();
    if (goalTitle.trim().length < 2) return;
    setSubmitting(true);
    try {
      const res = await fetch(`/api/customer/${activeCustomerId}/goals`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: goalTitle.trim(),
          targetAmount: Number(goalTarget),
          currentAmount: Number(goalCurrent),
          targetDate: goalDate,
          category: goalCategory,
        }),
      });
      if (!res.ok) throw new Error();
      await refreshCustomer();
      toast(`Goal "${goalTitle.trim()}" added. Recommendation alignment updated.`);
      setGoalTitle("");
      setGoalOpen(false);
    } catch {
      toast("Unable to add goal.", "error");
    } finally {
      setSubmitting(false);
    }
  }

  async function removeGoal(goalId: string) {
    try {
      const res = await fetch(`/api/customer/${activeCustomerId}/goals`, {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ goalId }),
      });
      if (!res.ok) throw new Error();
      await refreshCustomer();
      toast("Goal removed.");
    } catch {
      toast("Failed to remove goal.", "error");
    }
  }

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
      toast("Support request submitted for demo review.");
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
      <div className="flex flex-col justify-between gap-3 border-b border-border pb-4 sm:flex-row sm:items-end">
        <div>
          <h1 className="font-display text-3xl font-medium tracking-tight text-foreground">
            {copy.title}
          </h1>
          <p className="mt-1 text-xs text-muted-foreground">{copy.subtitle}</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button variant="outline" size="sm" onClick={() => setGoalOpen(true)}>
            <Plus className="h-3.5 w-3.5" /> {copy.addGoal}
          </Button>
          <Button variant="outline" size="sm" onClick={() => setExplainOpen(true)}>
            <Info className="h-3.5 w-3.5" /> {copy.explainLogic}
          </Button>
          <Button size="sm" onClick={() => setSupportOpen(true)}>
            <LifeBuoy className="h-3.5 w-3.5" /> {copy.requestSupport}
          </Button>
        </div>
      </div>

      {/* Status Banner */}
      <Card
        className={`p-5 ${
          stressAlert.level === "elevated"
            ? "border-amber-600/35 bg-amber-500/10"
            : stressAlert.level === "watch"
              ? "border-sky-600/30 bg-sky-500/10"
              : "border-emerald-600/25 bg-emerald-500/10"
        }`}
      >
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <HeartPulse className="h-5 w-5 text-foreground" />
            <div>
              <div className="flex items-center gap-2">
                <h2 className="text-sm font-semibold text-foreground">
                  Wellness band: {stressAlert.level.toUpperCase()}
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
                  {stressAlert.compositeScore}/100
                </Badge>
              </div>
              <p className="mt-1 text-xs text-muted-foreground">{stressAlert.summary}</p>
            </div>
          </div>
          {stressAlert.level === "elevated" && (
            <Badge tone="warning">Lending promotions paused</Badge>
          )}
        </div>
        <p className="mt-3 text-[11px] text-muted-foreground">
          Early supportive signal only. Not a medical, psychological, or credit-risk diagnosis.
        </p>
      </Card>

      {/* Interactive What-If Financial Simulator */}
      <WhatIfSimulator features={features} />

      {/* Indicators */}
      <div className="grid gap-3 md:grid-cols-2 lg:grid-cols-3">
        {stressAlert.indicators.map((ind) => (
          <Card key={ind.code} className="p-4">
            <div className="flex items-start justify-between gap-2">
              <div className="text-xs font-semibold text-foreground">{ind.label}</div>
              <Badge tone={ind.triggered ? "warning" : "success"}>
                {ind.triggered ? "Attention" : "Steady"}
              </Badge>
            </div>
            <div className="mt-2 text-lg font-semibold tabular-nums text-foreground">
              {ind.observedValue}
            </div>
            <div className="text-[11px] text-muted-foreground">Baseline: {ind.baseline}</div>
            <p className="mt-2 text-xs leading-relaxed text-muted-foreground">{ind.detail}</p>
            <p className="mt-2 border-t border-border pt-2 text-[11px] text-primary">
              {ind.supportiveSuggestion}
            </p>
          </Card>
        ))}
      </div>

      {/* Interactive Monthly Budget Planner + Active Goals */}
      <div className="grid gap-4 lg:grid-cols-12">
        <Card className="p-5 lg:col-span-6">
          <h2 className="text-sm font-semibold text-foreground">{copy.budgetPlanner}</h2>
          <p className="mt-1 text-xs text-muted-foreground">
            Based on avg monthly income ({formatINR(inc)}). Allocations total 100%.
          </p>

          <div className="mt-4 space-y-4 text-xs">
            <label className="block">
              <div className="flex justify-between font-medium text-foreground">
                <span>Essentials and EMIs ({essentialsPct}%)</span>
                <span className="tabular-nums">{formatINR((inc * essentialsPct) / 100)}</span>
              </div>
              <input
                type="range"
                min={30}
                max={85}
                value={essentialsPct}
                onChange={(e) => {
                  const next = Number(e.target.value);
                  setEssentialsPct(next);
                  if (next + savingsPct > 100) setSavingsPct(100 - next);
                }}
                className="mt-1.5 w-full accent-primary"
              />
            </label>

            <label className="block">
              <div className="flex justify-between font-medium text-foreground">
                <span>Savings and buffer ({savingsPct}%)</span>
                <span className="tabular-nums text-primary">{formatINR((inc * savingsPct) / 100)}</span>
              </div>
              <input
                type="range"
                min={0}
                max={Math.max(0, 100 - essentialsPct)}
                value={savingsPct}
                onChange={(e) => setSavingsPct(Number(e.target.value))}
                className="mt-1.5 w-full accent-primary"
              />
            </label>

            <div className="flex justify-between border-t border-border pt-3 text-muted-foreground">
              <span>Flexible spending ({flexiblePct}%)</span>
              <span className="font-semibold tabular-nums text-foreground">
                {formatINR((inc * flexiblePct) / 100)}
              </span>
            </div>

            <Button size="sm" disabled={submitting} onClick={() => void saveBudget()}>
              {copy.saveBudget}
            </Button>
          </div>
        </Card>

        <Card className="p-5 lg:col-span-6">
          <div className="mb-3 flex items-center justify-between">
            <h2 className="text-sm font-semibold text-foreground">
              Savings goals ({profile.goals.length})
            </h2>
            <button
              type="button"
              onClick={() => setGoalOpen(true)}
              className="text-xs font-medium text-primary hover:underline"
            >
              + {copy.addGoal}
            </button>
          </div>
          <div className="space-y-3">
            {profile.goals.map((g) => {
              const pct = Math.min(100, Math.round((g.currentAmount / Math.max(1, g.targetAmount)) * 100));
              return (
                <div key={g.id} className="rounded-md border border-border p-3">
                  <div className="flex items-center justify-between gap-2 text-xs">
                    <span className="font-semibold text-foreground">{g.title}</span>
                    <div className="flex items-center gap-2">
                      <span className="tabular-nums text-primary">{pct}%</span>
                      <button
                        type="button"
                        onClick={() => void removeGoal(g.id)}
                        aria-label={`Delete goal ${g.title}`}
                        className="text-muted-foreground hover:text-red-600"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                  <div className="mt-2 h-1.5 rounded bg-muted">
                    <div className="h-1.5 rounded bg-primary" style={{ width: `${pct}%` }} />
                  </div>
                  <div className="mt-1.5 flex justify-between text-[11px] text-muted-foreground tabular-nums">
                    <span>{formatINR(g.currentAmount)} / {formatINR(g.targetAmount)}</span>
                    <span>Target {g.targetDate}</span>
                  </div>
                </div>
              );
            })}
          </div>
        </Card>
      </div>

      {/* Balance Trend + Next Steps */}
      <div className="grid gap-4 lg:grid-cols-12">
        <Card className="p-5 lg:col-span-7">
          <h2 className="mb-3 text-sm font-semibold text-foreground">Available balance trend</h2>
          <div className="h-52 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={features.monthlySeries}>
                <CartesianGrid strokeDasharray="2 4" stroke="var(--line-hairline)" vertical={false} />
                <XAxis dataKey="label" tick={{ fontSize: 11, fill: "var(--ink-secondary)" }} axisLine={false} tickLine={false} />
                <YAxis tick={{ fontSize: 11, fill: "var(--ink-secondary)" }} axisLine={false} tickLine={false} tickFormatter={(v: number) => `₹${Math.round(v / 1000)}k`} />
                <Tooltip formatter={(v: number) => formatINR(v)} />
                <Area type="monotone" dataKey="endBalance" name="Ending Balance" stroke="#2A9D6F" fill="#2A9D6F" fillOpacity={0.14} strokeWidth={2} />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </Card>

        <Card className="p-5 lg:col-span-5">
          <h2 className="mb-3 text-sm font-semibold text-foreground">{copy.nextSteps}</h2>
          <ul className="space-y-2 text-xs text-foreground">
            {stressAlert.supportiveInterventions.map((step, i) => (
              <li key={i} className="flex items-start gap-2 rounded-md border border-border p-2.5">
                <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-primary" />
                <span>{step}</span>
              </li>
            ))}
          </ul>
          <div className="mt-4 flex flex-wrap gap-2">
            <Link href="/customer/financial-life">
              <Button variant="outline" size="sm">Review EMIs</Button>
            </Link>
            <Link href="/customer/assistant">
              <Button variant="secondary" size="sm">Ask assistant</Button>
            </Link>
          </div>
        </Card>
      </div>

      <Modal
        open={explainOpen}
        onClose={() => setExplainOpen(false)}
        title="Financial wellness engine explanation"
        subtitle="Multi-signal heuristic requiring corroboration across indicators"
      >
        <ExplanationPanel explanation={stressAlert.explanation} mode="customer" />
      </Modal>

      <Modal
        open={goalOpen}
        onClose={() => setGoalOpen(false)}
        title={copy.addGoal}
        subtitle="Goals automatically influence recommendation goal-alignment scoring."
        maxWidth="max-w-md"
      >
        <form onSubmit={createGoal} className="space-y-3 text-xs">
          <label className="block">
            <span className="font-medium text-foreground">Goal title</span>
            <input
              required
              value={goalTitle}
              onChange={(e) => setGoalTitle(e.target.value)}
              placeholder="e.g., Monsoon Emergency Buffer"
              className="mt-1 w-full rounded-md border border-input bg-background px-3 py-2 text-sm text-foreground"
            />
          </label>
          <div className="grid grid-cols-2 gap-3">
            <label className="block">
              <span className="font-medium text-foreground">Target (INR)</span>
              <input
                type="number"
                required
                min={1000}
                value={goalTarget}
                onChange={(e) => setGoalTarget(Number(e.target.value))}
                className="mt-1 w-full rounded-md border border-input bg-background px-3 py-2 text-sm text-foreground tabular-nums"
              />
            </label>
            <label className="block">
              <span className="font-medium text-foreground">Saved so far</span>
              <input
                type="number"
                min={0}
                value={goalCurrent}
                onChange={(e) => setGoalCurrent(Number(e.target.value))}
                className="mt-1 w-full rounded-md border border-input bg-background px-3 py-2 text-sm text-foreground tabular-nums"
              />
            </label>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <label className="block">
              <span className="font-medium text-foreground">Category</span>
              <select
                value={goalCategory}
                onChange={(e) => setGoalCategory(e.target.value as typeof goalCategory)}
                className="mt-1 w-full rounded-md border border-input bg-background px-3 py-2 text-xs text-foreground"
              >
                <option value="emergency">Emergency</option>
                <option value="long_term">Long term</option>
                <option value="education">Education</option>
                <option value="business">Business</option>
                <option value="home">Home</option>
                <option value="family">Family</option>
              </select>
            </label>
            <label className="block">
              <span className="font-medium text-foreground">Target date</span>
              <input
                type="date"
                value={goalDate}
                onChange={(e) => setGoalDate(e.target.value)}
                className="mt-1 w-full rounded-md border border-input bg-background px-3 py-2 text-xs text-foreground"
              />
            </label>
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="ghost" size="sm" onClick={() => setGoalOpen(false)}>Cancel</Button>
            <Button type="submit" size="sm" disabled={submitting}>Save goal</Button>
          </div>
        </form>
      </Modal>

      <Modal
        open={supportOpen}
        onClose={() => setSupportOpen(false)}
        title="Request supportive check-in"
        subtitle="Demo only. No credit bureau or real lender record is affected."
        maxWidth="max-w-md"
      >
        <form onSubmit={submitSupport} className="space-y-3">
          <label className="block text-xs font-medium text-foreground">
            Share what you would like help planning around:
          </label>
          <textarea
            value={supportMsg}
            onChange={(e) => setSupportMsg(e.target.value)}
            rows={4}
            required
            placeholder="Example: Help planning for upcoming school fees and monthly EMI dates."
            className="w-full rounded-md border border-input bg-background p-2.5 text-sm text-foreground"
          />
          <div className="flex justify-end gap-2">
            <Button type="button" variant="ghost" size="sm" onClick={() => setSupportOpen(false)}>Cancel</Button>
            <Button type="submit" size="sm" disabled={submitting}>Submit request</Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
