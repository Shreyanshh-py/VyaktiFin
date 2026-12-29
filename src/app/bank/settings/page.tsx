"use client";

import React, { useEffect, useState } from "react";
import { RefreshCw, Play, Plug } from "lucide-react";
import { useVyaktiFin } from "@/components/providers/vyaktifin-provider";
import { Badge, Button, Card } from "@/components/ui/primitives";

interface IntegrationItem {
  id: string;
  name: string;
  category: string;
  provider: string;
  mode: "LIVE" | "SIMULATED" | "CONFIGURED" | "NOT_CONFIGURED" | "UNAVAILABLE";
  description: string;
  notes: string;
}

export default function BankSettingsPage() {
  const { toast } = useVyaktiFin();
  const [integrations, setIntegrations] = useState<IntegrationItem[]>([]);
  const [recalcBusy, setRecalcBusy] = useState(false);
  const [outboxBusy, setOutboxBusy] = useState(false);

  useEffect(() => {
    fetch("/api/v1/bank/integrations", { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : { integrations: [] }))
      .then((d: { integrations: IntegrationItem[] }) => setIntegrations(d.integrations ?? []))
      .catch(() => {});
  }, []);

  async function runOutbox() {
    setOutboxBusy(true);
    try {
      const res = await fetch("/api/v1/internal/events/process", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ limit: 30 }),
      });
      const json = (await res.json()) as { processed?: number; failed?: number; error?: string };
      if (!res.ok) {
        toast(json.error ?? "Requires Super Admin session.", "warning");
        return;
      }
      toast(`Processed ${json.processed ?? 0} outbox event(s), ${json.failed ?? 0} failed.`);
    } finally {
      setOutboxBusy(false);
    }
  }

  async function recalcAll() {
    setRecalcBusy(true);
    try {
      const res = await fetch("/api/v1/internal/features/recalculate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ runFullIntelligence: true }),
      });
      const json = (await res.json()) as { count?: number; error?: string };
      if (!res.ok) {
        toast(json.error ?? "Requires Super Admin session.", "warning");
        return;
      }
      toast(`Recalculated snapshots and decisions for ${json.count ?? 0} customer(s).`);
    } finally {
      setRecalcBusy(false);
    }
  }

  return (
    <div className="space-y-8">
      <div className="border-b border-border pb-5">
        <h1 className="font-display text-3xl font-medium tracking-tight text-foreground">
          Platform settings &amp; integrations
        </h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Live adapter status registry, transactional outbox controls, and intelligence maintenance.
        </p>
      </div>

      {/* Honest Integration Status Registry */}
      <section className="space-y-3">
        <div className="flex items-center gap-2 text-sm font-semibold text-foreground">
          <Plug className="h-4 w-4 text-muted-foreground" />
          Connected providers
        </div>
        <div className="overflow-x-auto rounded-lg border border-border bg-card">
          <table className="w-full min-w-[680px] text-left text-xs">
            <thead className="border-b border-border bg-muted/40 text-muted-foreground">
              <tr>
                <th className="px-4 py-3 font-medium">Integration</th>
                <th className="px-4 py-3 font-medium">Adapter</th>
                <th className="px-4 py-3 font-medium">Status</th>
                <th className="px-4 py-3 font-medium">Details</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {integrations.map((item) => (
                <tr key={item.id}>
                  <td className="px-4 py-3.5 font-semibold text-foreground">{item.name}</td>
                  <td className="px-4 py-3.5 text-muted-foreground">{item.provider}</td>
                  <td className="px-4 py-3.5">
                    <Badge
                      tone={
                        item.mode === "LIVE" || item.mode === "CONFIGURED"
                          ? "success"
                          : item.mode === "SIMULATED"
                            ? "info"
                            : "warning"
                      }
                    >
                      {item.mode.replace("_", " ")}
                    </Badge>
                  </td>
                  <td className="px-4 py-3.5 text-muted-foreground">
                    <div>{item.description}</div>
                    <div className="mt-0.5 text-[11px]">{item.notes}</div>
                  </td>
                </tr>
              ))}
              {integrations.length === 0 && (
                <tr>
                  <td colSpan={4} className="px-4 py-6 text-center text-muted-foreground">
                    Sign in as a Super Administrator to view provider statuses.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </section>

      {/* Operational Tools */}
      <div className="grid gap-4 md:grid-cols-2">
        <Card className="p-5">
          <h2 className="text-sm font-semibold text-foreground">Transactional outbox worker</h2>
          <p className="mt-1.5 text-xs leading-relaxed text-muted-foreground">
            Claim and process pending domain events (ingested transactions, consent changes, onboarding completions) idempotently.
          </p>
          <div className="mt-4">
            <Button size="sm" onClick={() => void runOutbox()} disabled={outboxBusy}>
              <Play className="h-3.5 w-3.5" />
              {outboxBusy ? "Processing..." : "Process outbox queue"}
            </Button>
          </div>
        </Card>

        <Card className="p-5">
          <h2 className="text-sm font-semibold text-foreground">Intelligence pipeline sync</h2>
          <p className="mt-1.5 text-xs leading-relaxed text-muted-foreground">
            Recalculate rolling 7d/30d/90d/180d feature snapshots, segments, stress bands, fraud scores, and recommendation records across all accounts.
          </p>
          <div className="mt-4">
            <Button variant="outline" size="sm" onClick={() => void recalcAll()} disabled={recalcBusy}>
              <RefreshCw className={`h-3.5 w-3.5 ${recalcBusy ? "animate-spin" : ""}`} />
              {recalcBusy ? "Recalculating..." : "Recalculate all customers"}
            </Button>
          </div>
        </Card>
      </div>
    </div>
  );
}
