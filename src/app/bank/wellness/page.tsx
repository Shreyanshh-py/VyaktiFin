"use client";

import React, { useState } from "react";
import { useBankData } from "@/lib/hooks/use-bank-data";
import { useVyaktiFin } from "@/components/providers/vyaktifin-provider";
import { Badge, Button, Card, Modal, PageSkeleton } from "@/components/ui/primitives";
import { ExplanationPanel } from "@/components/shared/explanation-panel";
import type { ReviewStatus, StressAlert } from "@/types/domain";

export default function BankStressIntelligencePage() {
  const { data, loading, reload } = useBankData();
  const { toast } = useVyaktiFin();
  const [inspect, setInspect] = useState<{ name: string; alert: StressAlert } | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [notesByCustomer, setNotesByCustomer] = useState<Record<string, string>>({});

  if (loading && !data) return <PageSkeleton />;
  if (!data) return null;

  async function updateReview(customerId: string, status: ReviewStatus) {
    setBusyId(customerId);
    try {
      const notes =
        notesByCustomer[customerId]?.trim() ||
        `Reviewer moved status to ${status.replace("_", " ")} via Bank Portal.`;
      const res = await fetch("/api/bank/stress-review", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ customerId, status, notes }),
      });
      if (!res.ok) throw new Error();
      await reload();
      toast(`Review status updated to ${status.replace("_", " ")}.`);
    } catch {
      toast("Failed to update stress review.", "error");
    } finally {
      setBusyId(null);
    }
  }

  return (
    <div className="space-y-6">
      <div className="border-b border-border pb-4">
        <h1 className="font-display text-3xl font-medium tracking-tight text-foreground">
          Financial Stress Intelligence
        </h1>
        <p className="mt-1 text-xs text-muted-foreground">
          Supportive early-warning monitoring with mandatory human review. Never a default score.
        </p>
      </div>

      <div className="space-y-4">
        {data.bundles
          .sort((a, b) => b.stressAlert.compositeScore - a.stressAlert.compositeScore)
          .map((b) => {
            const sa = b.stressAlert;
            const triggered = sa.indicators.filter((i) => i.triggered);
            return (
              <Card key={b.profile.id} className="p-5">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <h2 className="text-base font-semibold text-foreground">{b.profile.fullName}</h2>
                      <Badge
                        tone={
                          sa.level === "elevated"
                            ? "warning"
                            : sa.level === "watch"
                              ? "info"
                              : "success"
                        }
                      >
                        {sa.level.toUpperCase()} ({sa.compositeScore}/100)
                      </Badge>
                      <Badge tone="neutral">Review: {sa.reviewStatus.replace("_", " ")}</Badge>
                    </div>
                    <p className="mt-1 text-xs text-muted-foreground">{sa.summary}</p>
                    {sa.reviewerNotes && (
                      <p className="mt-1 text-[11px] text-primary">Saved note: {sa.reviewerNotes}</p>
                    )}
                  </div>
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => setInspect({ name: b.profile.fullName, alert: sa })}
                  >
                    Inspect signals
                  </Button>
                </div>

                {triggered.length > 0 && (
                  <div className="mt-3 flex flex-wrap gap-1.5">
                    {triggered.map((ind) => (
                      <Badge key={ind.code} tone="warning">
                        {ind.label}: {ind.observedValue}
                      </Badge>
                    ))}
                  </div>
                )}

                <input
                  type="text"
                  value={notesByCustomer[b.profile.id] ?? ""}
                  onChange={(e) =>
                    setNotesByCustomer((prev) => ({ ...prev, [b.profile.id]: e.target.value }))
                  }
                  placeholder="Optional reviewer note saved with next status change..."
                  className="mt-3 w-full rounded-md border border-input bg-background px-3 py-1.5 text-xs text-foreground"
                />

                <div className="mt-3 flex flex-wrap items-center gap-2 border-t border-border pt-3">
                  <span className="text-xs font-medium text-muted-foreground">Workflow:</span>
                  {(["new", "under_review", "contacted", "resolved"] as ReviewStatus[]).map((st) => (
                    <Button
                      key={st}
                      size="sm"
                      disabled={busyId === b.profile.id}
                      variant={sa.reviewStatus === st ? "primary" : "outline"}
                      onClick={() => void updateReview(b.profile.id, st)}
                    >
                      {st.replace("_", " ")}
                    </Button>
                  ))}
                </div>
              </Card>
            );
          })}
      </div>

      <Modal
        open={Boolean(inspect)}
        onClose={() => setInspect(null)}
        title={inspect ? `Stress signals · ${inspect.name}` : ""}
        subtitle="Multi-signal interpretable early-warning assessment"
      >
        {inspect && <ExplanationPanel explanation={inspect.alert.explanation} mode="bank" />}
      </Modal>
    </div>
  );
}
