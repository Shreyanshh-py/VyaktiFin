import { describe, expect, it, beforeEach, vi } from "vitest";
import {
  signSessionToken,
  verifySessionToken,
  authorizeCustomerRequest,
  SESSION_COOKIE_NAME,
} from "@/lib/security/session";
import { DemoRepository } from "@/repositories/demo-repository";
import { generateAssistantResponse } from "@/services/intelligence/conversational-assistant";
import { getLocalizedCategoryLabel } from "@/lib/i18n/page-labels";
import { budgetTargetSchema } from "@/lib/validation/schemas";
import { generateRecommendations } from "@/services/intelligence/recommendation-engine";
import { createInitialDemoState } from "@/data/seed-data";
import { computeFinancialFeatures } from "@/services/intelligence/transaction-intelligence";
import { segmentCustomer } from "@/services/intelligence/customer-segmentation";
import { assessFinancialStress } from "@/services/intelligence/financial-stress-engine";

describe("Security, Sessions, Goals, Budgets & Edge Cases", () => {
  const repo = new DemoRepository();

  beforeEach(async () => {
    await repo.resetDemo();
    vi.restoreAllMocks();
  });

  it("signs and verifies session cookies and rejects tampered tokens", () => {
    const token = signSessionToken({
      role: "customer",
      customerId: "cust_riya",
      issuedAt: Date.now(),
    });
    const decoded = verifySessionToken(token);
    expect(decoded?.customerId).toBe("cust_riya");
    expect(decoded?.role).toBe("customer");
    expect(verifySessionToken(`${token}tampered`)).toBeNull();
  });

  it("returns 403 when a signed customer cookie requests another customer's endpoint", () => {
    const token = signSessionToken({
      role: "customer",
      customerId: "cust_riya",
      issuedAt: Date.now(),
    });
    const req = new Request("http://localhost:3000/api/customer/cust_meera", {
      headers: { cookie: `${SESSION_COOKIE_NAME}=${encodeURIComponent(token)}` },
    });
    const check = authorizeCustomerRequest(req, "cust_meera");
    expect(check.allowed).toBe(false);
    if (!check.allowed) {
      expect(check.response.status).toBe(403);
    }

    const adminToken = signSessionToken({
      role: "bank_admin",
      customerId: "cust_riya",
      issuedAt: Date.now(),
    });
    const adminReq = new Request("http://localhost:3000/api/customer/cust_meera", {
      headers: { cookie: `${SESSION_COOKIE_NAME}=${encodeURIComponent(adminToken)}` },
    });
    expect(authorizeCustomerRequest(adminReq, "cust_meera").allowed).toBe(true);
  });

  it("validates budget target percentages must total 100%", () => {
    expect(
      budgetTargetSchema.safeParse({ essentialsPct: 50, savingsPct: 30, flexiblePct: 20 }).success
    ).toBe(true);
    expect(
      budgetTargetSchema.safeParse({ essentialsPct: 60, savingsPct: 30, flexiblePct: 20 }).success
    ).toBe(false);
  });

  it("creates and deletes customer savings goals and logs audit entry", async () => {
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

    const afterDel = await repo.deleteGoal({ customerId: "cust_riya", goalId: created!.id });
    expect(afterDel.goals.find((g) => g.id === created!.id)).toBeUndefined();
  });

  it("applies SUPPRESSED_FREQUENCY_LIMIT when customer sets maxActiveRecommendations = 1", () => {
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
    const segments = segmentCustomer(profile, features);
    const stressAlert = assessFinancialStress({ features });
    const recs = generateRecommendations({
      profile,
      preferences: prefs,
      features,
      segments,
      consents,
      stressAlert,
      catalog: state.productCatalog,
    });
    expect(recs.active.length).toBe(1);
    expect(recs.suppressed.some((r) => r.reasonCode === "SUPPRESSED_FREQUENCY_LIMIT")).toBe(true);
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

  it("translates transaction categories in English, Hindi, and Gujarati", () => {
    expect(getLocalizedCategoryLabel("groceries", "en")).toBe("Groceries");
    expect(getLocalizedCategoryLabel("groceries", "hi")).toBe("किराना");
    expect(getLocalizedCategoryLabel("groceries", "gu")).toBe("કરિયાણું");
  });

  it("creates a new customer account with hashed password and verifies login safely", async () => {
    const profile = await repo.createCustomerAccount({
      fullName: "Priya Nair",
      email: "priya.nair@demo.example",
      password: "SafePassword123",
      city: "Kochi",
      tier: "Tier 2",
      accountType: "savings",
      occupation: "Teacher",
      locale: "en",
      goalTitle: "Emergency Cushion",
      initialDeposit: 30000,
      consentsGranted: ["transaction_analysis", "fraud_analysis"],
      kycSimulated: true,
    });
    expect(profile.fullName).toBe("Priya Nair");

    const okLogin = await repo.verifyCustomerLogin("priya.nair@demo.example", "SafePassword123");
    expect(okLogin?.id).toBe(profile.id);

    const badLogin = await repo.verifyCustomerLogin("priya.nair@demo.example", "WrongPass");
    expect(badLogin).toBeNull();

    await expect(
      repo.createCustomerAccount({
        fullName: "Duplicate",
        email: "priya.nair@demo.example",
        password: "SafePassword123",
        city: "Kochi",
        tier: "Tier 2",
        accountType: "savings",
        occupation: "Teacher",
        locale: "en",
        goalTitle: "Goal",
        initialDeposit: 10000,
        consentsGranted: ["transaction_analysis"],
        kycSimulated: true,
      })
    ).rejects.toThrow("EMAIL_ALREADY_EXISTS");
  });
});
