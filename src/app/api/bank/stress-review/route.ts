import { NextResponse } from "next/server";
import { getActiveRepository } from "@/repositories";
import { stressReviewSchema } from "@/lib/validation/schemas";
import { authorizeBankRequest } from "@/lib/security/session";

export async function POST(req: Request) {
  const auth = authorizeBankRequest(req);
  if (!auth.allowed) return auth.response;
  try {
    const body = await req.json();
    const parsed = stressReviewSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "Invalid stress review payload" }, { status: 400 });
    }
    const repo = getActiveRepository();
    await repo.updateStressReview(parsed.data);
    const bundle = await repo.getCustomerBundle(parsed.data.customerId);
    return NextResponse.json({ stressAlert: bundle.stressAlert });
  } catch {
    return NextResponse.json({ error: "Failed to update stress review" }, { status: 500 });
  }
}
