"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { motion, AnimatePresence } from "framer-motion";
import { ArrowRight, UserPlus, LogIn, Volume2 } from "lucide-react";
import { useVyaktiFin } from "@/components/providers/vyaktifin-provider";
import { useVoiceSpeech } from "@/lib/hooks/use-voice-speech";
import { Button, Card, LogoMark } from "@/components/ui/primitives";

export default function CustomerAuthPage() {
  const router = useRouter();
  const { customers, refreshCustomer, toast } = useVyaktiFin();
  const { speak } = useVoiceSpeech("en");
  const [mode, setMode] = useState<"choice" | "signin">("choice");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleSignIn(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      const res = await fetch("/api/auth/customer-login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, password }),
      });
      const data = (await res.json()) as { error?: string };
      if (!res.ok) {
        setError(data.error ?? "Sign-in failed.");
        return;
      }
      await refreshCustomer();
      toast("Signed in to your customer account.");
      router.push("/customer");
    } catch {
      setError("Network error. Please try again.");
    } finally {
      setBusy(false);
    }
  }

  async function handlePersonaLogin(customerId: string) {
    setBusy(true);
    setError(null);
    try {
      const res = await fetch("/api/auth/customer-login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ personaCustomerId: customerId }),
      });
      if (!res.ok) throw new Error();
      window.location.assign("/customer");
    } catch {
      setError("Unable to open demo persona.");
      setBusy(false);
    }
  }

  return (
    <div className="min-h-[100dvh] bg-background text-foreground">
      <header className="h-16 border-b border-border bg-background/95 backdrop-blur-sm">
        <div className="mx-auto flex h-full max-w-[1120px] items-center justify-between px-4 sm:px-8">
          <Link href="/">
            <LogoMark />
          </Link>
          <button
            type="button"
            onClick={() =>
              speak(
                "Welcome to VyaktiFin Consumer Banking. Choose New User to open a guided bank account in your preferred Indian language, or Existing User to sign in."
              )
            }
            className="inline-flex items-center gap-1.5 rounded-md border border-border px-3 py-1.5 text-xs font-medium text-muted-foreground transition-colors duration-150 ease-ui hover:bg-muted hover:text-foreground"
          >
            <Volume2 className="h-3.5 w-3.5" /> Listen
          </button>
        </div>
      </header>

      <main className="mx-auto max-w-[980px] px-4 py-12 sm:px-8 sm:py-16">
        <motion.div
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.25, ease: [0.23, 1, 0.32, 1] }}
          className="mb-10 max-w-xl"
        >
          <div className="text-xs font-medium uppercase tracking-[0.14em] text-primary">
            Consumer banking
          </div>
          <h1 className="mt-2 font-display text-4xl font-medium tracking-tight text-foreground sm:text-5xl">
            Are you new to VyaktiFin?
          </h1>
          <p className="mt-3 text-sm leading-relaxed text-muted-foreground">
            Open a simulated bank account with step-by-step guidance in 6 Indian languages, or sign
            in to an existing account.
          </p>
        </motion.div>

        <AnimatePresence mode="wait">
          {mode === "choice" ? (
            <motion.div
              key="choice"
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -8 }}
              transition={{ duration: 0.2, ease: [0.23, 1, 0.32, 1] }}
              className="grid gap-5 md:grid-cols-2"
            >
              {/* New User */}
              <Card className="flex flex-col justify-between p-7 transition-colors duration-150 ease-ui hover:border-primary/50">
                <div>
                  <div className="flex h-10 w-10 items-center justify-center rounded-md border border-border bg-muted text-primary">
                    <UserPlus className="h-5 w-5" />
                  </div>
                  <h2 className="mt-5 text-xl font-semibold text-foreground">
                    New user: Create account
                  </h2>
                  <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
                    Guided, voice-narrated account opening in English, Hindi, Gujarati, Marathi,
                    Tamil, and Telugu with simulated PAN and Aadhaar verification.
                  </p>
                </div>
                <Link
                  href="/customer/open-account"
                  className="mt-8 inline-flex h-11 w-full items-center justify-between rounded-md bg-foreground px-5 text-sm font-semibold text-background transition-[opacity,transform] duration-150 ease-ui hover:opacity-90 active:scale-[0.98]"
                >
                  Start guided onboarding
                  <ArrowRight className="h-4 w-4" />
                </Link>
              </Card>

              {/* Existing User */}
              <Card className="flex flex-col justify-between p-7 transition-colors duration-150 ease-ui hover:border-primary/50">
                <div>
                  <div className="flex h-10 w-10 items-center justify-center rounded-md border border-border bg-muted text-foreground">
                    <LogIn className="h-5 w-5" />
                  </div>
                  <h2 className="mt-5 text-xl font-semibold text-foreground">
                    Existing user: Sign in
                  </h2>
                  <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
                    Sign in with the email and password you created, or jump straight into any of
                    our 5 pre-seeded fictional banking personas.
                  </p>
                </div>
                <Button
                  variant="outline"
                  size="lg"
                  className="mt-8 w-full justify-between"
                  onClick={() => setMode("signin")}
                >
                  Sign in to my account
                  <ArrowRight className="h-4 w-4" />
                </Button>
              </Card>
            </motion.div>
          ) : (
            <motion.div
              key="signin"
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -8 }}
              transition={{ duration: 0.2, ease: [0.23, 1, 0.32, 1] }}
              className="grid gap-8 lg:grid-cols-12"
            >
              <Card className="p-6 lg:col-span-5">
                <div className="mb-4 flex items-center justify-between">
                  <h2 className="text-base font-semibold text-foreground">Sign in</h2>
                  <button
                    type="button"
                    onClick={() => setMode("choice")}
                    className="text-xs text-muted-foreground hover:text-foreground"
                  >
                    Back
                  </button>
                </div>

                <form onSubmit={handleSignIn} className="space-y-4">
                  <label className="block text-xs">
                    <span className="font-medium text-foreground">Email address</span>
                    <input
                      type="email"
                      required
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="you@example.com"
                      className="mt-1 w-full rounded-md border border-input bg-background px-3 py-2 text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-ring"
                    />
                  </label>
                  <label className="block text-xs">
                    <span className="font-medium text-foreground">Password</span>
                    <input
                      type="password"
                      required
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder="Enter your password"
                      className="mt-1 w-full rounded-md border border-input bg-background px-3 py-2 text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-ring"
                    />
                  </label>
                  {error && (
                    <p className="rounded-md border border-red-600/30 bg-red-500/10 px-3 py-2 text-xs text-red-700 dark:text-red-300">
                      {error}
                    </p>
                  )}
                  <Button type="submit" className="w-full" disabled={busy}>
                    {busy ? "Signing in..." : "Sign in"}
                  </Button>
                </form>

                <p className="mt-4 text-center text-xs text-muted-foreground">
                  New here?{" "}
                  <Link href="/customer/open-account" className="font-medium text-primary hover:underline">
                    Create a demo account
                  </Link>
                </p>
              </Card>

              <div className="lg:col-span-7">
                <div className="mb-3 border-b border-border pb-2 text-xs font-medium text-muted-foreground">
                  Or continue with a pre-seeded demo customer
                </div>
                <div className="divide-y divide-border border-b border-border">
                  {customers.map((c) => (
                    <button
                      key={c.id}
                      type="button"
                      disabled={busy}
                      onClick={() => void handlePersonaLogin(c.id)}
                      className="flex w-full items-center justify-between gap-3 py-3 text-left transition-colors duration-150 ease-ui hover:bg-muted/40 sm:px-2"
                    >
                      <div>
                        <div className="text-sm font-semibold text-foreground">{c.fullName}</div>
                        <div className="text-xs text-muted-foreground">
                          {c.city} ({c.preferredLocale.toUpperCase()}) · {c.scenarioTitle}
                        </div>
                      </div>
                      <ArrowRight className="h-4 w-4 shrink-0 text-muted-foreground" />
                    </button>
                  ))}
                </div>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </main>
    </div>
  );
}
