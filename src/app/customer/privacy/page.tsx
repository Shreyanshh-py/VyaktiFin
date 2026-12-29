"use client";

import React, { useEffect, useState } from "react";
import { Lock, ShieldCheck, FileText, History } from "lucide-react";
import { useVyaktiFin } from "@/components/providers/vyaktifin-provider";
import { formatDateTime } from "@/lib/utils";
import { Badge, Button, Card, Modal, PageSkeleton } from "@/components/ui/primitives";
import type { ConsentHistoryEntry, ConsentPurpose } from "@/types/domain";

export default function PrivacyConsentPage() {
  const { ready, bundle, activeCustomerId, refreshCustomer, toast } = useVyaktiFin();
  const [history, setHistory] = useState<ConsentHistoryEntry[]>([]);
  const [sharing, setSharing] = useState<
    { id: string; recipient: string; purpose: string; date: string; status: string }[]
  >([]);
  const [busyPurpose, setBusyPurpose] = useState<string | null>(null);
  const [reqModal, setReqModal] = useState<
    "data_access_requested" | "correction_requested" | "deletion_requested" | null
  >(null);
  const [reqDetails, setReqDetails] = useState("");

  async function loadPrivacyMeta() {
    const res = await fetch(`/api/customer/${activeCustomerId}/consents`, { cache: "no-store" });
    if (!res.ok) return;
    const d = (await res.json()) as {
      history: ConsentHistoryEntry[];
      dataSharing: { id: string; recipient: string; purpose: string; date: string; status: string }[];
    };
    setHistory(d.history);
    setSharing(d.dataSharing);
  }

  useEffect(() => {
    void loadPrivacyMeta();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeCustomerId]);

  if (!ready || !bundle) return <PageSkeleton />;

  async function toggleConsent(purpose: ConsentPurpose, next: "granted" | "withdrawn") {
    setBusyPurpose(purpose);
    try {
      const res = await fetch(`/api/customer/${activeCustomerId}/consents`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ purpose, status: next }),
      });
      if (!res.ok) throw new Error();
      await Promise.all([refreshCustomer(), loadPrivacyMeta()]);
      toast(
        next === "withdrawn"
          ? "Consent withdrawn. Downstream processing paused immediately."
          : "Consent granted and recorded in audit trail.",
        next === "withdrawn" ? "warning" : "success"
      );
    } catch {
      toast("Failed to update consent.", "error");
    } finally {
      setBusyPurpose(null);
    }
  }

  async function submitPrivacyRequest(e: React.FormEvent) {
    e.preventDefault();
    if (!reqModal || reqDetails.trim().length < 5) return;
    try {
      const res = await fetch(`/api/customer/${activeCustomerId}/consents`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ requestType: reqModal, details: reqDetails }),
      });
      if (!res.ok) throw new Error();
      await loadPrivacyMeta();
      toast("Simulated DPDP rights request recorded.");
      setReqModal(null);
      setReqDetails("");
    } catch {
      toast("Failed to submit request.", "error");
    }
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight text-foreground">
          Privacy &amp; Consent Centre
        </h1>
        <p className="text-sm text-muted-foreground">
          Granular, purpose-specific, revocable consent designed around India&apos;s DPDP Act, 2023 principles.
        </p>
      </div>

      {/* Consent Cards */}
      <div className="grid gap-4 md:grid-cols-2">
        {bundle.consents.map((c) => {
          const granted = c.status === "granted";
          return (
            <Card key={c.id} className="flex flex-col justify-between p-4">
              <div>
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <Lock className="h-4 w-4 text-primary" />
                    <h2 className="text-sm font-semibold text-foreground">{c.title}</h2>
                  </div>
                  <Badge tone={granted ? "success" : "warning"}>
                    {granted ? "Granted" : "Withdrawn"}
                  </Badge>
                </div>
                <p className="mt-2 text-xs leading-relaxed text-muted-foreground">{c.description}</p>
                <div className="mt-2.5 flex flex-wrap gap-1">
                  {c.dataCategories.map((dc) => (
                    <span
                      key={dc}
                      className="rounded border border-border bg-muted/40 px-2 py-0.5 text-[10px] text-muted-foreground"
                    >
                      {dc}
                    </span>
                  ))}
                </div>
              </div>

              <div className="mt-4 flex items-center justify-between border-t border-border pt-3 text-[11px]">
                <span className="text-muted-foreground">
                  {granted && c.grantedAt
                    ? `Granted ${formatDateTime(c.grantedAt)}`
                    : c.withdrawnAt
                      ? `Withdrawn ${formatDateTime(c.withdrawnAt)}`
                      : "Pending"}
                </span>
                <Button
                  size="sm"
                  variant={granted ? "outline" : "primary"}
                  disabled={busyPurpose === c.purpose}
                  onClick={() => void toggleConsent(c.purpose, granted ? "withdrawn" : "granted")}
                >
                  {granted ? "Withdraw" : "Grant consent"}
                </Button>
              </div>
            </Card>
          );
        })}
      </div>

      {/* Data Principal Rights */}
      <Card className="p-5">
        <div className="flex items-center gap-2">
          <ShieldCheck className="h-4 w-4 text-primary" />
          <h2 className="text-sm font-semibold text-foreground">Your Data Rights (Simulated)</h2>
        </div>
        <p className="mt-1 text-xs text-muted-foreground">
          Request access, correction, or deletion of your demo profile records where legally applicable.
        </p>
        <div className="mt-3 flex flex-wrap gap-2">
          <Button size="sm" variant="outline" onClick={() => setReqModal("data_access_requested")}>
            Request data access
          </Button>
          <Button size="sm" variant="outline" onClick={() => setReqModal("correction_requested")}>
            Request correction
          </Button>
          <Button size="sm" variant="outline" onClick={() => setReqModal("deletion_requested")}>
            Request deletion
          </Button>
        </div>
      </Card>

      {/* History & Sharing */}
      <div className="grid gap-4 lg:grid-cols-2">
        <Card className="p-5">
          <h2 className="mb-3 flex items-center gap-1.5 text-sm font-semibold text-foreground">
            <History className="h-4 w-4 text-primary" /> Consent &amp; Request History
          </h2>
          <div className="max-h-64 space-y-2.5 overflow-y-auto text-xs">
            {history.map((h) => (
              <div key={h.id} className="rounded-lg border border-border p-2.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-semibold text-foreground">
                    {h.action.replace(/_/g, " ")}
                  </span>
                  <span className="text-[11px] text-muted-foreground">{formatDateTime(h.timestamp)}</span>
                </div>
                <p className="mt-0.5 text-muted-foreground">{h.notes}</p>
              </div>
            ))}
          </div>
        </Card>

        <Card className="p-5">
          <h2 className="mb-3 flex items-center gap-1.5 text-sm font-semibold text-foreground">
            <FileText className="h-4 w-4 text-primary" /> Data-Sharing Transparency
          </h2>
          {sharing.length === 0 ? (
            <p className="text-xs text-muted-foreground">No external data sharing recorded.</p>
          ) : (
            <div className="space-y-2.5 text-xs">
              {sharing.map((s) => (
                <div key={s.id} className="rounded-lg border border-border p-2.5">
                  <div className="font-semibold text-foreground">{s.recipient}</div>
                  <div className="text-muted-foreground">{s.purpose}</div>
                  <div className="mt-1 text-[11px] text-primary">{s.status} · {s.date}</div>
                </div>
              ))}
            </div>
          )}
        </Card>
      </div>

      <Modal
        open={Boolean(reqModal)}
        onClose={() => setReqModal(null)}
        title="Submit Simulated Privacy Request"
        subtitle="Recorded locally inside the consent history and Bank Audit Log."
        maxWidth="max-w-md"
      >
        <form onSubmit={submitPrivacyRequest} className="space-y-3">
          <textarea
            value={reqDetails}
            onChange={(e) => setReqDetails(e.target.value)}
            rows={4}
            required
            placeholder="Describe your access, correction, or deletion request..."
            className="w-full rounded-lg border border-input bg-background p-2.5 text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-ring"
          />
          <div className="flex justify-end gap-2">
            <Button type="button" variant="ghost" size="sm" onClick={() => setReqModal(null)}>
              Cancel
            </Button>
            <Button type="submit" size="sm">Submit request</Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
