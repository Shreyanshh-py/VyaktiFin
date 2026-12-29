export type SupportedLocale = "en" | "hi" | "gu";

export type UserRole = "customer" | "bank_admin";

export type DemoScenarioId =
  | "healthy_savings"
  | "financial_stress"
  | "irregular_income"
  | "vernacular_banking"
  | "suspicious_transaction";

export type TransactionCategory =
  | "salary"
  | "housing"
  | "groceries"
  | "transport"
  | "utilities"
  | "healthcare"
  | "education"
  | "entertainment"
  | "shopping"
  | "emi"
  | "savings"
  | "business_income"
  | "transfers"
  | "other";

export type TransactionType = "credit" | "debit";

export type ConsentPurpose =
  | "transaction_analysis"
  | "personalised_recommendations"
  | "financial_wellness"
  | "assistant_context"
  | "fraud_analysis"
  | "communication_preferences";

export type ConsentStatus = "granted" | "withdrawn";

export type SegmentCode =
  | "consistent_saver"
  | "growing_spender"
  | "irregular_income_earner"
  | "goal_oriented_planner"
  | "financially_stretched"
  | "new_digital_user";

export type ProductCategory =
  | "recurring_deposit"
  | "savings_account"
  | "fixed_deposit"
  | "insurance"
  | "mutual_fund_education"
  | "credit_card"
  | "personal_loan"
  | "business_toolkit";

export type RecommendationStatus =
  | "active"
  | "saved"
  | "dismissed"
  | "explored"
  | "suppressed";

export type RecommendationReasonCode =
  | "RECOMMENDED"
  | "NOT_SUITABLE"
  | "SUPPRESSED_STRESS"
  | "SUPPRESSED_CONSENT"
  | "SUPPRESSED_AFFORDABILITY"
  | "SUPPRESSED_FREQUENCY_LIMIT"
  | "NO_RELEVANT_PRODUCT";

export type StressLevel = "normal" | "watch" | "elevated";

export type ReviewStatus = "new" | "under_review" | "contacted" | "resolved";

export type FraudStatus =
  | "monitoring"
  | "alerted"
  | "customer_confirmation_pending"
  | "under_investigation"
  | "recognised"
  | "closed";

export type JourneyType = "onboarding" | "kyc" | "loan_enquiry";

export interface FinancialGoal {
  id: string;
  title: string;
  targetAmount: number;
  currentAmount: number;
  targetDate: string;
  category: "emergency" | "long_term" | "education" | "business" | "home" | "family";
}

export interface CustomerProfile {
  id: string;
  userId: string;
  fullName: string;
  displayFirstName: string;
  age: number;
  occupation: string;
  employmentType: "salaried" | "self_employed" | "small_business";
  city: string;
  tier: "Tier 1" | "Tier 2" | "Tier 3";
  preferredLocale: SupportedLocale;
  scenarioId: DemoScenarioId;
  scenarioTitle: string;
  scenarioSummary: string;
  accountNumberMasked: string;
  memberSince: string;
  goals: FinancialGoal[];
  monthlyEmiCommitment: number;
  upcomingEmiDate: string;
  avatarInitials: string;
  personaBadge: string;
  createdAt: string;
  updatedAt: string;
}

export interface BankAccount {
  id: string;
  customerId: string;
  accountType: "savings" | "current";
  accountNumberMasked: string;
  balance: number;
  currency: "INR";
  updatedAt: string;
}

export interface TransactionRecord {
  id: string;
  customerId: string;
  accountId: string;
  amount: number;
  type: TransactionType;
  category: TransactionCategory;
  merchant: string;
  description: string;
  timestamp: string; // ISO string
  isRecurring: boolean;
  isNewMerchant?: boolean;
  deviceTag?: "known_mobile" | "known_web" | "new_device";
  locationCity?: string;
  flaggedForReview?: boolean;
  sourceTransactionId?: string;
  status?: "PENDING" | "POSTED" | "REVERSED";
  source?: "DEMO" | "BANK" | "ACCOUNT_AGGREGATOR";
  isOwnAccountTransfer?: boolean;
  isRefund?: boolean;
  idempotencyKey?: string;
  createdAt: string;
}

export interface CustomerBudgetTarget {
  essentialsPct: number;
  savingsPct: number;
  flexiblePct: number;
  updatedAt: string;
}

export interface CustomerPreferences {
  id: string;
  customerId: string;
  preferredLocale: SupportedLocale;
  riskComfort: "conservative" | "moderate" | "balanced";
  interestedCategories: ProductCategory[];
  excludedCategories: ProductCategory[];
  communicationFrequency: "minimal" | "monthly" | "weekly";
  maxActiveRecommendations: number;
  darkMode: boolean;
  budgetTarget?: CustomerBudgetTarget;
  updatedAt: string;
}

export interface CategorySpend {
  category: TransactionCategory;
  amount: number;
  percentage: number;
  transactionCount: number;
}

