import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import crypto from "node:crypto";
import type {
  AssistantConversation,
  AuditEventCategory,
  AuditLogEntry,
  BankAccount,
  BankOverviewMetrics,
  ConsentHistoryEntry,
  ConsentPurpose,
  ConsentStatus,
  CustomerIntelligenceBundle,
  CustomerPreferences,
  CustomerProfile,
  DemoScenarioId,
  DemoStoreState,
  FraudAlert,
  FraudCase,
  JourneyRecord,
  JourneyType,
  ModelVersionInfo,
  RecommendationStatus,
  ReviewStatus,
  SupportedLocale,
  SupportRequest,
  TransactionRecord,
  UserRole,
} from "@/types/domain";
import { createInitialDemoState } from "@/data/seed-data";
import { generateId } from "@/lib/utils";
import { computeFinancialFeatures } from "@/services/intelligence/transaction-intelligence";
import { segmentCustomer } from "@/services/intelligence/customer-segmentation";
import { assessFinancialStress } from "@/services/intelligence/financial-stress-engine";
import { generateRecommendations } from "@/services/intelligence/recommendation-engine";
import { detectFraudAnomalies } from "@/services/intelligence/fraud-detection-engine";
import { canRunFraudAnalysis } from "@/services/intelligence/consent-and-suppression-engine";
import type { IVyaktiFinRepository } from "./repository-interface";

const STORE_PATH =
  process.env.VYAKTIFIN_DEMO_STORE_PATH ||
  path.join(os.tmpdir(), "vyaktifin-demo-store-v1.json");

let memoryStore: DemoStoreState | null = null;

function loadStore(): DemoStoreState {
  if (memoryStore) return memoryStore;
  try {
    if (fs.existsSync(STORE_PATH)) {
      const raw = fs.readFileSync(STORE_PATH, "utf-8");
      const parsed = JSON.parse(raw) as DemoStoreState;
      if (parsed && parsed.version === "1.4.0" && Array.isArray(parsed.profiles)) {
        memoryStore = parsed;
        return memoryStore;
      }
    }
  } catch {
    // Recover cleanly with fresh seeded state
  }
  memoryStore = createInitialDemoState();
  saveStore(memoryStore);
  return memoryStore;
}

function saveStore(state: DemoStoreState): void {
  memoryStore = state;
  try {
    fs.writeFileSync(STORE_PATH, JSON.stringify(state), "utf-8");
  } catch {
    // Read-only filesystem (e.g. certain serverless sandboxes) gracefully keeps memoryStore
  }
}

function appendAudit(
  state: DemoStoreState,
  entry: Omit<AuditLogEntry, "id" | "timestamp">
): void {
  state.auditLogs.unshift({
    id: generateId("aud"),
    timestamp: new Date().toISOString(),
    ...entry,
  });
  // Cap demo log size
  if (state.auditLogs.length > 250) {
    state.auditLogs = state.auditLogs.slice(0, 250);
  }
}

/**
 * Authorization boundary helper ensuring customer requests cannot read or mutate
 * another customer's private data when scoped to a customer session.
 */
export function assertCustomerAccess(
  requesterRole: UserRole,
  requesterCustomerId: string,
  targetCustomerId: string
): void {
  if (requesterRole === "bank_admin") return;
  if (requesterCustomerId !== targetCustomerId) {
    throw new Error("FORBIDDEN_CROSS_CUSTOMER_ACCESS");
  }
}

export class DemoRepository implements IVyaktiFinRepository {
  async getActiveSession() {
    const state = loadStore();
    return {
      activeCustomerId: state.activeCustomerId,
      activeRole: state.activeRole,
    };
  }

  async switchSession(params: {
    customerId?: string;
    scenarioId?: DemoScenarioId;
    role?: UserRole;
  }) {
    const state = loadStore();
    let targetProfile = state.profiles.find((p) => p.id === state.activeCustomerId) ?? state.profiles[0]!;

    if (params.scenarioId) {
      const byScenario = state.profiles.find((p) => p.scenarioId === params.scenarioId);
      if (byScenario) {
        targetProfile = byScenario;
        state.activeCustomerId = byScenario.id;
      }
    } else if (params.customerId) {
      const byId = state.profiles.find((p) => p.id === params.customerId);
      if (!byId) throw new Error("CUSTOMER_NOT_FOUND");
      targetProfile = byId;
      state.activeCustomerId = byId.id;
    }

    if (params.role) {
      state.activeRole = params.role;
    }

    appendAudit(state, {
      category: "system",
      customerId: targetProfile.id,
      actor: state.activeRole === "bank_admin" ? "Bank Administrator (Demo)" : targetProfile.fullName,
      action: "demo_session_switched",
      description: `Switched demo context to ${targetProfile.fullName} (${targetProfile.scenarioTitle}) as ${state.activeRole}.`,
      outcome: "info",
    });

    saveStore(state);
    return {
      activeCustomerId: state.activeCustomerId,
      activeRole: state.activeRole,
      profile: targetProfile,
    };
  }

