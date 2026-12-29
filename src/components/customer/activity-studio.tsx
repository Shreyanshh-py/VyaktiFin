"use client";

import React, { useState } from "react";
import { Plus, Sparkles, ShieldAlert, Wallet } from "lucide-react";
import { Button, Modal } from "@/components/ui/primitives";
import { useVyaktiFin } from "@/components/providers/vyaktifin-provider";
import type { TransactionCategory } from "@/types/domain";

const CATEGORIES: { value: TransactionCategory; label: string }[] = [
  { value: "groceries", label: "Groceries" },
  { value: "housing", label: "Rent / Housing" },
  { value: "utilities", label: "Utilities & Bills" },
  { value: "transport", label: "Transport & Fuel" },
  { value: "shopping", label: "Shopping" },
  { value: "entertainment", label: "Subscriptions & Dining" },
  { value: "healthcare", label: "Healthcare" },
  { value: "education", label: "Education" },
  { value: "emi", label: "EMI Payment" },
  { value: "savings", label: "Savings Transfer" },
  { value: "salary", label: "Salary" },
  { value: "business_income", label: "Business Income" },
  { value: "transfers", label: "Transfer" },
  { value: "other", label: "Other" },
];

export function ActivityStudioButton({
  label = "Log activity",
  variant = "outline",
  size = "sm",
  onComplete,
}: {
  label?: string;
  variant?: "primary" | "outline" | "secondary";
  size?: "sm" | "md";
  onComplete?: () => void;
}) {
  const { refreshCustomer, toast } = useVyaktiFin();
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [direction, setDirection] = useState<"DEBIT" | "CREDIT">("DEBIT");
  const [amount, setAmount] = useState("1850");
  const [category, setCategory] = useState<TransactionCategory>("groceries");
  const [merchantName, setMerchantName] = useState("");
  const [daysAgo, setDaysAgo] = useState("0");
  const [isRecurring, setIsRecurring] = useState(false);

  async function submitMode(payload: Record<string, unknown>, message: string) {
    setBusy(true);
    setError(null);
    try {
      const res = await fetch("/api/v1/me/transactions", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const json = (await res.json()) as { error?: string };
      if (!res.ok) {
        setError(json.error ?? "Unable to record transaction.");
        return;
      }
      await refreshCustomer(180);
      if (onComplete) onComplete();
      toast(message);
      setOpen(false);
      setMerchantName("");
    } catch {
      setError("Network error. Please retry.");
    } finally {
      setBusy(false);
    }
  }

  function handleCustomSubmit(e: React.FormEvent) {
    e.preventDefault();
    const numeric = Number(amount);
    if (!Number.isFinite(numeric) || numeric <= 0) {
      setError("Enter a valid positive amount in INR.");
      return;
    }
    void submitMode(
      {
        mode: "custom",
        direction,
        amount: numeric,
        category,
        merchantName: merchantName.trim() || "Local Merchant",
        daysAgo: Number(daysAgo) || 0,
        isRecurring,
      },
      `Recorded ${direction === "CREDIT" ? "+" : "-"}₹${numeric.toLocaleString("en-IN")} transaction.`
    );
  }

  return (
    <>
      <Button variant={variant} size={size} onClick={() => { setError(null); setOpen(true); }}>
        <Plus className="h-3.5 w-3.5" />
        {label}
      </Button>

      <Modal
        open={open}
        onClose={() => setOpen(false)}
        title="Record activity"
        subtitle="Add transactions or load a realistic sample month. Updates charts, insights, recommendations, and bank records live."
        maxWidth="max-w-lg"
      >
        <div className="space-y-5">
          {/* Quick one-click demo actions */}
          <div className="space-y-2">
            <div className="text-xs font-semibold text-foreground">Quick actions</div>
            <div className="grid gap-2 sm:grid-cols-3">
              <button
                type="button"
                disabled={busy}
                onClick={() =>
                  void submitMode(
                    { mode: "sample_month" },
                    "Loaded 8 realistic transactions for the month."
                  )
                }
                className="flex flex-col items-start gap-1.5 rounded-md border border-border bg-muted/40 p-3 text-left text-xs transition-colors duration-150 ease-ui hover:border-primary/50 hover:bg-muted disabled:opacity-50"
              >
                <Sparkles className="h-4 w-4 text-primary" />
                <span className="font-semibold text-foreground">Sample month</span>
                <span className="text-[11px] text-muted-foreground">8 balanced entries</span>
              </button>

              <button
                type="button"
                disabled={busy}
                onClick={() =>
                  void submitMode(
                    { mode: "salary_credit", amount: 75000 },
                    "Salary credit of ₹75,000 recorded."
                  )
                }
                className="flex flex-col items-start gap-1.5 rounded-md border border-border bg-muted/40 p-3 text-left text-xs transition-colors duration-150 ease-ui hover:border-primary/50 hover:bg-muted disabled:opacity-50"
              >
                <Wallet className="h-4 w-4 text-primary" />
                <span className="font-semibold text-foreground">Add salary</span>
                <span className="text-[11px] text-muted-foreground">+₹75,000 credit</span>
              </button>

              <button
                type="button"
                disabled={busy}
                onClick={() =>
                  void submitMode(
                    { mode: "suspicious_debit", amount: 46500 },
                    "Unusual payment recorded. Check Suraksha alerts."
                  )
                }
                className="flex flex-col items-start gap-1.5 rounded-md border border-border bg-muted/40 p-3 text-left text-xs transition-colors duration-150 ease-ui hover:border-red-500/50 hover:bg-muted disabled:opacity-50"
              >
                <ShieldAlert className="h-4 w-4 text-red-600 dark:text-red-400" />
                <span className="font-semibold text-foreground">Test alert</span>
                <span className="text-[11px] text-muted-foreground">Unusual debit</span>
              </button>
            </div>
          </div>

          <div className="border-t border-border pt-4">
            <div className="mb-3 text-xs font-semibold text-foreground">Custom transaction</div>
            <form onSubmit={handleCustomSubmit} className="space-y-3.5">
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => setDirection("DEBIT")}
                  className={`rounded-md border py-2 text-xs font-semibold transition-colors ${
                    direction === "DEBIT"
                      ? "border-foreground bg-foreground text-background"
                      : "border-border bg-card text-muted-foreground hover:text-foreground"
                  }`}
                >
                  Expense (debit)
                </button>
                <button
                  type="button"
                  onClick={() => setDirection("CREDIT")}
                  className={`rounded-md border py-2 text-xs font-semibold transition-colors ${
                    direction === "CREDIT"
                      ? "border-primary bg-primary text-primary-foreground"
                      : "border-border bg-card text-muted-foreground hover:text-foreground"
                  }`}
                >
                  Income (credit)
                </button>
              </div>

              <div className="grid gap-3 sm:grid-cols-2">
                <label className="block text-xs">
                  <span className="font-medium text-foreground">Amount (INR)</span>
                  <input
                    type="number"
                    min="1"
                    step="any"
                    required
                    value={amount}
                    onChange={(e) => setAmount(e.target.value)}
                    className="mt-1 w-full rounded-md border border-input bg-background px-3 py-2 text-sm tabular-nums text-foreground"
                  />
                </label>

                <label className="block text-xs">
                  <span className="font-medium text-foreground">Category</span>
                  <select
                    value={category}
                    onChange={(e) => setCategory(e.target.value as TransactionCategory)}
                    className="mt-1 w-full rounded-md border border-input bg-background px-3 py-2 text-sm text-foreground"
                  >
                    {CATEGORIES.map((c) => (
                      <option key={c.value} value={c.value}>
                        {c.label}
                      </option>
                    ))}
                  </select>
                </label>
              </div>

              <div className="grid gap-3 sm:grid-cols-3">
                <label className="block text-xs sm:col-span-2">
                  <span className="font-medium text-foreground">Merchant or payer</span>
                  <input
                    required
                    value={merchantName}
                    onChange={(e) => setMerchantName(e.target.value)}
                    placeholder="DMart, Rent, Freelance Client"
                    className="mt-1 w-full rounded-md border border-input bg-background px-3 py-2 text-sm text-foreground"
                  />
                </label>
                <label className="block text-xs">
                  <span className="font-medium text-foreground">Days ago</span>
                  <input
                    type="number"
                    min="0"
                    max="180"
                    value={daysAgo}
                    onChange={(e) => setDaysAgo(e.target.value)}
                    className="mt-1 w-full rounded-md border border-input bg-background px-3 py-2 text-sm tabular-nums text-foreground"
                  />
                </label>
              </div>

              <label className="flex items-center gap-2 text-xs text-muted-foreground">
                <input
                  type="checkbox"
                  checked={isRecurring}
                  onChange={(e) => setIsRecurring(e.target.checked)}
                  className="rounded border-input"
                />
                Mark as recurring monthly payment
              </label>

              {error && (
                <p className="rounded-md border border-red-600/30 bg-red-500/10 p-2.5 text-xs text-red-700 dark:text-red-300">
                  {error}
                </p>
              )}

              <div className="flex justify-end gap-2 pt-1">
                <Button type="button" variant="outline" size="sm" onClick={() => setOpen(false)}>
                  Cancel
                </Button>
                <Button type="submit" size="sm" disabled={busy}>
                  {busy ? "Saving..." : "Save transaction"}
                </Button>
              </div>
            </form>
          </div>
        </div>
      </Modal>
    </>
  );
}
