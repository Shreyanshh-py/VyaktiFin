import { NextResponse } from "next/server";
import { getRepository } from "@/repositories/demo-repository";
import { fraudResponseSchema } from "@/lib/validation/schemas";
import { checkRateLimit } from "@/lib/security/rate-limit";

export async function POST(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    const rl = checkRateLimit(`fraud:${id}`, 30, 60_000);
    if (!rl.allowed) {
      return NextResponse.json({ error: "Rate limit exceeded. Please try again shortly." }, { status: 429 });
    }
    const body = await req.json();
    const parsed = fraudResponseSchema.safeParse({ ...body, customerId: id });
    if (!parsed.success) {
      return NextResponse.json({ error: "Invalid fraud verification action" }, { status: 400 });
    }
    const repo = getRepository();
    const result = await repo.respondToFraudAlert(parsed.data);
    const bundle = await repo.getCustomerBundle(id);
    return NextResponse.json({ ...result, fraudAlerts: bundle.fraudAlerts, fraudCases: bundle.fraudCases });
  } catch {
    return NextResponse.json({ error: "Failed to record verification" }, { status: 500 });
  }
}

export async function PUT(
  _req: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    const repo = getRepository();
    const txn = await repo.triggerSuspiciousTransaction(id);
    const bundle = await repo.getCustomerBundle(id);
    return NextResponse.json({ transaction: txn, fraudAlerts: bundle.fraudAlerts });
  } catch {
    return NextResponse.json({ error: "Failed to simulate suspicious transaction" }, { status: 500 });
  }
}
