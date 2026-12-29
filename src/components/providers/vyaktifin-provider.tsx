"use client";

import React, { createContext, useCallback, useContext, useEffect, useState } from "react";
import type {
  CustomerIntelligenceBundle,
  CustomerProfile,
  DemoScenarioId,
  SupportedLocale,
  TransactionRecord,
  UserRole,
} from "@/types/domain";
import { CheckCircle2, AlertTriangle, Info, X } from "lucide-react";

interface ToastMessage {
  id: string;
  kind: "success" | "warning" | "error" | "info";
  text: string;
}

interface VyaktiFinContextValue {
  ready: boolean;
  loading: boolean;
  authenticated: boolean;
  activeCustomerId: string;
  activeRole: UserRole;
  locale: SupportedLocale;
  darkMode: boolean;
  customers: CustomerProfile[];
  bundle: CustomerIntelligenceBundle | null;
  transactions: TransactionRecord[];
  setLocale: (loc: SupportedLocale) => Promise<void>;
  toggleDarkMode: () => void;
  switchScenario: (params: {
    customerId?: string;
    scenarioId?: DemoScenarioId;
    role?: UserRole;
  }) => Promise<CustomerProfile | null>;
  refreshCustomer: (windowDays?: number) => Promise<void>;
  resetDemo: () => Promise<void>;
  toast: (text: string, kind?: ToastMessage["kind"]) => void;
}

const VyaktiFinContext = createContext<VyaktiFinContextValue | null>(null);

