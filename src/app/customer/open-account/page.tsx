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
} from "lucide-react";
import {
  ONBOARDING_LANGS,
  getOnboardingPack,
  type OnboardingLang,
} from "@/lib/i18n/onboarding-locales";
import { useVoiceSpeech } from "@/lib/hooks/use-voice-speech";
import { OCCUPATION_OPTIONS, GOAL_OPTIONS } from "@/data/occupations";
import { resolveCityTier } from "@/data/indian-cities";
import { CityPicker } from "@/components/ui/city-picker";
import { Button, LogoMark } from "@/components/ui/primitives";

const PAN_REGEX = /^[A-Z]{5}[0-9]{4}[A-Z]$/;

const STEP_LABELS = ["Language", "Personal details", "Identity verification", "Account setup"];

const STEP_HEADINGS = [
  "Select your preferred language",
  "Personal details",
  "Verify your identity",
  "Choose account and opening deposit",
];

const STEP_SUBTITLES = [
  "Choose the language you are most comfortable using across VyaktiFin.",
  "Create your login credentials and select your city and occupation from the list.",
  "Enter your PAN and Aadhaar numbers for instant format verification.",
  "Pick your account type, primary financial goal, and opening deposit amount.",
];

function formatAadhaarDisplay(raw: string): string {
  const digits = raw.replace(/\D/g, "").slice(0, 12);
  return digits.replace(/(\d{4})(?=\d)/g, "$1 ");
}

