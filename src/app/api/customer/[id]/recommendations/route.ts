import { NextResponse } from "next/server";
import { getActiveRepository } from "@/repositories";
import { recommendationActionSchema } from "@/lib/validation/schemas";
import { authorizeCustomerRequest } from "@/lib/security/session";

export async function POST(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    const auth = authorizeCustomerRequest(req, id);
    if (!auth.allowed) return auth.response;
    const body = await req.json();
    const parsed = recommendationActionSchema.safeParse({ ...body, customerId: id });
    if (!parsed.success) {
      return NextResponse.json({ error: "Invalid recommendation action" }, { status: 400 });
    }
    const repo = getActiveRepository();
    await repo.updateRecommendationStatus({
      customerId: id,
      recommendationId: parsed.data.recommendationId,
      status: parsed.data.action,
    });
    const bundle = await repo.getCustomerBundle(id);
    return NextResponse.json({
      recommendations: bundle.recommendations,
      suppressedRecommendations: bundle.suppressedRecommendations,
    });
  } catch {
    return NextResponse.json({ error: "Failed to update recommendation" }, { status: 500 });
  }
}
