"use client";

import React, { useState } from "react";
import Link from "next/link";
import { Search, ArrowRight } from "lucide-react";
import { useBankData } from "@/lib/hooks/use-bank-data";
import { formatINR, formatPct } from "@/lib/utils";
import { Badge, Card, PageSkeleton } from "@/components/ui/primitives";

export default function BankCustomersPage() {
  const { data, loading } = useBankData();
  const [query, setQuery] = useState("");

  if (loading && !data) return <PageSkeleton />;
  if (!data) return null;

  const filtered = data.bundles.filter((b) =>
    `${b.profile.fullName} ${b.profile.city} ${b.profile.occupation} ${b.profile.scenarioTitle}`
      .toLowerCase()
      .includes(query.toLowerCase())
  );

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-foreground">Customer 360</h1>
          <p className="text-sm text-muted-foreground">
            Unified behavioural intelligence profiles for authorised bank operations review.
          </p>
        </div>
        <div className="relative w-full sm:w-72">
          <Search className="absolute left-3 top-2.5 h-4 w-4 text-muted-foreground" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search name, city, or scenario..."
            className="w-full rounded-lg border border-input bg-card py-2 pl-9 pr-3 text-xs text-foreground focus:outline-none focus:ring-2 focus:ring-ring"
          />
        </div>
      </div>

      <Card className="overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-border bg-muted/50 text-muted-foreground">
              <tr>
                <th className="px-4 py-3 font-medium">Customer</th>
                <th className="px-4 py-3 font-medium">Segment</th>
                <th className="px-4 py-3 text-right font-medium">Balance</th>
                <th className="px-4 py-3 text-right font-medium">Savings Rate</th>
                <th className="px-4 py-3 text-right font-medium">EMI Ratio</th>
                <th className="px-4 py-3 font-medium">Wellness</th>
                <th className="px-4 py-3 font-medium">Fraud Alerts</th>
                <th className="px-4 py-3 text-right font-medium">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {filtered.map((b) => (
                <tr key={b.profile.id} className="bg-card hover:bg-muted/30">
                  <td className="px-4 py-3">
                    <div className="flex items-center gap-2.5">
                      <div className="flex h-8 w-8 items-center justify-center rounded-full bg-brand-teal text-[11px] font-semibold text-white">
                        {b.profile.avatarInitials}
                      </div>
                      <div>
                        <div className="font-semibold text-foreground">{b.profile.fullName}</div>
                        <div className="text-[11px] text-muted-foreground">
                          {b.profile.city} · {b.profile.preferredLocale.toUpperCase()}
                        </div>
                      </div>
                    </div>
                  </td>
                  <td className="px-4 py-3">
                    <Badge tone="teal">{b.segments[0]?.label ?? "General"}</Badge>
                  </td>
                  <td className="px-4 py-3 text-right font-semibold tabular-nums">
                    {formatINR(b.account.balance)}
                  </td>
                  <td className="px-4 py-3 text-right tabular-nums">
                    {formatPct(b.features.savingsRatePct)}
                  </td>
                  <td className="px-4 py-3 text-right tabular-nums">
                    {formatPct(b.features.emiToIncomeRatioPct)}
                  </td>
                  <td className="px-4 py-3">
                    <Badge
                      tone={
                        b.stressAlert.level === "elevated"
                          ? "warning"
                          : b.stressAlert.level === "watch"
                            ? "info"
                            : "success"
                      }
                    >
                      {b.stressAlert.level}
                    </Badge>
                  </td>
                  <td className="px-4 py-3">
                    {b.fraudAlerts.length > 0 ? (
                      <Badge tone="danger">{b.fraudAlerts.length} alert(s)</Badge>
                    ) : (
                      <span className="text-muted-foreground">None</span>
                    )}
                  </td>
                  <td className="px-4 py-3 text-right">
                    <Link
                      href={`/bank/customers/${b.profile.id}`}
                      className="inline-flex items-center gap-1 font-medium text-primary hover:underline"
                    >
                      Inspect <ArrowRight className="h-3 w-3" />
                    </Link>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>
    </div>
  );
}
