"use client";

import React, { useEffect, useRef, useState } from "react";
import Link from "next/link";
import {
  Send,
  RotateCcw,
  MessageSquareText,
  ArrowRight,
  ShieldCheck,
  Mic,
  MicOff,
  Volume2,
} from "lucide-react";
import { useVyaktiFin } from "@/components/providers/vyaktifin-provider";
import { getTranslations, LOCALE_REGISTRY } from "@/lib/i18n/translations";
import { Badge, Button, Card, PageSkeleton } from "@/components/ui/primitives";
import type { AssistantConversation, SupportedLocale } from "@/types/domain";

const SPEECH_LANG: Record<SupportedLocale, string> = {
  en: "en-IN",
  hi: "hi-IN",
  gu: "gu-IN",
};

interface BrowserSpeechRecognition {
  lang: string;
  interimResults: boolean;
  maxAlternatives: number;
  start: () => void;
  stop: () => void;
  onresult: ((e: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void) | null;
  onerror: (() => void) | null;
  onend: (() => void) | null;
}

export default function AssistantPage() {
  const { ready, bundle, activeCustomerId, locale, setLocale, toast } = useVyaktiFin();
  const t = getTranslations(locale);
  const [conversation, setConversation] = useState<AssistantConversation | null>(null);
  const [input, setInput] = useState("");
  const [sending, setSending] = useState(false);
  const [listening, setListening] = useState(false);
  const endRef = useRef<HTMLDivElement>(null);
  const recRef = useRef<BrowserSpeechRecognition | null>(null);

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

  function toggleVoiceInput() {
    if (listening && recRef.current) {
      recRef.current.stop();
      setListening(false);
      return;
    }
    const win = window as unknown as {
      SpeechRecognition?: new () => BrowserSpeechRecognition;
      webkitSpeechRecognition?: new () => BrowserSpeechRecognition;
    };
    const SpeechRec = win.SpeechRecognition ?? win.webkitSpeechRecognition;
    if (!SpeechRec) {
      toast("Voice input is not supported in this browser.", "warning");
      return;
    }
    const rec = new SpeechRec();
    rec.lang = SPEECH_LANG[locale];
    rec.interimResults = false;
    rec.maxAlternatives = 1;
    rec.onresult = (e) => {
      const transcript = e.results[0]?.[0]?.transcript ?? "";
      if (transcript) setInput(transcript);
    };
    rec.onerror = () => {
      setListening(false);
      toast("Could not capture audio. Try typing instead.", "warning");
    };
    rec.onend = () => setListening(false);
    recRef.current = rec;
    setListening(true);
    rec.start();
  }

  function speakText(text: string) {
    if (typeof window === "undefined" || !("speechSynthesis" in window)) {
      toast("Read-aloud is not supported in this browser.", "warning");
      return;
    }
    window.speechSynthesis.cancel();
    const utter = new SpeechSynthesisUtterance(text);
    utter.lang = SPEECH_LANG[locale];
    window.speechSynthesis.speak(utter);
  }

  const messages = conversation?.messages ?? [];

  return (
    <div className="flex h-[calc(100dvh-10rem)] min-h-[540px] flex-col gap-4">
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
                Grounded in {bundle.profile.fullName}&apos;s simulated financial profile. Voice input supported where available.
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
              <div
                key={m.id}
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
                  {m.role === "assistant" && (
                    <div className="mt-2 flex flex-wrap items-center gap-2 border-t border-border/60 pt-2">
                      <Badge tone="neutral" className="text-[10px]">
                        {m.providerUsed === "deterministic_fallback" ? "Grounded engine" : m.providerUsed}
                      </Badge>
                      <button
                        type="button"
                        onClick={() => speakText(m.content)}
                        className="inline-flex items-center gap-1 text-[11px] text-muted-foreground hover:text-foreground"
                        title="Read aloud"
                      >
                        <Volume2 className="h-3 w-3" /> Listen
                      </button>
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
              <div className="rounded-lg border border-border bg-muted/40 px-4 py-2 text-xs text-muted-foreground">
                Preparing grounded answer...
              </div>
            </div>
          )}
          <div ref={endRef} />
        </div>

        {messages.length > 0 && (
          <div className="flex gap-1.5 overflow-x-auto border-t border-border bg-muted/20 px-4 py-2">
            {t.assistant.prompts.map((prompt) => (
              <button
                key={prompt}
                type="button"
                onClick={() => void sendMessage(prompt)}
                className="whitespace-nowrap rounded-md border border-border bg-card px-2.5 py-1 text-[11px] font-medium text-muted-foreground hover:text-foreground"
              >
                {prompt}
              </button>
            ))}
          </div>
        )}

        <form
          onSubmit={(e) => {
            e.preventDefault();
            void sendMessage(input);
          }}
          className="flex items-center gap-2 border-t border-border bg-card p-3"
        >
          <button
            type="button"
            onClick={toggleVoiceInput}
            aria-label={listening ? "Stop voice input" : "Start voice input"}
            className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-md border transition-colors duration-150 ease-ui ${
              listening
                ? "border-red-600 bg-red-600 text-white"
                : "border-border bg-background text-muted-foreground hover:text-foreground"
            }`}
          >
            {listening ? <MicOff className="h-4 w-4" /> : <Mic className="h-4 w-4" />}
          </button>
          <input
            type="text"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder={t.assistant.placeholder}
            className="flex-1 rounded-md border border-input bg-background px-3 py-2 text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-ring"
          />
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
