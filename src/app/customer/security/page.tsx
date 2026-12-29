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
  const [busy, setBusy] = useState(false);

  if (!ready || !bundle) return <PageSkeleton />;

  const { fraudAlerts, fraudCases, consents } = bundle;
  const fraudConsent =
    consents.find((c) => c.purpose === "fraud_analysis")?.status === "granted";

  async function respond(alert: FraudAlert, action: "recognised" | "not_recognised" | "contact_support") {
    setBusy(true);
    try {
      const res = await fetch(`/api/customer/${activeCustomerId}/fraud`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ alertId: alert.id, action }),
      });
      if (!res.ok) throw new Error();
      await refreshCustomer();
      toast(
        action === "recognised"
          ? "Thank you. Transaction marked as recognised."
          : action === "not_recognised"
            ? "Simulated fraud investigation case created and routed to Bank Portal."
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
      toast("Simulated suspicious ₹46,800 late-night debit triggered!", "warning");
    } catch {
      toast("Failed to simulate alert.", "error");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-end">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-foreground">
            Suraksha — Fraud Protection
          </h1>
          <p className="text-sm text-muted-foreground">
            Statistical anomaly detection using MAD deviation, merchant novelty, timing, and device context.
          </p>
        </div>
        <Button variant="outline" size="sm" onClick={() => void simulateAlert()} disabled={busy || !fraudConsent}>
          <Zap className="h-3.5 w-3.5 text-amber-600" />
          Simulate suspicious transaction
        </Button>
      </div>

      {!fraudConsent && (
        <Card className="border-amber-300 bg-amber-50 p-4 text-xs text-amber-900 dark:border-amber-900 dark:bg-amber-950/40 dark:text-amber-200">
          Suraksha anomaly monitoring is paused because &ldquo;Fraud &amp; Security Analysis&rdquo; consent is withdrawn.
        </Card>
      )}

      {/* Alerts */}
      {fraudAlerts.length === 0 ? (
        <EmptyState
          icon={<ShieldCheck className="h-5 w-5 text-emerald-600" />}
          title="No suspicious transactions detected"
          description="Your recent activity aligns with your usual spending baseline. Use 'Simulate suspicious transaction' above to test the Suraksha verification flow."
        />
      ) : (
        <div className="space-y-4">
          {fraudAlerts.map((alert) => (
            <Card
              key={alert.id}
              className={`p-5 ${
                alert.status === "customer_confirmation_pending"
                  ? "border-red-300 bg-red-50/40 dark:border-red-900 dark:bg-red-950/20"
                  : ""
              }`}
            >
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="flex items-start gap-3">
                  <ShieldAlert
                    className={`mt-0.5 h-5 w-5 shrink-0 ${
                      alert.severity === "high" ? "text-red-600" : "text-amber-600"
                    }`}
                  />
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
                      {formatDateTime(alert.transactionTimestamp)} · {alert.locationCity} · Device:{" "}
                      {alert.deviceTag}
                    </div>
                  </div>
                </div>
                <div className="text-right">
                  <div className="text-xl font-semibold tabular-nums text-foreground">
                    {formatINR(alert.amount)}
                  </div>
                  <div className="text-[11px] font-medium text-red-700 dark:text-red-400">
                    Anomaly Score: {alert.anomalyScore}/100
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
                      <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600" />
                      {t.security.yesMe}
                    </Button>
                    <Button
                      size="sm"
                      variant="danger"
                      disabled={busy}
                      onClick={() => void respond(alert, "not_recognised")}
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

      {/* Investigation Cases */}
      {fraudCases.length > 0 && (
        <Card className="p-5">
          <h2 className="mb-3 text-sm font-semibold text-foreground">
            Resolution &amp; Investigation History ({fraudCases.length})
          </h2>
          <div className="divide-y divide-border text-xs">
            {fraudCases.map((fc) => (
              <div key={fc.id} className="flex flex-wrap items-center justify-between gap-2 py-2.5">
                <div>
                  <div className="font-semibold text-foreground">Case {fc.id}</div>
                  <div className="text-muted-foreground">{fc.customerFeedback}</div>
                  {fc.analystNotes && (
                    <div className="mt-0.5 text-[11px] text-primary">Note: {fc.analystNotes}</div>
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

      <Modal
        open={Boolean(inspectAlert)}
        onClose={() => setInspectAlert(null)}
        title="Suraksha Anomaly Explanation"
        subtitle={inspectAlert ? `Score ${inspectAlert.anomalyScore}/100 · ${inspectAlert.merchant}` : ""}
      >
        {inspectAlert && <ExplanationPanel explanation={inspectAlert.explanation} mode="customer" />}
      </Modal>
    </div>
  );
}
