"use client";

import React, { useState } from "react";
import { useBankData } from "@/lib/hooks/use-bank-data";
import { useVyaktiFin } from "@/components/providers/vyaktifin-provider";
import { formatDateTime, formatINR } from "@/lib/utils";
import { Badge, Button, Card, EmptyState, Modal, PageSkeleton } from "@/components/ui/primitives";
import { ExplanationPanel } from "@/components/shared/explanation-panel";
import { ShieldCheck } from "lucide-react";
import type { FraudAlert, FraudCase } from "@/types/domain";

export default function BankFraudIntelligencePage() {
  const { data, loading, reload } = useBankData();
  const { toast } = useVyaktiFin();
  const [inspect, setInspect] = useState<FraudAlert | null>(null);
  const [busyCaseId, setBusyCaseId] = useState<string | null>(null);
  const [notesByCase, setNotesByCase] = useState<Record<string, string>>({});

  if (loading && !data) return <PageSkeleton />;
  if (!data) return null;

  const allAlerts = data.bundles.flatMap((b) =>
    b.fraudAlerts.map((a) => ({ ...a, customerName: b.profile.fullName }))
  );

  async function updateCase(caseId: string, status: FraudCase["status"]) {
    setBusyCaseId(caseId);
    try {
      const analystNotes =
        notesByCase[caseId]?.trim() ||
        `Updated by simulated analyst to ${status.replace(/_/g, " ")}.`;
      const res = await fetch("/api/bank/fraud-cases", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ caseId, status, analystNotes }),
      });
      if (!res.ok) throw new Error();
      await reload();
      toast(`Fraud case updated to ${status.replace(/_/g, " ")}.`);
    } catch {
      toast("Failed to update fraud case.", "error");
    } finally {
      setBusyCaseId(null);
    }
  }

  return (
    <div className="space-y-6">
      <div className="border-b border-border pb-4">
        <h1 className="font-display text-3xl font-medium tracking-tight text-foreground">
          Fraud Intelligence
        </h1>
        <p className="mt-1 text-xs text-muted-foreground">
          MAD statistical anomalies and customer-verified investigation cases. Zero autonomous freezes.
        </p>
      </div>

      <Card className="p-5">
        <h2 className="mb-3 text-sm font-semibold text-foreground">
          Detected anomaly alerts ({allAlerts.length})
        </h2>
        {allAlerts.length === 0 ? (
          <EmptyState
            icon={<ShieldCheck className="h-5 w-5 text-primary" />}
            title="No active anomaly alerts"
            description="Trigger a suspicious transaction from any customer's Suraksha page to inspect it here."
          />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-border bg-muted/40 text-muted-foreground">
                <tr>
                  <th className="px-3 py-2 font-medium">Customer</th>
                  <th className="px-3 py-2 font-medium">Merchant</th>
                  <th className="px-3 py-2 text-right font-medium">Amount</th>
                  <th className="px-3 py-2 text-right font-medium">Score</th>
                  <th className="px-3 py-2 font-medium">Status</th>
                  <th className="px-3 py-2 text-right font-medium">Signals</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {allAlerts.map((a) => (
                  <tr key={a.id}>
                    <td className="px-3 py-2.5 font-medium text-foreground">{a.customerName}</td>
                    <td className="px-3 py-2.5">
                      <div className="font-medium text-foreground">{a.merchant}</div>
                      <div className="text-[11px] text-muted-foreground">{formatDateTime(a.transactionTimestamp)}</div>
                    </td>
                    <td className="px-3 py-2.5 text-right font-semibold tabular-nums">{formatINR(a.amount)}</td>
                    <td className="px-3 py-2.5 text-right font-semibold tabular-nums text-red-700 dark:text-red-400">
                      {a.anomalyScore}/100
                    </td>
                    <td className="px-3 py-2.5">
                      <Badge
                        tone={
                          a.status === "recognised"
                            ? "success"
                            : a.status === "under_investigation"
                              ? "warning"
                              : "danger"
                        }
                      >
                        {a.status.replace(/_/g, " ")}
                      </Badge>
                    </td>
                    <td className="px-3 py-2.5 text-right">
                      <Button size="sm" variant="outline" onClick={() => setInspect(a)}>
                        Explain
                      </Button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>

      <Card className="p-5">
        <h2 className="mb-3 text-sm font-semibold text-foreground">
          Investigation cases ({data.fraudCases.length})
        </h2>
        {data.fraudCases.length === 0 ? (
          <p className="text-xs text-muted-foreground">
            No cases opened yet. When a customer reports an unrecognised payment in Suraksha, a case appears here.
          </p>
        ) : (
          <div className="space-y-3">
            {data.fraudCases.map((fc) => (
              <div key={fc.id} className="rounded-md border border-border p-4 text-xs">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <span className="font-semibold text-foreground">Case {fc.id}</span>
                    <span className="ml-2 text-muted-foreground">Alert: {fc.alertId}</span>
                  </div>
                  <Badge tone={fc.status.startsWith("closed") ? "success" : "warning"}>
                    {fc.status.replace(/_/g, " ")}
                  </Badge>
                </div>
                <p className="mt-1 text-muted-foreground">{fc.customerFeedback}</p>
                {fc.analystNotes && (
                  <p className="mt-1 text-[11px] text-primary">Saved note: {fc.analystNotes}</p>
                )}
                <textarea
                  value={notesByCase[fc.id] ?? ""}
                  onChange={(e) =>
                    setNotesByCase((prev) => ({ ...prev, [fc.id]: e.target.value }))
                  }
                  rows={2}
                  placeholder="Optional analyst investigation note before updating status..."
                  className="mt-3 w-full rounded-md border border-input bg-background p-2 text-xs text-foreground"
                />
                <div className="mt-3 flex flex-wrap gap-2">
                  {(["reviewed", "escalated", "closed_recognised", "closed_fraud_confirmed"] as FraudCase["status"][]).map((st) => (
                    <Button
                      key={st}
                      size="sm"
                      disabled={busyCaseId === fc.id}
                      variant={fc.status === st ? "primary" : "outline"}
                      onClick={() => void updateCase(fc.id, st)}
                    >
                      {st.replace(/_/g, " ")}
                    </Button>
                  ))}
                </div>
              </div>
            ))}
          </div>
        )}
      </Card>

      <Modal
        open={Boolean(inspect)}
        onClose={() => setInspect(null)}
        title={inspect ? `MAD anomaly details · ${inspect.merchant}` : ""}
        subtitle={inspect ? `Anomaly score ${inspect.anomalyScore}/100` : ""}
      >
        {inspect && <ExplanationPanel explanation={inspect.explanation} mode="bank" />}
      </Modal>
    </div>
  );
}
