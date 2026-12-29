import type {
  BankAccount,
  ConsentHistoryEntry,
  ConsentPurpose,
  ConsentRecord,
  CustomerPreferences,
  CustomerProfile,
  DemoStoreState,
  FraudAlert,
  JourneyRecord,
  ModelVersionInfo,
  TransactionCategory,
  TransactionRecord,
} from "@/types/domain";
import { PRODUCT_CATALOG } from "./product-catalog";

export const MODEL_VERSIONS: ModelVersionInfo[] = [
  {
    id: "mv_txn",
    component: "Transaction Intelligence",
    version: "vyaktifin-txn-v1.4.0",
    algorithm: "Deterministic rolling-window feature extraction (30d/90d/180d)",
    lastUpdated: "2026-12-15",
    status: "active",
    safeguards: ["Zero LLM involvement in arithmetic", "Currency precision in INR", "Outlier-resistant baseline comparisons"],
  },
  {
    id: "mv_rec",
    component: "Hybrid Recommendation Engine",
    version: "vyaktifin-rec-v1.4.0",
    algorithm: "Hard suitability/consent/stress gates + weighted formula S = 0.30R + 0.25A + 0.20G + 0.15T + 0.10P",
    lastUpdated: "2026-12-18",
    status: "active",
    safeguards: ["Consent gate prior to scoring", "Stress-based lending suppression", "Max frequency cap & dismissal memory", "Deliberate 'No Recommendation' outcome"],
  },
  {
    id: "mv_stress",
    component: "Financial Stress Early-Warning",
    version: "vyaktifin-stress-v1.3.2",
    algorithm: "Multi-signal interpretable heuristic (6 indicators, corroboration required)",
    lastUpdated: "2026-12-14",
    status: "active",
    safeguards: ["Single indicator cannot trigger Elevated", "Non-judgmental supportive messaging", "Human review queue", "Not a default or credit score"],
  },
  {
    id: "mv_fraud",
    component: "Suraksha Fraud Anomaly Detector",
    version: "vyaktifin-fraud-v1.5.0",
    algorithm: "MAD robust deviation + merchant novelty + timing anomaly + short-window velocity",
    lastUpdated: "2026-12-20",
    status: "active",
    safeguards: ["No autonomous account freezing", "Customer verification loop first", "Explainable signal contributions"],
  },
  {
    id: "mv_assistant",
    component: "VyaktiFin Conversational Assistant",
    version: "vyaktifin-chat-v1.2.1",
    algorithm: "Grounded intent-based multilingual engine (EN/HI/GU) + optional server-side LLM adapter",
    lastUpdated: "2026-12-19",
    status: "active",
    safeguards: ["Context strictly scoped to active customer", "Prompt-injection sanitization", "Blocks OTP/password/Aadhaar requests", "Zero transaction execution"],
  },
];

const CONSENT_TEMPLATES: {
  purpose: ConsentPurpose;
  title: string;
  description: string;
  dataCategories: string[];
}[] = [
  {
    purpose: "transaction_analysis",
    title: "Transaction Analysis",
    description: "Analyse your categorised transaction history to show spending patterns, cash-flow trends, and savings rates.",
    dataCategories: ["Transaction amounts", "Categories", "Timestamps", "Merchant labels"],
  },
  {
    purpose: "personalised_recommendations",
    title: "Personalised Recommendations",
    description: "Match illustrative banking products and educational guides to your financial goals and affordability.",
    dataCategories: ["Derived financial features", "Explicit goals", "Product preferences"],
  },
  {
    purpose: "financial_wellness",
    title: "Financial Wellness Insights",
    description: "Generate supportive early alerts when expenses spike, savings decline, or EMI commitments rise.",
    dataCategories: ["Expense growth", "Savings trend", "EMI-to-income ratio", "Balance buffer"],
  },
  {
    purpose: "assistant_context",
    title: "Conversational Assistant Context",
    description: "Allow VyaktiFin Assistant to answer questions using your current demo balance, EMIs, and spending summaries.",
    dataCategories: ["Account balance summary", "Monthly totals", "Upcoming EMI schedule"],
  },
  {
    purpose: "fraud_analysis",
    title: "Fraud & Security Analysis",
    description: "Monitor transactions for unusual amounts, unfamiliar merchants, and atypical timing to surface Suraksha alerts.",
    dataCategories: ["Transaction amounts", "Merchant novelty", "Time of day", "Device tag"],
  },
  {
    purpose: "communication_preferences",
    title: "Optional Communication Preferences",
    description: "Receive helpful monthly summaries and educational nudges in your preferred Indian language.",
    dataCategories: ["Preferred language", "Notification frequency"],
  },
];

