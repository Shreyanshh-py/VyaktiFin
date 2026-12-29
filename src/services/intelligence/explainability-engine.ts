import type {
  ExplanationObject,
  FeatureContribution,
  RecommendationReasonCode,
} from "@/types/domain";
import { generateId } from "@/lib/utils";

export function buildExplanation(params: {
  engine: ExplanationObject["engine"];
  entityId: string;
  customerSummary: string;
  bankTechnicalSummary: string;
  triggeringFeatures: FeatureContribution[];
  rulesApplied: string[];
  scoreBreakdown: Record<string, number>;
  finalOutcome: string;
  suppressionReasons?: RecommendationReasonCode[];
  modelVersion: string;
}): ExplanationObject {
  return {
    id: generateId("exp"),
    engine: params.engine,
    entityId: params.entityId,
    customerSummary: params.customerSummary,
    bankTechnicalSummary: params.bankTechnicalSummary,
    triggeringFeatures: params.triggeringFeatures,
    rulesApplied: params.rulesApplied,
    scoreBreakdown: params.scoreBreakdown,
    finalOutcome: params.finalOutcome,
    suppressionReasons: params.suppressionReasons ?? [],
    modelVersion: params.modelVersion,
    generatedAt: new Date().toISOString(),
  };
}
