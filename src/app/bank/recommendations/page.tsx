"use client";

import React, { useState } from "react";
import { useBankData } from "@/lib/hooks/use-bank-data";
import { Badge, Button, Card, Modal, PageSkeleton } from "@/components/ui/primitives";
import { ExplanationPanel } from "@/components/shared/explanation-panel";
import type { RecommendationItem } from "@/types/domain";

export default function RecommendationStudioPage() {
  const { data, loading } = useBankData();
  const [filter, setFilter] = useState<"all" | "recommended" | "suppressed">("all");
  const [categoryFilter, setCategoryFilter] = useState("all");
  const [selected, setSelected] = useState<(RecommendationItem & { customerName: string }) | null>(null);

  if (loading && !data) return <PageSkeleton />;
  if (!data) return null;

  const allItems = data.bundles.flatMap((b) => [
    ...b.recommendations.map((r) => ({ ...r, customerName: b.profile.fullName })),
    ...b.suppressedRecommendations.map((r) => ({ ...r, customerName: b.profile.fullName })),
  ]);

  const categories = Array.from(new Set(allItems.map((i) => i.productCategory)));

  const filtered = allItems.filter((item) => {
    if (filter === "recommended" && item.reasonCode !== "RECOMMENDED") return false;
    if (filter === "suppressed" && item.reasonCode === "RECOMMENDED") return false;
    if (categoryFilter !== "all" && item.productCategory !== categoryFilter) return false;
    return true;
  });

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-foreground">
            Recommendation Studio
          </h1>
          <p className="text-sm text-muted-foreground">
            Inspect every active and suppressed recommendation with exact formula inputs and reason codes.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="flex rounded-lg border border-border bg-card p-1">
            {(["all", "recommended", "suppressed"] as const).map((f) => (
              <button
                key={f}
                type="button"
                onClick={() => setFilter(f)}
                className={`rounded-md px-3 py-1 text-xs font-medium capitalize ${
                  filter === f ? "bg-primary text-primary-foreground" : "text-muted-foreground"
                }`}
              >
                {f}
              </button>
            ))}
          </div>
          <select
            value={categoryFilter}
            onChange={(e) => setCategoryFilter(e.target.value)}
            className="rounded-lg border border-input bg-card px-3 py-1.5 text-xs"
          >
            <option value="all">All categories</option>
            {categories.map((c) => (
              <option key={c} value={c}>{c.replace(/_/g, " ")}</option>
            ))}
          </select>
        </div>
      </div>

      <Card className="overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-border bg-muted/50 text-muted-foreground">
              <tr>
                <th className="px-4 py-3 font-medium">Customer</th>
                <th className="px-4 py-3 font-medium">Product</th>
                <th className="px-4 py-3 text-right font-medium">Score</th>
                <th className="px-4 py-3 font-medium">Reason Code</th>
                <th className="px-4 py-3 font-medium">Status</th>
                <th className="px-4 py-3 text-right font-medium">Explain</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {filtered.map((item) => (
                <tr key={item.id} className="bg-card hover:bg-muted/30">
                  <td className="px-4 py-3 font-medium text-foreground">{item.customerName}</td>
                  <td className="px-4 py-3">
                    <div className="font-medium text-foreground">{item.productName}</div>
                    <div className="text-[11px] text-muted-foreground">{item.productCategory.replace(/_/g, " ")}</div>
                  </td>
                  <td className="px-4 py-3 text-right font-semibold tabular-nums">
                    {item.relevanceScore}/100
                  </td>
                  <td className="px-4 py-3">
                    <Badge
                      tone={
                        item.reasonCode === "RECOMMENDED"
                          ? "success"
                          : item.reasonCode === "SUPPRESSED_STRESS"
                            ? "warning"
                            : "neutral"
                      }
                    >
                      {item.reasonCode}
                    </Badge>
                  </td>
                  <td className="px-4 py-3 text-muted-foreground capitalize">{item.status}</td>
                  <td className="px-4 py-3 text-right">
                    <Button size="sm" variant="outline" onClick={() => setSelected(item)}>
                      View logic
                    </Button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>

      <Modal
        open={Boolean(selected)}
        onClose={() => setSelected(null)}
        title={selected ? `${selected.productName} · ${selected.customerName}` : ""}
        subtitle={selected ? `Outcome: ${selected.reasonCode} · Weighted Score ${selected.relevanceScore}/100` : ""}
      >
        {selected && <ExplanationPanel explanation={selected.explanation} mode="bank" />}
      </Modal>
    </div>
  );
}
