"use client";

import { useCallback, useEffect, useState } from "react";
import type {
  BankOverviewMetrics,
  CustomerIntelligenceBundle,
  FraudCase,
  JourneyRecord,
  ModelVersionInfo,
  SupportedLocale,
} from "@/types/domain";

export interface BankPayload {
  overview: BankOverviewMetrics;
  bundles: CustomerIntelligenceBundle[];
  journeys: JourneyRecord[];
  fraudCases: FraudCase[];
  modelVersions: ModelVersionInfo[];
  analyticsEvents: {
    id: string;
    event: string;
    locale: SupportedLocale;
    customerId: string;
    timestamp: string;
  }[];
}

export function useBankData() {
  const [data, setData] = useState<BankPayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const reload = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/bank/overview", { cache: "no-store" });
      if (!res.ok) throw new Error("Failed to load bank data");
      const json = (await res.json()) as BankPayload;
      setData(json);
      setError(null);
    } catch {
      setError("Could not load bank intelligence metrics.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void reload();
  }, [reload]);

  return { data, loading, error, reload };
}
