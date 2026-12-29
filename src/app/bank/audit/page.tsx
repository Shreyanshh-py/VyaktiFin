"use client";

import React, { useEffect, useState } from "react";
import { Download } from "lucide-react";
import { formatDateTime } from "@/lib/utils";
import { Badge, Button, Card, Modal, PageSkeleton } from "@/components/ui/primitives";
import type { AuditLogEntry } from "@/types/domain";

const CATEGORIES = ["all", "consent", "recommendation", "stress", "fraud", "assistant", "journey", "privacy_request", "system"];

export default function BankAuditLogsPage() {
  const [logs, setLogs] = useState<AuditLogEntry[]>([]);
  const [category, setCategory] = useState("all");
  const [loading, setLoading] = useState(true);
  const [selected, setSelected] = useState<AuditLogEntry | null>(null);

  useEffect(() => {
    setLoading(true);
    fetch(`/api/bank/audit?category=${category}`, { cache: "no-store" })
      .then((r) => r.json())
      .then((d: { logs: AuditLogEntry[] }) => setLogs(d.logs))
      .finally(() => setLoading(false));
  }, [category]);

  function exportCsv() {
    const header = "timestamp,category,actor,action,outcome,description";
    const rows = logs.map((l) =>
      [l.timestamp, l.category, l.actor, l.action, l.outcome, l.description]
        .map((v) => `"${String(v).replace(/"/g, '""')}"`)
        .join(",")
    );
    const blob = new Blob([[header, ...rows].join("\n")], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `vyaktifin-audit-${category}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3 border-b border-border pb-4">
        <div>
          <h1 className="font-display text-3xl font-medium tracking-tight text-foreground">
            Audit Logs
          </h1>
          <p className="mt-1 text-xs text-muted-foreground">
            Click any row to inspect event metadata. Secrets and credentials are never logged.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <select
            value={category}
            onChange={(e) => setCategory(e.target.value)}
            className="rounded-md border border-input bg-card px-3 py-2 text-xs text-foreground"
          >
            {CATEGORIES.map((c) => (
              <option key={c} value={c}>
                {c === "all" ? "All categories" : c.replace(/_/g, " ")}
              </option>
            ))}
          </select>
          <Button variant="outline" size="sm" onClick={exportCsv} disabled={logs.length === 0}>
            <Download className="h-3.5 w-3.5" /> Export CSV
          </Button>
        </div>
      </div>

      {loading ? (
        <PageSkeleton />
      ) : (
        <Card className="overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-border bg-muted/40 text-muted-foreground">
                <tr>
                  <th className="px-4 py-3 font-medium">Timestamp</th>
                  <th className="px-4 py-3 font-medium">Category</th>
                  <th className="px-4 py-3 font-medium">Actor</th>
                  <th className="px-4 py-3 font-medium">Action</th>
                  <th className="px-4 py-3 font-medium">Description</th>
                  <th className="px-4 py-3 font-medium">Outcome</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {logs.map((log) => (
                  <tr
                    key={log.id}
                    onClick={() => setSelected(log)}
                    className="cursor-pointer bg-card transition-colors duration-150 ease-ui hover:bg-muted/40"
                  >
                    <td className="px-4 py-2.5 text-muted-foreground whitespace-nowrap tabular-nums">
                      {formatDateTime(log.timestamp)}
                    </td>
                    <td className="px-4 py-2.5">
                      <Badge tone="neutral">{log.category}</Badge>
                    </td>
                    <td className="px-4 py-2.5 font-medium text-foreground whitespace-nowrap">{log.actor}</td>
                    <td className="px-4 py-2.5 text-foreground whitespace-nowrap">{log.action.replace(/_/g, " ")}</td>
                    <td className="px-4 py-2.5 text-muted-foreground max-w-sm truncate">{log.description}</td>
                    <td className="px-4 py-2.5">
                      <Badge
                        tone={
                          log.outcome === "suppressed"
                            ? "warning"
                            : log.outcome === "flagged"
                              ? "danger"
                              : log.outcome === "success"
                                ? "success"
                                : "neutral"
                        }
                      >
                        {log.outcome}
                      </Badge>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      )}

      <Modal
        open={Boolean(selected)}
        onClose={() => setSelected(null)}
        title={selected ? selected.action.replace(/_/g, " ") : "Event detail"}
        subtitle={selected ? `${selected.category} · ${formatDateTime(selected.timestamp)}` : ""}
        maxWidth="max-w-lg"
      >
        {selected && (
          <div className="space-y-3 text-xs">
            <div className="grid grid-cols-2 gap-3 rounded-md border border-border bg-muted/40 p-3">
              <div>
                <div className="text-muted-foreground">Event ID</div>
                <div className="font-medium text-foreground tabular-nums">{selected.id}</div>
              </div>
              <div>
                <div className="text-muted-foreground">Outcome</div>
                <div className="font-medium text-foreground">{selected.outcome}</div>
              </div>
              <div>
                <div className="text-muted-foreground">Actor</div>
                <div className="font-medium text-foreground">{selected.actor}</div>
              </div>
              <div>
                <div className="text-muted-foreground">Customer ID</div>
                <div className="font-medium text-foreground">{selected.customerId ?? "System"}</div>
              </div>
            </div>
            <div>
              <div className="mb-1 font-medium text-foreground">Description</div>
              <p className="text-muted-foreground leading-relaxed">{selected.description}</p>
            </div>
            {selected.metadata && (
              <div>
                <div className="mb-1 font-medium text-foreground">Metadata</div>
                <pre className="overflow-x-auto rounded-md border border-border bg-muted p-3 text-[11px] text-foreground">
                  {JSON.stringify(selected.metadata, null, 2)}
                </pre>
              </div>
            )}
          </div>
        )}
      </Modal>
    </div>
  );
}
