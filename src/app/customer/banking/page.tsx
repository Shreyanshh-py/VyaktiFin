"use client";

import React, { useState } from "react";
import { Compass, CheckCircle2, ShieldCheck, ArrowRight, ArrowLeft } from "lucide-react";
import { useVyaktiFin } from "@/components/providers/vyaktifin-provider";
import { getPageCopy } from "@/lib/i18n/page-labels";
import { Badge, Button, Card, PageSkeleton } from "@/components/ui/primitives";
import { formatINR } from "@/lib/utils";
import type { JourneyType } from "@/types/domain";

const JOURNEY_META: Record<
  JourneyType,
  { title: string; subtitle: string; steps: string[] }
> = {
  onboarding: {
    title: "New Customer Onboarding",
    subtitle: "Guided 6-step setup designed for first-time digital banking users.",
    steps: ["Welcome", "Language", "Fictional Profile", "Preferences", "Data Permissions", "Confirm"],
  },
  kyc: {
    title: "Simulated KYC Demonstration",
    subtitle: "Walk through identity verification steps safely—NO real Aadhaar, PAN, or OTP collected.",
    steps: ["Explain KYC", "Select Method", "Demo Verification", "Confirmed"],
  },
  loan_enquiry: {
    title: "Illustrative Loan Enquiry",
    subtitle: "Transparent eligibility guidance based on your real affordability metrics (not an approval).",
    steps: ["Category", "Requirements", "Affordability Check", "Illustrative Terms", "Support"],
  },
};

