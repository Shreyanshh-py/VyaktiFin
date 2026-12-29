"use client";

import React, { useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { motion, useScroll, useTransform } from "framer-motion";
import { ArrowUpRight, Sun, Moon, Lock } from "lucide-react";
import { useVyaktiFin } from "@/components/providers/vyaktifin-provider";
import { LogoMark } from "@/components/ui/primitives";

const CAPABILITIES = [
  {
    index: "01",
    title: "Smart Recommendations",
    summary:
      "Hybrid scoring across relevance, affordability, goals, timing, and preferences. Credit promotions pause automatically under elevated stress.",
    metric: "S = 0.30R + 0.25A + 0.20G + 0.15T + 0.10P",
    href: "/customer/recommendations",
  },
  {
    index: "02",
    title: "Suraksha Fraud Shield",
    summary:
      "Median absolute deviation scoring flags atypical amounts, new merchants, late-night hours, and unfamiliar devices for customer verification first.",
    metric: "Customer confirmation before escalation",
    href: "/customer/security",
  },
  {
    index: "03",
    title: "Vernacular Assistant",
    summary:
      "Grounded conversational banking in English, Hindi, and Gujarati. Answers strictly from the active profile and blocks OTP or password prompts.",
    metric: "English, Hindi, Gujarati",
    href: "/customer/assistant",
  },
  {
    index: "04",
    title: "Financial Wellness",
    summary:
      "Early-warning signals built from corroborated indicators: expense growth, savings decline, EMI ratio, balance buffer, and income variability.",
    metric: "Normal, Watch, Elevated bands",
    href: "/customer/wellness",
  },
  {
    index: "05",
    title: "DPDP Consent Controls",
    summary:
      "Six purpose-specific, revocable permissions wired straight into runtime engines. Withdraw consent and downstream processing stops immediately.",
    metric: "Granular runtime enforcement",
    href: "/customer/privacy",
  },
];

const MANIFESTO_WORDS =
  "Every transaction carries human context. VyaktiFin reads your financial rhythm, pauses lending when monthly pressure climbs, flags unfamiliar payments without freezing your life, and speaks in the language you trust. No silent data grabs. No product quota ahead of your stability.".split(
    " "
  );

function ScrollWord({
  word,
  index,
  total,
  progress,
}: {
  word: string;
  index: number;
  total: number;
  progress: ReturnType<typeof useScroll>["scrollYProgress"];
}) {
  const start = index / total;
  const end = Math.min(1, start + 1.5 / total);
  const opacity = useTransform(progress, [start, end], [0.22, 1]);
  return (
    <motion.span style={{ opacity }} className="mr-[0.26em] inline-block text-foreground">
      {word}
    </motion.span>
  );
}

export default function LandingPage() {
  const router = useRouter();
  const { customers, switchScenario, darkMode, toggleDarkMode } = useVyaktiFin();
  const [navOpen, setNavOpen] = useState(false);
  const manifestoRef = useRef<HTMLDivElement>(null);
  const { scrollYProgress } = useScroll({
    target: manifestoRef,
    offset: ["start 82%", "end 42%"],
  });

  return (
    <div className="min-h-[100dvh] bg-background text-foreground">
      {/* Single-row Header strictly under 80px (h-16 = 64px) */}
      <header className="sticky top-0 z-40 h-16 border-b border-border bg-background/95 backdrop-blur-md">
        <div className="mx-auto flex h-full max-w-[1280px] items-center justify-between px-4 sm:px-8">
          <Link href="/" className="shrink-0">
            <LogoMark />
          </Link>

          <nav className="hidden items-center gap-7 text-xs font-medium text-muted-foreground md:flex">
            <a href="#capabilities" className="transition-colors duration-150 ease-ui hover:text-foreground">
              Capabilities
            </a>
            <a href="#trust" className="transition-colors duration-150 ease-ui hover:text-foreground">
              Privacy
            </a>
            <a href="#scenarios" className="transition-colors duration-150 ease-ui hover:text-foreground">
              Scenarios
            </a>
            <Link href="/bank/login" className="transition-colors duration-150 ease-ui hover:text-foreground">
              Bank Portal
            </Link>
          </nav>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={toggleDarkMode}
              aria-label="Toggle color theme"
              className="flex h-9 w-9 items-center justify-center rounded-md border border-border text-muted-foreground transition-colors duration-150 ease-ui hover:bg-muted hover:text-foreground"
            >
              {darkMode ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
            </button>
            <Link
              href="/demo"
              className="hidden h-9 shrink-0 items-center whitespace-nowrap rounded-md bg-foreground px-4 text-xs font-semibold text-background transition-opacity duration-150 ease-ui hover:opacity-90 active:scale-[0.98] sm:inline-flex"
            >
              Open demo
            </Link>
            <button
              type="button"
              onClick={() => setNavOpen((prev) => !prev)}
              aria-label="Toggle mobile menu"
              className="flex h-9 w-9 flex-col items-center justify-center gap-1.5 rounded-md border border-border md:hidden"
            >
              <span
                className={`h-[1.5px] w-4 bg-foreground transition-transform duration-150 ease-ui ${
                  navOpen ? "translate-y-[3.75px] rotate-45" : ""
                }`}
              />
              <span
                className={`h-[1.5px] w-4 bg-foreground transition-transform duration-150 ease-ui ${
                  navOpen ? "-translate-y-[3.75px] -rotate-45" : ""
                }`}
              />
            </button>
          </div>
        </div>

        {navOpen && (
          <div className="border-b border-border bg-card px-4 py-4 md:hidden">
            <div className="flex flex-col gap-3 text-sm font-medium">
              <Link href="/customer" onClick={() => setNavOpen(false)}>Customer App</Link>
              <Link href="/bank" onClick={() => setNavOpen(false)}>Bank Portal</Link>
              <Link href="/demo" onClick={() => setNavOpen(false)}>Demo Scenarios</Link>
            </div>
          </div>
        )}
      </header>

      <main id="main-content">
        {/* HERO: Above-the-fold, zero fake pillars, zero badges, 2-line headline, 14-word subtext */}
        <section className="mx-auto flex min-h-[calc(100dvh-4rem)] max-w-[1280px] flex-col justify-center px-4 py-14 sm:px-8 lg:py-20">
          <div className="grid items-end gap-12 lg:grid-cols-12 lg:gap-16">
            <motion.div
              initial={{ opacity: 0, y: 14 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.28, ease: [0.23, 1, 0.32, 1] }}
              className="lg:col-span-7"
            >
              <h1 className="font-display text-balance text-5xl font-medium leading-[1.03] tracking-[-0.03em] text-foreground sm:text-6xl lg:text-[76px]">
                Banking that
                <br />
                understands you.
              </h1>

              <p className="mt-6 max-w-[48ch] text-base leading-relaxed text-muted-foreground sm:text-lg">
                Explainable suggestions, wellness alerts, vernacular chat, and granular consent
                built for everyday Indian banking.
              </p>

              <div className="mt-9 flex flex-wrap items-center gap-3">
                <Link
                  href="/customer/auth"
                  className="inline-flex h-11 shrink-0 items-center justify-center gap-2 whitespace-nowrap rounded-md bg-foreground px-6 text-sm font-semibold text-background transition-[opacity,transform] duration-150 ease-ui hover:opacity-90 active:scale-[0.98]"
                >
                  Explore customer app
                  <ArrowUpRight className="h-4 w-4" />
                </Link>
                <Link
                  href="/bank/login"
                  className="inline-flex h-11 shrink-0 items-center justify-center whitespace-nowrap rounded-md border border-border px-6 text-sm font-medium text-foreground transition-[background-color,transform] duration-150 ease-ui hover:bg-muted active:scale-[0.98]"
                >
                  Bank intelligence portal
                </Link>
              </div>

              <p className="mt-8 text-xs text-muted-foreground">
                Demonstration environment using fictional data only. Not a licensed bank or
                regulated financial advice.
              </p>
            </motion.div>

            {/* Right Visual Anchor: Quiet Hairline Decision Ledger (no fake chrome, no glow blobs) */}
            <motion.div
              initial={{ opacity: 0, y: 14 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.28, delay: 0.08, ease: [0.23, 1, 0.32, 1] }}
              className="lg:col-span-5"
            >
              <div className="border-t border-border">
                <div className="flex items-center justify-between border-b border-border py-3 text-xs text-muted-foreground">
                  <span>Live engine outcomes</span>
                  <span className="tabular-nums">5 seeded profiles</span>
                </div>

                {[
                  {
                    name: "Riya Sharma",
                    note: "Consistent saver, 33% monthly surplus",
                    outcome: "RD suggested",
                    tone: "text-primary",
                    id: "cust_riya",
                  },
                  {
                    name: "Meera Patel",
                    note: "Expenses +35%, EMI 43% of income",
                    outcome: "Lending paused",
                    tone: "text-amber-600 dark:text-amber-400",
                    id: "cust_meera",
                  },
                  {
                    name: "Arjun Verma",
                    note: "Variable freelance income, steady buffer",
                    outcome: "Cautious watch",
                    tone: "text-foreground",
                    id: "cust_arjun",
                  },
                  {
                    name: "Kavita Desai",
                    note: "Small business cashflow, Gujarati UI",
                    outcome: "Gujarati active",
                    tone: "text-primary",
                    id: "cust_kavita",
                  },
                  {
                    name: "Aman Khan",
                    note: "Rs 48,500 late-night unfamiliar merchant",
                    outcome: "Verify alert",
                    tone: "text-red-600 dark:text-red-400",
                    id: "cust_aman",
                  },
                ].map((row) => (
                  <button
                    key={row.id}
                    type="button"
                    onClick={async () => {
                      await switchScenario({ customerId: row.id, role: "customer" });
                      router.push("/customer");
                    }}
                    className="group flex w-full items-center justify-between gap-4 border-b border-border py-3.5 text-left transition-colors duration-150 ease-ui hover:bg-muted/50"
                  >
                    <div className="min-w-0">
                      <div className="text-sm font-semibold text-foreground">{row.name}</div>
                      <div className="truncate text-xs text-muted-foreground">{row.note}</div>
                    </div>
                    <span className={`shrink-0 text-xs font-semibold tabular-nums ${row.tone}`}>
                      {row.outcome}
                    </span>
                  </button>
                ))}
              </div>
            </motion.div>
          </div>
        </section>

        {/* ASYMMETRIC CAPABILITY INDEX (replaces generic 3-column card row) */}
        <section id="capabilities" className="border-t border-border py-20 sm:py-28">
          <div className="mx-auto max-w-[1280px] px-4 sm:px-8">
            <div className="grid gap-12 lg:grid-cols-12">
              <div className="lg:col-span-5">
                <div className="lg:sticky lg:top-28">
                  <h2 className="font-display text-3xl font-medium leading-[1.08] tracking-[-0.025em] text-foreground sm:text-5xl">
                    Built to understand people, not push offers.
                  </h2>
                  <p className="mt-4 max-w-[44ch] text-sm leading-relaxed text-muted-foreground">
                    Traditional banking apps treat every customer as a sales target. VyaktiFin runs
                    five deterministic intelligence modules before deciding whether to suggest a
                    product, offer support, or stay silent.
                  </p>
                </div>
              </div>

              <div className="border-t border-border lg:col-span-7">
                {CAPABILITIES.map((cap) => (
                  <Link
                    key={cap.index}
                    href={cap.href}
                    className="group flex flex-col gap-3 border-b border-border py-7 transition-colors duration-150 ease-ui hover:bg-muted/35 sm:flex-row sm:items-start sm:justify-between sm:px-3"
                  >
                    <div className="flex gap-5">
                      <span className="pt-1 text-xs font-semibold tabular-nums text-muted-foreground">
                        {cap.index}
                      </span>
                      <div className="max-w-[54ch]">
                        <h3 className="text-lg font-semibold tracking-tight text-foreground">
                          {cap.title}
                        </h3>
                        <p className="mt-1.5 text-sm leading-relaxed text-muted-foreground">
                          {cap.summary}
                        </p>
                        <div className="mt-2.5 text-xs font-medium text-primary tabular-nums">
                          {cap.metric}
                        </div>
                      </div>
                    </div>
                    <ArrowUpRight className="h-4 w-4 shrink-0 text-muted-foreground transition-transform duration-150 ease-ui group-hover:-translate-y-0.5 group-hover:translate-x-0.5 group-hover:text-foreground" />
                  </Link>
                ))}
              </div>
            </div>
          </div>
        </section>

        {/* SCROLL-LINKED TRUST MANIFESTO (Restrained CRED-inspired editorial statement) */}
        <section
          id="trust"
          ref={manifestoRef}
          className="border-t border-border bg-card py-24 sm:py-36"
        >
          <div className="mx-auto max-w-4xl px-4 sm:px-8">
            <div className="mb-8 inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.16em] text-muted-foreground">
              <Lock className="h-3.5 w-3.5 text-primary" />
              Your data is not our business. Keeping it safe is.
            </div>
            <p className="font-display text-balance text-2xl font-normal leading-[1.35] tracking-[-0.02em] sm:text-4xl lg:text-[40px]">
              {MANIFESTO_WORDS.map((word, idx) => (
                <ScrollWord
                  key={`${word}-${idx}`}
                  word={word}
                  index={idx}
                  total={MANIFESTO_WORDS.length}
                  progress={scrollYProgress}
                />
              ))}
            </p>
          </div>
        </section>

        {/* 5-PERSONA DIRECTORY (Clean hairline index, no identical boxed cards) */}
        <section id="scenarios" className="border-t border-border py-20 sm:py-24">
          <div className="mx-auto max-w-[1280px] px-4 sm:px-8">
            <div className="mb-10 flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
              <div>
                <h2 className="font-display text-3xl font-medium tracking-[-0.025em] text-foreground sm:text-4xl">
                  Five fictional lives, one shared engine.
                </h2>
                <p className="mt-2 text-sm text-muted-foreground">
                  Select any customer to load their transactions, alerts, language, and
                  recommendations.
                </p>
              </div>
              <Link
                href="/demo"
                className="text-xs font-semibold text-primary hover:underline"
              >
                Compare customer and bank access
              </Link>
            </div>

            <div className="overflow-x-auto border-t border-border">
              <table className="w-full min-w-[680px] text-left text-sm">
                <thead className="border-b border-border text-xs text-muted-foreground">
                  <tr>
                    <th className="py-3 pr-4 font-medium">Customer</th>
                    <th className="py-3 pr-4 font-medium">City &amp; Locale</th>
                    <th className="py-3 pr-4 font-medium">Scenario</th>
                    <th className="py-3 text-right font-medium">Open</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {customers.map((c) => (
                    <tr
                      key={c.id}
                      onClick={async () => {
                        await switchScenario({ customerId: c.id, role: "customer" });
                        router.push("/customer");
                      }}
                      className="cursor-pointer transition-colors duration-150 ease-ui hover:bg-muted/45"
                    >
                      <td className="py-4 pr-4">
                        <div className="font-semibold text-foreground">{c.fullName}</div>
                        <div className="text-xs text-muted-foreground">{c.occupation}</div>
                      </td>
                      <td className="py-4 pr-4 text-xs text-muted-foreground">
                        {c.city} ({c.preferredLocale.toUpperCase()})
                      </td>
                      <td className="py-4 pr-4">
                        <div className="text-xs font-medium text-foreground">{c.scenarioTitle}</div>
                        <div className="mt-0.5 max-w-md truncate text-xs text-muted-foreground">
                          {c.scenarioSummary}
                        </div>
                      </td>
                      <td className="py-4 text-right">
                        <span className="inline-flex items-center gap-1 text-xs font-semibold text-primary">
                          Launch <ArrowUpRight className="h-3.5 w-3.5" />
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </section>
      </main>

      <footer className="border-t border-border py-8">
        <div className="mx-auto flex max-w-[1280px] flex-col justify-between gap-4 px-4 text-xs text-muted-foreground sm:flex-row sm:items-center sm:px-8">
          <LogoMark />
          <div className="flex flex-wrap gap-6">
            <Link href="/customer" className="hover:text-foreground">Customer app</Link>
            <Link href="/bank" className="hover:text-foreground">Bank portal</Link>
            <Link href="/bank/responsible-ai" className="hover:text-foreground">Responsible AI</Link>
            <Link href="/customer/privacy" className="hover:text-foreground">Privacy controls</Link>
          </div>
          <span>Hackathon demo, synthetic data only.</span>
        </div>
      </footer>
    </div>
  );
}
