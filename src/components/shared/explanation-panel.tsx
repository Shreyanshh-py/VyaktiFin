"use client";

import React from "react";
import type { ExplanationObject } from "@/types/domain";
import { Badge } from "@/components/ui/primitives";
import { ShieldCheck, Info } from "lucide-react";

export function ExplanationPanel({
  explanation,
  mode = "customer",
}: {
  explanation: ExplanationObject;
  mode?: "customer" | "bank";
}) {
  return (
    <div className="space-y-4">
      <div className="rounded-xl border border-emerald-500/25 bg-emerald-500/10 p-4">
        <div className="flex items-center gap-2 eyebrow-track text-emerald-600 dark:text-emerald-300">
          <Info className="h-3.5 w-3.5" />
          {mode === "customer" ? "Plain-language explanation" : "Technical engine summary"}
        </div>
        <p className="mt-2 text-sm leading-relaxed text-foreground">
          {mode === "customer" ? explanation.customerSummary : explanation.bankTechnicalSummary}
        </p>
      </div>

      {/* Feature Contributions Table */}
      <div>
        <h4 className="mb-2 text-xs font-semibold text-muted-foreground">
          Signals &amp; Feature Contributions
        </h4>
        <div className="overflow-x-auto rounded-lg border border-border">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-border bg-muted/50 text-muted-foreground">
              <tr>
                <th className="px-3 py-2 font-medium">Signal</th>
                <th className="px-3 py-2 font-medium">Observed</th>
                <th className="px-3 py-2 font-medium">Baseline</th>
                <th className="px-3 py-2 text-right font-medium">Contribution</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {explanation.triggeringFeatures.map((f, i) => (
                <tr key={i} className="bg-card">
                  <td className="px-3 py-2 font-medium text-foreground">
                    {f.feature}
                    <div className="text-[11px] font-normal text-muted-foreground">{f.note}</div>
                  </td>
                  <td className="px-3 py-2 tabular-nums text-foreground">{f.observedValue}</td>
                  <td className="px-3 py-2 tabular-nums text-muted-foreground">{f.baseline}</td>
                  <td className="px-3 py-2 text-right tabular-nums">
                    <Badge
                      tone={
                        f.impact === "positive"
                          ? "success"
                          : f.impact === "negative"
                            ? "warning"
                            : "neutral"
                      }
                    >
                      {f.contribution > 0 ? `+${f.contribution}` : f.contribution}
                    </Badge>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Score Breakdown */}
      {Object.keys(explanation.scoreBreakdown).length > 0 && (
        <div>
          <h4 className="mb-2 text-xs font-semibold text-muted-foreground">Score Breakdown</h4>
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
            {Object.entries(explanation.scoreBreakdown).map(([k, v]) => (
              <div
                key={k}
                className="rounded-lg border border-border bg-muted/30 px-3 py-2"
              >
                <div className="truncate text-[11px] text-muted-foreground">
                  {k.replace(/_/g, " ")}
                </div>
                <div className="mt-0.5 text-sm font-semibold tabular-nums text-foreground">
                  {v}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Rules & Metadata */}
      <div className="rounded-lg border border-border bg-muted/30 p-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-foreground">
            <ShieldCheck className="h-3.5 w-3.5 text-primary" />
            Rules &amp; Safeguards Applied
          </span>
          <Badge tone="neutral">{explanation.modelVersion}</Badge>
        </div>
        <ul className="mt-2 list-disc space-y-1 pl-4 text-xs text-muted-foreground">
          {explanation.rulesApplied.map((rule, idx) => (
            <li key={idx}>{rule}</li>
          ))}
        </ul>
      </div>
    </div>
  );
}
