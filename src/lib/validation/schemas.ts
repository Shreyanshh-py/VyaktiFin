import { z } from "zod";

export const localeSchema = z.enum(["en", "hi", "gu"]);

export const consentPurposeSchema = z.enum([
  "transaction_analysis",
  "personalised_recommendations",
  "financial_wellness",
  "assistant_context",
  "fraud_analysis",
  "communication_preferences",
]);

export const consentUpdateSchema = z.object({
  customerId: z.string().min(1).max(64),
  purpose: consentPurposeSchema,
  status: z.enum(["granted", "withdrawn"]),
  notes: z.string().max(300).optional(),
});

export const privacyRequestSchema = z.object({
  customerId: z.string().min(1).max(64),
  requestType: z.enum(["data_access_requested", "correction_requested", "deletion_requested"]),
  details: z.string().min(5).max(500),
});

export const recommendationActionSchema = z.object({
  customerId: z.string().min(1).max(64),
  recommendationId: z.string().min(1).max(120),
  action: z.enum(["explored", "saved", "dismissed", "active"]),
});

export const fraudResponseSchema = z.object({
  customerId: z.string().min(1).max(64),
  alertId: z.string().min(1).max(100),
  action: z.enum(["recognised", "not_recognised", "contact_support"]),
  feedback: z.string().max(400).optional(),
});

export const fraudCaseUpdateSchema = z.object({
  caseId: z.string().min(1).max(100),
  status: z.enum(["open", "reviewed", "escalated", "closed_recognised", "closed_fraud_confirmed"]),
  analystNotes: z.string().max(600).optional(),
});

export const stressReviewSchema = z.object({
  customerId: z.string().min(1).max(64),
  status: z.enum(["new", "under_review", "contacted", "resolved"]),
  notes: z.string().max(500).optional(),
});

export const assistantRequestSchema = z.object({
  customerId: z.string().min(1).max(64),
  locale: localeSchema.default("en"),
  message: z.string().min(1).max(800),
  action: z.enum(["send", "reset"]).default("send"),
});

export const journeyUpdateSchema = z.object({
  customerId: z.string().min(1).max(64),
  type: z.enum(["onboarding", "kyc", "loan_enquiry"]),
  currentStep: z.number().int().min(1).max(6),
  status: z.enum(["not_started", "in_progress", "completed", "abandoned"]),
  data: z.record(z.union([z.string().max(300), z.boolean(), z.number()])).default({}),
});

export const preferencesUpdateSchema = z.object({
  customerId: z.string().min(1).max(64),
  preferredLocale: localeSchema.optional(),
  riskComfort: z.enum(["conservative", "moderate", "balanced"]).optional(),
  communicationFrequency: z.enum(["minimal", "monthly", "weekly"]).optional(),
  maxActiveRecommendations: z.number().int().min(1).max(6).optional(),
  darkMode: z.boolean().optional(),
  interestedCategories: z
    .array(
      z.enum([
        "recurring_deposit",
        "savings_account",
        "fixed_deposit",
        "insurance",
        "mutual_fund_education",
        "credit_card",
        "personal_loan",
        "business_toolkit",
      ])
    )
    .optional(),
});

export const scenarioSwitchSchema = z.object({
  customerId: z.string().min(1).max(64).optional(),
  scenarioId: z
    .enum([
      "healthy_savings",
      "financial_stress",
      "irregular_income",
      "vernacular_banking",
      "suspicious_transaction",
    ])
    .optional(),
  role: z.enum(["customer", "bank_admin"]).optional(),
});

export const triggerFraudSchema = z.object({
  customerId: z.string().min(1).max(64),
});

export const supportRequestSchema = z.object({
  customerId: z.string().min(1).max(64),
  topic: z.enum(["fraud", "wellness", "loan_enquiry", "privacy", "general"]),
  subject: z.string().min(3).max(160),
  message: z.string().min(5).max(800),
});

export const goalCreateSchema = z.object({
  title: z.string().min(2).max(120),
  targetAmount: z.number().positive().max(100_000_000),
  currentAmount: z.number().min(0).max(100_000_000).default(0),
  targetDate: z.string().min(4).max(20),
  category: z.enum(["emergency", "long_term", "education", "business", "home", "family"]),
});

export const goalDeleteSchema = z.object({
  goalId: z.string().min(1).max(100),
});

export const budgetTargetSchema = z
  .object({
    essentialsPct: z.number().int().min(20).max(90),
    savingsPct: z.number().int().min(0).max(70),
    flexiblePct: z.number().int().min(0).max(60),
  })
  .refine((v) => v.essentialsPct + v.savingsPct + v.flexiblePct === 100, {
    message: "Budget allocations must total 100%.",
  });
