"use client";

import React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowUpRight, RotateCcw } from "lucide-react";
import { useVyaktiFin } from "@/components/providers/vyaktifin-provider";
import { Button, LogoMark } from "@/components/ui/primitives";

export default function DemoAccessPage() {
  const router = useRouter();
  const { customers, switchScenario, resetDemo, loading } = useVyaktiFin();

  return (
    <div className="min-h-[100dvh] bg-background text-foreground">
      <header className="h-16 border-b border-border bg-background/95 backdrop-blur-md">
        <div className="mx-auto flex h-full max-w-[1200px] items-center justify-between px-4 sm:px-8">
          <Link href="/">
            <LogoMark />
          </Link>
          <Button variant="outline" size="sm" onClick={() => void resetDemo()} disabled={loading}>
            <RotateCcw className="h-3.5 w-3.5" />
            Reset demo data
          </Button>
        </div>
      </header>

      <main className="mx-auto max-w-[1200px] px-4 py-12 sm:px-8 sm:py-16">
        <div className="max-w-xl">
          <h1 className="font-display text-4xl font-medium tracking-[-0.03em] text-foreground sm:text-5xl">
            Demo access
          </h1>
          <p className="mt-3 text-sm leading-relaxed text-muted-foreground">
            No banking credentials required. Choose a customer persona or open the simulated bank
            operations portal. Both read from the same seeded data store.
          </p>
        </div>

        <div className="mt-12 grid gap-12 lg:grid-cols-12">
          {/* Customer Persona List (hairline divided, no nested boxes) */}
          <div className="lg:col-span-8">
            <div className="mb-3 flex items-center justify-between border-b border-border pb-3">
              <h2 className="text-sm font-semibold text-foreground">
                1. Continue as customer
              </h2>
              <span className="text-xs text-muted-foreground">5 fictional personas</span>
            </div>

            <div className="divide-y divide-border border-b border-border">
              {customers.map((c) => (
                <button
                  key={c.id}
                  type="button"
                  disabled={loading}
                  onClick={async () => {
                    await switchScenario({ customerId: c.id, role: "customer" });
                    router.push("/customer");
                  }}
                  className="group flex w-full items-start justify-between gap-4 py-5 text-left transition-colors duration-150 ease-ui hover:bg-muted/40 sm:px-2"
                >
                  <div className="flex items-start gap-4">
                    <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-md border border-border bg-muted text-xs font-semibold text-foreground">
                      {c.avatarInitials}
                    </span>
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-sm font-semibold text-foreground">{c.fullName}</span>
                        <span className="text-xs text-muted-foreground">
                          {c.city}, {c.age}y ({c.preferredLocale.toUpperCase()})
                        </span>
                      </div>
                      <div className="mt-0.5 text-xs font-medium text-primary">
                        {c.scenarioTitle}
                      </div>
                      <p className="mt-1 max-w-xl text-xs leading-relaxed text-muted-foreground">
                        {c.scenarioSummary}
                      </p>
                    </div>
                  </div>
                  <ArrowUpRight className="mt-1 h-4 w-4 shrink-0 text-muted-foreground transition-transform duration-150 ease-ui group-hover:-translate-y-0.5 group-hover:translate-x-0.5 group-hover:text-foreground" />
                </button>
              ))}
            </div>
          </div>

          {/* Bank Administrator Panel */}
          <div className="lg:col-span-4">
            <div className="rounded-lg border border-border bg-card p-6">
              <div className="text-xs font-semibold uppercase tracking-[0.14em] text-primary">
                2. Authorised role (demo)
              </div>
              <h2 className="mt-2 font-display text-2xl font-medium tracking-tight text-foreground">
                Bank Intelligence Portal
              </h2>
              <p className="mt-3 text-sm leading-relaxed text-muted-foreground">
                Review Customer 360, Recommendation Studio, Financial Stress workflows, Fraud
                cases, Journey Analytics, Responsible AI safeguards, and Audit Logs.
              </p>

              <Button
                className="mt-6 w-full"
                size="lg"
                onClick={async () => {
                  await switchScenario({ role: "bank_admin" });
                  router.push("/bank");
                }}
              >
                Open bank portal
                <ArrowUpRight className="h-4 w-4" />
              </Button>
            </div>
          </div>
        </div>
      </main>
    </div>
  );
}
