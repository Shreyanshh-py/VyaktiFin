"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { ArrowLeft, RefreshCw, Send } from "lucide-react";
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
} from "recharts";
import { formatCategoryLabel, formatDateShort, formatINR, formatPct } from "@/lib/utils";
import { Badge, Button, Card, PageSkeleton } from "@/components/ui/primitives";
import { ExplanationPanel } from "@/components/shared/explanation-panel";
import { useVyaktiFin } from "@/components/providers/vyaktifin-provider";
import type { CustomerIntelligenceBundle, TransactionRecord } from "@/types/domain";

interface InternalNote {
  id: string;
  case_type: string;
  author_name: string;
  note: string;
  created_at: string;
}

interface DecisionRow {
  id: string;
  decision_type: string;
  engine_version: string;
  outcome: string;
  customer_summary: string;
  created_at: string;
}

interface Customer360Payload {
  bundle: CustomerIntelligenceBundle;
  transactions: TransactionRecord[];
  internalNotes: InternalNote[];
  decisionRecords: DecisionRow[];
}

export default function Customer360DetailPage() {
  const params = useParams<{ id: string }>();
  const { toast } = useVyaktiFin();
  const [data, setData] = useState<Customer360Payload | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [recalcBusy, setRecalcBusy] = useState(false);

  const [noteType, setNoteType] = useState<"wellness" | "fraud">("wellness");
  const [noteText, setNoteText] = useState("");
  const [noteBusy, setNoteBusy] = useState(false);

  const load = useCallback(async () => {
    try {
      const res = await fetch(`/api/v1/bank/customers/${params.id}`, { cache: "no-store" });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || "Unable to open Customer 360.");
      setData(json as Customer360Payload);
      setError(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load Customer 360.");
    }
  }, [params.id]);

  useEffect(() => {
    void load();
  }, [load]);

  async function handleRecalculate() {
    setRecalcBusy(true);
    try {
      const res = await fetch("/api/v1/internal/features/recalculate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ customerId: params.id, runFullIntelligence: true }),
      });
      if (!res.ok) {
        const j = (await res.json()) as { error?: string };
        toast(j.error ?? "Recalculation requires Super Admin permission.", "warning");
        return;
      }
      toast("Intelligence snapshots and decisions recalculated.");
      await load();
    } finally {
      setRecalcBusy(false);
    }
  }

  async function handleAddNote(e: React.FormEvent) {
    e.preventDefault();
    if (!data || noteText.trim().length < 3) return;
    setNoteBusy(true);
    try {
      const caseId =
        noteType === "fraud"
          ? data.bundle.fraudCases[0]?.id ?? data.bundle.profile.id
          : data.bundle.profile.id;
      const res = await fetch("/api/v1/bank/cases/notes", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          caseType: noteType,
          caseId,
          customerId: data.bundle.profile.id,
          note: noteText.trim(),
        }),
      });
      const json = (await res.json()) as { error?: string };
      if (!res.ok) {
        toast(json.error ?? "Could not save note.", "error");
        return;
      }
      setNoteText("");
      toast("Internal note recorded (hidden from consumer).");
      await load();
    } finally {
      setNoteBusy(false);
    }
  }

  if (error) {
    return (
      <div className="space-y-4">
        <Link href="/bank/customers" className="inline-flex items-center gap-1.5 text-xs text-muted-foreground hover:text-foreground">
          <ArrowLeft className="h-3.5 w-3.5" /> Back to directory
        </Link>
        <p className="rounded-md border border-red-600/30 bg-red-500/10 p-4 text-sm text-red-700 dark:text-red-300">
          {error}
        </p>
      </div>
    );
  }

  if (!data) return <PageSkeleton />;

  const { bundle, transactions, internalNotes, decisionRecords } = data;
  const { profile, account, features, segments, consents, recommendations, suppressedRecommendations, stressAlert, fraudAlerts } = bundle;

  return (
    <div className="space-y-8">
      <div className="border-b border-border pb-5">
        <Link href="/bank/customers" className="inline-flex items-center gap-1.5 text-xs font-medium text-muted-foreground hover:text-foreground">
          <ArrowLeft className="h-3.5 w-3.5" /> Back to customer directory
        </Link>
        <div className="mt-3 flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3.5">
            <div className="flex h-12 w-12 items-center justify-center rounded-md border border-border bg-muted text-sm font-semibold text-foreground">
              {profile.avatarInitials}
            </div>
            <div>
              <h1 className="font-display text-3xl font-medium tracking-tight text-foreground">
                {profile.fullName}
              </h1>
              <p className="text-xs text-muted-foreground">
                {profile.occupation}, {profile.city} ({profile.tier}), language {profile.preferredLocale.toUpperCase()}
              </p>
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {segments.map((s) => (
              <Badge key={s.code} tone="teal">{s.label}</Badge>
            ))}
            <Button variant="outline" size="sm" onClick={() => void handleRecalculate()} disabled={recalcBusy}>
              <RefreshCw className={`h-3.5 w-3.5 ${recalcBusy ? "animate-spin" : ""}`} />
              Recalculate
            </Button>
          </div>
        </div>
      </div>

      {/* Hairline KPI Row */}
      <div className="grid grid-cols-2 divide-y divide-border border-y border-border lg:grid-cols-4 lg:divide-x lg:divide-y-0">
        <div className="py-4 pr-4">
          <div className="text-xs text-muted-foreground">Account balance</div>
          <div className="mt-1 text-2xl font-semibold tabular-nums text-foreground">{formatINR(account.balance)}</div>
          <div className="text-[11px] tabular-nums text-muted-foreground">{account.accountNumberMasked}</div>
        </div>
        <div className="py-4 pl-4 lg:px-4">
          <div className="text-xs text-muted-foreground">Avg monthly income</div>
          <div className="mt-1 text-2xl font-semibold tabular-nums text-foreground">{formatINR(features.avgMonthlyIncome)}</div>
          <div className="text-[11px] tabular-nums text-muted-foreground">Variability CV {features.incomeVariabilityCv.toFixed(2)}</div>
        </div>
        <div className="py-4 pr-4 lg:px-4">
          <div className="text-xs text-muted-foreground">Recent 30d expenses</div>
          <div className="mt-1 text-2xl font-semibold tabular-nums text-foreground">{formatINR(features.recent30DayExpenses)}</div>
          <div className={`text-[11px] tabular-nums ${features.expenseGrowthPct >= 25 ? "text-amber-600 dark:text-amber-400" : "text-muted-foreground"}`}>
            {features.expenseGrowthPct >= 0 ? "+" : ""}{features.expenseGrowthPct}% vs baseline
          </div>
        </div>
        <div className="py-4 pl-4 lg:pl-4">
          <div className="text-xs text-muted-foreground">Health score · EMI ratio</div>
          <div className="mt-1 text-2xl font-semibold tabular-nums text-foreground">
            {features.healthScore ?? 0}/100
          </div>
          <div className="text-[11px] tabular-nums text-muted-foreground">
            EMI {formatPct(features.emiToIncomeRatioPct)} ({formatINR(features.emiCommitments)}/mo)
          </div>
        </div>
      </div>

      {/* Charts & Consents */}
      <div className="grid gap-6 lg:grid-cols-12">
        <Card className="p-5 lg:col-span-7">
          <h2 className="mb-3 text-sm font-semibold text-foreground">Income vs expense history</h2>
          <div className="h-56 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={features.monthlySeries}>
                <CartesianGrid strokeDasharray="2 4" stroke="var(--line-hairline)" vertical={false} />
                <XAxis dataKey="label" tick={{ fontSize: 11, fill: "var(--ink-secondary)" }} axisLine={false} tickLine={false} />
                <YAxis tick={{ fontSize: 11, fill: "var(--ink-secondary)" }} axisLine={false} tickLine={false} tickFormatter={(v: number) => `₹${Math.round(v / 1000)}k`} />
                <Tooltip formatter={(v: number) => formatINR(v)} />
                <Bar dataKey="income" name="Income" fill="#2A9D6F" radius={[3, 3, 0, 0]} />
                <Bar dataKey="expenses" name="Expenses" fill="#64748B" radius={[3, 3, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </Card>

        <Card className="p-5 lg:col-span-5">
          <h2 className="mb-3 text-sm font-semibold text-foreground">Consent permissions</h2>
          <div className="divide-y divide-border">
            {consents.map((c) => (
              <div key={c.id} className="flex items-center justify-between py-2.5 text-xs">
                <span className="font-medium text-foreground">{c.title}</span>
                <Badge tone={c.status === "granted" ? "success" : "warning"}>{c.status}</Badge>
              </div>
            ))}
          </div>
        </Card>
      </div>

      {/* Recent Transactions + Internal Reviewer Notes */}
      <div className="grid gap-6 lg:grid-cols-12">
        <Card className="p-5 lg:col-span-7">
          <h2 className="mb-3 text-sm font-semibold text-foreground">
            Recent persisted transactions ({transactions.length})
          </h2>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-border text-muted-foreground">
                <tr>
                  <th className="py-2 pr-3 font-medium">Merchant</th>
                  <th className="py-2 pr-3 font-medium">Category</th>
                  <th className="py-2 pr-3 font-medium">Date</th>
                  <th className="py-2 text-right font-medium">Amount</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {transactions.slice(0, 10).map((t) => (
                  <tr key={t.id}>
                    <td className="py-2.5 pr-3 font-medium text-foreground">{t.merchant}</td>
                    <td className="py-2.5 pr-3 text-muted-foreground">{formatCategoryLabel(t.category)}</td>
                    <td className="py-2.5 pr-3 tabular-nums text-muted-foreground">{formatDateShort(t.timestamp)}</td>
                    <td className={`py-2.5 text-right font-semibold tabular-nums ${t.type === "credit" ? "text-primary" : "text-foreground"}`}>
                      {t.type === "credit" ? "+" : "-"}{formatINR(t.amount)}
                    </td>
                  </tr>
                ))}
                {transactions.length === 0 && (
                  <tr>
                    <td colSpan={4} className="py-6 text-center text-muted-foreground">
                      No transactions recorded yet.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </Card>

        <Card className="p-5 lg:col-span-5">
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-sm font-semibold text-foreground">Internal reviewer notes</h2>
            <Badge tone="neutral">Bank only</Badge>
          </div>
          <p className="mt-1 text-[11px] text-muted-foreground">
            Saved in PostgreSQL and never exposed to the consumer application.
          </p>

          <form onSubmit={handleAddNote} className="mt-3 space-y-2.5">
            <select
              value={noteType}
              onChange={(e) => setNoteType(e.target.value as "wellness" | "fraud")}
              aria-label="Note category"
              className="w-full rounded-md border border-input bg-background px-3 py-1.5 text-xs text-foreground"
            >
              <option value="wellness">Wellness review note</option>
              <option value="fraud">Fraud investigation note</option>
            </select>
            <textarea
              value={noteText}
              onChange={(e) => setNoteText(e.target.value)}
              rows={2}
              placeholder="Record internal assessment or outreach summary"
              className="w-full rounded-md border border-input bg-background px-3 py-2 text-xs text-foreground"
            />
            <Button type="submit" size="sm" disabled={noteBusy || noteText.trim().length < 3}>
              <Send className="h-3.5 w-3.5" />
              Save note
            </Button>
          </form>

          <div className="mt-4 space-y-2.5 border-t border-border pt-3">
            {internalNotes.map((n) => (
              <div key={n.id} className="rounded-md bg-muted/50 p-2.5 text-xs">
                <div className="flex items-center justify-between gap-2 text-[11px] text-muted-foreground">
                  <span className="font-medium text-foreground">{n.author_name}</span>
                  <span>{n.case_type}</span>
                </div>
                <p className="mt-1 text-foreground">{n.note}</p>
              </div>
            ))}
            {internalNotes.length === 0 && (
              <p className="text-xs text-muted-foreground">No internal notes recorded yet.</p>
            )}
          </div>
        </Card>
      </div>

      {/* Recommendations, Fraud & Stress */}
      <div className="grid gap-6 lg:grid-cols-2">
        <Card className="p-5">
          <h2 className="mb-3 text-sm font-semibold text-foreground">
            Recommendations ({recommendations.length} eligible, {suppressedRecommendations.length} suppressed)
          </h2>
          <div className="divide-y divide-border text-xs">
            {recommendations.map((r) => (
              <div key={r.id} className="flex items-center justify-between py-2.5">
                <div>
                  <div className="font-semibold text-foreground">{r.productName}</div>
                  <div className="text-muted-foreground">{r.reasonCode}</div>
                </div>
                <Badge tone="success">{r.relevanceScore}/100</Badge>
              </div>
            ))}
            {suppressedRecommendations.slice(0, 4).map((r) => (
              <div key={r.id} className="flex items-center justify-between py-2.5 opacity-80">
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
          <h2 className="mb-3 text-sm font-semibold text-foreground">
            Recent immutable decision records ({decisionRecords.length})
          </h2>
          <div className="divide-y divide-border text-xs">
            {decisionRecords.slice(0, 6).map((d) => (
              <div key={d.id} className="py-2.5">
                <div className="flex items-center justify-between">
                  <span className="font-semibold capitalize text-foreground">{d.decision_type}</span>
                  <span className="tabular-nums text-muted-foreground">{d.engine_version}</span>
                </div>
                <p className="mt-0.5 text-muted-foreground">{d.customer_summary}</p>
              </div>
            ))}
            {decisionRecords.length === 0 && (
              <p className="py-4 text-muted-foreground">
                Click Recalculate above to generate persisted feature snapshots and decision records.
              </p>
            )}
          </div>
          {fraudAlerts.length > 0 && (
            <div className="mt-4 rounded-md border border-red-600/30 bg-red-500/10 p-3 text-xs text-red-700 dark:text-red-300">
              Active anomaly: {fraudAlerts[0]!.merchant} ({formatINR(fraudAlerts[0]!.amount)}, score {fraudAlerts[0]!.anomalyScore}/100)
            </div>
          )}
        </Card>
      </div>

      <Card className="p-5">
        <h2 className="mb-3 text-sm font-semibold text-foreground">
          Financial stress explanation ({stressAlert.level})
        </h2>
        <ExplanationPanel explanation={stressAlert.explanation} mode="bank" />
      </Card>
    </div>
  );
}
