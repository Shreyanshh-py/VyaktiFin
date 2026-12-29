"use client";

import React, { useEffect, useState } from "react";
import { formatDateTime } from "@/lib/utils";
import { Badge, Card, PageSkeleton } from "@/components/ui/primitives";
import type { AuditLogEntry } from "@/types/domain";

const CATEGORIES = ["all", "consent", "recommendation", "stress", "fraud", "assistant", "journey", "privacy_request", "system"];

export default function BankAuditLogsPage() {
  const [logs, setLogs] = useState<AuditLogEntry[]>([]);
  const [category, setCategory] = useState("all");
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    setLoading(true);
    fetch(`/api/bank/audit?category=${category}`, { cache: "no-store" })
      .then((r) => r.json())
      .then((d: { logs: AuditLogEntry[] }) => setLogs(d.logs))
      .finally(() => setLoading(false));
  }, [category]);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-foreground">Audit Logs</h1>
          <p className="text-sm text-muted-foreground">
            Immutable-style event trail of consent changes, suppressions, fraud reviews, and journeys (no secrets logged).
          </p>
        </div>

        <select
          value={category}
          onChange={(e) => setCategory(e.target.value)}
          className="rounded-lg border border-input bg-card px-3 py-2 text-xs text-foreground"
        >
          {CATEGORIES.map((c) => (
            <option key={c} value={c}>
              {c === "all" ? "All categories" : c.replace(/_/g, " ")}
            </option>
          ))}
        </select>
      </div>

      {loading ? (
        <PageSkeleton />
      ) : (
        <Card className="overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-border bg-muted/50 text-muted-foreground">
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
                  <tr key={log.id} className="bg-card hover:bg-muted/30">
                    <td className="px-4 py-2.5 text-muted-foreground whitespace-nowrap tabular-nums">
                      {formatDateTime(log.timestamp)}
                    </td>
                    <td className="px-4 py-2.5">
                      <Badge tone="neutral">{log.category}</Badge>
                    </td>
                    <td className="px-4 py-2.5 font-medium text-foreground whitespace-nowrap">{log.actor}</td>
                    <td className="px-4 py-2.5 text-foreground whitespace-nowrap">{log.action.replace(/_/g, " ")}</td>
                    <td className="px-4 py-2.5 text-muted-foreground">{log.description}</td>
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
    </div>
  );
}
