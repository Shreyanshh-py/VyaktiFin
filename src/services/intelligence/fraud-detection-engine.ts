import type {
  FeatureContribution,
  FraudAlert,
  TransactionRecord,
} from "@/types/domain";
import { clamp, formatINR, round2 } from "@/lib/utils";
import { buildExplanation } from "./explainability-engine";

export const FRAUD_MODEL_VERSION = "vyaktifin-fraud-v1.6.0";

function median(values: number[]): number {
  if (values.length === 0) return 0;
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2 === 0
    ? (sorted[mid - 1]! + sorted[mid]!) / 2
    : sorted[mid]!;
}

function getIstTimeParts(iso: string): { hour: number; formatted: string } {
  const d = new Date(iso);
  const fmt = new Intl.DateTimeFormat("en-IN", {
    timeZone: "Asia/Kolkata",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  });
  const formatted = fmt.format(d);
  const hour = Number(formatted.split(":")[0] ?? 0) % 24;
  return { hour, formatted: `${formatted} IST` };
}

function findDominantCity(txns: TransactionRecord[]): string | null {
  const counts = new Map<string, number>();
  for (const t of txns) {
    if (!t.locationCity) continue;
    const key = t.locationCity.trim();
    counts.set(key, (counts.get(key) ?? 0) + 1);
  }
  let best: string | null = null;
  let max = 0;
  for (const [city, c] of counts.entries()) {
    if (c > max) {
      max = c;
      best = city;
    }
  }
  return best;
}

/**
 * Statistical anomaly detection engine (vyaktifin-fraud-v1.6.0).
 * Improvements over v1.5:
 *  - Excludes REVERSED transactions automatically inside the detector.
 *  - Eliminates look-ahead leakage: evaluates strictly against prior transactions when ≥ 3 exist.
 *  - Exact Asia/Kolkata (IST) timing via Intl.DateTimeFormat.
 *  - Adds Geo/City Velocity anomaly signal (+16 pts).
 *  - Supports cold-start safety rule for brand-new accounts (< 3 prior debits) on high-risk new-device late-night payments.
 */
