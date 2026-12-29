"use client";

import { useCallback, useEffect, useRef, useState } from "react";

export type VoiceStatus = "idle" | "listening" | "unsupported" | "error";

interface SpeechRecognitionErrorEventLike {
  error: string;
}

interface SpeechRecognitionResultEventLike {
  results: ArrayLike<{
    isFinal: boolean;
    0: { transcript: string };
  }>;
}

interface BrowserRecognition {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  maxAlternatives: number;
  start: () => void;
  stop: () => void;
  abort: () => void;
  onstart: (() => void) | null;
  onresult: ((e: SpeechRecognitionResultEventLike) => void) | null;
  onerror: ((e: SpeechRecognitionErrorEventLike) => void) | null;
  onend: (() => void) | null;
}

export const SPEECH_LOCALE_MAP: Record<string, string> = {
  en: "en-IN",
  hi: "hi-IN",
  gu: "gu-IN",
  mr: "mr-IN",
  ta: "ta-IN",
  te: "te-IN",
};

const ERROR_MESSAGES: Record<string, string> = {
  "not-allowed": "Microphone permission denied. Allow mic access in your browser address bar and retry.",
  "service-not-allowed": "Browser speech service is blocked. Try Chrome or Edge, or use the text input.",
  "no-speech": "No speech detected. Speak clearly close to your microphone and try again.",
  "audio-capture": "No microphone found. Check your device audio input settings.",
  network: "Speech recognition service could not be reached. Check internet or use Chrome/Edge.",
  aborted: "Listening stopped.",
};

export function useVoiceSpeech(locale: string) {
  const [status, setStatus] = useState<VoiceStatus>("idle");
  const [interimText, setInterimText] = useState("");
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [isSpeaking, setIsSpeaking] = useState(false);
  const [sttSupported, setSttSupported] = useState(true);
  const [ttsSupported, setTtsSupported] = useState(true);
  const recognitionRef = useRef<BrowserRecognition | null>(null);

  useEffect(() => {
    if (typeof window === "undefined") return;
    const win = window as unknown as {
      SpeechRecognition?: new () => BrowserRecognition;
      webkitSpeechRecognition?: new () => BrowserRecognition;
    };
    setSttSupported(Boolean(win.SpeechRecognition || win.webkitSpeechRecognition));
    setTtsSupported("speechSynthesis" in window);

    return () => {
      try {
        recognitionRef.current?.abort();
      } catch {
        // ignore cleanup error
      }
      if ("speechSynthesis" in window) {
        window.speechSynthesis.cancel();
      }
    };
  }, []);

  const stopListening = useCallback(() => {
    try {
      recognitionRef.current?.stop();
    } catch {
      // ignore
    }
    setStatus("idle");
    setInterimText("");
  }, []);

  const startListening = useCallback(
    (onFinalTranscript: (text: string) => void) => {
      setErrorMessage(null);
      if (typeof window === "undefined") return;

      const win = window as unknown as {
        SpeechRecognition?: new () => BrowserRecognition;
        webkitSpeechRecognition?: new () => BrowserRecognition;
      };
      const SpeechRec = win.SpeechRecognition || win.webkitSpeechRecognition;

      if (!SpeechRec) {
        setStatus("unsupported");
        setErrorMessage(
          "Voice-to-text requires Chrome, Edge, or Safari with Web Speech API enabled. (Brave disables the speech backend by default.) You can still type and listen with read-aloud."
        );
        return;
      }

      if (status === "listening") {
        stopListening();
        return;
      }

      try {
        // Ensure clean instance each run (reusing stopped instances fails in Chromium)
        recognitionRef.current?.abort();
        const rec = new SpeechRec();
        rec.lang = SPEECH_LOCALE_MAP[locale] ?? "en-IN";
        rec.continuous = false;
        rec.interimResults = true;
        rec.maxAlternatives = 1;

        rec.onstart = () => {
          setStatus("listening");
          setInterimText("");
          setErrorMessage(null);
        };

        rec.onresult = (event) => {
          let interim = "";
          let finalChunk = "";
          for (let i = 0; i < event.results.length; i++) {
            const res = event.results[i];
            if (!res) continue;
            const piece = res[0]?.transcript ?? "";
            if (res.isFinal) {
              finalChunk += piece;
            } else {
              interim += piece;
            }
          }
          setInterimText(interim.trim());
          if (finalChunk.trim()) {
            onFinalTranscript(finalChunk.trim());
            setInterimText("");
          }
        };

        rec.onerror = (event) => {
          const code = event.error;
          if (code === "aborted") {
            setStatus("idle");
            return;
          }
          setStatus("error");
          setInterimText("");
          setErrorMessage(
            ERROR_MESSAGES[code] ??
              `Voice capture issue (${code}). Try typing or switching to Chrome/Edge.`
          );
        };

        rec.onend = () => {
          setStatus((prev) => (prev === "listening" ? "idle" : prev));
          setInterimText("");
        };

        recognitionRef.current = rec;
        rec.start();
      } catch {
        setStatus("error");
        setErrorMessage("Could not start microphone. Check browser permissions and retry.");
      }
    },
    [locale, status, stopListening]
  );

  const stopSpeaking = useCallback(() => {
    if (typeof window !== "undefined" && "speechSynthesis" in window) {
      window.speechSynthesis.cancel();
    }
    setIsSpeaking(false);
  }, []);

  const speak = useCallback(
    (text: string, overrideLocale?: string) => {
      const clean = text.trim();
      if (!clean) return;
      if (typeof window === "undefined" || !("speechSynthesis" in window)) {
        setErrorMessage("Text-to-speech read-aloud is not supported in this browser.");
        return;
      }

      window.speechSynthesis.cancel();
      const targetLang = SPEECH_LOCALE_MAP[overrideLocale ?? locale] ?? "en-IN";
      const utter = new SpeechSynthesisUtterance(clean);
      utter.lang = targetLang;
      utter.rate = 0.96;

      // Pick best matching regional voice when installed by the OS/browser
      const voices = window.speechSynthesis.getVoices();
      const exact = voices.find((v) => v.lang.toLowerCase() === targetLang.toLowerCase());
      const prefix = voices.find((v) =>
        v.lang.toLowerCase().startsWith((overrideLocale ?? locale).toLowerCase())
      );
      if (exact) utter.voice = exact;
      else if (prefix) utter.voice = prefix;

      utter.onstart = () => setIsSpeaking(true);
      utter.onend = () => setIsSpeaking(false);
      utter.onerror = () => setIsSpeaking(false);

      setIsSpeaking(true);
      window.speechSynthesis.speak(utter);
    },
    [locale]
  );

  return {
    status,
    interimText,
    errorMessage,
    setErrorMessage,
    isSpeaking,
    sttSupported,
    ttsSupported,
    startListening,
    stopListening,
    speak,
    stopSpeaking,
  };
}
