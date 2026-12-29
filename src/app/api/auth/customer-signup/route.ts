import { NextResponse } from "next/server";
import { z } from "zod";
import { DemoRepository } from "@/repositories/demo-repository";
import { attachSessionCookie } from "@/lib/security/session";

const signupSchema = z.object({
  fullName: z.string().min(2).max(100),
  email: z.string().email().max(150),
  password: z.string().min(6).max(100),
  city: z.string().min(2).max(80),
  tier: z.enum(["Tier 1", "Tier 2", "Tier 3"]).default("Tier 2"),
  accountType: z.enum(["savings", "current"]).default("savings"),
  occupation: z.string().min(2).max(100).default("Salaried Professional"),
  locale: z.enum(["en", "hi", "gu"]).default("en"),
  goalTitle: z.string().min(2).max(100).default("Emergency Savings Buffer"),
  initialDeposit: z.number().min(1000).max(10_000_000).default(25000),
  consentsGranted: z
    .array(
      z.enum([
        "transaction_analysis",
        "personalised_recommendations",
        "financial_wellness",
        "assistant_context",
        "fraud_analysis",
        "communication_preferences",
      ])
    )
    .default(["transaction_analysis", "fraud_analysis"]),
  kycSimulated: z.boolean().default(true),
});

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const parsed = signupSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Please check all required account opening fields.", details: parsed.error.flatten() },
        { status: 400 }
      );
    }
    // IMPORTANT: Never accept or persist raw PAN or Aadhaar numbers in server logs/DB.
    const repo = new DemoRepository();
    const profile = await repo.createCustomerAccount(parsed.data);
    const res = NextResponse.json({ profile, ok: true });
    attachSessionCookie(res, {
      role: "customer",
      customerId: profile.id,
      issuedAt: Date.now(),
    });
    return res;
  } catch (err) {
    const msg = err instanceof Error ? err.message : "Signup failed";
    if (msg === "EMAIL_ALREADY_EXISTS") {
      return NextResponse.json(
        { error: "An account with this email already exists. Please sign in instead." },
        { status: 409 }
      );
    }
    return NextResponse.json({ error: "Unable to create demo account." }, { status: 500 });
  }
}
