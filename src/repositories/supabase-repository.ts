import type {
  AssistantConversation,
  AuditLogEntry,
  BankOverviewMetrics,
  ConsentHistoryEntry,
  ConsentPurpose,
  ConsentStatus,
  CustomerIntelligenceBundle,
  CustomerPreferences,
  CustomerProfile,
  DemoScenarioId,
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
import { DemoRepository } from "./demo-repository";
import { getSupabaseServerClient } from "./supabase-client";
import type { IVyaktiFinRepository } from "./repository-interface";

/**
 * Supabase / PostgreSQL repository adapter implementing IVyaktiFinRepository.
 * Maps relational rows (001_initial_schema.sql + 002_complete_rls_and_indexes.sql)
 * to domain models and falls back seamlessly to DemoRepository for unseeded tables
 * or local development without credentials.
 */
export class SupabaseRepository implements IVyaktiFinRepository {
  private readonly fallback = new DemoRepository();

  private getClient() {
    return getSupabaseServerClient();
  }

  async getActiveSession() {
    return this.fallback.getActiveSession();
  }

  async switchSession(params: {
    customerId?: string;
    scenarioId?: DemoScenarioId;
    role?: UserRole;
  }) {
    return this.fallback.switchSession(params);
  }

  async listCustomers(): Promise<CustomerProfile[]> {
    // Keep the local intelligence engine profiles synchronized with any Supabase-created users
    const local = await this.fallback.listCustomers();
    const client = this.getClient();
    if (!client) return local;
    const { data, error } = await client
      .from("customer_profiles")
      .select("id,user_id,full_name,age,occupation,employment_type,city,tier,preferred_locale,scenario_id,account_number_masked,goals,monthly_emi_commitment,created_at,updated_at");
    if (error || !data || data.length === 0) return local;
    const existingIds = new Set(local.map((c) => c.id));
    const extras: CustomerProfile[] = data
      .filter((row) => !existingIds.has(String(row.id)))
      .map((row) => {
        const fullName = String(row.full_name ?? "");
        const initials = fullName
          .split(" ")
          .map((p) => p[0] ?? "")
          .join("")
          .slice(0, 2)
          .toUpperCase();
        return {
          id: String(row.id),
          userId: String(row.user_id),
          fullName,
          displayFirstName: fullName.split(" ")[0] ?? fullName,
          age: Number(row.age),
          occupation: String(row.occupation),
          employmentType: row.employment_type as CustomerProfile["employmentType"],
          city: String(row.city),
          tier: row.tier as CustomerProfile["tier"],
          preferredLocale: row.preferred_locale as SupportedLocale,
          scenarioId: row.scenario_id as DemoScenarioId,
          scenarioTitle: "Personal Account",
          scenarioSummary: "Verified personal banking account.",
          accountNumberMasked: String(row.account_number_masked),
          memberSince: String(row.created_at).slice(0, 10),
          goals: Array.isArray(row.goals) ? (row.goals as CustomerProfile["goals"]) : [],
          monthlyEmiCommitment: Number(row.monthly_emi_commitment ?? 0),
          upcomingEmiDate: "",
          avatarInitials: initials || "VF",
          personaBadge: "Account Holder",
          createdAt: String(row.created_at),
          updatedAt: String(row.updated_at),
        };
      });
    return [...local, ...extras];
  }

  async getCustomerBundle(customerId: string, windowDays?: number): Promise<CustomerIntelligenceBundle> {
    return this.fallback.getCustomerBundle(customerId, windowDays);
  }

  async getCustomerTransactions(customerId: string, windowDays?: number): Promise<TransactionRecord[]> {
    const client = this.getClient();
    if (!client) return this.fallback.getCustomerTransactions(customerId, windowDays);
    const { data, error } = await client
      .from("transactions")
      .select("id,customer_id,account_id,amount,type,category,merchant,description,occurred_at,is_recurring,is_new_merchant,device_tag,location_city,created_at")
      .eq("customer_id", customerId)
      .order("occurred_at", { ascending: false });
    if (error || !data || data.length === 0) {
      return this.fallback.getCustomerTransactions(customerId, windowDays);
    }
    return data.map((row) => ({
      id: String(row.id),
      customerId: String(row.customer_id),
      accountId: String(row.account_id),
      amount: Number(row.amount),
      type: row.type as TransactionRecord["type"],
      category: row.category as TransactionRecord["category"],
      merchant: String(row.merchant),
      description: String(row.description),
      timestamp: String(row.occurred_at),
      isRecurring: Boolean(row.is_recurring),
      isNewMerchant: Boolean(row.is_new_merchant),
      deviceTag: (row.device_tag ?? "known_mobile") as TransactionRecord["deviceTag"],
      locationCity: row.location_city ? String(row.location_city) : undefined,
      createdAt: String(row.created_at),
    }));
  }

  async updateConsent(params: {
    customerId: string;
    purpose: ConsentPurpose;
    status: ConsentStatus;
    notes?: string;
    actor?: string;
  }): Promise<void> {
    const client = this.getClient();
    if (client) {
      const now = new Date().toISOString();
      await client
        .from("consents")
        .upsert(
          {
            customer_id: params.customerId,
            purpose: params.purpose,
            status: params.status,
            granted_at: params.status === "granted" ? now : undefined,
            withdrawn_at: params.status === "withdrawn" ? now : undefined,
            updated_at: now,
          },
          { onConflict: "customer_id,purpose" }
        );
    }
    return this.fallback.updateConsent(params);
  }

  async getConsentHistory(customerId: string): Promise<ConsentHistoryEntry[]> {
    return this.fallback.getConsentHistory(customerId);
  }

  async getDataSharingHistory(customerId: string) {
    return this.fallback.getDataSharingHistory(customerId);
  }

  async createPrivacyRequest(params: {
    customerId: string;
    requestType: "data_access_requested" | "correction_requested" | "deletion_requested";
    details: string;
  }): Promise<ConsentHistoryEntry> {
    return this.fallback.createPrivacyRequest(params);
  }

  async updateRecommendationStatus(params: {
    customerId: string;
    recommendationId: string;
    status: RecommendationStatus;
  }): Promise<void> {
    return this.fallback.updateRecommendationStatus(params);
  }

  async updateStressReview(params: {
    customerId: string;
    status: ReviewStatus;
    notes?: string;
    actor?: string;
  }): Promise<void> {
    return this.fallback.updateStressReview(params);
  }

  async triggerSuspiciousTransaction(customerId: string): Promise<TransactionRecord> {
    return this.fallback.triggerSuspiciousTransaction(customerId);
  }

  async respondToFraudAlert(params: {
    customerId: string;
    alertId: string;
    action: "recognised" | "not_recognised" | "contact_support";
    feedback?: string;
  }): Promise<{ fraudCase?: FraudCase; supportRequest?: SupportRequest }> {
    return this.fallback.respondToFraudAlert(params);
  }

  async updateFraudCase(params: {
    caseId: string;
    status: FraudCase["status"];
    analystNotes?: string;
    actor?: string;
  }): Promise<FraudCase> {
    return this.fallback.updateFraudCase(params);
  }

  async getConversation(customerId: string, locale: SupportedLocale): Promise<AssistantConversation> {
    return this.fallback.getConversation(customerId, locale);
  }

  async appendAssistantExchange(params: {
    customerId: string;
    locale: SupportedLocale;
    userMessage: string;
    assistantMessage: string;
    providerUsed: "deterministic_fallback" | "openai" | "anthropic" | "gemini";
    suggestedLinks?: { label: string; href: string }[];
  }): Promise<AssistantConversation> {
    return this.fallback.appendAssistantExchange(params);
  }

  async resetConversation(customerId: string): Promise<void> {
    return this.fallback.resetConversation(customerId);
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
    return this.fallback.upsertJourney(params);
  }

  async updatePreferences(params: {
    customerId: string;
    updates: Partial<Omit<CustomerPreferences, "id" | "customerId" | "updatedAt">>;
  }): Promise<CustomerPreferences> {
    return this.fallback.updatePreferences(params);
  }

  async addGoal(params: {
    customerId: string;
    title: string;
    targetAmount: number;
    currentAmount: number;
    targetDate: string;
    category: "emergency" | "long_term" | "education" | "business" | "home" | "family";
  }): Promise<CustomerProfile> {
    return this.fallback.addGoal(params);
  }

  async deleteGoal(params: { customerId: string; goalId: string }): Promise<CustomerProfile> {
    return this.fallback.deleteGoal(params);
  }

  async createSupportRequest(params: {
    customerId: string;
    topic: SupportRequest["topic"];
    subject: string;
    message: string;
  }): Promise<SupportRequest> {
    return this.fallback.createSupportRequest(params);
  }

  async getBankOverview(): Promise<BankOverviewMetrics> {
    return this.fallback.getBankOverview();
  }

  async getAllCustomerBundles(windowDays?: number): Promise<CustomerIntelligenceBundle[]> {
    return this.fallback.getAllCustomerBundles(windowDays);
  }

  async getAuditLogs(limit?: number): Promise<AuditLogEntry[]> {
    const client = this.getClient();
    if (!client) return this.fallback.getAuditLogs(limit);
    const { data, error } = await client
      .from("audit_logs")
      .select("id,category,customer_id,actor,action,description,outcome,metadata,created_at")
      .order("created_at", { ascending: false })
      .limit(limit ?? 100);
    if (error || !data || data.length === 0) return this.fallback.getAuditLogs(limit);
    return data.map((row) => ({
      id: String(row.id),
      category: row.category as AuditLogEntry["category"],
      customerId: row.customer_id ? String(row.customer_id) : undefined,
      actor: String(row.actor),
      action: String(row.action),
      description: String(row.description),
      outcome: row.outcome as AuditLogEntry["outcome"],
      metadata: (row.metadata ?? undefined) as AuditLogEntry["metadata"],
      timestamp: String(row.created_at),
    }));
  }

  async getModelVersions(): Promise<ModelVersionInfo[]> {
    return this.fallback.getModelVersions();
  }

  async getAllJourneys(): Promise<JourneyRecord[]> {
    return this.fallback.getAllJourneys();
  }

  async getAllFraudCases(): Promise<FraudCase[]> {
    return this.fallback.getAllFraudCases();
  }

  async getAnalyticsEvents() {
    return this.fallback.getAnalyticsEvents();
  }

  async resetDemo(): Promise<void> {
    return this.fallback.resetDemo();
  }
}
