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

export interface IVyaktiFinRepository {
  getActiveSession(): Promise<{ activeCustomerId: string; activeRole: UserRole }>;
  switchSession(params: {
    customerId?: string;
    scenarioId?: DemoScenarioId;
    role?: UserRole;
  }): Promise<{ activeCustomerId: string; activeRole: UserRole; profile: CustomerProfile }>;

  listCustomers(): Promise<CustomerProfile[]>;
  getCustomerBundle(customerId: string, windowDays?: number): Promise<CustomerIntelligenceBundle>;
  getCustomerTransactions(customerId: string, windowDays?: number): Promise<TransactionRecord[]>;

  updateConsent(params: {
    customerId: string;
    purpose: ConsentPurpose;
    status: ConsentStatus;
    notes?: string;
    actor?: string;
  }): Promise<void>;
  getConsentHistory(customerId: string): Promise<ConsentHistoryEntry[]>;
  getDataSharingHistory(customerId: string): Promise<{ id: string; customerId: string; recipient: string; purpose: string; date: string; status: string }[]>;
  createPrivacyRequest(params: {
    customerId: string;
    requestType: "data_access_requested" | "correction_requested" | "deletion_requested";
    details: string;
  }): Promise<ConsentHistoryEntry>;

  updateRecommendationStatus(params: {
    customerId: string;
    recommendationId: string;
    status: RecommendationStatus;
  }): Promise<void>;

  updateStressReview(params: {
    customerId: string;
    status: ReviewStatus;
    notes?: string;
    actor?: string;
  }): Promise<void>;

  triggerSuspiciousTransaction(customerId: string): Promise<TransactionRecord>;
  respondToFraudAlert(params: {
    customerId: string;
    alertId: string;
    action: "recognised" | "not_recognised" | "contact_support";
    feedback?: string;
  }): Promise<{ fraudCase?: FraudCase; supportRequest?: SupportRequest }>;
  updateFraudCase(params: {
    caseId: string;
    status: FraudCase["status"];
    analystNotes?: string;
    actor?: string;
  }): Promise<FraudCase>;

  getConversation(customerId: string, locale: SupportedLocale): Promise<AssistantConversation>;
  appendAssistantExchange(params: {
    customerId: string;
    locale: SupportedLocale;
    userMessage: string;
    assistantMessage: string;
    providerUsed: "deterministic_fallback" | "openai" | "anthropic" | "gemini";
    suggestedLinks?: { label: string; href: string }[];
  }): Promise<AssistantConversation>;
  resetConversation(customerId: string): Promise<void>;

  upsertJourney(params: {
    customerId: string;
    type: JourneyType;
    currentStep: number;
    totalSteps: number;
    status: JourneyRecord["status"];
    locale: SupportedLocale;
    data: Record<string, string | boolean | number>;
  }): Promise<JourneyRecord>;

  updatePreferences(params: {
    customerId: string;
    updates: Partial<Omit<CustomerPreferences, "id" | "customerId" | "updatedAt">>;
  }): Promise<CustomerPreferences>;

  addGoal(params: {
    customerId: string;
    title: string;
    targetAmount: number;
    currentAmount: number;
    targetDate: string;
    category: "emergency" | "long_term" | "education" | "business" | "home" | "family";
  }): Promise<CustomerProfile>;

  deleteGoal(params: { customerId: string; goalId: string }): Promise<CustomerProfile>;

  createSupportRequest(params: {
    customerId: string;
    topic: SupportRequest["topic"];
    subject: string;
    message: string;
  }): Promise<SupportRequest>;

  getBankOverview(): Promise<BankOverviewMetrics>;
  getAllCustomerBundles(windowDays?: number): Promise<CustomerIntelligenceBundle[]>;
  getAuditLogs(limit?: number): Promise<AuditLogEntry[]>;
  getModelVersions(): Promise<ModelVersionInfo[]>;
  getAllJourneys(): Promise<JourneyRecord[]>;
  getAllFraudCases(): Promise<FraudCase[]>;
  getAnalyticsEvents(): Promise<{ id: string; event: string; locale: SupportedLocale; customerId: string; timestamp: string }[]>;

  resetDemo(): Promise<void>;
}