export default function OpenAccountWizardPage() {
  const [step, setStep] = useState(0);
  const [lang, setLang] = useState<OnboardingLang>("en");
  const pack = getOnboardingPack(lang);
  const { speak, stopSpeaking, isSpeaking } = useVoiceSpeech(lang);

  // Step 1: Details
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [city, setCity] = useState("");
  const [occupation, setOccupation] = useState("");
  const [customOccupation, setCustomOccupation] = useState("");

  // Step 2: Identity (sent securely over HTTPS to server for verification & hashed storage)
  const [panNumber, setPanNumber] = useState("");
  const [aadhaarNumber, setAadhaarNumber] = useState("");

  // Step 3: Account setup
  const [accountType, setAccountType] = useState<"savings" | "current">("savings");
  const [goalTitle, setGoalTitle] = useState(GOAL_OPTIONS[0]!.value);
  const [initialDeposit, setInitialDeposit] = useState("25000");

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const minDeposit = accountType === "current" ? 5000 : 1000;
  const cleanPan = panNumber.toUpperCase().replace(/[^A-Z0-9]/g, "");
  const cleanAadhaar = aadhaarNumber.replace(/\D/g, "");
  const depositNum = Number(initialDeposit || 0);

  function validateStep(current: number): string | null {
    if (current === 1) {
      if (fullName.trim().length < 2) return "Enter your full name.";
      if (!email.includes("@") || !email.includes(".")) return "Enter a valid email address.";
      if (password.length < 6) return "Password must be at least 6 characters.";
      if (!city) return "Select your city from the searchable list.";
      if (!occupation) return "Select your occupation from the list.";
      if (occupation === "Other" && customOccupation.trim().length < 2) {
        return "Specify your occupation.";
      }
    }
    if (current === 2) {
      if (!PAN_REGEX.test(cleanPan)) {
        return "Enter a valid 10-character PAN (e.g. ABCDE1234F).";
      }
      if (cleanAadhaar.length !== 12) {
        return "Enter a valid 12-digit Aadhaar number.";
      }
    }
    if (current === 3) {
      if (!Number.isFinite(depositNum) || depositNum < minDeposit) {
        return `Minimum opening deposit for a ${accountType} account is ₹${minDeposit.toLocaleString("en-IN")}.`;
      }
    }
    return null;
  }

  function handleNext() {
    const issue = validateStep(step);
    if (issue) {
      setError(issue);
      return;
    }
    setError(null);
    stopSpeaking();
    setStep((s) => Math.min(3, s + 1));
  }

  async function handleSubmit() {
    const issue = validateStep(3);
    if (issue) {
      setError(issue);
      return;
    }
    setSubmitting(true);
    setError(null);
    try {
      const appLocale = lang === "hi" || lang === "mr" ? "hi" : lang === "gu" ? "gu" : "en";
      const res = await fetch("/api/auth/customer-signup", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          fullName: fullName.trim(),
          email: email.trim().toLowerCase(),
          password,
          city,
          occupation,
          customOccupation: occupation === "Other" ? customOccupation.trim() : undefined,
          panNumber: cleanPan,
          aadhaarNumber: cleanAadhaar,
          accountType,
          goalTitle,
          initialDeposit: depositNum,
          locale: appLocale,
        }),
      });
      const json = (await res.json()) as { error?: string };
      if (!res.ok) {
        setError(json.error ?? "Unable to complete account opening.");
        setSubmitting(false);
        return;
      }
      window.location.assign("/customer");
    } catch {
      setError("Network error. Please try again.");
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
          <span className="text-xs text-muted-foreground">Account Opening</span>
        </div>
      </header>

      <main className="mx-auto max-w-[740px] px-4 py-10 sm:px-6 sm:py-14">
        {/* Clean Step Indicator */}
        <div className="mb-10">
          <div className="mb-2.5 flex items-center justify-between text-xs text-muted-foreground">
            <span>Step {step + 1} of 4</span>
            <span className="font-medium text-foreground">{STEP_LABELS[step]}</span>
          </div>
          <div className="h-1 overflow-hidden rounded-full bg-muted">
            <motion.div
              className="h-full bg-primary"
              initial={false}
              animate={{ width: `${((step + 1) / 4) * 100}%` }}
              transition={{ duration: 0.25, ease: [0.23, 1, 0.32, 1] }}
            />
          </div>
        </div>

        <div className="border-t border-border pt-7">
          <div className="mb-6 flex flex-wrap items-start justify-between gap-3">
            <div>
              <h1 className="font-display text-3xl font-medium tracking-tight text-foreground sm:text-4xl">
                {step === 0 ? pack.headings[0] : STEP_HEADINGS[step]}
              </h1>
              <p className="mt-2 text-sm text-muted-foreground">
                {step === 0 ? pack.narration[0] : STEP_SUBTITLES[step]}
              </p>
            </div>
            <button
              type="button"
              onClick={() =>
                isSpeaking
                  ? stopSpeaking()
                  : speak(step === 0 ? pack.narration[0] : STEP_SUBTITLES[step] ?? "", lang)
              }
              className="inline-flex h-9 shrink-0 items-center gap-1.5 rounded-md border border-border px-3 text-xs font-medium text-foreground transition-colors duration-150 ease-ui hover:bg-muted"
            >
              {isSpeaking ? <VolumeX className="h-3.5 w-3.5" /> : <Volume2 className="h-3.5 w-3.5" />}
              {isSpeaking ? "Stop" : "Listen"}
            </button>
          </div>

          <AnimatePresence mode="wait">
            <motion.div
              key={`${lang}-${step}`}
              initial={{ opacity: 0, x: 10 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: -10 }}
              transition={{ duration: 0.18, ease: [0.23, 1, 0.32, 1] }}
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
                          : "border-border hover:bg-muted/50"
                      }`}
                    >
                      <div className="text-base font-semibold">{l.nativeLabel}</div>
                      <div className="mt-0.5 text-xs text-muted-foreground">{l.label}</div>
                    </button>
                  ))}
                </div>
              )}

              {/* STEP 1: Personal Details with Searchable City & Occupation Dropdown */}
              {step === 1 && (
                <div className="grid gap-4 sm:grid-cols-2">
                  <label className="block text-xs">
                    <span className="font-medium text-foreground">Full name</span>
                    <input
                      value={fullName}
                      onChange={(e) => setFullName(e.target.value)}
                      placeholder="As on your PAN card"
                      className="mt-1.5 h-10 w-full rounded-md border border-input bg-background px-3 text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-ring"
                    />
                  </label>
                  <label className="block text-xs">
                    <span className="font-medium text-foreground">Email address</span>
                    <input
                      type="email"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="name@example.com"
                      className="mt-1.5 h-10 w-full rounded-md border border-input bg-background px-3 text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-ring"
                    />
                  </label>
                  <label className="block text-xs">
                    <span className="font-medium text-foreground">Create password</span>
                    <input
                      type="password"
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder="Minimum 6 characters"
                      className="mt-1.5 h-10 w-full rounded-md border border-input bg-background px-3 text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-ring"
                    />
                  </label>

                  <div className="text-xs">
                    <div className="mb-1.5 flex items-center justify-between">
                      <span className="font-medium text-foreground">City</span>
                      {city && (
                        <span className="text-[11px] text-primary">
                          Auto-classified: {resolveCityTier(city)}
                        </span>
                      )}
                    </div>
                    <CityPicker
                      value={city}
                      onChange={(c) => {
                        setCity(c.name);
                        setError(null);
                      }}
                    />
                  </div>

                  <label className="block text-xs sm:col-span-2">
                    <span className="font-medium text-foreground">Occupation / profession</span>
                    <select
                      value={occupation}
                      onChange={(e) => setOccupation(e.target.value)}
                      className="mt-1.5 h-10 w-full rounded-md border border-input bg-background px-3 text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-ring"
                    >
                      <option value="">Select occupation...</option>
                      {OCCUPATION_OPTIONS.map((opt) => (
                        <option key={opt.value} value={opt.value}>
                          {opt.label}
                        </option>
                      ))}
                    </select>
                  </label>

                  {occupation === "Other" && (
                    <label className="block text-xs sm:col-span-2">
                      <span className="font-medium text-foreground">Specify your profession</span>
                      <input
                        value={customOccupation}
                        onChange={(e) => setCustomOccupation(e.target.value)}
                        placeholder="Enter your profession"
                        className="mt-1.5 h-10 w-full rounded-md border border-input bg-background px-3 text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-ring"
                      />
                    </label>
                  )}
                </div>
              )}

              {/* STEP 2: PAN & Aadhaar Verification */}
              {step === 2 && (
                <div className="space-y-5">
                  <div className="grid gap-4 sm:grid-cols-2">
                    <label className="block text-xs">
                      <span className="font-medium text-foreground">PAN card number</span>
                      <input
                        value={panNumber}
                        onChange={(e) =>
                          setPanNumber(
                            e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 10)
                          )
                        }
                        placeholder="ABCDE1234F"
                        maxLength={10}
                        className="mt-1.5 h-10 w-full rounded-md border border-input bg-background px-3 text-sm uppercase tracking-[0.1em] text-foreground tabular-nums focus:outline-none focus:ring-2 focus:ring-ring"
                      />
                      <span className="mt-1 block text-[11px] text-muted-foreground">
                        {PAN_REGEX.test(cleanPan) ? (
                          <span className="inline-flex items-center gap-1 text-primary">
                            <CheckCircle2 className="h-3 w-3" /> Valid PAN format
                          </span>
                        ) : (
                          "10-character alphanumeric (e.g. ABCDE1234F)"
                        )}
                      </span>
                    </label>

                    <label className="block text-xs">
                      <span className="font-medium text-foreground">Aadhaar number</span>
                      <input
                        value={formatAadhaarDisplay(aadhaarNumber)}
                        onChange={(e) =>
                          setAadhaarNumber(e.target.value.replace(/\D/g, "").slice(0, 12))
                        }
                        placeholder="XXXX XXXX XXXX"
                        maxLength={14}
                        className="mt-1.5 h-10 w-full rounded-md border border-input bg-background px-3 text-sm tracking-[0.08em] text-foreground tabular-nums focus:outline-none focus:ring-2 focus:ring-ring"
                      />
                      <span className="mt-1 block text-[11px] text-muted-foreground">
                        {cleanAadhaar.length === 12 ? (
                          <span className="inline-flex items-center gap-1 text-primary">
                            <CheckCircle2 className="h-3 w-3" /> Valid 12-digit format
                          </span>
                        ) : (
                          "12 digits (stored hashed and masked)"
                        )}
                      </span>
                    </label>
                  </div>

                  <div className="flex items-start gap-2.5 rounded-md border border-border bg-muted/40 p-3.5 text-xs text-muted-foreground">
                    <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-primary" />
                    <span>
                      Your PAN and Aadhaar numbers are verified server-side and stored as SHA-256
                      hashes alongside masked display digits only.
                    </span>
                  </div>
                </div>
              )}

              {/* STEP 3: Account Type, Primary Goal Selector, Opening Deposit */}
              {step === 3 && (
                <div className="space-y-6">
                  <div>
                    <div className="mb-2 text-xs font-medium text-foreground">Account type</div>
                    <div className="grid gap-3 sm:grid-cols-2">
                      {(["savings", "current"] as const).map((t) => (
                        <button
                          key={t}
                          type="button"
                          onClick={() => {
                            setAccountType(t);
                            if (t === "current" && Number(initialDeposit) < 5000) {
                              setInitialDeposit("5000");
                            }
                          }}
                          className={`rounded-md border p-4 text-left transition-colors duration-150 ease-ui ${
                            accountType === t
                              ? "border-primary bg-primary/10"
                              : "border-border hover:bg-muted/50"
                          }`}
                        >
                          <div className="flex items-center justify-between">
                            <span className="text-sm font-semibold capitalize text-foreground">
                              {t} account
                            </span>
                            <span className="text-[11px] font-medium text-muted-foreground tabular-nums">
                              Min ₹{t === "current" ? "5,000" : "1,000"}
                            </span>
                          </div>
                          <p className="mt-1 text-xs text-muted-foreground">
                            {t === "savings"
                              ? "Everyday personal, salaried, and family savings."
                              : "Business cash-flow tracking for owners and traders."}
                          </p>
                        </button>
                      ))}
                    </div>
                  </div>

                  <div>
                    <div className="mb-2 text-xs font-medium text-foreground">
                      Primary financial goal
                    </div>
                    <div className="grid gap-2.5 sm:grid-cols-2">
                      {GOAL_OPTIONS.map((g) => (
                        <button
                          key={g.value}
                          type="button"
                          onClick={() => setGoalTitle(g.value)}
                          className={`rounded-md border px-3.5 py-3 text-left transition-colors duration-150 ease-ui ${
                            goalTitle === g.value
                              ? "border-primary bg-primary/10"
                              : "border-border hover:bg-muted/50"
                          }`}
                        >
                          <div className="text-xs font-semibold text-foreground">{g.label}</div>
                          <div className="mt-0.5 text-[11px] text-muted-foreground">
                            {g.description}
                          </div>
                        </button>
                      ))}
                    </div>
                  </div>

                  <label className="block max-w-xs text-xs">
                    <span className="font-medium text-foreground">
                      Opening deposit (INR, minimum ₹{minDeposit.toLocaleString("en-IN")})
                    </span>
                    <input
                      type="number"
                      min={minDeposit}
                      step={500}
                      value={initialDeposit}
                      onChange={(e) => setInitialDeposit(e.target.value)}
                      className="mt-1.5 h-10 w-full rounded-md border border-input bg-background px-3 text-sm tabular-nums text-foreground focus:outline-none focus:ring-2 focus:ring-ring"
                    />
                  </label>
                </div>
              )}
            </motion.div>
          </AnimatePresence>

          {error && (
            <p className="mt-5 rounded-md border border-red-600/35 bg-red-500/10 px-3.5 py-2.5 text-xs text-red-700 dark:text-red-300">
              {error}
            </p>
          )}

          <div className="mt-8 flex items-center justify-between border-t border-border pt-5">
            <Button
              variant="outline"
              size="md"
              disabled={step === 0 || submitting}
              onClick={() => {
                setError(null);
                stopSpeaking();
                setStep((s) => Math.max(0, s - 1));
              }}
            >
              <ArrowLeft className="h-4 w-4" /> Back
            </Button>

            {step < 3 ? (
              <Button size="md" onClick={handleNext}>
                Continue <ArrowRight className="h-4 w-4" />
              </Button>
            ) : (
              <Button size="md" disabled={submitting} onClick={() => void handleSubmit()}>
                {submitting ? "Opening account..." : "Open account"}
                <ArrowRight className="h-4 w-4" />
              </Button>
            )}
          </div>
        </div>
      </main>
    </div>
  );
}