export function VyaktiFinProvider({ children }: { children: React.ReactNode }) {
  const [ready, setReady] = useState(false);
  const [loading, setLoading] = useState(false);
  const [authenticated, setAuthenticated] = useState(false);
  const [activeCustomerId, setActiveCustomerId] = useState("");
  const [activeRole, setActiveRole] = useState<UserRole>("customer");
  const [locale, setLocaleState] = useState<SupportedLocale>("en");
  const [darkMode, setDarkMode] = useState(true);
  const [customers, setCustomers] = useState<CustomerProfile[]>([]);
  const [bundle, setBundle] = useState<CustomerIntelligenceBundle | null>(null);
  const [transactions, setTransactions] = useState<TransactionRecord[]>([]);
  const [toasts, setToasts] = useState<ToastMessage[]>([]);

  const toast = useCallback((text: string, kind: ToastMessage["kind"] = "success") => {
    const id = `${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
    setToasts((prev) => [...prev.slice(-3), { id, kind, text }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 4200);
  }, []);

  useEffect(() => {
    const saved = typeof window !== "undefined" ? window.localStorage.getItem("vf_theme") : null;
    if (saved === "light") {
      setDarkMode(false);
      document.documentElement.classList.remove("dark");
    } else {
      setDarkMode(true);
      document.documentElement.classList.add("dark");
    }
  }, []);

  const toggleDarkMode = useCallback(() => {
    setDarkMode((prev) => {
      const next = !prev;
      if (typeof window !== "undefined") {
        window.localStorage.setItem("vf_theme", next ? "dark" : "light");
      }
      document.documentElement.classList.toggle("dark", next);
      return next;
    });
  }, []);

  const loadMe = useCallback(async (windowDays = 180) => {
    const res = await fetch(`/api/v1/me?windowDays=${windowDays}`, {
      cache: "no-store",
    });
    if (res.status === 401) {
      setAuthenticated(false);
      setBundle(null);
      setTransactions([]);
      return false;
    }
    if (!res.ok) throw new Error("Failed to load customer data");
    const json = (await res.json()) as {
      bundle: CustomerIntelligenceBundle;
      transactions: TransactionRecord[];
    };
    setAuthenticated(true);
    setActiveCustomerId(json.bundle.profile.id);
    setActiveRole("customer");
    setBundle(json.bundle);
    setTransactions(json.transactions);
    setLocaleState(json.bundle.preferences.preferredLocale);
    return true;
  }, []);

  const bootstrap = useCallback(async () => {
    try {
      // Load public synthetic persona catalog (zero PII) for demo/auth pickers
      const stateRes = await fetch("/api/demo/state", { cache: "no-store" });
      if (stateRes.ok) {
        const json = (await stateRes.json()) as {
          customers: CustomerProfile[];
        };
        setCustomers(json.customers);
      }

      // Check real authenticated customer session cookie (`vf_customer_session`)
      const sessRes = await fetch("/api/auth/session?scope=customer", { cache: "no-store" });
      if (sessRes.ok) {
        const sess = (await sessRes.json()) as { authenticated: boolean; customerId?: string | null };
        if (sess.authenticated && sess.customerId) {
          setActiveCustomerId(sess.customerId);
          await loadMe(180);
        } else {
          setAuthenticated(false);
        }
      }
    } catch {
      // Keep unauthenticated state silently on initial load
    } finally {
      setReady(true);
    }
  }, [loadMe]);

  useEffect(() => {
    void bootstrap();
  }, [bootstrap]);

  const refreshCustomer = useCallback(
    async (windowDays = 180) => {
      setLoading(true);
      try {
        await loadMe(windowDays);
      } finally {
        setLoading(false);
      }
    },
    [loadMe]
  );

  const switchScenario = useCallback(
    async (params: {
      customerId?: string;
      scenarioId?: DemoScenarioId;
      role?: UserRole;
    }): Promise<CustomerProfile | null> => {
      setLoading(true);
      try {
        const res = await fetch("/api/demo/state", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(params),
        });
        if (!res.ok) throw new Error("Switch failed");
        const json = (await res.json()) as {
          activeCustomerId: string;
          activeRole: UserRole;
          profile: CustomerProfile;
        };
        setActiveCustomerId(json.activeCustomerId);
        setActiveRole(json.activeRole);
        await loadMe(180);
        toast(`Loaded ${json.profile.fullName}`, "info");
        return json.profile;
      } catch {
        toast("Unable to switch scenario.", "error");
        return null;
      } finally {
        setLoading(false);
      }
    },
    [loadMe, toast]
  );

  const setLocale = useCallback(
    async (loc: SupportedLocale) => {
      setLocaleState(loc);
      if (!activeCustomerId) return;
      try {
        await fetch(`/api/customer/${activeCustomerId}/preferences`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ preferredLocale: loc }),
        });
        await loadMe(180);
        const labels: Record<SupportedLocale, string> = {
          en: "Language switched to English",
          hi: "भाषा हिन्दी में बदली गई",
          gu: "ભાષા ગુજરાતીમાં બદલાઈ",
        };
        toast(labels[loc], "success");
      } catch {
        toast("Could not save language preference.", "error");
      }
    },
    [activeCustomerId, loadMe, toast]
  );

  const resetDemo = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/demo/reset", { method: "POST" });
      if (!res.ok) {
        toast("Reset requires Bank Super Admin session.", "warning");
        return;
      }
      await bootstrap();
      toast("Environment restored to seeded data.", "success");
    } catch {
      toast("Failed to reset demo data.", "error");
    } finally {
      setLoading(false);
    }
  }, [bootstrap, toast]);

  return (
    <VyaktiFinContext.Provider
      value={{
        ready,
        loading,
        authenticated,
        activeCustomerId,
        activeRole,
        locale,
        darkMode,
        customers,
        bundle,
        transactions,
        setLocale,
        toggleDarkMode,
        switchScenario,
        refreshCustomer,
        resetDemo,
        toast,
      }}
    >
      {children}
      <div
        className="fixed bottom-20 right-4 z-50 flex flex-col gap-2 md:bottom-5"
        aria-live="polite"
      >
        {toasts.map((t) => (
          <div
            key={t.id}
            className="flex max-w-sm items-center gap-2.5 rounded-md border border-border bg-card px-3.5 py-2.5 text-xs shadow-lg"
          >
            {t.kind === "success" && <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600" />}
            {t.kind === "warning" && <AlertTriangle className="h-4 w-4 shrink-0 text-amber-600" />}
            {t.kind === "error" && <AlertTriangle className="h-4 w-4 shrink-0 text-red-600" />}
            {t.kind === "info" && <Info className="h-4 w-4 shrink-0 text-primary" />}
            <span className="flex-1 text-card-foreground">{t.text}</span>
            <button
              type="button"
              onClick={() => setToasts((prev) => prev.filter((x) => x.id !== t.id))}
              className="text-muted-foreground hover:text-foreground"
              aria-label="Close notification"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        ))}
      </div>
    </VyaktiFinContext.Provider>
  );
}

export function useVyaktiFin() {
  const ctx = useContext(VyaktiFinContext);
  if (!ctx) {
    throw new Error("useVyaktiFin must be used inside VyaktiFinProvider");
  }
  return ctx;
}
