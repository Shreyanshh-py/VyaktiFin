"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { Search, ChevronLeft, ChevronRight, ArrowUpRight } from "lucide-react";
import { formatINR } from "@/lib/utils";
import { Badge, Button, PageSkeleton } from "@/components/ui/primitives";

interface DirectoryItem {
  id: string;
  fullName: string;
  avatarInitials: string;
  city: string;
  tier: string;
  occupation: string;
  preferredLocale: string;
  accountType: string;
  accountStatus: string;
  balance: number;
  segments: string[];
  stressLevel: string;
  activeFraudCount: number;
}

export default function BankCustomersPage() {
  const [items, setItems] = useState<DirectoryItem[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState("");
  const [localeFilter, setLocaleFilter] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const pageSize = 15;

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const qs = new URLSearchParams({ page: String(page), pageSize: String(pageSize) });
      if (search.trim()) qs.set("search", search.trim());
      if (localeFilter) qs.set("locale", localeFilter);
      const res = await fetch(`/api/v1/bank/customers?${qs.toString()}`, { cache: "no-store" });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || "Unable to load customers.");
      setItems(json.items ?? []);
      setTotal(json.total ?? 0);
      setError(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load directory.");
    } finally {
      setLoading(false);
    }
  }, [page, search, localeFilter]);

  useEffect(() => {
    void load();
  }, [load]);

  const totalPages = Math.max(1, Math.ceil(total / pageSize));

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 border-b border-border pb-5 sm:flex-row sm:items-end">
        <div>
          <h1 className="font-display text-3xl font-medium tracking-tight text-foreground">
            Customer directory
          </h1>
          <p className="mt-1 text-sm text-muted-foreground tabular-nums">
            {total} registered account{total === 1 ? "" : "s"} in PostgreSQL, including newly onboarded signups.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="relative w-full sm:w-64">
            <Search className="absolute left-3 top-2.5 h-3.5 w-3.5 text-muted-foreground" />
            <input
              type="text"
              value={search}
              onChange={(e) => { setSearch(e.target.value); setPage(1); }}
              placeholder="Search name, city, occupation"
              className="w-full rounded-md border border-input bg-card py-2 pl-9 pr-3 text-xs text-foreground focus:outline-none focus:ring-2 focus:ring-ring"
            />
          </div>
          <select
            value={localeFilter}
            onChange={(e) => { setLocaleFilter(e.target.value); setPage(1); }}
            aria-label="Filter by language"
            className="rounded-md border border-input bg-card px-3 py-2 text-xs text-foreground"
          >
            <option value="">All languages</option>
            <option value="en">English</option>
            <option value="hi">Hindi</option>
            <option value="gu">Gujarati</option>
          </select>
        </div>
      </div>

      {loading && items.length === 0 ? (
        <PageSkeleton />
      ) : error ? (
        <p className="rounded-md border border-red-600/30 bg-red-500/10 p-4 text-xs text-red-700 dark:text-red-300">
          {error}
        </p>
      ) : (
        <>
          <div className="overflow-x-auto rounded-lg border border-border bg-card">
            <table className="w-full min-w-[760px] text-left text-xs">
              <thead className="border-b border-border bg-muted/40 text-muted-foreground">
                <tr>
                  <th className="px-4 py-3 font-medium">Customer</th>
                  <th className="px-4 py-3 font-medium">Location</th>
                  <th className="px-4 py-3 font-medium">Account</th>
                  <th className="px-4 py-3 text-right font-medium">Balance</th>
                  <th className="px-4 py-3 font-medium">Wellness</th>
                  <th className="px-4 py-3 font-medium">Fraud alerts</th>
                  <th className="px-4 py-3 text-right font-medium">Inspect</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {items.map((c) => (
                  <tr key={c.id} className="hover:bg-muted/30">
                    <td className="px-4 py-3.5">
                      <div className="flex items-center gap-3">
                        <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-md border border-border bg-muted text-[11px] font-semibold text-foreground">
                          {c.avatarInitials}
                        </div>
                        <div>
                          <div className="font-semibold text-foreground">{c.fullName}</div>
                          <div className="text-[11px] text-muted-foreground">{c.occupation}</div>
                        </div>
                      </div>
                    </td>
                    <td className="px-4 py-3.5 text-muted-foreground">
                      {c.city} ({c.preferredLocale.toUpperCase()})
                    </td>
                    <td className="px-4 py-3.5 capitalize text-foreground">{c.accountType}</td>
                    <td className="px-4 py-3.5 text-right font-semibold tabular-nums text-foreground">
                      {formatINR(c.balance)}
                    </td>
                    <td className="px-4 py-3.5">
                      <Badge
                        tone={
                          c.stressLevel === "elevated"
                            ? "warning"
                            : c.stressLevel === "watch"
                              ? "info"
                              : "success"
                        }
                      >
                        {c.stressLevel}
                      </Badge>
                    </td>
                    <td className="px-4 py-3.5">
                      {c.activeFraudCount > 0 ? (
                        <Badge tone="danger">{c.activeFraudCount} active</Badge>
                      ) : (
                        <span className="text-muted-foreground">Clear</span>
                      )}
                    </td>
                    <td className="px-4 py-3.5 text-right">
                      <Link
                        href={`/bank/customers/${c.id}`}
                        className="inline-flex items-center gap-1 font-medium text-primary hover:underline"
                      >
                        Open 360
                        <ArrowUpRight className="h-3 w-3" />
                      </Link>
                    </td>
                  </tr>
                ))}
                {items.length === 0 && (
                  <tr>
                    <td colSpan={7} className="px-4 py-10 text-center text-muted-foreground">
                      No matching customers found.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>

          <div className="flex items-center justify-between text-xs text-muted-foreground">
            <span className="tabular-nums">
              Page {page} of {totalPages}
            </span>
            <div className="flex items-center gap-2">
              <Button variant="outline" size="sm" disabled={page <= 1} onClick={() => setPage((p) => p - 1)}>
                <ChevronLeft className="h-3.5 w-3.5" /> Previous
              </Button>
              <Button variant="outline" size="sm" disabled={page >= totalPages} onClick={() => setPage((p) => p + 1)}>
                Next <ChevronRight className="h-3.5 w-3.5" />
              </Button>
            </div>
          </div>
        </>
      )}
    </div>
  );
}