export default function EasyBankingPage() {
  const { ready, bundle, activeCustomerId, locale, setLocale, refreshCustomer, toast } = useVyaktiFin();
  const copy = getPageCopy(locale).banking;
  const [activeJourney, setActiveJourney] = useState<JourneyType>("onboarding");
  const [busy, setBusy] = useState(false);
  const [kycMethod, setKycMethod] = useState("Simulated Video KYC");
  const [loanCategory, setLoanCategory] = useState("Small Business Equipment (Illustrative)");
  const [loanAmount, setLoanAmount] = useState(150000);
  const [loanTenure, setLoanTenure] = useState(24);
  const [goalChoice, setGoalChoice] = useState("Emergency Cushion");

  if (!ready || !bundle) return <PageSkeleton />;

  const existing = bundle.journeys.find((j) => j.type === activeJourney);
  const meta = JOURNEY_META[activeJourney];
  const currentStep = existing?.currentStep ?? 1;
  const totalSteps = meta.steps.length;
  const completed = existing?.status === "completed";

  async function saveStep(step: number, status: "in_progress" | "completed") {
    setBusy(true);
    try {
      const payloadData =
        activeJourney === "kyc"
          ? { method: kycMethod }
          : activeJourney === "loan_enquiry"
            ? { category: loanCategory, requestedAmount: loanAmount, tenureMonths: loanTenure }
            : { goal: goalChoice, locale };

      const res = await fetch(`/api/customer/${activeCustomerId}/journeys`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          type: activeJourney,
          currentStep: step,
          status,
          data: payloadData,
        }),
      });
      if (!res.ok) throw new Error();
      await refreshCustomer();
      if (status === "completed") {
        toast(`${meta.title} completed (simulation).`);
      }
    } catch {
      toast("Unable to save journey progress.", "error");
    } finally {
      setBusy(false);
    }
  }

  const estimatedEmi = Math.round(loanAmount / Math.max(1, loanTenure) * 1.09);
  const projectedRatio =
    bundle.features.avgMonthlyIncome > 0
      ? Math.round(((bundle.features.emiCommitments + estimatedEmi) / bundle.features.avgMonthlyIncome) * 100)
      : 0;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-3xl font-medium tracking-tight text-foreground">{copy.title}</h1>
        <p className="text-xs text-muted-foreground">{copy.subtitle}</p>
      </div>

      {/* Journey Selector Cards */}
      <div className="grid gap-3 md:grid-cols-3">
        {(Object.keys(JOURNEY_META) as JourneyType[]).map((type) => {
          const j = bundle.journeys.find((x) => x.type === type);
          const isSelected = activeJourney === type;
          return (
            <button
              key={type}
              type="button"
              onClick={() => setActiveJourney(type)}
              className={`rounded-xl border p-4 text-left transition-colors ${
                isSelected
                  ? "border-primary bg-secondary/40 dark:bg-primary/15"
                  : "border-border bg-card hover:bg-muted/50"
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <Compass className="h-4 w-4 text-primary" />
                <Badge
                  tone={
                    j?.status === "completed"
                      ? "success"
                      : j?.status === "in_progress"
                        ? "info"
                        : j?.status === "abandoned"
                          ? "warning"
                          : "neutral"
                  }
                >
                  {j?.status?.replace("_", " ") ?? "not started"}
                </Badge>
              </div>
              <div className="mt-2 text-sm font-semibold text-foreground">{JOURNEY_META[type].title}</div>
              <div className="mt-1 text-xs text-muted-foreground">
                Step {j?.currentStep ?? 1} of {JOURNEY_META[type].steps.length}
              </div>
            </button>
          );
        })}
      </div>

      {/* Active Journey Wizard */}
      <Card className="p-5 sm:p-6">
        <div className="flex flex-wrap items-start justify-between gap-2 border-b border-border pb-4">
          <div>
            <Badge tone="warning" className="mb-1.5">DEMONSTRATION ONLY</Badge>
            <h2 className="text-lg font-semibold text-foreground">{meta.title}</h2>
            <p className="text-xs text-muted-foreground">{meta.subtitle}</p>
          </div>
          {completed && (
            <Badge tone="success">
              <CheckCircle2 className="h-3.5 w-3.5" /> Simulated Complete
            </Badge>
          )}
        </div>

        {/* Stepper Progress */}
        <div className="mt-5 grid grid-cols-2 gap-2 sm:grid-cols-3 md:grid-cols-6">
          {meta.steps.map((label, idx) => {
            const stepNum = idx + 1;
            const active = stepNum === currentStep;
            const done = completed || stepNum < currentStep;
            return (
              <div
                key={label}
                className={`rounded-lg border px-2.5 py-2 text-center text-[11px] font-medium ${
                  active
                    ? "border-primary bg-secondary text-brand-teal dark:bg-primary/20 dark:text-emerald-200"
                    : done
                      ? "border-emerald-200 bg-emerald-50 text-emerald-800 dark:border-emerald-900 dark:bg-emerald-950/30 dark:text-emerald-300"
                      : "border-border text-muted-foreground"
                }`}
              >
                {stepNum}. {label}
              </div>
            );
          })}
        </div>

        {/* Step Content */}
        <div className="mt-6 rounded-xl border border-border bg-muted/30 p-5 text-sm">
          {activeJourney === "onboarding" && (
            <div className="space-y-3">
              <div className="font-semibold text-foreground">
                Step {currentStep}: {meta.steps[currentStep - 1]}
              </div>
              {currentStep === 2 ? (
                <div className="flex gap-2">
                  {(["en", "hi", "gu"] as const).map((l) => (
                    <Button
                      key={l}
                      size="sm"
                      variant={locale === l ? "primary" : "outline"}
                      onClick={() => void setLocale(l)}
                    >
                      {l === "en" ? "English" : l === "hi" ? "हिन्दी" : "ગુજરાતી"}
                    </Button>
                  ))}
                </div>
              ) : currentStep === 4 ? (
                <div className="flex flex-wrap gap-2">
                  {["Emergency Cushion", "Long-term Savings", "Business Continuity", "Family Health"].map((g) => (
                    <button
                      key={g}
                      type="button"
                      onClick={() => setGoalChoice(g)}
                      className={`rounded-lg border px-3 py-1.5 text-xs font-medium ${
                        goalChoice === g ? "border-primary bg-secondary text-brand-teal" : "border-border bg-card"
                      }`}
                    >
                      {g}
                    </button>
                  ))}
                </div>
              ) : (
                <p className="text-xs leading-relaxed text-muted-foreground">
                  {currentStep === 1 && "Welcome to VyaktiFin's guided onboarding demo. Your preferences stay local to this session."}
                  {currentStep === 3 && `Active demo profile: ${bundle.profile.fullName}, ${bundle.profile.occupation}, ${bundle.profile.city}.`}
                  {currentStep === 5 && "Every intelligence purpose uses a separate revocable consent toggle under Privacy & Consent."}
                  {currentStep === 6 && "Simulated onboarding complete! Click 'Complete demo step' below to record completion."}
                </p>
              )}
            </div>
          )}

          {activeJourney === "kyc" && (
            <div className="space-y-3">
              <div className="font-semibold text-foreground">
                Step {currentStep}: {meta.steps[currentStep - 1]}
              </div>
              {currentStep === 2 ? (
                <div className="flex flex-wrap gap-2">
                  {["Simulated Video KYC", "Simulated DigiLocker Flow", "Assisted Branch Demo"].map((m) => (
                    <button
                      key={m}
                      type="button"
                      onClick={() => setKycMethod(m)}
                      className={`rounded-lg border px-3 py-2 text-xs font-medium ${
                        kycMethod === m ? "border-primary bg-secondary text-brand-teal" : "border-border bg-card"
                      }`}
                    >
                      {m}
                    </button>
                  ))}
                </div>
              ) : (
                <p className="text-xs leading-relaxed text-muted-foreground">
                  {currentStep === 1 && "Banks verify identity to prevent impersonation. VyaktiFin shows how the flow works WITHOUT collecting Aadhaar, PAN, biometrics, or real documents."}
                  {currentStep === 3 && `Selected method: ${kycMethod}. Demonstration state: simulated identity check passed.`}
                  {currentStep === 4 && "Simulated KYC demonstration recorded. Remember: this does NOT constitute real regulatory KYC completion."}
                </p>
              )}
            </div>
          )}

          {activeJourney === "loan_enquiry" && (
            <div className="space-y-3">
              <div className="font-semibold text-foreground">
                Step {currentStep}: {meta.steps[currentStep - 1]}
              </div>
              {currentStep === 1 && (
                <select
                  value={loanCategory}
                  onChange={(e) => setLoanCategory(e.target.value)}
                  className="rounded-lg border border-input bg-card px-3 py-2 text-xs"
                >
                  <option>Small Business Equipment (Illustrative)</option>
                  <option>Education Skill Course (Illustrative)</option>
                  <option>Home Repair Planning (Illustrative)</option>
                </select>
              )}
              {currentStep === 2 && (
                <div className="grid gap-3 sm:grid-cols-2">
                  <label className="block text-xs">
                    <span className="font-medium text-foreground">Illustrative Amount: {formatINR(loanAmount)}</span>
                    <input
                      type="range"
                      min={25000}
                      max={500000}
                      step={25000}
                      value={loanAmount}
                      onChange={(e) => setLoanAmount(Number(e.target.value))}
                      className="mt-2 w-full accent-primary"
                    />
                  </label>
                  <label className="block text-xs">
                    <span className="font-medium text-foreground">Tenure: {loanTenure} months</span>
                    <input
                      type="range"
                      min={6}
                      max={60}
                      step={6}
                      value={loanTenure}
                      onChange={(e) => setLoanTenure(Number(e.target.value))}
                      className="mt-2 w-full accent-primary"
                    />
                  </label>
                </div>
              )}
              {currentStep >= 3 && (
                <div className="space-y-2 text-xs text-muted-foreground">
                  <div className="flex items-center gap-2 text-foreground">
                    <ShieldCheck className="h-4 w-4 text-primary" />
                    Illustrative repayment estimate: ~{formatINR(estimatedEmi)}/mo · Projected EMI-to-Income: {projectedRatio}%
                  </div>
                  <p className={projectedRatio > 40 ? "text-amber-700 dark:text-amber-400" : "text-emerald-700 dark:text-emerald-400"}>
                    {projectedRatio > 40
                      ? "Caution: Combined EMI commitments would exceed 40% of average income. Consider a smaller amount or savings-first plan."
                      : "Affordability guidance looks manageable relative to your average monthly income. Formal lender underwriting is still required."}
                  </p>
                  <p>Not an approved loan, credit sanction, or binding interest quote.</p>
                </div>
              )}
            </div>
          )}
        </div>

        {/* Navigation Buttons */}
        <div className="mt-5 flex items-center justify-between">
          <Button
            variant="outline"
            size="sm"
            disabled={busy || currentStep <= 1}
            onClick={() => void saveStep(Math.max(1, currentStep - 1), "in_progress")}
          >
            <ArrowLeft className="h-3.5 w-3.5" /> Back
          </Button>
          {currentStep < totalSteps ? (
            <Button
              size="sm"
              disabled={busy}
              onClick={() => void saveStep(currentStep + 1, "in_progress")}
            >
              Next step <ArrowRight className="h-3.5 w-3.5" />
            </Button>
          ) : (
            <Button
              size="sm"
              disabled={busy}
              onClick={() => void saveStep(totalSteps, "completed")}
            >
              <CheckCircle2 className="h-3.5 w-3.5" /> Complete demo flow
            </Button>
          )}
        </div>
      </Card>
    </div>
  );
}