export interface MonthlyCashflow {
  month: string; // YYYY-MM
  label: string;
  income: number;
  expenses: number;
  savings: number;
  savingsRate: number;
  emi: number;
  endBalance: number;
}

export interface FinancialFeatures {
  customerId: string;
  windowDays: number;
  computedAt: string;
  currentBalance: number;
  avgMonthlyIncome: number;
  incomeVariabilityCv: number; // Coefficient of variation 0..1+
  avgMonthlyExpenses: number;
  recent30DayExpenses: number;
  prior30DayExpenses: number;
  expenseGrowthPct: number;
  monthlySavings: number;
  savingsRatePct: number;
  previousSavingsRatePct: number;
  savingsRateDeltaPct: number;
  emiCommitments: number;
  emiToIncomeRatioPct: number;
  balanceTrendPct: number;
  availableBalanceMonths: number;
  recurringPaymentCount: number;
  transactionFrequencyPerMonth: number;
  categoryBreakdown: CategorySpend[];
  monthlySeries: MonthlyCashflow[];
  hasUpcomingEmi: boolean;
  discretionarySpendPct: number;
  lowBalanceDaysCount: number;
  burnRateDaily?: number;
  projectedMonthEndBalance?: number;
  fixedExpenseRatioPct?: number;
  healthScore?: number;
  totalTransactionCount?: number;
}

export interface SegmentAssignment {
  code: SegmentCode;
  label: string;
  description: string;
  confidence: number; // 0..100
  reasons: string[];
}

export interface ConsentRecord {
  id: string;
  customerId: string;
  purpose: ConsentPurpose;
  title: string;
  description: string;
  dataCategories: string[];
  status: ConsentStatus;
  grantedAt: string | null;
  withdrawnAt: string | null;
  updatedAt: string;
}

export interface ConsentHistoryEntry {
  id: string;
  customerId: string;
  purpose: ConsentPurpose;
  action: "granted" | "withdrawn" | "data_access_requested" | "correction_requested" | "deletion_requested";
  actor: string;
  notes: string;
  timestamp: string;
}

export interface ProductCatalogItem {
  id: string;
  name: string;
  category: ProductCategory;
  shortDescription: string;
  illustrativeTerms: string;
  disclaimer: string;
  isCreditOrLending: boolean;
  minMonthlySavings: number;
  minMonthlyIncome: number;
  maxEmiToIncomeRatio: number;
  targetSegments: SegmentCode[];
  requiresLowStress: boolean;
  minBalanceBufferMonths: number;
  suitabilityNotes: string[];
  benefitHighlights: string[];
}

export interface FeatureContribution {
  feature: string;
  observedValue: string;
  baseline: string;
  contribution: number; // weight or points
  impact: "positive" | "neutral" | "negative";
  note: string;
}

export interface ExplanationObject {
  id: string;
  engine: "recommendation" | "stress" | "fraud" | "segmentation";
  entityId: string;
  customerSummary: string;
  bankTechnicalSummary: string;
  triggeringFeatures: FeatureContribution[];
  rulesApplied: string[];
  scoreBreakdown: Record<string, number>;
  finalOutcome: string;
  suppressionReasons: RecommendationReasonCode[];
  modelVersion: string;
  generatedAt: string;
}

export interface RecommendationItem {
  id: string;
  customerId: string;
  productId: string;
  productName: string;
  productCategory: ProductCategory;
  relevanceScore: number; // 0..100
  componentScores: {
    relevance: number;
    affordability: number;
    goalAlignment: number;
    timing: number;
    preference: number;
  };
  reasonCode: RecommendationReasonCode;
  status: RecommendationStatus;
  shortExplanation: string;
  whySeeingThis: string;
  suitabilityConsiderations: string[];
  illustrativeTerms: string;
  disclaimer: string;
  isCreditOrLending: boolean;
  explanation: ExplanationObject;
  generatedAt: string;
  updatedAt: string;
}

export interface StressIndicator {
  code: string;
  label: string;
  observedValue: string;
  baseline: string;
  trend: "rising" | "falling" | "stable" | "volatile";
  triggered: boolean;
  severityPoints: number;
  maxPoints: number;
  detail: string;
  supportiveSuggestion: string;
}

export interface StressAlert {
  id: string;
  customerId: string;
  level: StressLevel;
  compositeScore: number; // 0..100
  indicators: StressIndicator[];
  triggeredCount: number;
  summary: string;
  supportiveInterventions: string[];
  reviewStatus: ReviewStatus;
  reviewerNotes?: string;
  explanation: ExplanationObject;
  createdAt: string;
  updatedAt: string;
}

export interface FraudAlert {
  id: string;
  customerId: string;
  transactionId: string;
  merchant: string;
  amount: number;
  category: TransactionCategory;
  transactionTimestamp: string;
  locationCity: string;
  deviceTag: string;
  anomalyScore: number; // 0..100
  severity: "low" | "medium" | "high";
  status: FraudStatus;
  triggeredSignals: FeatureContribution[];
  customerExplanation: string;
  explanation: ExplanationObject;
  createdAt: string;
  updatedAt: string;
}