function buildMonthDate(monthsAgo: number, day: number, hour = 11, minute = 30): string {
  // Deterministic anchor date so demos behave consistently
  const anchor = new Date("2026-12-28T12:00:00+05:30");
  const d = new Date(anchor.getFullYear(), anchor.getMonth() - monthsAgo, day, hour, minute, 0);
  // Clamp to anchor if in future
  if (d.getTime() > anchor.getTime()) {
    d.setDate(anchor.getDate() - 1);
  }
  return d.toISOString();
}

function makeTxn(
  id: string,
  customerId: string,
  accountId: string,
  amount: number,
  type: "credit" | "debit",
  category: TransactionCategory,
  merchant: string,
  description: string,
  timestamp: string,
  opts?: {
    isRecurring?: boolean;
    isNewMerchant?: boolean;
    deviceTag?: "known_mobile" | "known_web" | "new_device";
    locationCity?: string;
    flaggedForReview?: boolean;
  }
): TransactionRecord {
  return {
    id,
    customerId,
    accountId,
    amount,
    type,
    category,
    merchant,
    description,
    timestamp,
    isRecurring: opts?.isRecurring ?? false,
    isNewMerchant: opts?.isNewMerchant ?? false,
    deviceTag: opts?.deviceTag ?? "known_mobile",
    locationCity: opts?.locationCity,
    flaggedForReview: opts?.flaggedForReview ?? false,
    createdAt: timestamp,
  };
}

function buildRiyaTransactions(customerId: string, accountId: string): TransactionRecord[] {
  const txns: TransactionRecord[] = [];
  let seq = 1;
  for (let m = 5; m >= 0; m--) {
    txns.push(makeTxn(`txn_riya_${seq++}`, customerId, accountId, 78000, "credit", "salary", "Infosys Tech Pvt Ltd (Demo)", "Monthly salary credit", buildMonthDate(m, 1, 9, 15), { isRecurring: true, locationCity: "Pune" }));
    txns.push(makeTxn(`txn_riya_${seq++}`, customerId, accountId, 18000, "debit", "housing", "Oakwood Residency", "Monthly apartment rent", buildMonthDate(m, 3, 10, 0), { isRecurring: true, locationCity: "Pune" }));
    txns.push(makeTxn(`txn_riya_${seq++}`, customerId, accountId, 6800 + (m % 2) * 350, "debit", "groceries", "DMart Fresh", "Monthly groceries & pantry", buildMonthDate(m, 6, 18, 20), { isRecurring: false, locationCity: "Pune" }));
    txns.push(makeTxn(`txn_riya_${seq++}`, customerId, accountId, 3200 + (m % 3) * 180, "debit", "utilities", "MSEDCL & JioFiber", "Electricity and broadband bill", buildMonthDate(m, 8, 12, 10), { isRecurring: true, locationCity: "Pune" }));
    txns.push(makeTxn(`txn_riya_${seq++}`, customerId, accountId, 3900, "debit", "transport", "Metro Pass & Fuel", "Monthly commute", buildMonthDate(m, 11, 8, 45), { isRecurring: false, locationCity: "Pune" }));
    txns.push(makeTxn(`txn_riya_${seq++}`, customerId, accountId, 8000, "debit", "emi", "Two-Wheeler EMI (Demo)", "Monthly vehicle installment", buildMonthDate(m, 12, 11, 0), { isRecurring: true, locationCity: "Pune" }));
    txns.push(makeTxn(`txn_riya_${seq++}`, customerId, accountId, 12000, "debit", "savings", "Auto Goal Transfer", "Long-term savings transfer", buildMonthDate(m, 15, 9, 30), { isRecurring: true, locationCity: "Pune" }));
    txns.push(makeTxn(`txn_riya_${seq++}`, customerId, accountId, 2800 + (m % 2) * 400, "debit", "entertainment", "BookMyShow & Dining", "Weekend outing", buildMonthDate(m, 19, 20, 15), { locationCity: "Pune" }));
    txns.push(makeTxn(`txn_riya_${seq++}`, customerId, accountId, 2400 + (m % 3) * 300, "debit", "shopping", "Ajio / Local Retail", "Apparel & essentials", buildMonthDate(m, 23, 17, 10), { locationCity: "Pune" }));
    txns.push(makeTxn(`txn_riya_${seq++}`, customerId, accountId, 1400, "debit", "healthcare", "Apollo Pharmacy", "Wellness & supplements", buildMonthDate(m, 25, 14, 0), { locationCity: "Pune" }));
  }
  return txns;
}