  async listCustomers(): Promise<CustomerProfile[]> {
    return loadStore().profiles;
  }

  async getCustomerTransactions(customerId: string, windowDays = 180): Promise<TransactionRecord[]> {
    const state = loadStore();
    const txns = state.transactions
      .filter((t) => t.customerId === customerId)
      .sort((a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime());

    if (windowDays >= 180 || txns.length === 0) return txns;
    const anchor = new Date(txns[0]!.timestamp).getTime();
    const cutoff = anchor - windowDays * 24 * 60 * 60 * 1000;
    return txns.filter((t) => new Date(t.timestamp).getTime() >= cutoff);
  }

  private computeBundleFromState(
    state: DemoStoreState,
    customerId: string,
    windowDays = 180
  ): CustomerIntelligenceBundle {
    const profile = state.profiles.find((p) => p.id === customerId);
    if (!profile) throw new Error(`CUSTOMER_NOT_FOUND:${customerId}`);
    const account = state.accounts.find((a) => a.customerId === customerId);
    if (!account) throw new Error(`ACCOUNT_NOT_FOUND:${customerId}`);
    const preferences = state.preferences.find((p) => p.customerId === customerId)!;
    const consents = state.consents.filter((c) => c.customerId === customerId);
    const txns = state.transactions.filter((t) => t.customerId === customerId);

    const features = computeFinancialFeatures({
      customerId,
      currentBalance: account.balance,
      transactions: txns,
      monthlyEmiFallback: profile.monthlyEmiCommitment,
      windowDays,
    });

    const segments = segmentCustomer(profile, features);

    const stressOverride = state.stressReviewOverrides[customerId];
    const stressAlert = assessFinancialStress({
      features,
      reviewStatus: stressOverride?.status ?? "new",
      reviewerNotes: stressOverride?.notes,
    });

    const recResult = generateRecommendations({
      profile,
      preferences,
      features,
      segments,
      consents,
      stressAlert,
      catalog: state.productCatalog,
      overrides: state.recommendationOverrides,
    });

    // Fraud anomaly detection respects fraud_analysis consent
    const detectedAlerts: FraudAlert[] = canRunFraudAnalysis(consents)
      ? detectFraudAnomalies(txns)
      : [];

    // Merge stored status updates (recognised / under_investigation / closed)
    const fraudAlerts: FraudAlert[] = detectedAlerts.map((fresh) => {
      const stored = state.fraudAlerts.find((fa) => fa.id === fresh.id);
      if (!stored) return fresh;
      return {
        ...fresh,
        status: stored.status,
        updatedAt: stored.updatedAt,
      };
    });

    const fraudCases = state.fraudCases.filter((fc) => fc.customerId === customerId);
    const journeys = state.journeys.filter((j) => j.customerId === customerId);
    const supportRequests = state.supportRequests.filter((sr) => sr.customerId === customerId);

    return {
      profile,
      account,
      preferences,
      features,
      segments,
      consents,
      recommendations: recResult.active,
      suppressedRecommendations: recResult.suppressed,
      stressAlert,
      fraudAlerts,
      fraudCases,
      journeys,
      supportRequests,
    };
  }

  async getCustomerBundle(customerId: string, windowDays = 180): Promise<CustomerIntelligenceBundle> {
    const state = loadStore();
    return this.computeBundleFromState(state, customerId, windowDays);
  }

  async getAllCustomerBundles(windowDays = 180): Promise<CustomerIntelligenceBundle[]> {
    const state = loadStore();
    return state.profiles.map((p) => this.computeBundleFromState(state, p.id, windowDays));
  }

  async updateConsent(params: {
    customerId: string;
    purpose: ConsentPurpose;
    status: ConsentStatus;
    notes?: string;
    actor?: string;
  }): Promise<void> {
    const state = loadStore();
    const consent = state.consents.find(
      (c) => c.customerId === params.customerId && c.purpose === params.purpose
    );
    if (!consent) throw new Error("CONSENT_NOT_FOUND");
    const now = new Date().toISOString();
    consent.status = params.status;
    if (params.status === "granted") {
      consent.grantedAt = now;
    } else {
      consent.withdrawnAt = now;
    }
    consent.updatedAt = now;

    const profile = state.profiles.find((p) => p.id === params.customerId);
    const actor = params.actor ?? profile?.fullName ?? params.customerId;

    state.consentHistory.unshift({
      id: generateId("ch"),
      customerId: params.customerId,
      purpose: params.purpose,
      action: params.status,
      actor,
      notes:
        params.notes ??
        (params.status === "withdrawn"
          ? `Customer withdrew consent for ${consent.title}. Downstream processing paused.`
          : `Customer granted consent for ${consent.title}.`),
      timestamp: now,
    });

    appendAudit(state, {
      category: "consent",
      customerId: params.customerId,
      actor,
      action: params.status === "granted" ? "consent_granted" : "consent_withdrawn",
      description: `${consent.title} set to ${params.status.toUpperCase()}.`,
      outcome: params.status === "withdrawn" ? "suppressed" : "success",
      metadata: { purpose: params.purpose },
    });

    saveStore(state);
  }

  async getConsentHistory(customerId: string): Promise<ConsentHistoryEntry[]> {
    return loadStore().consentHistory.filter((h) => h.customerId === customerId);
  }

  async getDataSharingHistory(customerId: string) {
    return loadStore().dataSharingHistory.filter((d) => d.customerId === customerId);
  }

  async createPrivacyRequest(params: {
    customerId: string;
    requestType: "data_access_requested" | "correction_requested" | "deletion_requested";
    details: string;
  }): Promise<ConsentHistoryEntry> {
    const state = loadStore();
    const profile = state.profiles.find((p) => p.id === params.customerId);
    const now = new Date().toISOString();
    const entry: ConsentHistoryEntry = {
      id: generateId("pr"),
      customerId: params.customerId,
      purpose: "transaction_analysis",
      action: params.requestType,
      actor: profile?.fullName ?? params.customerId,
      notes: params.details,
      timestamp: now,
    };
    state.consentHistory.unshift(entry);

    appendAudit(state, {
      category: "privacy_request",
      customerId: params.customerId,
      actor: profile?.fullName ?? params.customerId,
      action: params.requestType,
      description: `Submitted simulated DPDP privacy request: ${params.details.slice(0, 120)}`,
      outcome: "success",
    });

    saveStore(state);
    return entry;
  }

  async updateRecommendationStatus(params: {
    customerId: string;
    recommendationId: string;
    status: RecommendationStatus;
  }): Promise<void> {
    const state = loadStore();
    const now = new Date().toISOString();
    state.recommendationOverrides[params.recommendationId] = {
      status: params.status,
      updatedAt: now,
    };
    const profile = state.profiles.find((p) => p.id === params.customerId);
    appendAudit(state, {
      category: "recommendation",
      customerId: params.customerId,
      actor: profile?.fullName ?? params.customerId,
      action: `recommendation_${params.status}`,
      description: `Customer updated recommendation ${params.recommendationId} to ${params.status}.`,
      outcome: "success",
    });
    saveStore(state);
  }

  async updateStressReview(params: {
    customerId: string;
    status: ReviewStatus;
    notes?: string;
    actor?: string;
  }): Promise<void> {
    const state = loadStore();
    const now = new Date().toISOString();
    state.stressReviewOverrides[params.customerId] = {
      status: params.status,
      notes: params.notes,
      updatedAt: now,
    };
    appendAudit(state, {
      category: "stress",
      customerId: params.customerId,
      actor: params.actor ?? "Bank Wellness Specialist (Demo)",
      action: `stress_review_${params.status}`,
      description: `Updated wellness review status to ${params.status.replace("_", " ")}. ${params.notes ?? ""}`.trim(),
      outcome: "success",
    });
    saveStore(state);
  }

  async triggerSuspiciousTransaction(customerId: string): Promise<TransactionRecord> {
    const state = loadStore();
    const account = state.accounts.find((a) => a.customerId === customerId);
    const profile = state.profiles.find((p) => p.id === customerId);
    if (!account || !profile) throw new Error("CUSTOMER_NOT_FOUND");

    const now = "2026-12-28T02:42:00+05:30";
    const txn: TransactionRecord = {
      id: generateId("txn_sim_fraud"),
      customerId,
      accountId: account.id,
      amount: 46800,
      type: "debit",
      category: "shopping",
      merchant: "Apex Crypto & Electronics Hub (Demo Alert)",
      description: "Simulated late-night unfamiliar online transaction",
      timestamp: now,
      isRecurring: false,
      isNewMerchant: true,
      deviceTag: "new_device",
      locationCity: "Remote / Unrecognised IP",
      flaggedForReview: true,
      createdAt: new Date().toISOString(),
    };
    state.transactions.push(txn);

    appendAudit(state, {
      category: "fraud",
      customerId,
      actor: "Demo Scenario Trigger",
      action: "anomaly_simulated",
      description: `Simulated suspicious ₹46,800 late-night debit for ${profile.fullName}.`,
      outcome: "flagged",
      metadata: { transactionId: txn.id },
    });

    saveStore(state);
    return txn;
  }

  async respondToFraudAlert(params: {
    customerId: string;
    alertId: string;
    action: "recognised" | "not_recognised" | "contact_support";
    feedback?: string;
  }): Promise<{ fraudCase?: FraudCase; supportRequest?: SupportRequest }> {
    const state = loadStore();
    const bundle = this.computeBundleFromState(state, params.customerId);
    const alert = bundle.fraudAlerts.find((a) => a.id === params.alertId);
    if (!alert) throw new Error("FRAUD_ALERT_NOT_FOUND");

    const now = new Date().toISOString();
    let stored = state.fraudAlerts.find((fa) => fa.id === alert.id);
    if (!stored) {
      stored = { ...alert };
      state.fraudAlerts.push(stored);
    }

    let fraudCase: FraudCase | undefined;
    let supportRequest: SupportRequest | undefined;

    if (params.action === "recognised") {
      stored.status = "recognised";
      stored.updatedAt = now;
      appendAudit(state, {
        category: "fraud",
        customerId: params.customerId,
        actor: bundle.profile.fullName,
        action: "customer_recognised_txn",
        description: `Customer confirmed ₹${alert.amount.toLocaleString("en-IN")} payment at ${alert.merchant}.`,
        outcome: "success",
      });
    } else if (params.action === "not_recognised") {
      stored.status = "under_investigation";
      stored.updatedAt = now;
      const existingCase = state.fraudCases.find((fc) => fc.alertId === alert.id);
      if (existingCase) {
        existingCase.status = "open";
        existingCase.customerFeedback = params.feedback ?? "Customer does not recognise this payment.";
        existingCase.updatedAt = now;
        fraudCase = existingCase;
      } else {
        fraudCase = {
          id: generateId("fc"),
          alertId: alert.id,
          customerId: params.customerId,
          status: "open",
          customerFeedback: params.feedback ?? "Customer reported transaction as unrecognised.",
          analystNotes: "Awaiting manual analyst review. No account frozen autonomously.",
          createdAt: now,
          updatedAt: now,
        };
        state.fraudCases.unshift(fraudCase);
      }
      appendAudit(state, {
        category: "fraud",
        customerId: params.customerId,
        actor: bundle.profile.fullName,
        action: "fraud_case_created",
        description: `Unrecognised payment reported for ${alert.merchant} (₹${alert.amount.toLocaleString("en-IN")}). Created simulated case ${fraudCase.id}.`,
        outcome: "flagged",
      });
    } else {
      supportRequest = {
        id: generateId("sr"),
        customerId: params.customerId,
        topic: "fraud",
        subject: `Security support: ${alert.merchant}`,
        message: params.feedback ?? `Customer requested support regarding transaction alert ${alert.id} (₹${alert.amount}).`,
        status: "open",
        createdAt: now,
      };
      state.supportRequests.unshift(supportRequest);
      appendAudit(state, {
        category: "fraud",
        customerId: params.customerId,
        actor: bundle.profile.fullName,
        action: "fraud_support_requested",
        description: `Opened security support request regarding ${alert.merchant}.`,
        outcome: "info",
      });
    }

    saveStore(state);
    return { fraudCase, supportRequest };
  }

  async updateFraudCase(params: {
    caseId: string;
    status: FraudCase["status"];
    analystNotes?: string;
    actor?: string;
  }): Promise<FraudCase> {
    const state = loadStore();
    const fc = state.fraudCases.find((c) => c.id === params.caseId);
    if (!fc) throw new Error("FRAUD_CASE_NOT_FOUND");
    const now = new Date().toISOString();
    fc.status = params.status;
    if (params.analystNotes !== undefined) fc.analystNotes = params.analystNotes;
    fc.updatedAt = now;

    const alert = state.fraudAlerts.find((a) => a.id === fc.alertId);
    if (alert) {
      if (params.status === "closed_recognised") alert.status = "recognised";
      else if (params.status === "closed_fraud_confirmed") alert.status = "closed";
      else alert.status = "under_investigation";
      alert.updatedAt = now;
    }

    appendAudit(state, {
      category: "fraud",
      customerId: fc.customerId,
      actor: params.actor ?? "Bank Fraud Analyst (Demo)",
      action: `fraud_case_${params.status}`,
      description: `Analyst updated fraud case ${fc.id} to ${params.status}.`,
      outcome: params.status === "escalated" ? "flagged" : "success",
    });

    saveStore(state);
    return fc;
  }

  async getConversation(customerId: string, locale: SupportedLocale): Promise<AssistantConversation> {
    const state = loadStore();
    let conv = state.conversations.find((c) => c.customerId === customerId);
    if (!conv) {
      conv = {
        id: generateId("conv"),
        customerId,
        locale,
        messages: [],
        updatedAt: new Date().toISOString(),
      };
      state.conversations.push(conv);
      saveStore(state);
    }
    return conv;
  }

  async appendAssistantExchange(params: {
    customerId: string;
    locale: SupportedLocale;
    userMessage: string;
    assistantMessage: string;
    providerUsed: "deterministic_fallback" | "openai" | "anthropic" | "gemini";
    suggestedLinks?: { label: string; href: string }[];
  }): Promise<AssistantConversation> {
    const state = loadStore();
    let conv = state.conversations.find((c) => c.customerId === params.customerId);
    const now = new Date().toISOString();
    if (!conv) {
      conv = {
        id: generateId("conv"),
        customerId: params.customerId,
        locale: params.locale,
        messages: [],
        updatedAt: now,
      };
      state.conversations.push(conv);
    }

    conv.locale = params.locale;
    conv.messages.push({
      id: generateId("msg"),
      conversationId: conv.id,
      role: "user",
      content: params.userMessage,
      locale: params.locale,
      providerUsed: params.providerUsed,
      timestamp: now,
    });
    conv.messages.push({
      id: generateId("msg"),
      conversationId: conv.id,
      role: "assistant",
      content: params.assistantMessage,
      locale: params.locale,
      providerUsed: params.providerUsed,
      suggestedLinks: params.suggestedLinks,
      timestamp: new Date(Date.now() + 100).toISOString(),
    });
    conv.updatedAt = now;

    state.analyticsEvents.push({
      id: generateId("ae"),
      event: "assistant_message",
      locale: params.locale,
      customerId: params.customerId,
      timestamp: now,
    });

    appendAudit(state, {
      category: "assistant",
      customerId: params.customerId,
      actor: "VyaktiFin Assistant",
      action: "assistant_reply",
      description: `Answered grounded customer query in locale "${params.locale}" via ${params.providerUsed}.`,
      outcome: "info",
    });

    saveStore(state);
    return conv;
  }

  async resetConversation(customerId: string): Promise<void> {
    const state = loadStore();
    state.conversations = state.conversations.filter((c) => c.customerId !== customerId);
    saveStore(state);
  }

  async upsertJourney(params: {
    customerId: string;
    type: JourneyType;
    currentStep: number;
    totalSteps: number;
    status: JourneyRecord["status"];
    locale: SupportedLocale;
    data: Record<string, string | boolean | number>;
  }): Promise<JourneyRecord> {
    const state = loadStore();
    const now = new Date().toISOString();
    let journey = state.journeys.find(
      (j) => j.customerId === params.customerId && j.type === params.type
    );
    if (!journey) {
      journey = {
        id: generateId("jrn"),
        customerId: params.customerId,
        type: params.type,
        currentStep: params.currentStep,
        totalSteps: params.totalSteps,
        status: params.status,
        locale: params.locale,
        data: params.data,
        startedAt: now,
        updatedAt: now,
      };
      state.journeys.push(journey);
    } else {
      journey.currentStep = params.currentStep;
      journey.totalSteps = params.totalSteps;
      journey.status = params.status;
      journey.locale = params.locale;
      journey.data = { ...journey.data, ...params.data };
      journey.updatedAt = now;
    }

    appendAudit(state, {
      category: "journey" as AuditEventCategory,
      customerId: params.customerId,
      actor: state.profiles.find((p) => p.id === params.customerId)?.fullName ?? params.customerId,
      action: `journey_${params.type}_${params.status}`,
      description: `Progressed ${params.type} journey to step ${params.currentStep}/${params.totalSteps} (${params.status}).`,
      outcome: "success",
    });

    state.analyticsEvents.push({
      id: generateId("ae"),
      event: `journey_${params.status}`,
      locale: params.locale,
      customerId: params.customerId,
      timestamp: now,
    });

    saveStore(state);
    return journey;
  }

  async updatePreferences(params: {
    customerId: string;
    updates: Partial<Omit<CustomerPreferences, "id" | "customerId" | "updatedAt">>;
  }): Promise<CustomerPreferences> {
    const state = loadStore();
    const pref = state.preferences.find((p) => p.customerId === params.customerId);
    if (!pref) throw new Error("PREFERENCES_NOT_FOUND");
    Object.assign(pref, params.updates, { updatedAt: new Date().toISOString() });

    if (params.updates.preferredLocale) {
      const profile = state.profiles.find((p) => p.id === params.customerId);
      if (profile) profile.preferredLocale = params.updates.preferredLocale;
      state.analyticsEvents.push({
        id: generateId("ae"),
        event: "locale_selected",
        locale: params.updates.preferredLocale,
        customerId: params.customerId,
        timestamp: new Date().toISOString(),
      });
    }

    saveStore(state);
    return pref;
  }

  async addGoal(params: {
    customerId: string;
    title: string;
    targetAmount: number;
    currentAmount: number;
    targetDate: string;
    category: "emergency" | "long_term" | "education" | "business" | "home" | "family";
  }): Promise<CustomerProfile> {
    const state = loadStore();
    const profile = state.profiles.find((p) => p.id === params.customerId);
    if (!profile) throw new Error("CUSTOMER_NOT_FOUND");
    profile.goals.push({
      id: generateId("goal"),
      title: params.title,
      targetAmount: params.targetAmount,
      currentAmount: params.currentAmount,
      targetDate: params.targetDate,
      category: params.category,
    });
    profile.updatedAt = new Date().toISOString();
    appendAudit(state, {
      category: "system",
      customerId: params.customerId,
      actor: profile.fullName,
      action: "goal_created",
      description: `Added savings goal "${params.title}" (target ₹${params.targetAmount.toLocaleString("en-IN")}).`,
      outcome: "success",
    });
    saveStore(state);
    return profile;
  }

  async deleteGoal(params: { customerId: string; goalId: string }): Promise<CustomerProfile> {
    const state = loadStore();
    const profile = state.profiles.find((p) => p.id === params.customerId);
    if (!profile) throw new Error("CUSTOMER_NOT_FOUND");
    profile.goals = profile.goals.filter((g) => g.id !== params.goalId);
    profile.updatedAt = new Date().toISOString();
    saveStore(state);
    return profile;
  }

  private hashPassword(password: string): string {
    const salt = crypto.randomBytes(16).toString("hex");
    const derived = crypto.scryptSync(password, salt, 32).toString("hex");
    return `${salt}:${derived}`;
  }

  private verifyPassword(password: string, stored: string): boolean {
    const [salt, key] = stored.split(":");
    if (!salt || !key) return false;
    const derived = crypto.scryptSync(password, salt, 32);
    const keyBuf = Buffer.from(key, "hex");
    if (derived.length !== keyBuf.length) return false;
    return crypto.timingSafeEqual(derived, keyBuf);
  }

  async createCustomerAccount(params: {
    fullName: string;
    email: string;
    password: string;
    city: string;
    tier: "Tier 1" | "Tier 2" | "Tier 3";
    accountType: "savings" | "current";
    occupation: string;
    locale: SupportedLocale;
    goalTitle: string;
    initialDeposit: number;
    consentsGranted: ConsentPurpose[];
    kycSimulated: boolean;
    forcedId?: string;
    forcedUserId?: string;
    maskedAccount?: string;
  }): Promise<CustomerProfile> {
    const state = loadStore();
    const emailKey = params.email.trim().toLowerCase();
    if (!state.customerCredentials) state.customerCredentials = {};
    if (state.customerCredentials[emailKey] && !params.forcedId) {
      throw new Error("EMAIL_ALREADY_EXISTS");
    }

    const now = new Date().toISOString();
    const customerId = params.forcedId ?? generateId("cust");
    const accountId = generateId("acc");
    const last4 = String(Math.floor(1000 + Math.random() * 8999));
    const maskedNum = params.maskedAccount ?? `XXXX XXXX ${last4}`;
    const initials = params.fullName
      .trim()
      .split(/\s+/)
      .map((p) => p[0] ?? "")
      .join("")
      .slice(0, 2)
      .toUpperCase();

    const profile: CustomerProfile = {
      id: customerId,
      userId: params.forcedUserId ?? generateId("usr"),
      fullName: params.fullName.trim(),
      displayFirstName: params.fullName.trim().split(/\s+/)[0] ?? params.fullName.trim(),
      age: 28,
      occupation: params.occupation.trim() || "New Account Holder",
      employmentType: params.accountType === "current" ? "small_business" : "salaried",
      city: params.city.trim() || "Mumbai",
      tier: params.tier,
      preferredLocale: params.locale,
      scenarioId: "healthy_savings",
      scenarioTitle: "Active Personal Account",
      scenarioSummary: "Verified personal banking account connected to VyaktiFin intelligence.",
      accountNumberMasked: maskedNum,
      memberSince: now.slice(0, 10),
      monthlyEmiCommitment: 0,
      upcomingEmiDate: "",
      avatarInitials: initials || "VF",
      personaBadge: "Account Holder",
      goals: [
        {
          id: generateId("goal"),
          title: params.goalTitle || "Emergency Savings Buffer",
          targetAmount: Math.max(50000, params.initialDeposit * 5),
          currentAmount: params.initialDeposit,
          targetDate: "2028-03-31",
          category: "emergency",
        },
      ],
      createdAt: now,
      updatedAt: now,
    };

    const account: BankAccount = {
      id: accountId,
      customerId,
      accountType: params.accountType,
      accountNumberMasked: maskedNum,
      balance: params.initialDeposit,
      currency: "INR",
      updatedAt: now,
    };

    const preferences: CustomerPreferences = {
      id: generateId("pref"),
      customerId,
      preferredLocale: params.locale,
      riskComfort: "conservative",
      interestedCategories: ["savings_account", "recurring_deposit"],
      excludedCategories: [],
      communicationFrequency: "monthly",
      maxActiveRecommendations: 3,
      darkMode: true,
      updatedAt: now,
    };

    const allPurposes: { purpose: ConsentPurpose; title: string; desc: string; cats: string[] }[] = [
      { purpose: "transaction_analysis", title: "Transaction Analysis", desc: "Analyse transactions for spending patterns.", cats: ["Amounts", "Categories"] },
      { purpose: "personalised_recommendations", title: "Personalised Recommendations", desc: "Match illustrative products to goals.", cats: ["Derived features", "Goals"] },
      { purpose: "financial_wellness", title: "Financial Wellness Insights", desc: "Supportive early cash-flow alerts.", cats: ["Expense trend", "Savings rate"] },
      { purpose: "assistant_context", title: "Conversational Assistant Context", desc: "Ground assistant replies in account summary.", cats: ["Balance summary", "EMIs"] },
      { purpose: "fraud_analysis", title: "Fraud & Security Analysis", desc: "Detect unusual transaction anomalies.", cats: ["Amounts", "Merchant novelty"] },
      { purpose: "communication_preferences", title: "Optional Communication Preferences", desc: "Monthly updates in chosen language.", cats: ["Language", "Frequency"] },
    ];

    state.profiles.push(profile);
    state.accounts.push(account);
    state.preferences.push(preferences);
    state.transactions.push({
      id: generateId("txn_open"),
      customerId,
      accountId,
      amount: Math.max(1000, params.initialDeposit),
      type: "credit",
      category: "transfers",
      merchant: "Opening Balance (Simulated)",
      description: "Initial simulated deposit on account opening",
      timestamp: now,
      isRecurring: false,
      createdAt: now,
    });
    for (const p of allPurposes) {
      const granted = params.consentsGranted.includes(p.purpose);
      state.consents.push({
        id: `cons_${customerId}_${p.purpose}`,
        customerId,
        purpose: p.purpose,
        title: p.title,
        description: p.desc,
        dataCategories: p.cats,
        status: granted ? "granted" : "withdrawn",
        grantedAt: granted ? now : null,
        withdrawnAt: granted ? null : now,
        updatedAt: now,
      });
    }
    state.journeys.push({
      id: generateId("jrn"),
      customerId,
      type: "onboarding",
      currentStep: 6,
      totalSteps: 6,
      status: "completed",
      locale: params.locale,
      data: { kycSimulated: params.kycSimulated, accountType: params.accountType },
      startedAt: now,
      updatedAt: now,
    });
    state.customerCredentials[emailKey] = {
      email: emailKey,
      passwordHash: this.hashPassword(params.password),
      customerId,
    };
    state.activeCustomerId = customerId;
    state.activeRole = "customer";

    appendAudit(state, {
      category: "journey",
      customerId,
      actor: profile.fullName,
      action: "account_opened_simulated",
      description: `Completed guided ${params.locale.toUpperCase()} account opening (simulated PAN/Aadhaar check; no raw IDs stored).`,
      outcome: "success",
    });

    saveStore(state);
    return profile;
  }

  async verifyCustomerLogin(email: string, password: string): Promise<CustomerProfile | null> {
    const state = loadStore();
    const emailKey = email.trim().toLowerCase();
    const cred = state.customerCredentials?.[emailKey];
    if (!cred) return null;
    if (!this.verifyPassword(password, cred.passwordHash)) return null;
    const profile = state.profiles.find((p) => p.id === cred.customerId);
    if (!profile) return null;
    state.activeCustomerId = profile.id;
    state.activeRole = "customer";
    saveStore(state);
    return profile;
  }

  async createSupportRequest(params: {
    customerId: string;
    topic: SupportRequest["topic"];
    subject: string;
    message: string;
  }): Promise<SupportRequest> {
    const state = loadStore();
    const req: SupportRequest = {
      id: generateId("sr"),
      customerId: params.customerId,
      topic: params.topic,
      subject: params.subject,
      message: params.message,
      status: "open",
      createdAt: new Date().toISOString(),
    };
    state.supportRequests.unshift(req);
    appendAudit(state, {
      category: "system",
      customerId: params.customerId,
      actor: state.profiles.find((p) => p.id === params.customerId)?.fullName ?? params.customerId,
      action: "support_request_created",
      description: `Support request (${params.topic}): ${params.subject}`,
      outcome: "info",
    });
    saveStore(state);
    return req;
  }

  async getBankOverview(): Promise<BankOverviewMetrics> {
    const state = loadStore();
    const bundles = state.profiles.map((p) => this.computeBundleFromState(state, p.id));

    const allActiveRecs = bundles.flatMap((b) => b.recommendations);
    const allSuppressedRecs = bundles.flatMap((b) => b.suppressedRecommendations);
    const allFraudAlerts = bundles.flatMap((b) => b.fraudAlerts);

    const segmentCounts = new Map<string, number>();
    for (const b of bundles) {
      for (const s of b.segments) {
        segmentCounts.set(s.label, (segmentCounts.get(s.label) ?? 0) + 1);
      }
    }

    const langCounts = new Map<string, number>();
    for (const p of state.profiles) {
      const label = p.preferredLocale === "hi" ? "Hindi" : p.preferredLocale === "gu" ? "Gujarati" : "English";
      langCounts.set(label, (langCounts.get(label) ?? 0) + 1);
    }

    const onboardingJourneys = state.journeys.filter((j) => j.type === "onboarding");
    const kycJourneys = state.journeys.filter((j) => j.type === "kyc");
    const stressAlertsElevated = bundles.filter((b) => b.stressAlert.level === "elevated").length;
    const stressAlertsWatch = bundles.filter((b) => b.stressAlert.level === "watch").length;
    const reviewedStress = bundles.filter(
      (b) => b.stressAlert.level !== "normal" && b.stressAlert.reviewStatus !== "new"
    ).length;
    const nonNormalStress = Math.max(1, stressAlertsElevated + stressAlertsWatch);

    const recommendationsAccepted = allActiveRecs.filter(
      (r) => r.status === "explored" || r.status === "saved"
    ).length;
    const recommendationsDismissed = allActiveRecs.filter((r) => r.status === "dismissed").length;

    return {
      totalCustomers: state.profiles.length,
      activeCustomerProfiles: state.profiles.length,
      recommendationsGenerated: allActiveRecs.length + allSuppressedRecs.length,
      recommendationsActive: allActiveRecs.filter((r) => r.status === "active").length,
      recommendationsAccepted,
      recommendationsDismissed,
      recommendationsSuppressed: allSuppressedRecs.length,
      stressAlertsElevated,
      stressAlertsWatch,
      suspiciousTransactions: allFraudAlerts.length,
      openFraudCases: state.fraudCases.filter(
        (fc) => !fc.status.startsWith("closed")
      ).length,
      onboardingCompletionRate:
        onboardingJourneys.length > 0
          ? Math.round(
              (onboardingJourneys.filter((j) => j.status === "completed").length /
                onboardingJourneys.length) *
                100
            )
          : 0,
      kycCompletionRate:
        kycJourneys.length > 0
          ? Math.round(
              (kycJourneys.filter((j) => j.status === "completed").length /
                kycJourneys.length) *
                100
            )
          : 0,
      loanEnquiryCount: state.journeys.filter((j) => j.type === "loan_enquiry").length,
      consentWithdrawalCount: state.consents.filter((c) => c.status === "withdrawn").length,
      assistantConversationCount: state.conversations.filter((c) => c.messages.length > 0).length,
      humanReviewRate: Math.round((reviewedStress / nonNormalStress) * 100),
      segmentDistribution: Array.from(segmentCounts.entries()).map(([name, count]) => ({
        name,
        count,
      })),
      stressDistribution: [
        { level: "Normal", count: bundles.filter((b) => b.stressAlert.level === "normal").length },
        { level: "Watch", count: stressAlertsWatch },
        { level: "Elevated", count: stressAlertsElevated },
      ],
      languageDistribution: Array.from(langCounts.entries()).map(([language, count]) => ({
        language,
        count,
      })),
      recommendationOutcomes: [
        { status: "Active", count: allActiveRecs.filter((r) => r.status === "active").length },
        { status: "Saved/Explored", count: recommendationsAccepted },
        { status: "Dismissed", count: recommendationsDismissed },
        { status: "Suppressed", count: allSuppressedRecs.length },
      ],
      recentActivity: state.auditLogs.slice(0, 12),
    };
  }

  async getAuditLogs(limit = 100): Promise<AuditLogEntry[]> {
    return loadStore().auditLogs.slice(0, limit);
  }

  async getModelVersions(): Promise<ModelVersionInfo[]> {
    return loadStore().modelVersions;
  }

  async getAllJourneys(): Promise<JourneyRecord[]> {
    return loadStore().journeys;
  }

  async getAllFraudCases(): Promise<FraudCase[]> {
    return loadStore().fraudCases;
  }

  async getAnalyticsEvents() {
    return loadStore().analyticsEvents;
  }

  async resetDemo(): Promise<void> {
    const fresh = createInitialDemoState();
    saveStore(fresh);
  }
}

export function getRepository(): IVyaktiFinRepository {
  // Automatically defaults to deterministic DemoRepository when Supabase is not configured.
  return new DemoRepository();
}
