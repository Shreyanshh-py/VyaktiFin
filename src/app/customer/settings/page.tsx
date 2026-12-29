"use client";

import React, { useState } from "react";
import { RotateCcw, Sun, Moon, Check } from "lucide-react";
import { useVyaktiFin } from "@/components/providers/vyaktifin-provider";
import { getPageCopy } from "@/lib/i18n/page-labels";
import { LOCALE_REGISTRY } from "@/lib/i18n/translations";
import { Badge, Button, Card, PageSkeleton } from "@/components/ui/primitives";
import type { SupportedLocale } from "@/types/domain";

export default function CustomerSettingsPage() {
  const {
    ready,
    bundle,
    activeCustomerId,
    locale,
    setLocale,
    darkMode,
    toggleDarkMode,
    refreshCustomer,
    resetDemo,
    toast,
  } = useVyaktiFin();

  const [saving, setSaving] = useState(false);

  const copy = getPageCopy(locale).settings;

  if (!ready || !bundle) return <PageSkeleton />;

  const { profile, preferences } = bundle;

  async function updatePref(patch: {
    communicationFrequency?: "minimal" | "monthly" | "weekly";
    maxActiveRecommendations?: number;
    riskComfort?: "conservative" | "moderate" | "balanced";
  }) {
    setSaving(true);
    try {
      const res = await fetch(`/api/customer/${activeCustomerId}/preferences`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(patch),
      });
      if (!res.ok) throw new Error();
      await refreshCustomer();
      toast("Preferences updated.");
    } catch {
      toast("Failed to update preferences.", "error");
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-3xl font-medium tracking-tight text-foreground">
          {copy.title}
        </h1>
        <p className="text-xs text-muted-foreground">{copy.subtitle}</p>
      </div>

      {/* Fictional Profile Card */}
      <Card className="p-5">
        <div className="flex flex-wrap items-center gap-4">
          <div className="flex h-14 w-14 items-center justify-center rounded-md border border-border bg-muted text-lg font-semibold text-foreground">
            {profile.avatarInitials}
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h2 className="text-lg font-semibold text-foreground">{profile.fullName}</h2>
              <Badge tone="teal">{profile.personaBadge}</Badge>
            </div>
            <p className="text-xs text-muted-foreground">
              {profile.occupation} · {profile.city} ({profile.tier}) · Age {profile.age} · Fictional demo profile
            </p>
          </div>
        </div>
      </Card>

      {/* Language & Appearance */}
      <div className="grid gap-4 md:grid-cols-2">
        <Card className="p-5">
          <h2 className="text-sm font-semibold text-foreground">Language Preference</h2>
          <p className="mt-1 text-xs text-muted-foreground">
            Updates interface labels and VyaktiFin Assistant replies.
          </p>
          <div className="mt-3 flex flex-wrap gap-2">
            {LOCALE_REGISTRY.map((loc) => (
              <Button
                key={loc.code}
                size="sm"
                variant={locale === loc.code ? "primary" : "outline"}
                onClick={() => void setLocale(loc.code as SupportedLocale)}
              >
                {locale === loc.code && <Check className="h-3.5 w-3.5" />}
                {loc.label} ({loc.nativeLabel})
              </Button>
            ))}
          </div>
        </Card>

        <Card className="p-5">
          <h2 className="text-sm font-semibold text-foreground">Display Theme</h2>
          <p className="mt-1 text-xs text-muted-foreground">
            Choose between calm daylight mode and deep slate-teal dark mode.
          </p>
          <div className="mt-3">
            <Button variant="outline" size="sm" onClick={toggleDarkMode}>
              {darkMode ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
              Switch to {darkMode ? "Light" : "Dark"} mode
            </Button>
          </div>
        </Card>
      </div>

      {/* Recommendation Controls */}
      <Card className="p-5">
        <h2 className="text-sm font-semibold text-foreground">Recommendation Controls</h2>
        <div className="mt-4 grid gap-4 md:grid-cols-2">
          <div>
            <label className="text-xs font-medium text-foreground">Communication frequency</label>
            <div className="mt-2 flex gap-2">
              {(["minimal", "monthly", "weekly"] as const).map((freq) => (
                <Button
                  key={freq}
                  size="sm"
                  disabled={saving}
                  variant={preferences.communicationFrequency === freq ? "primary" : "outline"}
                  onClick={() => void updatePref({ communicationFrequency: freq })}
                >
                  {freq}
                </Button>
              ))}
            </div>
          </div>

          <div>
            <label className="text-xs font-medium text-foreground">
              Max active recommendations: {preferences.maxActiveRecommendations}
            </label>
            <input
              type="range"
              min={1}
              max={5}
              value={preferences.maxActiveRecommendations}
              onChange={(e) =>
                void updatePref({ maxActiveRecommendations: Number(e.target.value) })
              }
              className="mt-3 w-full accent-primary"
            />
          </div>
        </div>
      </Card>

      <Card className="p-5">
        <h2 className="text-sm font-semibold text-foreground">Reset Demonstration Environment</h2>
        <p className="mt-1 text-xs text-muted-foreground">
          Restores all 5 customer personas, transactions, consents, fraud cases, journeys, and audit logs to initial seeded state.
        </p>
        <div className="mt-3">
          <Button variant="outline" size="sm" onClick={() => void resetDemo()}>
            <RotateCcw className="h-3.5 w-3.5" />
            Reset all demo data
          </Button>
        </div>
      </Card>
    </div>
  );
}