function buildMeeraTransactions(customerId: string, accountId: string): TransactionRecord[] {
  const txns: TransactionRecord[] = [];
  let seq = 1;
  for (let m = 5; m >= 0; m--) {
    txns.push(makeTxn(`txn_meera_${seq++}`, customerId, accountId, 68000, "credit", "salary", "Horizon Healthcare Services (Demo)", "Monthly salary credit", buildMonthDate(m, 1, 9, 45), { isRecurring: true, locationCity: "Ahmedabad" }));
    // Significant EMI burden: 29,500 / 68,000 = 43.4%
    txns.push(makeTxn(`txn_meera_${seq++}`, customerId, accountId, 22500, "debit", "emi", "Home Loan EMI (Demo)", "Scheduled housing EMI", buildMonthDate(m, 4, 10, 0), { isRecurring: true, locationCity: "Ahmedabad" }));
    txns.push(makeTxn(`txn_meera_${seq++}`, customerId, accountId, 7000, "debit", "emi", "Consumer Appliance EMI (Demo)", "Household installment", buildMonthDate(m, 5, 10, 30), { isRecurring: true, locationCity: "Ahmedabad" }));

    // Recent month (m === 0) sees sharp household + healthcare expense spike (~+35%+)
    const isRecent = m === 0;
    const groceryAmt = isRecent ? 14800 : m === 1 ? 10200 : 8200;
    const utilAmt = isRecent ? 6900 : 3900;
    const healthAmt = isRecent ? 12400 : m === 1 ? 4800 : 1800;
    const schoolAmt = isRecent ? 6500 : 4200;
    const transportAmt = isRecent ? 4600 : 3200;

    txns.push(makeTxn(`txn_meera_${seq++}`, customerId, accountId, groceryAmt, "debit", "groceries", "Reliance Smart Bazaar", isRecent ? "Expanded family groceries" : "Monthly groceries", buildMonthDate(m, 7, 19, 0), { locationCity: "Ahmedabad" }));
    txns.push(makeTxn(`txn_meera_${seq++}`, customerId, accountId, utilAmt, "debit", "utilities", "Torrent Power & Gas", isRecent ? "Seasonal utility surge" : "Monthly utility bills", buildMonthDate(m, 10, 11, 20), { isRecurring: true, locationCity: "Ahmedabad" }));
    txns.push(makeTxn(`txn_meera_${seq++}`, customerId, accountId, healthAmt, "debit", "healthcare", isRecent ? "Sterling Diagnostics & Clinic" : "Family pharmacy", isRecent ? "Unexpected medical & diagnostics" : "Routine pharmacy", buildMonthDate(m, 14, 15, 45), { locationCity: "Ahmedabad" }));
    txns.push(makeTxn(`txn_meera_${seq++}`, customerId, accountId, schoolAmt, "debit", "education", "City Public School", isRecent ? "Term fee & books" : "Monthly tuition", buildMonthDate(m, 16, 13, 0), { isRecurring: true, locationCity: "Ahmedabad" }));
    txns.push(makeTxn(`txn_meera_${seq++}`, customerId, accountId, transportAmt, "debit", "transport", "Fuel & Auto Commute", "Daily travel", buildMonthDate(m, 20, 9, 10), { locationCity: "Ahmedabad" }));
    if (m >= 2) {
      txns.push(makeTxn(`txn_meera_${seq++}`, customerId, accountId, 6000, "debit", "savings", "Family Reserve Transfer", "Monthly reserve savings", buildMonthDate(m, 22, 10, 0), { isRecurring: true, locationCity: "Ahmedabad" }));
    }
  }
  return txns;
}

function buildArjunTransactions(customerId: string, accountId: string): TransactionRecord[] {
  const txns: TransactionRecord[] = [];
  let seq = 1;
  // Irregular freelance income across 6 months (CV > 0.35), manageable expenses
  const monthlyIncomes = [
    { m: 5, amt: 32000, client: "PixelCraft Studio" },
    { m: 4, amt: 88000, client: "Nordic SaaS Retainer" },
    { m: 3, amt: 26000, client: "Local Bakery Website" },
    { m: 2, amt: 74000, client: "FinEdge Design Sprint" },
    { m: 1, amt: 39000, client: "Independent Advisory" },
    { m: 0, amt: 62000, client: "CloudGrid UI Project" },
  ];

  for (const row of monthlyIncomes) {
    const m = row.m;
    txns.push(makeTxn(`txn_arjun_${seq++}`, customerId, accountId, row.amt, "credit", "business_income", row.client, "Freelance project payout", buildMonthDate(m, 4 + (m % 5), 14, 0), { locationCity: "Jaipur" }));
    if (m % 2 === 0) {
      txns.push(makeTxn(`txn_arjun_${seq++}`, customerId, accountId, 11000, "credit", "business_income", "Upwork Direct Settlement", "Secondary design gig", buildMonthDate(m, 18, 16, 20), { locationCity: "Jaipur" }));
    }
    txns.push(makeTxn(`txn_arjun_${seq++}`, customerId, accountId, 14000, "debit", "housing", "Co-Living PG Rent", "Monthly accommodation", buildMonthDate(m, 2, 11, 0), { isRecurring: true, locationCity: "Jaipur" }));
    txns.push(makeTxn(`txn_arjun_${seq++}`, customerId, accountId, 6200 + (m % 3) * 800, "debit", "groceries", "Swiggy Instamart & Local", "Food & groceries", buildMonthDate(m, 8, 20, 0), { locationCity: "Jaipur" }));
    txns.push(makeTxn(`txn_arjun_${seq++}`, customerId, accountId, 2800, "debit", "utilities", "JioFiber & Software Tools", "Work internet & cloud tools", buildMonthDate(m, 10, 12, 30), { isRecurring: true, locationCity: "Jaipur" }));
    txns.push(makeTxn(`txn_arjun_${seq++}`, customerId, accountId, 4100 + (m % 2) * 1400, "debit", "transport", "Cab & Intercity Rail", "Client meetings & travel", buildMonthDate(m, 15, 17, 15), { locationCity: "Jaipur" }));
    txns.push(makeTxn(`txn_arjun_${seq++}`, customerId, accountId, 4800 + (m === 0 ? 3200 : 0), "debit", "shopping", m === 0 ? "Ergonomic Desk Gear" : "Gadgets & clothing", m === 0 ? "One-time studio upgrade" : "Lifestyle purchase", buildMonthDate(m, 21, 18, 45), { locationCity: "Jaipur" }));
    txns.push(makeTxn(`txn_arjun_${seq++}`, customerId, accountId, 5500, "debit", "emi", "Laptop No-Cost EMI (Demo)", "Work laptop installment", buildMonthDate(m, 13, 10, 15), { isRecurring: true, locationCity: "Jaipur" }));
    txns.push(makeTxn(`txn_arjun_${seq++}`, customerId, accountId, 4500, "debit", "entertainment", "Cafes & Weekend Trips", "Dining & leisure", buildMonthDate(m, 24, 21, 0), { locationCity: "Jaipur" }));
  }
  return txns;
}

