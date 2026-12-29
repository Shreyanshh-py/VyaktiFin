import { NextResponse } from "next/server";
import { getRepository } from "@/repositories/demo-repository";
import { journeyUpdateSchema } from "@/lib/validation/schemas";

export async function POST(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    const body = await req.json();
    const parsed = journeyUpdateSchema.safeParse({ ...body, customerId: id });
    if (!parsed.success) {
      return NextResponse.json({ error: "Invalid journey payload" }, { status: 400 });
    }
    const totalSteps =
      parsed.data.type === "onboarding" ? 6 : parsed.data.type === "kyc" ? 4 : 5;
    const repo = getRepository();
    const bundle = await repo.getCustomerBundle(id);
    const journey = await repo.upsertJourney({
      customerId: id,
      type: parsed.data.type,
      currentStep: Math.min(parsed.data.currentStep, totalSteps),
      totalSteps,
      status: parsed.data.status,
      locale: bundle.preferences.preferredLocale,
      data: parsed.data.data,
    });
    return NextResponse.json({ journey });
  } catch {
    return NextResponse.json({ error: "Failed to save journey progress" }, { status: 500 });
  }
}
