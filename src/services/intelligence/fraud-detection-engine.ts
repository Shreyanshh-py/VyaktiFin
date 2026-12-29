import type {
  FeatureContribution,
  FraudAlert,
  TransactionRecord,
} from "@/types/domain";
import { clamp, formatINR, round2 } from "@/lib/utils";
import { buildExplanation } from "./explainability-engine";

export const FRAUD_MODEL_VERSION = "vyaktifin-fraud-v1.5.0";

function median(values: number[]): number {
  if (values.length === 0) return 0;
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2 === 0
    ? (sorted[mid - 1]! + sorted[mid]!) / 2
    : sorted[mid]!;
}

/**
 * Statistical anomaly detection engine (vyaktifin-fraud-v1.5.0).
 * Combines:
 *  - Median Absolute Deviation (MAD) robust amount deviation
 *  - Merchant novelty
 *  - Unusual transaction timing (00:00–05:00 local time)
 *  - Device novelty
 *  - Short-window frequency check
 *
 * Output is a 0–100 anomaly score for customer verification — NEVER autonomous freezing.
 */
export function evaluateTransactionAnomaly(
  txn: TransactionRecord,
  historicalTxns: TransactionRecord[]
): FraudAlert | null {
  if (txn.type !== "debit" || txn.category === "savings" || txn.category === "housing" || txn.category === "emi") {
    return null;
  }

  const peerDebits = historicalTxns.filter(
    (t) =>
      t.id !== txn.id &&
      t.type === "debit" &&
      t.category !== "savings" &&
      t.category !== "housing" &&
      t.category !== "emi"
  );

  if (peerDebits.length < 3) return null;

  const amounts = peerDebits.map((t) => t.amount);
  const med = median(amounts);
  const absDevs = amounts.map((a) => Math.abs(a - med));
  const mad = Math.max(250, median(absDevs)); // floor avoids division blow-up on identical spends
  const robustZ = (txn.amount - med) / (1.4826 * mad);

  const amountScore =
    robustZ >= 6
      ? 42
      : robustZ >= 4
        ? 34
        : robustZ >= 2.5
          ? 20
          : txn.amount > med * 4
            ? 28
            : 0;

  const knownMerchants = new Set(peerDebits.map((t) => t.merchant.toLowerCase()));
  const isNewMerchant = txn.isNewMerchant || !knownMerchants.has(txn.merchant.toLowerCase());
  const merchantScore = isNewMerchant ? 20 : 0;

  // Convert ISO timestamp hour in IST (+05:30) safely
  const d = new Date(txn.timestamp);
  const istHour = (d.getUTCHours() + 5 + Math.floor((d.getUTCMinutes() + 30) / 60)) % 24;
  const isUnusualHour = istHour >= 0 && istHour < 5;
  const timingScore = isUnusualHour ? 18 : 0;

  const isNewDevice = txn.deviceTag === "new_device";
  const deviceScore = isNewDevice ? 14 : 0;

  const txnTime = d.getTime();
  const recentBurst = peerDebits.filter(
    (t) => Math.abs(txnTime - new Date(t.timestamp).getTime()) <= 24 * 60 * 60 * 1000
  ).length;
  const freqScore = recentBurst >= 3 ? 12 : 0;

  const anomalyScore = clamp(
    Math.round(amountScore + merchantScore + timingScore + deviceScore + freqScore),
    0,
    100
  );

  // Only emit alert if score >= 52 (avoids harassing customers on ordinary purchases)
  if (anomalyScore < 52) return null;

  const severity: FraudAlert["severity"] =
    anomalyScore >= 75 ? "high" : anomalyScore >= 60 ? "medium" : "low";

  const triggeredSignals: FeatureContribution[] = [
    {
      feature: "Amount vs MAD Baseline",
      observedValue: `${formatINR(txn.amount)} (z = ${round2(robustZ)})`,
      baseline: `Median ${formatINR(med)} (MAD ${formatINR(mad)})`,
      contribution: amountScore,
      impact: amountScore >= 20 ? "negative" : "neutral",
      note: `Transaction is ${(txn.amount / Math.max(1, med)).toFixed(1)}× higher than your typical everyday spend.`,
    },
    {
      feature: "Merchant Novelty",
      observedValue: isNewMerchant ? "First-time merchant" : "Previously seen",
      baseline: "Historical merchant list",
      contribution: merchantScore,
      impact: isNewMerchant ? "negative" : "neutral",
      note: isNewMerchant
        ? `"${txn.merchant}" has not appeared in your previous transaction history.`
        : "Merchant matches your prior activity.",
    },
    {
      feature: "Transaction Timing",
      observedValue: `${String(istHour).padStart(2, "0")}:${String((d.getUTCMinutes() + 30) % 60).padStart(2, "0")} IST`,
      baseline: "Typical daytime window (07:00–22:00)",
      contribution: timingScore,
      impact: isUnusualHour ? "negative" : "neutral",
      note: isUnusualHour
        ? "Occurred during late-night hours when you rarely transact."
        : "Timing aligns with normal activity.",
    },
    {
      feature: "Device Context",
      observedValue: isNewDevice ? "New / unrecognised device" : "Known device",
      baseline: "Known mobile/web profile",
      contribution: deviceScore,
      impact: isNewDevice ? "negative" : "neutral",
      note: isNewDevice
        ? "Initiated from a device tag not seen before on this demo account."
        : "Matches your usual device.",
    },
  ];

  const customerExplanation = `We noticed a ${formatINR(txn.amount)} payment to ${txn.merchant} that differs from your usual activity (${(txn.amount / Math.max(1, med)).toFixed(1)}× your typical spend${isUnusualHour ? ", late at night" : ""}${isNewMerchant ? ", new merchant" : ""}). Did you make this payment?`;

  const explanation = buildExplanation({
    engine: "fraud",
    entityId: `fraud_${txn.id}`,
    customerSummary: customerExplanation,
    bankTechnicalSummary: `MAD robust anomaly score=${anomalyScore}/100 (z=${round2(robustZ)}, median=${med}, mad=${mad}, newMerchant=${isNewMerchant}, unusualHour=${isUnusualHour}, newDevice=${isNewDevice}). Status requires customer confirmation first; no autonomous freeze.`,
    triggeringFeatures: triggeredSignals,
    rulesApplied: [
      "Amount deviation evaluated via robust MAD z-score",
      "Merchant, timing, and device novelty combined",
      "Human confirmation requested before case escalation",
    ],
    scoreBreakdown: {
      amount_deviation: amountScore,
      merchant_novelty: merchantScore,
      timing_anomaly: timingScore,
      device_novelty: deviceScore,
      velocity_burst: freqScore,
      total_score: anomalyScore,
    },
    finalOutcome: `ALERT_${severity.toUpperCase()} (${anomalyScore}/100)`,
    modelVersion: FRAUD_MODEL_VERSION,
  });

  return {
    id: `fa_${txn.id}`,
    customerId: txn.customerId,
    transactionId: txn.id,
    merchant: txn.merchant,
    amount: txn.amount,
    category: txn.category,
    transactionTimestamp: txn.timestamp,
    locationCity: txn.locationCity ?? "Unknown",
    deviceTag: txn.deviceTag ?? "known_mobile",
    anomalyScore,
    severity,
    status: "customer_confirmation_pending",
    triggeredSignals,
    customerExplanation,
    explanation,
    createdAt: txn.timestamp,
    updatedAt: txn.timestamp,
  };
}

export function detectFraudAnomalies(transactions: TransactionRecord[]): FraudAlert[] {
  const alerts: FraudAlert[] = [];
  for (const txn of transactions) {
    const alert = evaluateTransactionAnomaly(txn, transactions);
    if (alert) alerts.push(alert);
  }
  return alerts.sort((a, b) => b.anomalyScore - a.anomalyScore);
}