function buildKavitaTransactions(customerId: string, accountId: string): TransactionRecord[] {
  const txns: TransactionRecord[] = [];
  let seq = 1;
  for (let m = 5; m >= 0; m--) {
    // Frequent small business receipts (sarees & boutique store in Surat)
    txns.push(makeTxn(`txn_kavita_${seq++}`, customerId, accountId, 34000 + (m % 3) * 4500, "credit", "business_income", "Desai Vastra UPI Settlement", "Weekly shop sales deposit", buildMonthDate(m, 2, 18, 0), { isRecurring: true, locationCity: "Surat" }));
    txns.push(makeTxn(`txn_kavita_${seq++}`, customerId, accountId, 28500 + (m % 2) * 3200, "credit", "business_income", "Retail Card & QR Batch", "Mid-month store sales", buildMonthDate(m, 11, 19, 30), { isRecurring: true, locationCity: "Surat" }));
    txns.push(makeTxn(`txn_kavita_${seq++}`, customerId, accountId, 31000 + (m % 2) * 2800, "credit", "business_income", "Wholesale Boutique Order", "Regular buyer payment", buildMonthDate(m, 20, 17, 15), { locationCity: "Surat" }));

    // Expenses
    txns.push(makeTxn(`txn_kavita_${seq++}`, customerId, accountId, 32000, "debit", "transfers", "Surat Textile Suppliers", "Inventory restocking", buildMonthDate(m, 5, 12, 0), { isRecurring: true, locationCity: "Surat" }));
    txns.push(makeTxn(`txn_kavita_${seq++}`, customerId, accountId, 16000, "debit", "housing", "Shop Rent & Utilities", "Monthly store lease", buildMonthDate(m, 6, 10, 30), { isRecurring: true, locationCity: "Surat" }));
    txns.push(makeTxn(`txn_kavita_${seq++}`, customerId, accountId, 9500 + (m % 2) * 600, "debit", "groceries", "D-Mart & Local Market", "Family groceries", buildMonthDate(m, 13, 18, 40), { locationCity: "Surat" }));
    txns.push(makeTxn(`txn_kavita_${seq++}`, customerId, accountId, 4800, "debit", "utilities", "DGVCL Power & Mobile", "Shop and home electricity", buildMonthDate(m, 15, 11, 15), { isRecurring: true, locationCity: "Surat" }));
    txns.push(makeTxn(`txn_kavita_${seq++}`, customerId, accountId, 8500, "debit", "emi", "Shop Expansion EMI (Demo)", "Micro-business equipment EMI", buildMonthDate(m, 16, 10, 0), { isRecurring: true, locationCity: "Surat" }));
    txns.push(makeTxn(`txn_kavita_${seq++}`, customerId, accountId, 7500, "debit", "savings", "Business Continuity Reserve", "Monthly cushion deposit", buildMonthDate(m, 23, 14, 0), { isRecurring: true, locationCity: "Surat" }));
    txns.push(makeTxn(`txn_kavita_${seq++}`, customerId, accountId, 3200, "debit", "education", "College Fees & Books", "Family education", buildMonthDate(m, 25, 11, 45), { locationCity: "Surat" }));
  }
  return txns;
}

