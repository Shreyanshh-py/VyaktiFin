import { NextResponse } from "next/server";
import { getRepository } from "@/repositories/demo-repository";
import { stressReviewSchema } from "@/lib/validation/schemas";

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const parsed = stressReviewSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "Invalid stress review payload" }, { status: 400 });
    }
    const repo = getRepository();
    await repo.updateStressReview(parsed.data);
    const bundle = await repo.getCustomerBundle(parsed.data.customerId);
    return NextResponse.json({ stressAlert: bundle.stressAlert });
  } catch {
    return NextResponse.json({ error: "Failed to update stress review" }, { status: 500 });
  }
}
