"use client";

import React, { useState } from "react";
import Link from "next/link";
import { motion, AnimatePresence } from "framer-motion";
import {
  Volume2,
  VolumeX,
  ArrowRight,
  ArrowLeft,
  CheckCircle2,
  ShieldCheck,
  Sparkles,
} from "lucide-react";
import {
  ONBOARDING_LANGS,
  getOnboardingPack,
  type OnboardingLang,
} from "@/lib/i18n/onboarding-locales";
import { useVoiceSpeech } from "@/lib/hooks/use-voice-speech";
import { Badge, Button, Card, LogoMark } from "@/components/ui/primitives";
import type { ConsentPurpose } from "@/types/domain";

function maskPan(v: string): string {
  const clean = v.toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 10);
  if (clean.length <= 4) return clean;
  return `${"X".repeat(Math.max(0, clean.length - 4))}${clean.slice(-4)}`;
}

function maskAadhaar(v: string): string {
  const digits = v.replace(/\D/g, "").slice(0, 12);
  if (digits.length <= 4) return digits;
  return `XXXX XXXX ${digits.slice(-4)}`;
}

const CONSENT_OPTIONS: { purpose: ConsentPurpose; label: string }[] = [
  { purpose: "transaction_analysis", label: "Transaction analysis and spending charts" },
  { purpose: "personalised_recommendations", label: "Personalised product suggestions" },
  { purpose: "financial_wellness", label: "Early financial wellness guidance" },
  { purpose: "assistant_context", label: "Grounded assistant context" },
  { purpose: "fraud_analysis", label: "Suraksha anomaly monitoring" },
  { purpose: "communication_preferences", label: "Optional updates in my language" },
];

