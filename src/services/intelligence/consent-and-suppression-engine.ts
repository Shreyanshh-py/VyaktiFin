import type { ConsentPurpose, ConsentRecord } from "@/types/domain";

export interface ConsentCheckResult {
  allowed: boolean;
  purpose: ConsentPurpose;
  status: "granted" | "withdrawn" | "missing";
  reason: string;
}

export function checkConsent(
  consents: ConsentRecord[],
  purpose: ConsentPurpose
): ConsentCheckResult {
  const match = consents.find((c) => c.purpose === purpose);
  if (!match) {
    return {
      allowed: false,
      purpose,
      status: "missing",
      reason: `No active consent record found for ${purpose}.`,
    };
  }
  if (match.status !== "granted") {
    return {
      allowed: false,
      purpose,
      status: "withdrawn",
      reason: `Consent for "${match.title}" was withdrawn by the customer.`,
    };
  }
  return {
    allowed: true,
    purpose,
    status: "granted",
    reason: `Active customer consent granted for "${match.title}".`,
  };
}

export function canAnalyseTransactions(consents: ConsentRecord[]): boolean {
  return checkConsent(consents, "transaction_analysis").allowed;
}

export function canRecommendProducts(consents: ConsentRecord[]): boolean {
  return (
    checkConsent(consents, "transaction_analysis").allowed &&
    checkConsent(consents, "personalised_recommendations").allowed
  );
}

export function canAssessWellness(consents: ConsentRecord[]): boolean {
  return (
    checkConsent(consents, "transaction_analysis").allowed &&
    checkConsent(consents, "financial_wellness").allowed
  );
}

export function canUseAssistantContext(consents: ConsentRecord[]): boolean {
  return checkConsent(consents, "assistant_context").allowed;
}

export function canRunFraudAnalysis(consents: ConsentRecord[]): boolean {
  return checkConsent(consents, "fraud_analysis").allowed;
}
