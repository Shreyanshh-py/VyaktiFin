export type IntegrationMode =
  | "LIVE"
  | "SIMULATED"
  | "CONFIGURED"
  | "NOT_CONFIGURED"
  | "UNAVAILABLE";

export interface IntegrationStatus {
  id: string;
  name: string;
  category:
    | "banking_data"
    | "account_aggregator"
    | "kyc"
    | "llm"
    | "speech"
    | "notifications";
  provider: string;
  mode: IntegrationMode;
  description: string;
  notes: string;
}

export interface BankingDataProvider {
  readonly mode: IntegrationMode;
  getHealth(): IntegrationStatus;
}

export interface AccountAggregatorProvider {
  readonly mode: IntegrationMode;
  createConsentHandle(customerId: string): Promise<{ handleId: string; status: "SIMULATED" | "NOT_CONFIGURED" }>;
  getHealth(): IntegrationStatus;
}

export interface KYCProvider {
  readonly mode: IntegrationMode;
  verifySyntheticIdentity(params: { panMasked: string; aadhaarMasked: string }): Promise<{
    verified: boolean;
    mode: "SIMULATED";
    referenceId: string;
  }>;
  getHealth(): IntegrationStatus;
}

export interface SpeechProvider {
  readonly mode: IntegrationMode;
  getHealth(): IntegrationStatus;
}

export interface NotificationProvider {
  readonly mode: IntegrationMode;
  getHealth(): IntegrationStatus;
}

function getLlmStatus(): IntegrationStatus {
  const provider = (process.env.VYAKTIFIN_LLM_PROVIDER ?? "fallback").toLowerCase();
  const hasKey =
    (provider === "openai" && Boolean(process.env.OPENAI_API_KEY)) ||
    (provider === "anthropic" && Boolean(process.env.ANTHROPIC_API_KEY)) ||
    (provider === "gemini" && Boolean(process.env.GEMINI_API_KEY));

  return {
    id: "llm_adapter",
    name: "Conversational LLM Adapter",
    category: "llm",
    provider: hasKey ? `${provider.toUpperCase()}ProviderAdapter` : "DeterministicFallbackEngine",
    mode: hasKey ? "CONFIGURED" : "SIMULATED",
    description: hasKey
      ? `Server-side ${provider} adapter configured with deterministic fallback.`
      : "Grounded EN/HI/GU intent engine active. No external LLM API key configured.",
    notes: "Answers remain strictly scoped to customer context and allowlisted tools.",
  };
}

export function getIntegrationRegistry(): IntegrationStatus[] {
  const hasSupabase = Boolean(
    process.env.NEXT_PUBLIC_SUPABASE_URL && process.env.SUPABASE_SERVICE_ROLE_KEY
  );
  const hasSttKey = Boolean(process.env.VYAKTIFIN_STT_API_KEY);
  const hasAaKey = Boolean(process.env.VYAKTIFIN_AA_CLIENT_ID);

  return [
    {
      id: "banking_core",
      name: "Core Banking Data Provider",
      category: "banking_data",
      provider: hasSupabase ? "SupabaseSyntheticLedger" : "OfflineDemoLedger",
      mode: "SIMULATED",
      description: hasSupabase
        ? "Persists synthetic accounts, transactions, and snapshots in PostgreSQL."
        : "Supabase credentials missing; running local offline fallback.",
      notes: "No live CBS or real bank account access.",
    },
    {
      id: "account_aggregator",
      name: "Account Aggregator (AA / Sahamati)",
      category: "account_aggregator",
      provider: "AAContractAdapter",
      mode: hasAaKey ? "CONFIGURED" : "NOT_CONFIGURED",
      description: "Consent-artefact contract ready for future FIP/FIU integration.",
      notes: "No live AA gateway connected in this environment.",
    },
    {
      id: "kyc_provider",
      name: "Identity & e-KYC Provider",
      category: "kyc",
      provider: "SimulatedKYCAdapter",
      mode: "SIMULATED",
      description: "Format-checks synthetic identifiers and stores only SHA-256 hashes + masked strings.",
      notes: "Not connected to UIDAI, NSDL, or regulated DigiLocker/CKYC services.",
    },
    getLlmStatus(),
    {
      id: "speech_stt",
      name: "Server Speech-to-Text (STT)",
      category: "speech",
      provider: hasSttKey ? "ServerSTTAdapter" : "ClientWebSpeechOnly",
      mode: hasSttKey ? "CONFIGURED" : "NOT_CONFIGURED",
      description: "Browser Web Speech API runs client-side in Chromium browsers; server STT fallback awaits API key.",
      notes: "Brave disables browser Web Speech backend by default.",
    },
    {
      id: "notifications",
      name: "Customer Notification Gateway",
      category: "notifications",
      provider: "InAppPostgresNotifier",
      mode: "SIMULATED",
      description: "Persists in-app notifications in PostgreSQL (`public.notifications`).",
      notes: "SMS, WhatsApp, and SMTP email delivery are not connected.",
    },
  ];
}