export interface FraudCase {
  id: string;
  alertId: string;
  customerId: string;
  status: "open" | "reviewed" | "escalated" | "closed_recognised" | "closed_fraud_confirmed";
  customerFeedback?: string;
  analystNotes?: string;
  createdAt: string;
  updatedAt: string;
}

export interface AssistantMessage {
  id: string;
  conversationId: string;
  role: "user" | "assistant";
  content: string;
  locale: SupportedLocale;
  providerUsed: "deterministic_fallback" | "openai" | "anthropic" | "gemini";
  suggestedLinks?: { label: string; href: string }[];
  timestamp: string;
}

export interface AssistantConversation {
  id: string;
  customerId: string;
  locale: SupportedLocale;
  messages: AssistantMessage[];
  updatedAt: string;
}

export interface JourneyRecord {
  id: string;
  customerId: string;
  type: JourneyType;
  currentStep: number;
  totalSteps: number;
  status: "not_started" | "in_progress" | "completed" | "abandoned";
  locale: SupportedLocale;
  data: Record<string, string | boolean | number>;
  startedAt: string;
  updatedAt: string;
}

export interface SupportRequest {
  id: string;
  customerId: string;
  topic: "fraud" | "wellness" | "loan_enquiry" | "privacy" | "general";
  subject: string;
  message: string;
  status: "open" | "in_progress" | "resolved";
  createdAt: string;
}

export type AuditEventCategory =
  | "consent"
  | "recommendation"
  | "stress"
  | "fraud"
  | "assistant"
  | "journey"
  | "privacy_request"
  | "system";

export interface AuditLogEntry {
  id: string;
  category: AuditEventCategory;
  customerId?: string;
  actor: string;
  action: string;
  description: string;
  outcome: "success" | "suppressed" | "flagged" | "denied" | "info";
  metadata?: Record<string, string | number | boolean>;
  timestamp: string;
}

export interface ModelVersionInfo {
  id: string;
  component: string;
  version: string;
  algorithm: string;
  lastUpdated: string;
  status: "active" | "shadow";
  safeguards: string[];
}

export interface DemoStoreState {
  version: string;
  seededAt: string;
  activeCustomerId: string;
  activeRole: UserRole;
  profiles: CustomerProfile[];
  accounts: BankAccount[];
  transactions: TransactionRecord[];
  preferences: CustomerPreferences[];
  consents: ConsentRecord[];
  consentHistory: ConsentHistoryEntry[];
  productCatalog: ProductCatalogItem[];
  recommendationOverrides: Record<string, { status: RecommendationStatus; updatedAt: string }>;
  stressReviewOverrides: Record<string, { status: ReviewStatus; notes?: string; updatedAt: string }>;
  fraudAlerts: FraudAlert[];
  fraudCases: FraudCase[];
  conversations: AssistantConversation[];
  journeys: JourneyRecord[];
  supportRequests: SupportRequest[];
  auditLogs: AuditLogEntry[];
  modelVersions: ModelVersionInfo[];
  dataSharingHistory: { id: string; customerId: string; recipient: string; purpose: string; date: string; status: string }[];
  analyticsEvents: { id: string; event: string; locale: SupportedLocale; customerId: string; timestamp: string }[];
  customerCredentials?: Record<string, { email: string; passwordHash: string; customerId: string }>;
}

export interface CustomerIntelligenceBundle {
  profile: CustomerProfile;
  account: BankAccount;
  preferences: CustomerPreferences;
  features: FinancialFeatures;
  segments: SegmentAssignment[];
  consents: ConsentRecord[];
  recommendations: RecommendationItem[];
  suppressedRecommendations: RecommendationItem[];
  stressAlert: StressAlert;
  fraudAlerts: FraudAlert[];
  fraudCases: FraudCase[];
  journeys: JourneyRecord[];
  supportRequests: SupportRequest[];
}

export interface BankOverviewMetrics {
  totalCustomers: number;
  activeCustomerProfiles: number;
  recommendationsGenerated: number;
  recommendationsActive: number;
  recommendationsAccepted: number;
  recommendationsDismissed: number;
  recommendationsSuppressed: number;
  stressAlertsElevated: number;
  stressAlertsWatch: number;
  suspiciousTransactions: number;
  openFraudCases: number;
  onboardingCompletionRate: number;
  kycCompletionRate: number;
  loanEnquiryCount: number;
  consentWithdrawalCount: number;
  assistantConversationCount: number;
  humanReviewRate: number;
  segmentDistribution: { name: string; count: number }[];
  stressDistribution: { level: string; count: number }[];
  languageDistribution: { language: string; count: number }[];
  recommendationOutcomes: { status: string; count: number }[];
  recentActivity: AuditLogEntry[];
}