export default function OpenAccountWizardPage() {
  const [step, setStep] = useState(0);
  const [lang, setLang] = useState<OnboardingLang>("en");
  const pack = getOnboardingPack(lang);
  const { speak, stopSpeaking, isSpeaking } = useVoiceSpeech(lang);

  // Step 1: Details
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [city, setCity] = useState("Pune");
  const [tier, setTier] = useState<"Tier 1" | "Tier 2" | "Tier 3">("Tier 2");
  const [occupation, setOccupation] = useState("Salaried Professional");

  // Step 2: Simulated PAN & Aadhaar (kept ONLY in client state & masked immediately)
  const [panSample, setPanSample] = useState("");
  const [aadhaarSample, setAadhaarSample] = useState("");

  // Step 3: Verification animation
  const [simVerified, setSimVerified] = useState(false);
  const [verifying, setVerifying] = useState(false);

  // Step 4: Account & goal
  const [accountType, setAccountType] = useState<"savings" | "current">("savings");
  const [initialDeposit, setInitialDeposit] = useState(25000);
  const [goalTitle, setGoalTitle] = useState("Emergency Savings Buffer");

  // Step 5: Consents
  const [consents, setConsents] = useState<ConsentPurpose[]>([
    "transaction_analysis",
    "personalised_recommendations",
    "financial_wellness",
    "assistant_context",
    "fraud_analysis",
  ]);

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  function autoFillFictionalIds() {
    setPanSample("DEMOQ1234K");
    setAadhaarSample("900011112222");
    setError(null);
  }

  function runSimulatedVerification() {
    setVerifying(true);
    setTimeout(() => {
      setVerifying(false);
      setSimVerified(true);
    }, 1100);
  }

  function canAdvance(): boolean {
    if (step === 1) {
      return fullName.trim().length >= 2 && email.includes("@") && password.length >= 6;
    }
    if (step === 2) {
      return panSample.trim().length >= 6 && aadhaarSample.replace(/\D/g, "").length >= 8;
    }
    if (step === 3) {
      return simVerified;
    }
    return true;
  }

  async function submitAccount() {
    setSubmitting(true);
    setError(null);
    try {
      // Strictly maps regional onboarding language to supported app locale (en/hi/gu)
      const appLocale = lang === "hi" || lang === "mr" ? "hi" : lang === "gu" ? "gu" : "en";
      // NOTE: Raw simulated PAN & Aadhaar values are NOT sent to the server. Only kycSimulated: true.
      const res = await fetch("/api/auth/customer-signup", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          fullName,
          email,
          password,
          city,
          tier,
          accountType,
          occupation,
          locale: appLocale,
          goalTitle,
          initialDeposit: Number(initialDeposit),
          consentsGranted: consents,
          kycSimulated: true,
        }),
      });
      const json = (await res.json()) as { error?: string };
      if (!res.ok) {
        setError(json.error ?? "Unable to open demo account.");
        setSubmitting(false);
        return;
      }
      window.location.assign("/customer");
    } catch {
      setError("Network error while creating account.");
      setSubmitting(false);
    }
  }

  return (
    <div className="min-h-[100dvh] bg-background text-foreground">
      <header className="h-16 border-b border-border bg-background/95 backdrop-blur-sm">
        <div className="mx-auto flex h-full max-w-[960px] items-center justify-between px-4 sm:px-6">
          <Link href="/customer/auth">
            <LogoMark />
          </Link>
          <Badge tone="warning">{pack.steps[2]}: Simulation Only</Badge>
        </div>
      </header>

      <main className="mx-auto max-w-[820px] px-4 py-8 sm:px-6 sm:py-12">
        {/* Progress Bar */}
        <div className="mb-8">
          <div className="mb-2 flex items-center justify-between text-xs text-muted-foreground">
            <span>Step {step + 1} of 6</span>
            <span className="font-medium text-foreground">{pack.steps[step]}</span>
          </div>
          <div className="h-1.5 overflow-hidden rounded-full bg-muted">
            <motion.div
              className="h-full bg-primary"
              initial={false}
              animate={{ width: `${((step + 1) / 6) * 100}%` }}
              transition={{ duration: 0.25, ease: [0.23, 1, 0.32, 1] }}
            />
          </div>
          <div className="mt-2 hidden grid-cols-6 gap-1 text-center text-[10px] text-muted-foreground sm:grid">
            {pack.steps.map((label, idx) => (
              <span key={label} className={idx <= step ? "font-medium text-foreground" : ""}>
                {label}
              </span>
            ))}
          </div>
        </div>

        <Card className="p-6 sm:p-8">
          <div className="mb-6 flex flex-wrap items-start justify-between gap-3 border-b border-border pb-4">
            <h1 className="font-display text-2xl font-medium tracking-tight text-foreground sm:text-3xl">
              {pack.headings[step]}
            </h1>
            <button
              type="button"
              onClick={() => (isSpeaking ? stopSpeaking() : speak(pack.narration[step] ?? "", lang))}
              className="inline-flex items-center gap-1.5 rounded-md border border-border px-3 py-1.5 text-xs font-medium text-foreground transition-colors duration-150 ease-ui hover:bg-muted"
            >
              {isSpeaking ? <VolumeX className="h-3.5 w-3.5" /> : <Volume2 className="h-3.5 w-3.5" />}
              {isSpeaking ? "Stop" : pack.listenBtn}
            </button>
          </div>

          <p className="mb-5 text-sm leading-relaxed text-muted-foreground">{pack.narration[step]}</p>

          <AnimatePresence mode="wait">
            <motion.div
              key={`${lang}-${step}`}
              initial={{ opacity: 0, x: 12 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: -12 }}
              transition={{ duration: 0.2, ease: [0.23, 1, 0.32, 1] }}
            >
              {/* STEP 0: Language */}
              {step === 0 && (
                <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
                  {ONBOARDING_LANGS.map((l) => (
                    <button
                      key={l.code}
                      type="button"
                      onClick={() => setLang(l.code)}
                      className={`rounded-md border p-4 text-left transition-colors duration-150 ease-ui ${
                        lang === l.code
                          ? "border-primary bg-primary/10 text-foreground"
                          : "border-border hover:bg-muted/60"
                      }`}
                    >
                      <div className="text-base font-semibold">{l.nativeLabel}</div>
                      <div className="mt-0.5 text-xs text-muted-foreground">{l.label}</div>
                    </button>
                  ))}
                </div>
              )}

              {/* STEP 1: Fictional Personal Details */}
              {step === 1 && (
                <div className="grid gap-4 sm:grid-cols-2">
                  <label className="block text-xs">
                    <span className="font-medium text-foreground">Full name (fictional)</span>
                    <input
                      value={fullName}
                      onChange={(e) => setFullName(e.target.value)}
                      placeholder="e.g., Priya Nair"
                      className="mt-1 w-full rounded-md border border-input bg-background px-3 py-2 text-sm text-foreground"
                    />
                  </label>
                  <label className="block text-xs">
                    <span className="font-medium text-foreground">Email (demo login)</span>
                    <input
                      type="email"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="priya@demo.example"
                      className="mt-1 w-full rounded-md border border-input bg-background px-3 py-2 text-sm text-foreground"
                    />
                  </label>
                  <label className="block text-xs">
                    <span className="font-medium text-foreground">Password (min 6 chars)</span>
                    <input
                      type="password"
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder="Create a password"
                      className="mt-1 w-full rounded-md border border-input bg-background px-3 py-2 text-sm text-foreground"
                    />
                  </label>
                  <label className="block text-xs">
                    <span className="font-medium text-foreground">Occupation</span>
                    <input
                      value={occupation}
                      onChange={(e) => setOccupation(e.target.value)}
                      className="mt-1 w-full rounded-md border border-input bg-background px-3 py-2 text-sm text-foreground"
                    />
                  </label>
                  <label className="block text-xs">
                    <span className="font-medium text-foreground">City</span>
                    <input
                      value={city}
                      onChange={(e) => setCity(e.target.value)}
                      className="mt-1 w-full rounded-md border border-input bg-background px-3 py-2 text-sm text-foreground"
                    />
                  </label>
                  <label className="block text-xs">
                    <span className="font-medium text-foreground">City tier</span>
                    <select
                      value={tier}
                      onChange={(e) => setTier(e.target.value as typeof tier)}
                      className="mt-1 w-full rounded-md border border-input bg-background px-3 py-2 text-sm text-foreground"
                    >
                      <option value="Tier 1">Tier 1</option>
                      <option value="Tier 2">Tier 2</option>
                      <option value="Tier 3">Tier 3</option>
                    </select>
                  </label>
                </div>
              )}

              {/* STEP 2: Simulated PAN & Aadhaar */}
              {step === 2 && (
                <div className="space-y-4">
                  <div className="rounded-md border border-amber-600/35 bg-amber-500/10 p-3.5 text-xs text-foreground">
                    {pack.simWarning}
                  </div>
                  <div className="grid gap-4 sm:grid-cols-2">
                    <label className="block text-xs">
                      <span className="font-medium text-foreground">{pack.panLabel}</span>
                      <input
                        value={panSample}
                        onChange={(e) => setPanSample(e.target.value.toUpperCase())}
                        placeholder="DEMOQ1234K"
                        className="mt-1 w-full rounded-md border border-input bg-background px-3 py-2 text-sm uppercase tracking-wider text-foreground tabular-nums"
                      />
                      {panSample && (
                        <span className="mt-1 block text-[11px] text-muted-foreground">
                          Masked preview: {maskPan(panSample)} (never sent raw to server)
                        </span>
                      )}
                    </label>
                    <label className="block text-xs">
                      <span className="font-medium text-foreground">{pack.aadhaarLabel}</span>
                      <input
                        value={aadhaarSample}
                        onChange={(e) => setAadhaarSample(e.target.value)}
                        placeholder="9000 1111 2222"
                        className="mt-1 w-full rounded-md border border-input bg-background px-3 py-2 text-sm tracking-wider text-foreground tabular-nums"
                      />
                      {aadhaarSample && (
                        <span className="mt-1 block text-[11px] text-muted-foreground">
                          Masked preview: {maskAadhaar(aadhaarSample)} (never sent raw to server)
                        </span>
                      )}
                    </label>
                  </div>
                  <Button type="button" variant="outline" size="sm" onClick={autoFillFictionalIds}>
                    <Sparkles className="h-3.5 w-3.5" /> {pack.autoFillBtn}
                  </Button>
                </div>
              )}

              {/* STEP 3: Simulated Identity Check */}
              {step === 3 && (
                <div className="rounded-md border border-border bg-muted/30 p-6 text-center">
                  {simVerified ? (
                    <motion.div
                      initial={{ opacity: 0, scale: 0.94 }}
                      animate={{ opacity: 1, scale: 1 }}
                      transition={{ duration: 0.25, ease: [0.23, 1, 0.32, 1] }}
                    >
                      <CheckCircle2 className="mx-auto h-10 w-10 text-primary" />
                      <div className="mt-3 text-base font-semibold text-foreground">
                        Simulated verification complete
                      </div>
                      <p className="mt-1 text-xs text-muted-foreground">
                        Masked PAN {maskPan(panSample)} and Aadhaar {maskAadhaar(aadhaarSample)} confirmed in demo mode only.
                      </p>
                    </motion.div>
                  ) : (
                    <div>
                      <ShieldCheck className="mx-auto h-10 w-10 text-muted-foreground" />
                      <p className="mt-3 text-xs text-muted-foreground">
                        Click below to simulate an instant e-KYC identity match (zero real documents or camera needed).
                      </p>
                      <Button className="mt-4" onClick={runSimulatedVerification} disabled={verifying}>
                        {verifying ? "Simulating check..." : "Run simulated verification"}
                      </Button>
                    </div>
                  )}
                </div>
              )}

              {/* STEP 4: Account Type & Goal */}
              {step === 4 && (
                <div className="space-y-4">
                  <div className="grid gap-3 sm:grid-cols-2">
                    {(["savings", "current"] as const).map((t) => (
                      <button
                        key={t}
                        type="button"
                        onClick={() => setAccountType(t)}
                        className={`rounded-md border p-4 text-left transition-colors duration-150 ease-ui ${
                          accountType === t ? "border-primary bg-primary/10" : "border-border hover:bg-muted/50"
                        }`}
                      >
                        <div className="text-sm font-semibold capitalize text-foreground">{t} account</div>
                        <div className="mt-1 text-xs text-muted-foreground">
                          {t === "savings"
                            ? "Ideal for salaried, student, and family everyday savings."
                            : "Built for shop owners and freelancers with business receipts."}
                        </div>
                      </button>
                    ))}
                  </div>
                  <div className="grid gap-4 sm:grid-cols-2">
                    <label className="block text-xs">
                      <span className="font-medium text-foreground">Primary financial goal</span>
                      <input
                        value={goalTitle}
                        onChange={(e) => setGoalTitle(e.target.value)}
                        className="mt-1 w-full rounded-md border border-input bg-background px-3 py-2 text-sm text-foreground"
                      />
                    </label>
                    <label className="block text-xs">
                      <span className="font-medium text-foreground">Simulated opening deposit (INR)</span>
                      <input
                        type="number"
                        min={1000}
                        step={1000}
                        value={initialDeposit}
                        onChange={(e) => setInitialDeposit(Number(e.target.value))}
                        className="mt-1 w-full rounded-md border border-input bg-background px-3 py-2 text-sm tabular-nums text-foreground"
                      />
                    </label>
                  </div>
                </div>
              )}

              {/* STEP 5: Granular Consents */}
              {step === 5 && (
                <div className="space-y-2.5">
                  {CONSENT_OPTIONS.map((opt) => {
                    const checked = consents.includes(opt.purpose);
                    return (
                      <label
                        key={opt.purpose}
                        className="flex cursor-pointer items-center justify-between gap-3 rounded-md border border-border px-4 py-3 text-sm transition-colors duration-150 ease-ui hover:bg-muted/40"
                      >
                        <span className="text-foreground">{opt.label}</span>
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={() =>
                            setConsents((prev) =>
                              checked ? prev.filter((p) => p !== opt.purpose) : [...prev, opt.purpose]
                            )
                          }
                          className="h-4 w-4 accent-primary"
                        />
                      </label>
                    );
                  })}
                  {error && (
                    <p className="rounded-md border border-red-600/30 bg-red-500/10 p-3 text-xs text-red-700 dark:text-red-300">
                      {error}
                    </p>
                  )}
                </div>
              )}
            </motion.div>
          </AnimatePresence>

          <div className="mt-8 flex items-center justify-between border-t border-border pt-5">
            <Button
              variant="outline"
              size="sm"
              disabled={step === 0 || submitting}
              onClick={() => {
                stopSpeaking();
                setStep((s) => Math.max(0, s - 1));
              }}
            >
              <ArrowLeft className="h-3.5 w-3.5" /> {pack.backBtn}
            </Button>

            {step < 5 ? (
              <Button
                size="sm"
                disabled={!canAdvance()}
                onClick={() => {
                  stopSpeaking();
                  setStep((s) => Math.min(5, s + 1));
                }}
              >
                {pack.nextBtn} <ArrowRight className="h-3.5 w-3.5" />
              </Button>
            ) : (
              <Button size="sm" disabled={submitting} onClick={() => void submitAccount()}>
                {submitting ? "Opening account..." : pack.finishBtn}
                <ArrowRight className="h-3.5 w-3.5" />
              </Button>
            )}
          </div>
        </Card>
      </main>
    </div>
  );
}
