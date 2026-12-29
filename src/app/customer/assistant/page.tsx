"use client";

import React, { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { motion } from "framer-motion";
import {
  Send,
  RotateCcw,
  MessageSquareText,
  ArrowRight,
  ShieldCheck,
  Mic,
  MicOff,
  Volume2,
  VolumeX,
} from "lucide-react";
import { useVyaktiFin } from "@/components/providers/vyaktifin-provider";
import { getTranslations, LOCALE_REGISTRY } from "@/lib/i18n/translations";
import { useVoiceSpeech } from "@/lib/hooks/use-voice-speech";
import { Badge, Button, Card, PageSkeleton } from "@/components/ui/primitives";
import type { AssistantConversation, SupportedLocale } from "@/types/domain";

export default function AssistantPage() {
  const { ready, bundle, activeCustomerId, locale, setLocale, toast } = useVyaktiFin();
  const t = getTranslations(locale);
  const voice = useVoiceSpeech(locale);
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
    <div className="flex h-[calc(100dvh-10rem)] min-h-[540px] flex-col gap-3">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl font-medium tracking-tight text-foreground">
            {t.assistant.title}
          </h1>
          <p className="text-xs text-muted-foreground">{t.assistant.subtitle}</p>
        </div>
        <div className="flex items-center gap-2">
          <div className="flex rounded-md border border-border bg-card p-0.5">
            {LOCALE_REGISTRY.map((loc) => (
              <button
                key={loc.code}
                type="button"
                onClick={() => void setLocale(loc.code as SupportedLocale)}
                className={`rounded px-2.5 py-1 text-xs font-medium ${
                  locale === loc.code ? "bg-foreground text-background" : "text-muted-foreground"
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
        <div className="rounded-md border border-amber-600/30 bg-amber-500/10 px-3.5 py-2 text-xs text-foreground">
          Assistant context consent is withdrawn. Responses cover general banking education only.{" "}
          <Link href="/customer/privacy" className="font-semibold underline">
            Manage consent
          </Link>
        </div>
      )}

      {/* Clear voice status / browser compatibility banner */}
      {voice.errorMessage && (
        <div className="flex items-center justify-between gap-3 rounded-md border border-amber-600/35 bg-amber-500/10 px-3.5 py-2 text-xs text-foreground">
          <span>{voice.errorMessage}</span>
          <button
            type="button"
            onClick={() => voice.setErrorMessage(null)}
            className="shrink-0 font-semibold underline"
          >
            Dismiss
          </button>
        </div>
      )}

      {voice.status === "listening" && (
        <motion.div
          initial={{ opacity: 0, y: -4 }}
          animate={{ opacity: 1, y: 0 }}
          className="flex items-center justify-between rounded-md border border-primary/40 bg-primary/10 px-3.5 py-2 text-xs text-foreground"
        >
          <span className="inline-flex items-center gap-2 font-medium">
            <span className="h-2 w-2 animate-pulse rounded-full bg-red-500" />
            Listening ({locale.toUpperCase()})... {voice.interimText || "Speak now"}
          </span>
          <button
            type="button"
            onClick={voice.stopListening}
            className="font-semibold text-primary underline"
          >
            Stop
          </button>
        </motion.div>
      )}

      <Card className="flex min-h-0 flex-1 flex-col overflow-hidden">
        <div className="flex-1 space-y-4 overflow-y-auto p-4 sm:p-5">
          {messages.length === 0 ? (
            <div className="flex h-full flex-col items-center justify-center text-center">
              <div className="mb-3 flex h-11 w-11 items-center justify-center rounded-md border border-border bg-muted text-foreground">
                <MessageSquareText className="h-5 w-5" />
              </div>
              <h2 className="text-sm font-semibold text-foreground">
                Ask {t.assistant.title} in {locale === "hi" ? "हिन्दी" : locale === "gu" ? "ગુજરાતી" : "English"}
              </h2>
              <p className="mt-1 max-w-md text-xs text-muted-foreground">
                Type, speak with the microphone, or tap the speaker icon to hear what you typed or
                the assistant&apos;s answer.
              </p>
              <div className="mt-5 flex max-w-xl flex-wrap justify-center gap-2">
                {t.assistant.prompts.map((prompt) => (
                  <button
                    key={prompt}
                    type="button"
                    onClick={() => void sendMessage(prompt)}
                    className="rounded-md border border-border bg-muted/40 px-3 py-1.5 text-xs font-medium text-foreground transition-colors duration-150 ease-ui hover:bg-muted"
                  >
                    {prompt}
                  </button>
                ))}
              </div>
            </div>
          ) : (
            messages.map((m) => (
              <motion.div
                key={m.id}
                initial={{ opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.18, ease: [0.23, 1, 0.32, 1] }}
                className={`flex ${m.role === "user" ? "justify-end" : "justify-start"}`}
              >
                <div
                  className={`max-w-[85%] rounded-lg px-4 py-2.5 text-sm leading-relaxed sm:max-w-[75%] ${
                    m.role === "user"
                      ? "bg-foreground text-background"
                      : "border border-border bg-muted/40 text-foreground"
                  }`}
                >
                  <p className="whitespace-pre-wrap">{m.content}</p>
                  <div className="mt-2 flex flex-wrap items-center gap-2 border-t border-current/10 pt-2">
                    <button
                      type="button"
                      onClick={() =>
                        voice.isSpeaking ? voice.stopSpeaking() : voice.speak(m.content, locale)
                      }
                      className="inline-flex items-center gap-1 text-[11px] opacity-80 hover:opacity-100"
                    >
                      {voice.isSpeaking ? <VolumeX className="h-3 w-3" /> : <Volume2 className="h-3 w-3" />}
                      Listen
                    </button>
                    {m.role === "assistant" && (
                      <>
                        <Badge tone="neutral" className="text-[10px]">
                          {m.providerUsed === "deterministic_fallback" ? "Grounded engine" : m.providerUsed}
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
                      </>
                    )}
                  </div>
                </div>
              </motion.div>
            ))
          )}

          {sending && (
            <div className="flex justify-start">
              <div className="rounded-lg border border-border bg-muted/40 px-4 py-2 text-xs text-muted-foreground">
                Preparing grounded answer...
              </div>
            </div>
          )}
          <div ref={endRef} />
        </div>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            void sendMessage(input);
          }}
          className="flex items-center gap-2 border-t border-border bg-card p-3"
        >
          <button
            type="button"
            onClick={() =>
              voice.startListening((transcript) => {
                setInput((prev) => (prev ? `${prev} ${transcript}` : transcript));
              })
            }
            aria-label={voice.status === "listening" ? "Stop voice input" : "Start voice input"}
            title={voice.sttSupported ? "Voice to text" : "Voice to text unsupported in this browser"}
            className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-md border transition-colors duration-150 ease-ui ${
              voice.status === "listening"
                ? "border-red-600 bg-red-600 text-white"
                : "border-border bg-background text-muted-foreground hover:text-foreground"
            }`}
          >
            {voice.status === "listening" ? <MicOff className="h-4 w-4" /> : <Mic className="h-4 w-4" />}
          </button>

          <input
            type="text"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder={t.assistant.placeholder}
            className="flex-1 rounded-md border border-input bg-background px-3 py-2 text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-ring"
          />

          {/* Listen to what I typed button */}
          <button
            type="button"
            disabled={!input.trim()}
            onClick={() => (voice.isSpeaking ? voice.stopSpeaking() : voice.speak(input, locale))}
            aria-label="Listen to what you typed"
            title="Listen to what you typed"
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-md border border-border bg-background text-muted-foreground transition-colors duration-150 ease-ui hover:text-foreground disabled:opacity-40"
          >
            {voice.isSpeaking ? <VolumeX className="h-4 w-4" /> : <Volume2 className="h-4 w-4" />}
          </button>

          <Button type="submit" disabled={sending || !input.trim()}>
            <Send className="h-3.5 w-3.5" />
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
