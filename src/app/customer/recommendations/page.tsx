"use client";

import React, { useState } from "react";
import Link from "next/link";
import { Sparkles, Bookmark, X, Info, ShieldCheck, CheckCircle2 } from "lucide-react";
import { useVyaktiFin } from "@/components/providers/vyaktifin-provider";
import { getPageCopy } from "@/lib/i18n/page-labels";
import {
  Badge,
  Button,
  Card,
  EmptyState,
  Modal,
  PageSkeleton,
} from "@/components/ui/primitives";
import { ExplanationPanel } from "@/components/shared/explanation-panel";
import type { RecommendationItem } from "@/types/domain";

export default function SmartRecommendationsPage() {
  const { ready, bundle, activeCustomerId, locale, refreshCustomer, toast } = useVyaktiFin();
  const copy = getPageCopy(locale).recommendations;
  const [tab, setTab] = useState<"active" | "suppressed">("active");
  const [selected, setSelected] = useState<RecommendationItem | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);

  if (!ready || !bundle) return <PageSkeleton />;

  const { recommendations, suppressedRecommendations, stressAlert, consents } = bundle;
  const hasRecConsent =
    consents.find((c) => c.purpose === "personalised_recommendations")?.status === "granted";

  async function act(rec: RecommendationItem, action: "explored" | "saved" | "dismissed" | "active") {
    setBusyId(rec.id);
    try {
      const res = await fetch(`/api/customer/${activeCustomerId}/recommendations`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ recommendationId: rec.id, action }),
      });
      if (!res.ok) throw new Error();
      await refreshCustomer();
      toast(
        action === "dismissed"
          ? `Dismissed ${rec.productName}.`
          : action === "saved"
            ? `Saved ${rec.productName} for later.`
            : action === "explored"
              ? `Opened details for ${rec.productName}.`
              : `Restored ${rec.productName}.`
      );
      if (action === "explored") setSelected(rec);
    } catch {
      toast("Could not update recommendation status.", "error");
    } finally {
      setBusyId(null);
    }
  }

  const visibleActive = recommendations.filter((r) => r.status !== "dismissed");
  const dismissedRecs = recommendations.filter((r) => r.status === "dismissed");

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-end">
        <div>
          <h1 className="font-display text-3xl font-medium tracking-tight text-foreground">
            {copy.title}
          </h1>
          <p className="text-xs text-muted-foreground">{copy.subtitle}</p>
        </div>

        <div className="flex rounded-lg border border-border bg-card p-1">
          <button
            type="button"
            onClick={() => setTab("active")}
            className={`rounded-md px-3 py-1.5 text-xs font-medium ${
              tab === "active" ? "bg-primary text-primary-foreground" : "text-muted-foreground"
            }`}
          >
            For You ({visibleActive.length})
          </button>
          <button
            type="button"
            onClick={() => setTab("suppressed")}
            className={`rounded-md px-3 py-1.5 text-xs font-medium ${
              tab === "suppressed" ? "bg-primary text-primary-foreground" : "text-muted-foreground"
            }`}
          >
            Suppressed / Filtered ({suppressedRecommendations.length})
          </button>
        </div>
      </div>

      {/* Policy Notice */}
      {!hasRecConsent && (
        <Card className="border-amber-300 bg-amber-50 p-4 dark:border-amber-900 dark:bg-amber-950/40">
          <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
            <div>
              <div className="text-sm font-semibold text-amber-900 dark:text-amber-200">
                Recommendations paused — consent withdrawn
              </div>
              <p className="text-xs text-amber-800 dark:text-amber-300">
                Because &ldquo;Personalised Recommendations&rdquo; consent is withdrawn, zero products are promoted.
              </p>
            </div>
            <Link href="/customer/privacy">
              <Button size="sm" variant="outline">Manage consent</Button>
            </Link>
          </div>
        </Card>
      )}

      {tab === "active" && (
        <>
          {visibleActive.length === 0 ? (
            <EmptyState
              icon={<ShieldCheck className="h-5 w-5 text-primary" />}
              title="No product recommendation at this time."
              description="Your current financial needs are better served by focusing on your existing savings and upcoming commitments."
              action={
                <div className="flex flex-wrap justify-center gap-2">
                  <Link href="/customer/wellness">
                    <Button size="sm">Review Financial Wellness</Button>
                  </Link>
                  <Button size="sm" variant="outline" onClick={() => setTab("suppressed")}>
                    View why products were suppressed
                  </Button>
                </div>
              }
            />
          ) : (
            <div className="grid gap-4 lg:grid-cols-2">
              {visibleActive.map((rec) => (
                <Card key={rec.id} className="flex flex-col justify-between p-5">
                  <div>
                    <div className="flex items-start justify-between gap-3">
                      <div>
                        <div className="flex flex-wrap items-center gap-1.5">
                          <Badge tone="teal">{rec.productCategory.replace(/_/g, " ")}</Badge>
                          {rec.status === "saved" && <Badge tone="info">Saved</Badge>}
                          {rec.status === "explored" && <Badge tone="success">Explored</Badge>}
                        </div>
                        <h2 className="mt-2 text-base font-semibold text-foreground">
                          {rec.productName}
                        </h2>
                      </div>
                      <div className="rounded-lg bg-secondary/70 px-3 py-1.5 text-center dark:bg-primary/20">
                        <div className="text-[10px] font-medium text-brand-teal dark:text-emerald-200">
                          Relevance
                        </div>
                        <div className="text-lg font-semibold tabular-nums text-brand-teal dark:text-emerald-200">
                          {rec.relevanceScore}
                        </div>
                      </div>
                    </div>

                    <p className="mt-3 text-sm leading-relaxed text-foreground">
                      {rec.shortExplanation}
                    </p>

                    <div className="mt-3 rounded-lg border border-border bg-muted/40 p-3 text-xs text-muted-foreground">
                      <div className="font-semibold text-foreground">Why am I seeing this?</div>
                      <p className="mt-0.5">{rec.whySeeingThis}</p>
                    </div>

                    <div className="mt-3 space-y-1">
                      <div className="text-xs font-medium text-muted-foreground">
                        Suitability considerations
                      </div>
                      <ul className="space-y-1 text-xs text-muted-foreground">
                        {rec.suitabilityConsiderations.map((note, idx) => (
                          <li key={idx} className="flex items-start gap-1.5">
                            <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-primary" />
                            <span>{note}</span>
                          </li>
                        ))}
                      </ul>
                    </div>
                    <p className="mt-3 text-[11px] text-muted-foreground">{rec.disclaimer}</p>
                  </div>

                  <div className="mt-4 flex flex-wrap items-center gap-2 border-t border-border pt-3">
                    <Button
                      size="sm"
                      disabled={busyId === rec.id}
                      onClick={() => void act(rec, "explored")}
                    >
                      <Sparkles className="h-3.5 w-3.5" />
                      Explore product
                    </Button>
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => setSelected(rec)}
                    >
                      <Info className="h-3.5 w-3.5" />
                      View explanation
                    </Button>
                    <Button
                      size="sm"
                      variant="ghost"
                      disabled={busyId === rec.id}
                      onClick={() => void act(rec, "saved")}
                    >
                      <Bookmark className="h-3.5 w-3.5" />
                      Save
                    </Button>
                    <Button
                      size="sm"
                      variant="ghost"
                      disabled={busyId === rec.id}
                      onClick={() => void act(rec, "dismissed")}
                      className="text-muted-foreground"
                    >
                      <X className="h-3.5 w-3.5" />
                      Dismiss
                    </Button>
                  </div>
                </Card>
              ))}
            </div>
          )}

          {dismissedRecs.length > 0 && (
            <Card className="p-4">
              <div className="mb-2 text-xs font-semibold text-muted-foreground">
                Dismissed by you ({dismissedRecs.length})
              </div>
              <div className="flex flex-wrap gap-2">
                {dismissedRecs.map((rec) => (
                  <div
                    key={rec.id}
                    className="inline-flex items-center gap-2 rounded-lg border border-border px-3 py-1.5 text-xs"
                  >
                    <span className="text-muted-foreground">{rec.productName}</span>
                    <button
                      type="button"
                      onClick={() => void act(rec, "active")}
                      className="font-medium text-primary hover:underline"
                    >
                      Restore
                    </button>
                  </div>
                ))}
              </div>
            </Card>
          )}
        </>
      )}

      {tab === "suppressed" && (
        <div className="space-y-3">
          {stressAlert.level === "elevated" && (
            <div className="rounded-xl border border-amber-200 bg-amber-50 p-3.5 text-xs text-amber-900 dark:border-amber-900 dark:bg-amber-950/40 dark:text-amber-200">
              Responsible lending safeguard active: Because current financial wellness status is{" "}
              <strong>ELEVATED</strong>, credit and personal loan products are deliberately held back.
            </div>
          )}
          <div className="grid gap-3 md:grid-cols-2">
            {suppressedRecommendations.map((rec) => (
              <Card key={rec.id} className="p-4">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <Badge tone={rec.reasonCode === "SUPPRESSED_STRESS" ? "warning" : "neutral"}>
                      {rec.reasonCode}
                    </Badge>
                    <h3 className="mt-1.5 text-sm font-semibold text-foreground">{rec.productName}</h3>
                  </div>
                  <span className="text-xs font-medium tabular-nums text-muted-foreground">
                    Fit: {rec.relevanceScore}/100
                  </span>
                </div>
                <p className="mt-2 text-xs text-muted-foreground">{rec.shortExplanation}</p>
                <div className="mt-3">
                  <Button size="sm" variant="outline" onClick={() => setSelected(rec)}>
                    Inspect gate logic
                  </Button>
                </div>
              </Card>
            ))}
          </div>
        </div>
      )}

      <Modal
        open={Boolean(selected)}
        onClose={() => setSelected(null)}
        title={selected?.productName ?? "Recommendation Explanation"}
        subtitle={selected ? `Outcome: ${selected.reasonCode} · Relevance Score ${selected.relevanceScore}/100` : ""}
      >
        {selected && <ExplanationPanel explanation={selected.explanation} mode="customer" />}
      </Modal>
    </div>
  );
}