function buildAmanTransactions(customerId: string, accountId: string): TransactionRecord[] {
  const txns: TransactionRecord[] = [];
  let seq = 1;
  for (let m = 5; m >= 0; m--) {
    txns.push(makeTxn(`txn_aman_${seq++}`, customerId, accountId, 64000, "credit", "salary", "MetroGrid Logistics (Demo)", "Monthly salary credit", buildMonthDate(m, 1, 9, 0), { isRecurring: true, locationCity: "Indore" }));
    txns.push(makeTxn(`txn_aman_${seq++}`, customerId, accountId, 13500, "debit", "housing", "GreenPark Flats", "Monthly rent", buildMonthDate(m, 3, 10, 30), { isRecurring: true, locationCity: "Indore" }));
    txns.push(makeTxn(`txn_aman_${seq++}`, customerId, accountId, 1850, "debit", "groceries", "Kirana Supermart", "Weekly groceries", buildMonthDate(m, 6, 19, 10), { locationCity: "Indore" }));
    txns.push(makeTxn(`txn_aman_${seq++}`, customerId, accountId, 1620, "debit", "groceries", "Kirana Supermart", "Weekly groceries", buildMonthDate(m, 13, 19, 30), { locationCity: "Indore" }));
    txns.push(makeTxn(`txn_aman_${seq++}`, customerId, accountId, 2100, "debit", "utilities", "MPPKVVCL Power", "Electricity & gas", buildMonthDate(m, 9, 12, 0), { isRecurring: true, locationCity: "Indore" }));
    txns.push(makeTxn(`txn_aman_${seq++}`, customerId, accountId, 1450, "debit", "transport", "HPCL Petrol Pump", "Commute fuel", buildMonthDate(m, 11, 8, 30), { locationCity: "Indore" }));
    txns.push(makeTxn(`txn_aman_${seq++}`, customerId, accountId, 980, "debit", "entertainment", "Pvr & Snacks", "Evening movie", buildMonthDate(m, 17, 20, 0), { locationCity: "Indore" }));
    txns.push(makeTxn(`txn_aman_${seq++}`, customerId, accountId, 1200, "debit", "shopping", "Local Pharmacy & Basics", "Everyday essentials", buildMonthDate(m, 21, 17, 20), { locationCity: "Indore" }));
    txns.push(makeTxn(`txn_aman_${seq++}`, customerId, accountId, 6500, "debit", "savings", "Monthly Savings Pocket", "Routine savings transfer", buildMonthDate(m, 22, 10, 0), { isRecurring: true, locationCity: "Indore" }));
  }

  // Unusual suspicious transaction in the most recent day at 02:18 AM from new merchant & device
  txns.push(
    makeTxn(
      "txn_aman_suspicious_1",
      customerId,
      accountId,
      48500,
      "debit",
      "shopping",
      "NovaEdge Digital Electronics (Unfamiliar)",
      "Late-night high-value online card purchase",
      "2026-12-27T02:18:00+05:30",
      {
        isRecurring: false,
        isNewMerchant: true,
        deviceTag: "new_device",
        locationCity: "Unknown / Remote IP",
        flaggedForReview: true,
      }
    )
  );
  return txns;
}

function buildInitialConsents(customerId: string, now: string): ConsentRecord[] {
  return CONSENT_TEMPLATES.map((tpl) => ({
    id: `cons_${customerId}_${tpl.purpose}`,
    customerId,
    purpose: tpl.purpose,
    title: tpl.title,
    description: tpl.description,
    dataCategories: tpl.dataCategories,
    status: "granted",
    grantedAt: now,
    withdrawnAt: null,
    updatedAt: now,
  }));
}