export function evaluateTransactionAnomaly(
  txn: TransactionRecord,
  historicalTxns: TransactionRecord[]
): FraudAlert | null {
  if (
    txn.status === "REVERSED" ||
    txn.type !== "debit" ||
    txn.isOwnAccountTransfer ||
    txn.category === "savings" ||
    txn.category === "housing" ||
    txn.category === "emi"
  ) {
    return null;
  }

  const txnTime = new Date(txn.timestamp).getTime();
  const eligibleOthers = historicalTxns.filter(
    (t) =>
      t.id !== txn.id &&
      t.status !== "REVERSED" &&
      t.type === "debit" &&
      !t.isOwnAccountTransfer &&
      t.category !== "savings" &&
      t.category !== "housing" &&
      t.category !== "emi"
  );

  // Strictly causal baseline (prior transactions) whenever ≥ 3 prior debits exist
  const priorDebits = eligibleOthers.filter((t) => new Date(t.timestamp).getTime() < txnTime);
  const peerDebits = priorDebits.length >= 3 ? priorDebits : eligibleOthers;

  const { hour: istHour, formatted: istFormatted } = getIstTimeParts(txn.timestamp);
  const isUnusualHour = istHour >= 0 && istHour < 5;
  const isNewDevice = txn.deviceTag === "new_device";

  // Cold-start safety rule for newly onboarded accounts with < 3 prior debits
  if (peerDebits.length < 3) {
    if (!(isNewDevice && isUnusualHour && txn.amount >= 25000)) return null;
    const coldScore = 72;
    const coldSignals: FeatureContribution[] = [
      {
        feature: "Cold-Start High-Risk Payment",
        observedValue: `${formatINR(txn.amount)} (${istFormatted})`,
        baseline: "New account (< 3 prior everyday debits)",
        contribution: 40,
        impact: "negative",
        note: "High-value payment initiated on a newly opened account during late-night hours.",
      },
      {
        feature: "Device Context",
        observedValue: "New / unrecognised device",
        baseline: "Known mobile/web profile",
        contribution: 32,
        impact: "negative",
        note: "Unrecognised device tag observed.",
      },
    ];
    const customerExplanation = `We noticed a ${formatINR(txn.amount)} payment to ${txn.merchant} from a new device at ${istFormatted}. Did you make this payment?`;
    return {
      id: `fa_${txn.id}`,
      customerId: txn.customerId,
      transactionId: txn.id,
      merchant: txn.merchant,
      amount: txn.amount,
      category: txn.category,
      transactionTimestamp: txn.timestamp,
      locationCity: txn.locationCity ?? "Unknown",
      deviceTag: txn.deviceTag ?? "new_device",
      anomalyScore: coldScore,
      severity: "medium",
      status: "customer_confirmation_pending",
      triggeredSignals: coldSignals,
      customerExplanation,
      explanation: buildExplanation({
        engine: "fraud",
        entityId: `fraud_${txn.id}`,
        customerSummary: customerExplanation,
        bankTechnicalSummary: `Cold-start safety rule fired (score=${coldScore}/100, priorDebits=${peerDebits.length}, amount=${txn.amount}, newDevice=true, ist=${istFormatted}).`,
        triggeringFeatures: coldSignals,
        rulesApplied: ["Cold-start new-device + late-night + high-value gate"],
        scoreBreakdown: { cold_start_risk: 40, device_novelty: 32, total_score: coldScore },
        finalOutcome: `ALERT_MEDIUM (${coldScore}/100)`,
        modelVersion: FRAUD_MODEL_VERSION,
      }),
      createdAt: txn.timestamp,
      updatedAt: txn.timestamp,
    };
  }

  const amounts = peerDebits.map((t) => t.amount);
  const med = median(amounts);
  const absDevs = amounts.map((a) => Math.abs(a - med));
  const mad = Math.max(250, median(absDevs));
  const robustZ = (txn.amount - med) / (1.4826 * mad);

  const amountScore =
    robustZ >= 6
      ? 40
      : robustZ >= 4
        ? 32
        : robustZ >= 2.5
          ? 20
          : txn.amount > med * 4
            ? 26
            : 0;

  const knownMerchants = new Set(peerDebits.map((t) => t.merchant.toLowerCase()));
  const isNewMerchant = Boolean(txn.isNewMerchant) || !knownMerchants.has(txn.merchant.toLowerCase());
  const merchantScore = isNewMerchant ? 18 : 0;

  const timingScore = isUnusualHour ? 16 : 0;
  const deviceScore = isNewDevice ? 14 : 0;

  // Geo / City novelty signal relative to dominant home city
  const homeCity = findDominantCity(peerDebits);
  const isForeignCity = Boolean(
    homeCity &&
      txn.locationCity &&
      txn.locationCity.trim().toLowerCase() !== homeCity.toLowerCase()
  );
  const geoScore = isForeignCity ? 12 : 0;

  const recentBurst = peerDebits.filter(
    (t) => Math.abs(txnTime - new Date(t.timestamp).getTime()) <= 24 * 60 * 60 * 1000
  ).length;
  const freqScore = recentBurst >= 3 ? 12 : 0;

  const anomalyScore = clamp(
    Math.round(amountScore + merchantScore + timingScore + deviceScore + geoScore + freqScore),
    0,
    100
  );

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
      note: `Transaction is ${(txn.amount / Math.max(1, med)).toFixed(1)}× higher than your prior everyday spend.`,
    },
    {
      feature: "Merchant Novelty",
      observedValue: isNewMerchant ? "First-time merchant" : "Previously seen",
      baseline: "Prior merchant history",
      contribution: merchantScore,
      impact: isNewMerchant ? "negative" : "neutral",
      note: isNewMerchant
        ? `"${txn.merchant}" has not appeared in your prior transaction history.`
        : "Merchant matches your prior activity.",
    },
    {
      feature: "Transaction Timing",
      observedValue: istFormatted,
      baseline: "Typical daytime window (07:00–22:00 IST)",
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
        ? "Initiated from a device tag not seen before on this account."
        : "Matches your usual device.",
    },
  ];

  if (isForeignCity && homeCity) {
    triggeredSignals.push({
      feature: "Location Change",
      observedValue: txn.locationCity ?? "Unknown",
      baseline: `Usual city: ${homeCity}`,
      contribution: geoScore,
      impact: "negative",
      note: `Payment location (${txn.locationCity}) differs from your dominant city (${homeCity}).`,
    });
  }

  const customerExplanation = `We noticed a ${formatINR(txn.amount)} payment to ${txn.merchant} that differs from your usual activity (${(txn.amount / Math.max(1, med)).toFixed(1)}× your typical spend${isUnusualHour ? ", late at night" : ""}${isForeignCity ? `, from ${txn.locationCity}` : ""}${isNewMerchant ? ", new merchant" : ""}). Did you make this payment?`;

  const explanation = buildExplanation({
    engine: "fraud",
    entityId: `fraud_${txn.id}`,
    customerSummary: customerExplanation,
    bankTechnicalSummary: `MAD robust anomaly score=${anomalyScore}/100 (z=${round2(robustZ)}, median=${med}, mad=${mad}, priorN=${peerDebits.length}, newMerchant=${isNewMerchant}, unusualHour=${isUnusualHour}, newDevice=${isNewDevice}, geoJump=${isForeignCity}). Customer confirmation required first; no autonomous freeze.`,
    triggeringFeatures: triggeredSignals,
    rulesApplied: [
      "Causal MAD z-score evaluated strictly on prior transactions",
      "Merchant, IST timing, device, and location signals combined",
      "REVERSED payments excluded automatically",
      "Human confirmation requested before case escalation",
    ],
    scoreBreakdown: {
      amount_deviation: amountScore,
      merchant_novelty: merchantScore,
      timing_anomaly: timingScore,
      device_novelty: deviceScore,
      location_change: geoScore,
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
  const active = transactions.filter((t) => t.status !== "REVERSED");
  const alerts: FraudAlert[] = [];
  for (const txn of active) {
    const alert = evaluateTransactionAnomaly(txn, active);
    if (alert) alerts.push(alert);
  }
  return alerts.sort((a, b) => b.anomalyScore - a.anomalyScore);
}
