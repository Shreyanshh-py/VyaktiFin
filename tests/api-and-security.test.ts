import { describe, expect, it, beforeEach, vi } from "vitest";
import {
  signSessionToken,
  verifySessionToken,
  authorizeCustomerRequest,
  authorizeBankRequest,
  authorizeInternalRequest,
  buildCustomerSession,
  buildBankSession,
  CUSTOMER_COOKIE_NAME,
  BANK_COOKIE_NAME,
} from "@/lib/security/session";
import { DEFAULT_TENANT_ID, OTHER_TENANT_ID } from "@/lib/security/permissions";
import { hashPassword, verifyPassword } from "@/lib/security/password";
import { DemoRepository } from "@/repositories/demo-repository";
import { generateAssistantResponse } from "@/services/intelligence/conversational-assistant";
import { getLocalizedCategoryLabel } from "@/lib/i18n/page-labels";
import { budgetTargetSchema } from "@/lib/validation/schemas";
import { generateRecommendations } from "@/services/intelligence/recommendation-engine";
import { createInitialDemoState } from "@/data/seed-data";
import { computeFinancialFeatures } from "@/services/intelligence/transaction-intelligence";
import { segmentCustomer } from "@/services/intelligence/customer-segmentation";
import { assessFinancialStress } from "@/services/intelligence/financial-stress-engine";
import {
  detectOwnAccountTransfer,
  detectRefund,
  inferCategory,
  normalizedTransactionSchema,
} from "@/services/transactions/ingestion";
import { computeRetryBackoffMs } from "@/workers/events/processor";
import { executeAssistantTool } from "@/services/intelligence/assistant-tools";
import { getIntegrationRegistry } from "@/integrations";

