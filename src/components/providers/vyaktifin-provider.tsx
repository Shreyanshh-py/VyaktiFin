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
  const [activeCustomerId, setActiveCustomerId] = useState("cust_riya");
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

  const loadCustomer = useCallback(async (customerId: string, windowDays = 180) => {
    const res = await fetch(`/api/customer/${customerId}?windowDays=${windowDays}`, {
      cache: "no-store",
    });
    if (!res.ok) throw new Error("Failed to load customer data");
    const json = (await res.json()) as {
      bundle: CustomerIntelligenceBundle;
      transactions: TransactionRecord[];
    };
    setBundle(json.bundle);
    setTransactions(json.transactions);
    setLocaleState(json.bundle.preferences.preferredLocale);
  }, []);

  const bootstrap = useCallback(async () => {
    try {
      const res = await fetch("/api/demo/state", { cache: "no-store" });
      if (!res.ok) throw new Error("Failed to initialize state");
      const json = (await res.json()) as {
        session: { activeCustomerId: string; activeRole: UserRole };
        customers: CustomerProfile[];
      };
      setCustomers(json.customers);
      setActiveCustomerId(json.session.activeCustomerId);
      setActiveRole(json.session.activeRole);
      try {
        await loadCustomer(json.session.activeCustomerId);
      } catch {
        // Fallback gracefully to first customer if stale cookie pointed to a removed profile
        const fallbackId = json.customers[0]?.id;
        if (fallbackId && fallbackId !== json.session.activeCustomerId) {
          setActiveCustomerId(fallbackId);
          await loadCustomer(fallbackId).catch(() => {});
        }
      }
    } catch {
      // Quietly handle initial boot error without toast spam on auth pages
    } finally {
      setReady(true);
    }
  }, [loadCustomer]);

  useEffect(() => {
    void bootstrap();
  }, [bootstrap]);

  const refreshCustomer = useCallback(
    async (windowDays = 180) => {
      setLoading(true);
      try {
        await loadCustomer(activeCustomerId, windowDays);
      } finally {
        setLoading(false);
      }
    },
    [activeCustomerId, loadCustomer]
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
        await loadCustomer(json.activeCustomerId);
        toast(`Loaded ${json.profile.fullName} — ${json.profile.scenarioTitle}`, "info");
        return json.profile;
      } catch {
        toast("Unable to switch scenario.", "error");
        return null;
      } finally {
        setLoading(false);
      }
    },
    [loadCustomer, toast]
  );

  const setLocale = useCallback(
    async (loc: SupportedLocale) => {
      setLocaleState(loc);
      try {
        await fetch(`/api/customer/${activeCustomerId}/preferences`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ preferredLocale: loc }),
        });
        await loadCustomer(activeCustomerId);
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
    [activeCustomerId, loadCustomer, toast]
  );

  const resetDemo = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/demo/reset", { method: "POST" });
      if (!res.ok) throw new Error("Reset failed");
      await bootstrap();
      toast("Demo environment reset to original seeded data.", "success");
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
      {/* Toast Notifications */}
      <div
        className="fixed bottom-20 right-4 z-50 flex flex-col gap-2 md:bottom-5"
        aria-live="polite"
      >
        {toasts.map((t) => (
          <div
            key={t.id}
            className="flex max-w-sm items-center gap-2.5 rounded-lg border bg-card px-3.5 py-2.5 text-sm shadow-lg"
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
