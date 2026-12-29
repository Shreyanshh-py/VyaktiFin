"use client";

import React, { useState } from "react";
import Link from "next/link";
import { motion } from "framer-motion";
import { ShieldCheck, ArrowRight } from "lucide-react";
import { Button, Card, LogoMark } from "@/components/ui/primitives";

export default function BankEmployeeLoginPage() {
  const [employeeId, setEmployeeId] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  function fillDemoCredentials() {
    setEmployeeId("EMP-VF-001");
    setEmail("analyst@vyaktifin.demo");
    setPassword("VyaktiFin@2026");
    setError(null);
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      const res = await fetch("/api/auth/bank-login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ employeeId, email, password }),
      });
      const data = (await res.json()) as { error?: string };
      if (!res.ok) {
        setError(data.error ?? "Invalid credentials.");
        setBusy(false);
        return;
      }
      window.location.assign("/bank");
    } catch {
      setError("Authentication service unavailable.");
      setBusy(false);
    }
  }

  return (
    <div className="flex min-h-[100dvh] flex-col bg-background text-foreground">
      <header className="h-16 border-b border-border bg-card">
        <div className="mx-auto flex h-full max-w-[1120px] items-center justify-between px-4 sm:px-8">
          <Link href="/">
            <LogoMark />
          </Link>
          <span className="text-xs font-medium text-muted-foreground">
            Employee Operations Portal
          </span>
        </div>
      </header>

      <main className="mx-auto flex w-full max-w-md flex-1 flex-col justify-center px-4 py-12">
        <motion.div
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.25, ease: [0.23, 1, 0.32, 1] }}
        >
          <div className="mb-6">
            <div className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-[0.14em] text-primary">
              <ShieldCheck className="h-3.5 w-3.5" /> Authorised staff only
            </div>
            <h1 className="mt-2 font-display text-3xl font-medium tracking-tight text-foreground">
              Bank portal sign in
            </h1>
            <p className="mt-1.5 text-xs leading-relaxed text-muted-foreground">
              Separate internal console for Customer 360, Stress Intelligence, Fraud Case review,
              Responsible AI, and Audit Logs.
            </p>
          </div>

          <Card className="p-6">
            <form onSubmit={handleSubmit} className="space-y-4">
              <label className="block text-xs">
                <span className="font-medium text-foreground">Employee ID</span>
                <input
                  required
                  value={employeeId}
                  onChange={(e) => setEmployeeId(e.target.value)}
                  placeholder="EMP-VF-001"
                  className="mt-1 w-full rounded-md border border-input bg-background px-3 py-2 text-sm text-foreground"
                />
              </label>
              <label className="block text-xs">
                <span className="font-medium text-foreground">Official email</span>
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="analyst@vyaktifin.demo"
                  className="mt-1 w-full rounded-md border border-input bg-background px-3 py-2 text-sm text-foreground"
                />
              </label>
              <label className="block text-xs">
                <span className="font-medium text-foreground">Password</span>
                <input
                  type="password"
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Enter staff password"
                  className="mt-1 w-full rounded-md border border-input bg-background px-3 py-2 text-sm text-foreground"
                />
              </label>

              {error && (
                <p className="rounded-md border border-red-600/30 bg-red-500/10 p-2.5 text-xs text-red-700 dark:text-red-300">
                  {error}
                </p>
              )}

              <Button type="submit" className="w-full" disabled={busy}>
                {busy ? "Verifying..." : "Sign in to bank portal"}
                <ArrowRight className="h-3.5 w-3.5" />
              </Button>
            </form>

            <div className="mt-5 rounded-md border border-border bg-muted/40 p-3 text-[11px] text-muted-foreground">
              <div className="flex items-center justify-between gap-2">
                <span className="font-semibold text-foreground">Demo employee credentials</span>
                <button
                  type="button"
                  onClick={fillDemoCredentials}
                  className="font-medium text-primary hover:underline"
                >
                  Auto-fill
                </button>
              </div>
              <div className="mt-1 space-y-0.5 tabular-nums">
                <div>ID: EMP-VF-001</div>
                <div>Email: analyst@vyaktifin.demo</div>
                <div>Password: VyaktiFin@2026</div>
              </div>
            </div>
          </Card>
        </motion.div>
      </main>
    </div>
  );
}