describe("Security, Separate Portals, RBAC & Session Isolation (All 12 Cases)", () => {
  const repo = new DemoRepository();

  beforeEach(async () => {
    await repo.resetDemo();
    vi.restoreAllMocks();
  });

  it("1. unauthenticated user cannot access protected customer APIs (401)", () => {
    const req = new Request("http://localhost:3000/api/v1/me");
    const check = authorizeCustomerRequest(req, "cust_riya");
    expect(check.allowed).toBe(false);
    if (!check.allowed) expect(check.response.status).toBe(401);
  });

  it("2. unauthenticated user cannot access protected bank APIs (401)", () => {
    const req = new Request("http://localhost:3000/api/v1/bank/overview");
    const check = authorizeBankRequest(req, "customers:read");
    expect(check.allowed).toBe(false);
    if (!check.allowed) expect(check.response.status).toBe(401);
  });

  it("3 & 4. customer cookie NEVER grants access to bank APIs (401)", () => {
    const custToken = signSessionToken(buildCustomerSession({ customerId: "cust_riya" }));
    const req = new Request("http://localhost:3000/api/v1/bank/overview", {
      headers: { cookie: `${CUSTOMER_COOKIE_NAME}=${encodeURIComponent(custToken)}` },
    });
    const check = authorizeBankRequest(req, "customers:read");
    expect(check.allowed).toBe(false);
    if (!check.allowed) expect(check.response.status).toBe(401);
  });

  it("5 & 6. customer cannot retrieve another customer's data or spoof customer IDs (403)", () => {
    const custToken = signSessionToken(buildCustomerSession({ customerId: "cust_riya" }));
    const req = new Request("http://localhost:3000/api/customer/cust_meera", {
      headers: { cookie: `${CUSTOMER_COOKIE_NAME}=${encodeURIComponent(custToken)}` },
    });
    const check = authorizeCustomerRequest(req, "cust_meera");
    expect(check.allowed).toBe(false);
    if (!check.allowed) expect(check.response.status).toBe(403);

    // Same customer succeeds
    const ownReq = new Request("http://localhost:3000/api/customer/cust_riya", {
      headers: { cookie: `${CUSTOMER_COOKIE_NAME}=${encodeURIComponent(custToken)}` },
    });
    expect(authorizeCustomerRequest(ownReq, "cust_riya").allowed).toBe(true);
  });

  it("7. bank employee cookie is strictly isolated from customer /me cookie namespace", () => {
    const bankToken = signSessionToken(
      buildBankSession({
        staffId: "staff_1",
        employeeCode: "EMP-VF-001",
        displayName: "Analyst",
        email: "analyst@vyaktifin.demo",
        department: "Risk",
        roleCode: "SUPER_ADMIN",
      })
    );
    const req = new Request("http://localhost:3000/api/v1/me", {
      headers: { cookie: `${BANK_COOKIE_NAME}=${encodeURIComponent(bankToken)}` },
    });
    const check = authorizeCustomerRequest(req);
    expect(check.allowed).toBe(false);
    if (!check.allowed) expect(check.response.status).toBe(401);
  });

  it("8. employee without fraud:manage cannot modify fraud cases (403)", () => {
    const riskToken = signSessionToken(
      buildBankSession({
        staffId: "staff_2",
        employeeCode: "EMP-VF-002",
        displayName: "Priya",
        email: "wellness@vyaktifin.demo",
        department: "Wellness",
        roleCode: "RISK_ANALYST",
      })
    );
    const req = new Request("http://localhost:3000/api/bank/fraud-cases", {
      headers: { cookie: `${BANK_COOKIE_NAME}=${encodeURIComponent(riskToken)}` },
    });
    const fraudCheck = authorizeBankRequest(req, "fraud:manage");
    expect(fraudCheck.allowed).toBe(false);
    if (!fraudCheck.allowed) expect(fraudCheck.response.status).toBe(403);
    expect(authorizeBankRequest(req, "wellness:review").allowed).toBe(true);
  });

  it("9. employee without wellness:review cannot modify wellness reviews (403)", () => {
    const fraudToken = signSessionToken(
      buildBankSession({
        staffId: "staff_3",
        employeeCode: "EMP-VF-003",
        displayName: "Rohan",
        email: "fraud@vyaktifin.demo",
        department: "Fraud",
        roleCode: "FRAUD_ANALYST",
      })
    );
    const req = new Request("http://localhost:3000/api/bank/stress-review", {
      headers: { cookie: `${BANK_COOKIE_NAME}=${encodeURIComponent(fraudToken)}` },
    });
    const wellnessCheck = authorizeBankRequest(req, "wellness:review");
    expect(wellnessCheck.allowed).toBe(false);
    if (!wellnessCheck.allowed) expect(wellnessCheck.response.status).toBe(403);
    expect(authorizeBankRequest(req, "fraud:manage").allowed).toBe(true);
  });

  it("10. employee cannot access another tenant (403)", () => {
    const bankToken = signSessionToken(
      buildBankSession({
        staffId: "staff_1",
        employeeCode: "EMP-VF-001",
        displayName: "Analyst",
        email: "analyst@vyaktifin.demo",
        department: "Risk",
        roleCode: "SUPER_ADMIN",
        tenantId: DEFAULT_TENANT_ID,
      })
    );
    const req = new Request("http://localhost:3000/api/v1/bank/customers", {
      headers: { cookie: `${BANK_COOKIE_NAME}=${encodeURIComponent(bankToken)}` },
    });
    const check = authorizeBankRequest(req, "customers:read", OTHER_TENANT_ID);
    expect(check.allowed).toBe(false);
    if (!check.allowed) expect(check.response.status).toBe(403);
  });

  it("11 & 12. rejects tampered tokens, expired sessions, and protects internal endpoints", () => {
    const expired = signSessionToken(
      buildCustomerSession({ customerId: "cust_riya", ttlMs: -5000 })
    );
    expect(verifySessionToken(expired, "customer")).toBeNull();

    const valid = signSessionToken(buildCustomerSession({ customerId: "cust_riya" }));
    expect(verifySessionToken(`${valid}tampered`, "customer")).toBeNull();
    expect(verifySessionToken(valid, "bank")).toBeNull();

    const internalReq = new Request("http://localhost:3000/api/v1/internal/events/process");
    expect(authorizeInternalRequest(internalReq).allowed).toBe(false);
  });

  it("hashes and verifies staff passwords using scrypt timing-safe check", () => {
    const h = hashPassword("StrongPass@2026");
    expect(h.startsWith("scrypt:")).toBe(true);
    expect(verifyPassword("StrongPass@2026", h)).toBe(true);
    expect(verifyPassword("WrongPass", h)).toBe(false);
  });

  it("validates budget targets, goals, categories, and frequency suppression", async () => {
    expect(
      budgetTargetSchema.safeParse({ essentialsPct: 50, savingsPct: 30, flexiblePct: 20 }).success
    ).toBe(true);
    expect(
      budgetTargetSchema.safeParse({ essentialsPct: 60, savingsPct: 30, flexiblePct: 20 }).success
    ).toBe(false);

    const updated = await repo.addGoal({
      customerId: "cust_riya",
      title: "Higher Education Fund",
      targetAmount: 300000,
      currentAmount: 45000,
      targetDate: "2028-06-30",
      category: "education",
    });
    const created = updated.goals.find((g) => g.title === "Higher Education Fund");
    expect(created).toBeDefined();
    await repo.deleteGoal({ customerId: "cust_riya", goalId: created!.id });

    expect(getLocalizedCategoryLabel("groceries", "en")).toBe("Groceries");
    expect(getLocalizedCategoryLabel("groceries", "hi")).toBe("किराना");
    expect(getLocalizedCategoryLabel("groceries", "gu")).toBe("કરિયાણું");

    const state = createInitialDemoState();
    const profile = state.profiles.find((p) => p.id === "cust_riya")!;
    const account = state.accounts.find((a) => a.customerId === "cust_riya")!;
    const prefs = { ...state.preferences.find((p) => p.customerId === "cust_riya")!, maxActiveRecommendations: 1 };
    const consents = state.consents.filter((c) => c.customerId === "cust_riya");
    const txns = state.transactions.filter((t) => t.customerId === "cust_riya");
    const features = computeFinancialFeatures({
      customerId: "cust_riya",
      currentBalance: account.balance,
      transactions: txns,
      monthlyEmiFallback: profile.monthlyEmiCommitment,
    });
    const recs = generateRecommendations({
      profile,
      preferences: prefs,
      features,
      segments: segmentCustomer(profile, features),
      consents,
      stressAlert: assessFinancialStress({ features }),
      catalog: state.productCatalog,
    });
    expect(recs.active.length).toBe(1);
    expect(recs.suppressed.some((r) => r.reasonCode === "SUPPRESSED_FREQUENCY_LIMIT")).toBe(true);
  });

  it("excludes REVERSED transactions & own-account transfers and offsets refunds", () => {
    const base = {
      id: "t1",
      customerId: "c1",
      accountId: "a1",
      createdAt: "2026-12-01T00:00:00Z",
      isRecurring: false,
    };
    const features = computeFinancialFeatures({
      customerId: "c1",
      currentBalance: 100000,
      transactions: [
        { ...base, id: "t1", amount: 50000, type: "credit", category: "salary", merchant: "Emp", description: "Salary", timestamp: "2026-12-01T09:00:00Z", status: "POSTED" },
        { ...base, id: "t2", amount: 10000, type: "debit", category: "groceries", merchant: "DMart", description: "Groceries", timestamp: "2026-12-03T10:00:00Z", status: "POSTED" },
        { ...base, id: "t3", amount: 2000, type: "credit", category: "shopping", merchant: "Refund", description: "Return refund", timestamp: "2026-12-04T10:00:00Z", status: "POSTED", isRefund: true },
        { ...base, id: "t4", amount: 9000, type: "debit", category: "utilities", merchant: "Failed Bill", description: "Reversed", timestamp: "2026-12-05T10:00:00Z", status: "REVERSED" },
        { ...base, id: "t5", amount: 15000, type: "debit", category: "transfers", merchant: "Self Transfer", description: "Own account", timestamp: "2026-12-06T10:00:00Z", status: "POSTED", isOwnAccountTransfer: true },
      ],
    });
    expect(features.avgMonthlyIncome).toBe(50000);
    expect(features.avgMonthlyExpenses).toBe(8000); // 10,000 - 2,000 refund; reversed & own-transfer excluded!
  });

  it("normalises ingestion transactions, detects refunds/transfers, computes outbox backoff & registry", async () => {
    const parsed = normalizedTransactionSchema.safeParse({
      tenantId: DEFAULT_TENANT_ID,
      customerId: "22222222-2222-4222-8222-222222222201",
      accountId: "33333333-3333-4333-8333-333333333301",
      sourceTransactionId: "tx_001",
      amount: 1200,
      direction: "CREDIT",
      merchantName: "Myntra Refund",
      transactionTimestamp: "2026-12-28T10:00:00+05:30",
    });
    expect(parsed.success).toBe(true);
    if (parsed.success) {
      expect(detectRefund(parsed.data)).toBe(true);
      expect(detectOwnAccountTransfer(parsed.data)).toBe(false);
      expect(inferCategory(undefined, "DMart Pune", "Monthly groceries", "DEBIT")).toBe("groceries");
    }

    expect(computeRetryBackoffMs(1)).toBe(15_000);
    expect(computeRetryBackoffMs(2)).toBe(30_000);
    expect(computeRetryBackoffMs(10)).toBe(15 * 60_000);

    const bundle = await repo.getCustomerBundle("cust_riya");
    const okTool = await executeAssistantTool({
      tool: "get_monthly_spending",
      bundle,
      hasAssistantConsent: true,
    });
    expect(okTool.ok).toBe(true);

    const blockedTool = await executeAssistantTool({
      tool: "get_monthly_spending",
      bundle,
      hasAssistantConsent: false,
    });
    expect(blockedTool.ok).toBe(false);

    const registry = getIntegrationRegistry();
    expect(registry.some((i) => i.id === "account_aggregator" && i.mode === "NOT_CONFIGURED")).toBe(true);
  });

  it("gracefully falls back to deterministic assistant if external LLM provider fails", async () => {
    const prevProvider = process.env.VYAKTIFIN_LLM_PROVIDER;
    const prevKey = process.env.ANTHROPIC_API_KEY;
    process.env.VYAKTIFIN_LLM_PROVIDER = "anthropic";
    process.env.ANTHROPIC_API_KEY = "sk-test-invalid";
    vi.stubGlobal("fetch", vi.fn().mockRejectedValue(new Error("timeout")));

    try {
      const bundle = await repo.getCustomerBundle("cust_riya");
      const reply = await generateAssistantResponse("How much did I spend this month?", bundle, "en");
      expect(reply.providerUsed).toBe("deterministic_fallback");
      expect(reply.content).toContain("₹");
    } finally {
      process.env.VYAKTIFIN_LLM_PROVIDER = prevProvider;
      process.env.ANTHROPIC_API_KEY = prevKey;
    }
  });
});