export function createInitialDemoState(): DemoStoreState {
  const now = "2026-12-28T10:00:00+05:30";

  const profiles: CustomerProfile[] = [
    {
      id: "cust_riya",
      userId: "user_riya",
      fullName: "Riya Sharma",
      displayFirstName: "Riya",
      age: 27,
      occupation: "Software Quality Analyst",
      employmentType: "salaried",
      city: "Pune",
      tier: "Tier 1",
      preferredLocale: "en",
      scenarioId: "healthy_savings",
      scenarioTitle: "Healthy Savings Scenario",
      scenarioSummary:
        "Stable salary, disciplined expenses, and consistent ~33% savings rate. Demonstrates positive savings insights and relevant RD/education recommendations without unnecessary loan pushing.",
      accountNumberMasked: "XXXX XXXX 4821",
      memberSince: "2024-03-14",
      monthlyEmiCommitment: 8000,
      upcomingEmiDate: "2027-01-12",
      avatarInitials: "RS",
      personaBadge: "Consistent Saver",
      goals: [
        {
          id: "goal_riya_1",
          title: "Long-term Wealth & Home Down Payment",
          targetAmount: 800000,
          currentAmount: 265000,
          targetDate: "2029-12-31",
          category: "long_term",
        },
        {
          id: "goal_riya_2",
          title: "6-Month Emergency Cushion",
          targetAmount: 240000,
          currentAmount: 195000,
          targetDate: "2027-06-30",
          category: "emergency",
        },
      ],
      createdAt: now,
      updatedAt: now,
    },
    {
      id: "cust_meera",
      userId: "user_meera",
      fullName: "Meera Patel",
      displayFirstName: "Meera",
      age: 34,
      occupation: "Operations Coordinator",
      employmentType: "salaried",
      city: "Ahmedabad",
      tier: "Tier 2",
      preferredLocale: "en",
      scenarioId: "financial_stress",
      scenarioTitle: "Financial Stress Scenario",
      scenarioSummary:
        "Household and medical expenses jumped over 30%, savings collapsed, and EMIs exceed 43% of income. Demonstrates supportive wellness alerts and complete suppression of promotional lending offers.",
      accountNumberMasked: "XXXX XXXX 7394",
      memberSince: "2022-08-21",
      monthlyEmiCommitment: 29500,
      upcomingEmiDate: "2027-01-04",
      avatarInitials: "MP",
      personaBadge: "Needs Budget Support",
      goals: [
        {
          id: "goal_meera_1",
          title: "Family Medical Buffer",
          targetAmount: 120000,
          currentAmount: 28000,
          targetDate: "2027-11-30",
          category: "family",
        },
      ],
      createdAt: now,
      updatedAt: now,
    },
    {
      id: "cust_arjun",
      userId: "user_arjun",
      fullName: "Arjun Verma",
      displayFirstName: "Arjun",
      age: 25,
      occupation: "Independent Product Designer",
      employmentType: "self_employed",
      city: "Jaipur",
      tier: "Tier 2",
      preferredLocale: "en",
      scenarioId: "irregular_income",
      scenarioTitle: "Irregular Income Scenario",
      scenarioSummary:
        "Variable freelance project payouts between ₹26k and ₹88k/month. Demonstrates cautious affordability checks without falsely labeling irregular earners as distressed.",
      accountNumberMasked: "XXXX XXXX 2150",
      memberSince: "2025-01-10",
      monthlyEmiCommitment: 5500,
      upcomingEmiDate: "2027-01-13",
      avatarInitials: "AV",
      personaBadge: "Irregular Earner",
      goals: [
        {
          id: "goal_arjun_1",
          title: "Dry-Month Income Buffer",
          targetAmount: 180000,
          currentAmount: 64000,
          targetDate: "2027-09-30",
          category: "emergency",
        },
      ],
      createdAt: now,
      updatedAt: now,
    },
    {
      id: "cust_kavita",
      userId: "user_kavita",
      fullName: "Kavita Desai",
      displayFirstName: "Kavita",
      age: 42,
      occupation: "Boutique & Textile Shop Owner",
      employmentType: "small_business",
      city: "Surat",
      tier: "Tier 2",
      preferredLocale: "gu",
      scenarioId: "vernacular_banking",
      scenarioTitle: "Vernacular Banking Scenario (Gujarati)",
      scenarioSummary:
        "Frequent small-business receipts with Gujarati language preference. Demonstrates full Gujarati interface, vernacular assistant responses, and business cash-flow suggestions.",
      accountNumberMasked: "XXXX XXXX 9062",
      memberSince: "2023-05-05",
      monthlyEmiCommitment: 8500,
      upcomingEmiDate: "2027-01-16",
      avatarInitials: "KD",
      personaBadge: "Small Business · GU",
      goals: [
        {
          id: "goal_kavita_1",
          title: "Business Continuity Reserve",
          targetAmount: 300000,
          currentAmount: 145000,
          targetDate: "2028-03-31",
          category: "business",
        },
      ],
      createdAt: now,
      updatedAt: now,
    },
    {
      id: "cust_aman",
      userId: "user_aman",
      fullName: "Aman Khan",
      displayFirstName: "Aman",
      age: 30,
      occupation: "Logistics Supervisor",
      employmentType: "salaried",
      city: "Indore",
      tier: "Tier 3",
      preferredLocale: "en",
      scenarioId: "suspicious_transaction",
      scenarioTitle: "Suspicious Transaction Scenario",
      scenarioSummary:
        "Normally predictable small daily transactions interrupted by a ₹48,500 late-night purchase at an unfamiliar merchant from a new device. Demonstrates explainable anomaly detection and customer verification.",
      accountNumberMasked: "XXXX XXXX 5518",
      memberSince: "2024-07-19",
      monthlyEmiCommitment: 0,
      upcomingEmiDate: "",
      avatarInitials: "AK",
      personaBadge: "Security Alert Active",
      goals: [
        {
          id: "goal_aman_1",
          title: "Family Home Upgrade Fund",
          targetAmount: 250000,
          currentAmount: 98000,
          targetDate: "2028-08-31",
          category: "home",
        },
      ],
      createdAt: now,
      updatedAt: now,
    },
  ];

  const accounts: BankAccount[] = [
    { id: "acc_riya", customerId: "cust_riya", accountType: "savings", accountNumberMasked: "XXXX XXXX 4821", balance: 284500, currency: "INR", updatedAt: now },
    { id: "acc_meera", customerId: "cust_meera", accountType: "savings", accountNumberMasked: "XXXX XXXX 7394", balance: 19400, currency: "INR", updatedAt: now },
    { id: "acc_arjun", customerId: "cust_arjun", accountType: "savings", accountNumberMasked: "XXXX XXXX 2150", balance: 96200, currency: "INR", updatedAt: now },
    { id: "acc_kavita", customerId: "cust_kavita", accountType: "current", accountNumberMasked: "XXXX XXXX 9062", balance: 182400, currency: "INR", updatedAt: now },
    { id: "acc_aman", customerId: "cust_aman", accountType: "savings", accountNumberMasked: "XXXX XXXX 5518", balance: 141300, currency: "INR", updatedAt: now },
  ];

  const transactions: TransactionRecord[] = [
    ...buildRiyaTransactions("cust_riya", "acc_riya"),
    ...buildMeeraTransactions("cust_meera", "acc_meera"),
    ...buildArjunTransactions("cust_arjun", "acc_arjun"),
    ...buildKavitaTransactions("cust_kavita", "acc_kavita"),
    ...buildAmanTransactions("cust_aman", "acc_aman"),
  ];

  const preferences: CustomerPreferences[] = [
    {
      id: "pref_riya",
      customerId: "cust_riya",
      preferredLocale: "en",
      riskComfort: "balanced",
      interestedCategories: ["recurring_deposit", "mutual_fund_education", "fixed_deposit"],
      excludedCategories: ["personal_loan"],
      communicationFrequency: "monthly",
      maxActiveRecommendations: 3,
      darkMode: false,
      updatedAt: now,
    },
    {
      id: "pref_meera",
      customerId: "cust_meera",
      preferredLocale: "en",
      riskComfort: "conservative",
      interestedCategories: ["savings_account", "insurance"],
      excludedCategories: [],
      communicationFrequency: "minimal",
      maxActiveRecommendations: 2,
      darkMode: false,
      updatedAt: now,
    },
    {
      id: "pref_arjun",
      customerId: "cust_arjun",
      preferredLocale: "en",
      riskComfort: "moderate",
      interestedCategories: ["fixed_deposit", "savings_account", "business_toolkit"],
      excludedCategories: [],
      communicationFrequency: "monthly",
      maxActiveRecommendations: 3,
      darkMode: false,
      updatedAt: now,
    },
    {
      id: "pref_kavita",
      customerId: "cust_kavita",
      preferredLocale: "gu",
      riskComfort: "conservative",
      interestedCategories: ["business_toolkit", "recurring_deposit", "fixed_deposit"],
      excludedCategories: ["credit_card"],
      communicationFrequency: "monthly",
      maxActiveRecommendations: 3,
      darkMode: false,
      updatedAt: now,
    },
    {
      id: "pref_aman",
      customerId: "cust_aman",
      preferredLocale: "en",
      riskComfort: "conservative",
      interestedCategories: ["recurring_deposit", "savings_account"],
      excludedCategories: [],
      communicationFrequency: "monthly",
      maxActiveRecommendations: 3,
      darkMode: false,
      updatedAt: now,
    },
  ];

  const consents: ConsentRecord[] = profiles.flatMap((p) => buildInitialConsents(p.id, now));

  const consentHistory: ConsentHistoryEntry[] = profiles.map((p) => ({
    id: `ch_init_${p.id}`,
    customerId: p.id,
    purpose: "transaction_analysis",
    action: "granted",
    actor: p.fullName,
    notes: "Initial granular demo consent granted at profile creation",
    timestamp: p.createdAt,
  }));

  const journeys: JourneyRecord[] = [
    {
      id: "jrn_riya_onb",
      customerId: "cust_riya",
      type: "onboarding",
      currentStep: 6,
      totalSteps: 6,
      status: "completed",
      locale: "en",
      data: { fullName: "Riya Sharma", goal: "Long-term savings" },
      startedAt: "2026-12-10T09:00:00+05:30",
      updatedAt: "2026-12-10T09:12:00+05:30",
    },
    {
      id: "jrn_riya_kyc",
      customerId: "cust_riya",
      type: "kyc",
      currentStep: 4,
      totalSteps: 4,
      status: "completed",
      locale: "en",
      data: { method: "Simulated Video KYC" },
      startedAt: "2026-12-10T09:15:00+05:30",
      updatedAt: "2026-12-10T09:20:00+05:30",
    },
    {
      id: "jrn_meera_onb",
      customerId: "cust_meera",
      type: "onboarding",
      currentStep: 4,
      totalSteps: 6,
      status: "in_progress",
      locale: "en",
      data: { fullName: "Meera Patel", goal: "Budget stability" },
      startedAt: "2026-12-18T11:00:00+05:30",
      updatedAt: "2026-12-18T11:06:00+05:30",
    },
    {
      id: "jrn_arjun_loan",
      customerId: "cust_arjun",
      type: "loan_enquiry",
      currentStep: 2,
      totalSteps: 5,
      status: "abandoned",
      locale: "en",
      data: { category: "Equipment Finance (Illustrative)", requestedAmount: 120000 },
      startedAt: "2026-12-20T15:10:00+05:30",
      updatedAt: "2026-12-20T15:18:00+05:30",
    },
    {
      id: "jrn_kavita_kyc",
      customerId: "cust_kavita",
      type: "kyc",
      currentStep: 4,
      totalSteps: 4,
      status: "completed",
      locale: "gu",
      data: { method: "Simulated DigiLocker Flow" },
      startedAt: "2026-12-22T10:30:00+05:30",
      updatedAt: "2026-12-22T10:37:00+05:30",
    },
    {
      id: "jrn_aman_onb",
      customerId: "cust_aman",
      type: "onboarding",
      currentStep: 6,
      totalSteps: 6,
      status: "completed",
      locale: "en",
      data: { fullName: "Aman Khan", goal: "Home upgrade fund" },
      startedAt: "2026-12-15T14:00:00+05:30",
      updatedAt: "2026-12-15T14:09:00+05:30",
    },
  ];

  // Fraud alerts are populated dynamically by intelligence engine; leave empty initially or computed on read
  const fraudAlerts: FraudAlert[] = [];

  return {
    version: "1.4.0",
    seededAt: now,
    activeCustomerId: "cust_riya",
    activeRole: "customer",
    profiles,
    accounts,
    transactions,
    preferences,
    consents,
    consentHistory,
    productCatalog: PRODUCT_CATALOG,
    recommendationOverrides: {},
    stressReviewOverrides: {
      cust_meera: {
        status: "new",
        notes: "Awaiting supportive check-in review by wellness team.",
        updatedAt: now,
      },
    },
    fraudAlerts,
    fraudCases: [],
    conversations: [],
    journeys,
    supportRequests: [],
    auditLogs: [
      {
        id: "aud_seed_1",
        category: "system",
        actor: "VyaktiFin Seed Service",
        action: "demo_seeded",
        description: "Initialized 5 fictional customer personas with 6 months of deterministic transactions.",
        outcome: "info",
        timestamp: now,
      },
      {
        id: "aud_seed_2",
        category: "recommendation",
        customerId: "cust_meera",
        actor: "vyaktifin-rec-v1.4.0",
        action: "lending_suppressed",
        description: "Suppressed promotional credit/loan products for Meera Patel due to elevated financial stress signals.",
        outcome: "suppressed",
        metadata: { reasonCode: "SUPPRESSED_STRESS" },
        timestamp: now,
      },
      {
        id: "aud_seed_3",
        category: "fraud",
        customerId: "cust_aman",
        actor: "vyaktifin-fraud-v1.5.0",
        action: "anomaly_detected",
        description: "Flagged ₹48,500 late-night purchase from unfamiliar merchant for customer confirmation.",
        outcome: "flagged",
        metadata: { transactionId: "txn_aman_suspicious_1" },
        timestamp: "2026-12-27T02:18:30+05:30",
      },
    ],
    modelVersions: MODEL_VERSIONS,
    dataSharingHistory: [
      {
        id: "dsh_1",
        customerId: "cust_riya",
        recipient: "Internal Intelligence Engine (Demo)",
        purpose: "Transaction categorisation & savings rate",
        date: "2026-12-28",
        status: "Active · First-party only",
      },
      {
        id: "dsh_2",
        customerId: "cust_kavita",
        recipient: "Internal Intelligence Engine (Demo)",
        purpose: "Gujarati cash-flow summaries",
        date: "2026-12-28",
        status: "Active · First-party only",
      },
      {
        id: "dsh_3",
        customerId: "cust_aman",
        recipient: "Suraksha Security Module (Demo)",
        purpose: "Statistical anomaly check",
        date: "2026-12-27",
        status: "Active · First-party only",
      },
    ],
    analyticsEvents: [
      { id: "ae_1", event: "locale_selected", locale: "gu", customerId: "cust_kavita", timestamp: "2026-12-26T10:15:00+05:30" },
      { id: "ae_2", event: "journey_completed", locale: "en", customerId: "cust_riya", timestamp: "2026-12-10T09:20:00+05:30" },
      { id: "ae_3", event: "journey_abandoned", locale: "en", customerId: "cust_arjun", timestamp: "2026-12-20T15:18:00+05:30" },
      { id: "ae_4", event: "locale_selected", locale: "hi", customerId: "cust_meera", timestamp: "2026-12-24T12:00:00+05:30" },
    ],
  };
}
