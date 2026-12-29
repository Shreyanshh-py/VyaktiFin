"use client";

import React, { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { Send, RotateCcw, MessageSquareText, ArrowRight, ShieldCheck } from "lucide-react";
import { useVyaktiFin } from "@/components/providers/vyaktifin-provider";
import { getTranslations, LOCALE_REGISTRY } from "@/lib/i18n/translations";
import { Badge, Button, Card, PageSkeleton } from "@/components/ui/primitives";
import type { AssistantConversation, SupportedLocale } from "@/types/domain";

export default function AssistantPage() {
  const { ready, bundle, activeCustomerId, locale, setLocale, toast } = useVyaktiFin();
  const t = getTranslations(locale);
  const [conversation, setConversation] = useState<AssistantConversation | null>(null);
  const [input, setInput] = useState("");
  const [sending, setSending] = useState(false);
  const endRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    let active = true;
    fetch(`/api/customer/${activeCustomerId}/assistant?locale=${locale}`, { cache: "no-store" })
      .then((r) => r.json())
      .then((d: { conversation: AssistantConversation }) => {
        if (active) setConversation(d.conversation);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [activeCustomerId, locale]);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [conversation?.messages.length, sending]);

  if (!ready || !bundle) return <PageSkeleton />;

  const contextConsent =
    bundle.consents.find((c) => c.purpose === "assistant_context")?.status === "granted";

  async function sendMessage(text: string) {
    const clean = text.trim();
    if (!clean || sending) return;
    setSending(true);
    setInput("");
    try {
      const res = await fetch(`/api/customer/${activeCustomerId}/assistant`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ message: clean, locale, action: "send" }),
      });
      if (!res.ok) throw new Error();
      const d = (await res.json()) as { conversation: AssistantConversation };
      setConversation(d.conversation);
    } catch {
      toast("Assistant could not reply right now.", "error");
    } finally {
      setSending(false);
    }
  }

  async function resetChat() {
    try {
      const res = await fetch(`/api/customer/${activeCustomerId}/assistant`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ message: "reset", locale, action: "reset" }),
      });
      if (!res.ok) throw new Error();
      const d = (await res.json()) as { conversation: AssistantConversation };
      setConversation(d.conversation);
      toast("Conversation cleared.");
    } catch {
      toast("Failed to reset chat.", "error");
    }
  }

  const messages = conversation?.messages ?? [];

  return (
    <div className="flex h-[calc(100vh-11rem)] min-h-[540px] flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-foreground">
            {t.assistant.title}
          </h1>
          <p className="text-xs text-muted-foreground">{t.assistant.subtitle}</p>
        </div>
        <div className="flex items-center gap-2">
          <div className="flex rounded-lg border border-border bg-card p-0.5">
            {LOCALE_REGISTRY.map((loc) => (
              <button
                key={loc.code}
                type="button"
                onClick={() => void setLocale(loc.code as SupportedLocale)}
                className={`rounded-md px-2.5 py-1 text-xs font-medium ${
                  locale === loc.code ? "bg-primary text-primary-foreground" : "text-muted-foreground"
                }`}
              >
                {loc.nativeLabel}
              </button>
            ))}
          </div>
          <Button variant="outline" size="sm" onClick={() => void resetChat()}>
            <RotateCcw className="h-3.5 w-3.5" />
            {t.assistant.reset}
          </Button>
        </div>
      </div>

      {!contextConsent && (
        <div className="rounded-lg border border-amber-200 bg-amber-50 px-3.5 py-2 text-xs text-amber-900 dark:border-amber-900 dark:bg-amber-950/40 dark:text-amber-200">
          Note: &ldquo;Assistant Context&rdquo; consent is withdrawn — responses will cover general banking education only.{" "}
          <Link href="/customer/privacy" className="font-semibold underline">
            Manage consent
          </Link>
        </div>
      )}

      <Card className="flex min-h-0 flex-1 flex-col overflow-hidden">
        {/* Chat Messages */}
        <div className="flex-1 space-y-4 overflow-y-auto p-4 sm:p-5">
          {messages.length === 0 ? (
            <div className="flex h-full flex-col items-center justify-center text-center">
              <div className="mb-3 flex h-12 w-12 items-center justify-center rounded-full bg-secondary text-brand-teal">
                <MessageSquareText className="h-6 w-6" />
              </div>
              <h2 className="text-sm font-semibold text-foreground">
                Ask {t.assistant.title} in {locale === "hi" ? "हिन्दी" : locale === "gu" ? "ગુજરાતી" : "English"}
              </h2>
              <p className="mt-1 max-w-md text-xs text-muted-foreground">
                Grounded strictly in {bundle.profile.fullName}&apos;s simulated financial context.
              </p>
              <div className="mt-5 flex max-w-xl flex-wrap justify-center gap-2">
                {t.assistant.prompts.map((prompt) => (
                  <button
                    key={prompt}
                    type="button"
                    onClick={() => void sendMessage(prompt)}
                    className="rounded-full border border-border bg-muted/40 px-3.5 py-1.5 text-xs font-medium text-foreground transition-colors hover:border-primary hover:bg-secondary/50"
                  >
                    {prompt}
                  </button>
                ))}
              </div>
            </div>
          ) : (
            messages.map((m) => (
              <div
                key={m.id}
                className={`flex ${m.role === "user" ? "justify-end" : "justify-start"}`}
              >
                <div
                  className={`max-w-[85%] rounded-2xl px-4 py-2.5 text-sm leading-relaxed sm:max-w-[75%] ${
                    m.role === "user"
                      ? "bg-primary text-primary-foreground"
                      : "border border-border bg-muted/50 text-foreground"
                  }`}
                >
                  <p className="whitespace-pre-wrap">{m.content}</p>
                  {m.role === "assistant" && (
                    <div className="mt-2 flex flex-wrap items-center gap-2 border-t border-border/60 pt-2">
                      <Badge tone="neutral" className="text-[10px]">
                        {m.providerUsed === "deterministic_fallback" ? "Grounded Engine" : m.providerUsed}
                      </Badge>
                      {m.suggestedLinks?.map((lnk) => (
                        <Link
                          key={lnk.href}
                          href={lnk.href}
                          className="inline-flex items-center gap-1 text-[11px] font-medium text-primary hover:underline"
                        >
                          {lnk.label} <ArrowRight className="h-3 w-3" />
                        </Link>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            ))
          )}

          {sending && (
            <div className="flex justify-start">
              <div className="rounded-2xl border border-border bg-muted/50 px-4 py-2.5 text-xs text-muted-foreground">
                Thinking...
              </div>
            </div>
          )}
          <div ref={endRef} />
        </div>

        {/* Prompt Chips when chat is active */}
        {messages.length > 0 && (
          <div className="flex gap-1.5 overflow-x-auto border-t border-border bg-muted/20 px-4 py-2">
            {t.assistant.prompts.map((prompt) => (
              <button
                key={prompt}
                type="button"
                onClick={() => void sendMessage(prompt)}
                className="whitespace-nowrap rounded-full border border-border bg-card px-2.5 py-1 text-[11px] font-medium text-muted-foreground hover:border-primary hover:text-foreground"
              >
                {prompt}
              </button>
            ))}
          </div>
        )}

        {/* Composer */}
        <form
          onSubmit={(e) => {
            e.preventDefault();
            void sendMessage(input);
          }}
          className="flex items-center gap-2 border-t border-border bg-card p-3"
        >
          <input
            type="text"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder={t.assistant.placeholder}
            className="flex-1 rounded-lg border border-input bg-background px-3.5 py-2 text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-ring"
          />
          <Button type="submit" disabled={sending || !input.trim()}>
            <Send className="h-4 w-4" />
            <span className="hidden sm:inline">{t.assistant.send}</span>
          </Button>
        </form>
      </Card>

      <div className="flex items-center gap-1.5 text-[11px] text-muted-foreground">
        <ShieldCheck className="h-3.5 w-3.5 text-primary" />
        {t.assistant.disclaimer}
      </div>
    </div>
  );
}
