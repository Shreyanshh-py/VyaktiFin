"use client";

import React, { useState } from "react";
import { ShieldAlert, ShieldCheck, CheckCircle2, HelpCircle, Zap, Info } from "lucide-react";
import { useVyaktiFin } from "@/components/providers/vyaktifin-provider";
import { getTranslations } from "@/lib/i18n/translations";
import { formatDateTime, formatINR } from "@/lib/utils";
import {
  Badge,
  Button,
  Card,
  EmptyState,
  Modal,
  PageSkeleton,
} from "@/components/ui/primitives";
import { ExplanationPanel } from "@/components/shared/explanation-panel";
import type { FraudAlert } from "@/types/domain";

export default function SurakshaSecurityPage() {
  const { ready, bundle, activeCustomerId, locale, refreshCustomer, toast } = useVyaktiFin();
  const t = getTranslations(locale);
  const [inspectAlert, setInspectAlert] = useState<FraudAlert | null>(null);
  const [confirmReport, setConfirmReport] = useState<FraudAlert | null>(null);
  const [feedback, setFeedback] = useState("");
  const [busy, setBusy] = useState(false);

  if (!ready || !bundle) return <PageSkeleton />;

  const { fraudAlerts, fraudCases, consents } = bundle;
  const fraudConsent =
    consents.find((c) => c.purpose === "fraud_analysis")?.status === "granted";

  async function respond(
    alert: FraudAlert,
    action: "recognised" | "not_recognised" | "contact_support",
    customFeedback?: string
  ) {
    setBusy(true);
    try {
      const res = await fetch(`/api/customer/${activeCustomerId}/fraud`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          alertId: alert.id,
          action,
          feedback: customFeedback?.trim() || undefined,
        }),
      });
      if (!res.ok) throw new Error();
      await refreshCustomer();
      setConfirmReport(null);
      setFeedback("");
      toast(
        action === "recognised"
          ? "Transaction marked as recognised."
          : action === "not_recognised"
            ? "Simulated fraud case created and routed to the Bank Portal."
            : "Security support request created.",
        action === "not_recognised" ? "warning" : "success"
      );
    } catch {
      toast("Failed to record security response.", "error");
    } finally {
      setBusy(false);
    }
  }

  async function simulateAlert() {
    setBusy(true);
    try {
      const res = await fetch(`/api/customer/${activeCustomerId}/fraud`, {
        method: "PUT",
      });
      if (!res.ok) throw new Error();
      await refreshCustomer();
      toast("Simulated suspicious Rs 46,800 late-night debit triggered.", "warning");
    } catch {
      toast("Failed to simulate alert.", "error");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-3 border-b border-border pb-4 sm:flex-row sm:items-end">
        <div>
          <h1 className="font-display text-3xl font-medium tracking-tight text-foreground">
            Suraksha Security
          </h1>
          <p className="mt-1 text-xs text-muted-foreground">
            Statistical anomaly checks using MAD deviation, merchant novelty, timing, and device context.
          </p>
        </div>
        <Button variant="outline" size="sm" onClick={() => void simulateAlert()} disabled={busy || !fraudConsent}>
          <Zap className="h-3.5 w-3.5" />
          Simulate suspicious transaction
        </Button>
      </div>

      {!fraudConsent && (
        <Card className="border-amber-600/30 bg-amber-500/10 p-4 text-xs text-foreground">
          Suraksha anomaly monitoring is paused because Fraud and Security Analysis consent is withdrawn.
        </Card>
      )}

      {fraudAlerts.length === 0 ? (
        <EmptyState
          icon={<ShieldCheck className="h-5 w-5 text-primary" />}
          title="No suspicious transactions detected"
          description="Recent activity aligns with your usual spending baseline. Use 'Simulate suspicious transaction' above to test the verification flow."
        />
      ) : (
        <div className="space-y-4">
          {fraudAlerts.map((alert) => (
            <Card
              key={alert.id}
              className={`p-5 ${
                alert.status === "customer_confirmation_pending"
                  ? "border-red-600/35 bg-red-500/[0.06]"
                  : ""
              }`}
            >
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="flex items-start gap-3">
                  <ShieldAlert className="mt-0.5 h-5 w-5 shrink-0 text-red-600 dark:text-red-400" />
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <h2 className="text-base font-semibold text-foreground">{alert.merchant}</h2>
                      <Badge
                        tone={
                          alert.status === "recognised"
                            ? "success"
                            : alert.status === "under_investigation"
                              ? "warning"
                              : "danger"
                        }
                      >
                        {alert.status.replace(/_/g, " ")}
                      </Badge>
                    </div>
                    <div className="mt-0.5 text-xs text-muted-foreground">
                      {formatDateTime(alert.transactionTimestamp)}, {alert.locationCity}, device: {alert.deviceTag}
                    </div>
                  </div>
                </div>
                <div className="text-right">
                  <div className="text-xl font-semibold tabular-nums text-foreground">
                    {formatINR(alert.amount)}
                  </div>
                  <div className="text-[11px] font-medium text-red-700 dark:text-red-400 tabular-nums">
                    Anomaly score: {alert.anomalyScore}/100
                  </div>
                </div>
              </div>

              <p className="mt-3 text-sm text-foreground">{alert.customerExplanation}</p>

              <div className="mt-3 flex flex-wrap gap-1.5">
                {alert.triggeredSignals
                  .filter((s) => s.contribution > 0)
                  .map((sig, i) => (
                    <Badge key={i} tone="warning">
                      {sig.feature} (+{sig.contribution})
                    </Badge>
                  ))}
              </div>

              <div className="mt-4 flex flex-wrap gap-2 border-t border-border pt-3">
                {alert.status === "customer_confirmation_pending" && (
                  <>
                    <Button
                      size="sm"
                      variant="outline"
                      disabled={busy}
                      onClick={() => void respond(alert, "recognised")}
                    >
                      <CheckCircle2 className="h-3.5 w-3.5 text-primary" />
                      {t.security.yesMe}
                    </Button>
                    <Button
                      size="sm"
                      variant="danger"
                      disabled={busy}
                      onClick={() => setConfirmReport(alert)}
                    >
                      {t.security.notMe}
                    </Button>
                    <Button
                      size="sm"
                      variant="ghost"
                      disabled={busy}
                      onClick={() => void respond(alert, "contact_support")}
                    >
                      <HelpCircle className="h-3.5 w-3.5" />
                      {t.security.contactSupport}
                    </Button>
                  </>
                )}
                <Button size="sm" variant="secondary" onClick={() => setInspectAlert(alert)}>
                  <Info className="h-3.5 w-3.5" />
                  Explain anomaly
                </Button>
              </div>
              <p className="mt-2 text-[11px] text-muted-foreground">
                Demo safeguard: VyaktiFin never autonomously blocks transactions or freezes accounts.
              </p>
            </Card>
          ))}
        </div>
      )}

      {fraudCases.length > 0 && (
        <Card className="p-5">
          <h2 className="mb-3 text-sm font-semibold text-foreground">
            Resolution history ({fraudCases.length})
          </h2>
          <div className="divide-y divide-border text-xs">
            {fraudCases.map((fc) => (
              <div key={fc.id} className="flex flex-wrap items-center justify-between gap-2 py-2.5">
                <div>
                  <div className="font-semibold text-foreground">Case {fc.id}</div>
                  <div className="text-muted-foreground">{fc.customerFeedback}</div>
                  {fc.analystNotes && (
                    <div className="mt-0.5 text-[11px] text-primary">Analyst note: {fc.analystNotes}</div>
                  )}
                </div>
                <Badge tone={fc.status.startsWith("closed") ? "success" : "warning"}>
                  {fc.status.replace(/_/g, " ")}
                </Badge>
              </div>
            ))}
          </div>
        </Card>
      )}

      {/* Explicit Confirmation Modal before creating fraud investigation */}
      <Modal
        open={Boolean(confirmReport)}
        onClose={() => {
          setConfirmReport(null);
          setFeedback("");
        }}
        title="Confirm unrecognised transaction report"
        subtitle="Creates a simulated investigation case routed to the Bank Fraud Intelligence queue. Your demo account is not frozen."
        maxWidth="max-w-md"
      >
        {confirmReport && (
          <div className="space-y-3 text-xs">
            <div className="rounded-md border border-border bg-muted/40 p-3">
              <div className="font-semibold text-foreground">{confirmReport.merchant}</div>
              <div className="mt-0.5 text-muted-foreground tabular-nums">
                {formatINR(confirmReport.amount)} · {formatDateTime(confirmReport.transactionTimestamp)}
              </div>
            </div>
            <label className="block">
              <span className="font-medium text-foreground">Optional note for analyst</span>
              <textarea
                value={feedback}
                onChange={(e) => setFeedback(e.target.value)}
                rows={3}
                placeholder="Example: I did not authorize this online order or recognize the device."
                className="mt-1 w-full rounded-md border border-input bg-background p-2.5 text-sm text-foreground"
              />
            </label>
            <div className="flex justify-end gap-2 pt-2">
              <Button variant="ghost" size="sm" onClick={() => setConfirmReport(null)}>Cancel</Button>
              <Button
                variant="danger"
                size="sm"
                disabled={busy}
                onClick={() => void respond(confirmReport, "not_recognised", feedback)}
              >
                Create investigation case
              </Button>
            </div>
          </div>
        )}
      </Modal>

      <Modal
        open={Boolean(inspectAlert)}
        onClose={() => setInspectAlert(null)}
        title="Suraksha anomaly explanation"
        subtitle={inspectAlert ? `Score ${inspectAlert.anomalyScore}/100 · ${inspectAlert.merchant}` : ""}
      >
        {inspectAlert && <ExplanationPanel explanation={inspectAlert.explanation} mode="customer" />}
      </Modal>
    </div>
  );
}
