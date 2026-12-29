import { z } from "zod";
import type { CustomerIntelligenceBundle } from "@/types/domain";
import { PRODUCT_CATALOG } from "@/data/product-catalog";
import { getSupabaseAdmin } from "@/lib/supabase/server";
import { DEFAULT_TENANT_ID } from "@/lib/security/permissions";
import { formatINR } from "@/lib/utils";

/**
 * Explicitly allowlisted read-only/validated tools callable by VyaktiFin Conversational AI.
 * The assistant can NEVER execute money transfers, bypass consent, approve loans, or read other customers.
 */
export const ALLOWED_ASSISTANT_TOOLS = [
  "get_monthly_spending",
  "get_upcoming_emis",
  "get_savings_summary",
  "get_health_score",
  "get_recommendations",
  "explain_product",
  "get_onboarding_status",
  "create_support_request",
] as const;

export type AssistantToolName = (typeof ALLOWED_ASSISTANT_TOOLS)[number];

const supportToolInput = z.object({
  topic: z.enum(["fraud", "wellness", "loan_enquiry", "privacy", "general"]).default("general"),
  subject: z.string().trim().min(3).max(120),
  message: z.string().trim().min(5).max(800),
});

export async function executeAssistantTool(params: {
  tool: AssistantToolName;
  input?: Record<string, unknown>;
  bundle: CustomerIntelligenceBundle;
  hasAssistantConsent: boolean;
}): Promise<{ tool: AssistantToolName; ok: boolean; data: Record<string, unknown> }> {
  const { tool, input = {}, bundle, hasAssistantConsent } = params;

  if (!hasAssistantConsent && tool !== "explain_product" && tool !== "create_support_request") {
    return {
      tool,
      ok: false,
      data: {
        reason: "assistant_context consent is withdrawn. Re-enable it in Privacy Controls to query account metrics.",
      },
    };
  }

  switch (tool) {
    case "get_monthly_spending":
      return {
        tool,
        ok: true,
        data: {
          recent30DayExpenses: bundle.features.recent30DayExpenses,
          formattedExpenses: formatINR(bundle.features.recent30DayExpenses),
          expenseGrowthPct: bundle.features.expenseGrowthPct,
          topCategories: bundle.features.categoryBreakdown.slice(0, 4),
        },
      };

    case "get_upcoming_emis":
      return {
        tool,
        ok: true,
        data: {
          monthlyEmiCommitment: bundle.features.emiCommitments,
          formattedEmi: formatINR(bundle.features.emiCommitments),
          emiToIncomeRatioPct: bundle.features.emiToIncomeRatioPct,
          upcomingEmiDate: bundle.profile.upcomingEmiDate || "5th of the month",
        },
      };

    case "get_savings_summary":
      return {
        tool,
        ok: true,
        data: {
          monthlySavings: bundle.features.monthlySavings,
          formattedSavings: formatINR(bundle.features.monthlySavings),
          savingsRatePct: bundle.features.savingsRatePct,
          balanceBufferMonths: bundle.features.availableBalanceMonths,
        },
      };

    case "get_health_score":
      return {
        tool,
        ok: true,
        data: {
          healthScore: bundle.features.healthScore ?? 0,
          burnRateDaily: bundle.features.burnRateDaily ?? 0,
          projectedMonthEndBalance: bundle.features.projectedMonthEndBalance ?? bundle.account.balance,
          fixedExpenseRatioPct: bundle.features.fixedExpenseRatioPct ?? 0,
          stressLevel: bundle.stressAlert.level,
        },
      };

    case "get_recommendations":
      return {
        tool,
        ok: true,
        data: {
          active: bundle.recommendations.map((r) => ({
            name: r.productName,
            category: r.productCategory,
            score: r.relevanceScore,
            summary: r.shortExplanation,
          })),
          suppressedCount: bundle.suppressedRecommendations.length,
        },
      };

    case "explain_product": {
      const productId = String(input.productId ?? "");
      const prod = PRODUCT_CATALOG.find(
        (p) => p.id === productId || p.name.toLowerCase().includes(productId.toLowerCase())
      );
      if (!prod) {
        return { tool, ok: false, data: { reason: "Product not found in illustrative catalog." } };
      }
      return {
        tool,
        ok: true,
        data: {
          name: prod.name,
          category: prod.category,
          description: prod.shortDescription,
          illustrativeTerms: prod.illustrativeTerms,
          disclaimer: prod.disclaimer,
        },
      };
    }

    case "get_onboarding_status":
      return {
        tool,
        ok: true,
        data: {
          journeys: bundle.journeys.map((j) => ({
            type: j.type,
            status: j.status,
            step: `${j.currentStep}/${j.totalSteps}`,
          })),
        },
      };

    case "create_support_request": {
      const parsed = supportToolInput.safeParse(input);
      if (!parsed.success) {
        return { tool, ok: false, data: { reason: "Invalid support request fields." } };
      }
      const admin = getSupabaseAdmin();
      if (admin) {
        const { data: row } = await admin
          .from("support_requests")
          .insert({
            tenant_id: DEFAULT_TENANT_ID,
            customer_id: bundle.profile.id,
            topic: parsed.data.topic,
            subject: parsed.data.subject,
            message: parsed.data.message,
            status: "open",
          })
          .select("id,status")
          .single();
        return { tool, ok: true, data: { id: row?.id ?? "created", status: "open" } };
      }
      return { tool, ok: true, data: { id: `sr_${Date.now()}`, status: "open" } };
    }
  }
}
