import { NextResponse } from "next/server";
import { getActiveRepository } from "@/repositories";
import { preferencesUpdateSchema } from "@/lib/validation/schemas";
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
    const parsed = preferencesUpdateSchema.safeParse({ ...body, customerId: id });
    if (!parsed.success) {
      return NextResponse.json({ error: "Invalid preferences payload" }, { status: 400 });
    }
    const updates = {
      preferredLocale: parsed.data.preferredLocale,
      riskComfort: parsed.data.riskComfort,
      communicationFrequency: parsed.data.communicationFrequency,
      maxActiveRecommendations: parsed.data.maxActiveRecommendations,
      darkMode: parsed.data.darkMode,
      interestedCategories: parsed.data.interestedCategories,
    };
    const cleaned = Object.fromEntries(
      Object.entries(updates).filter(([, v]) => v !== undefined)
    );
    const repo = getActiveRepository();
    const preferences = await repo.updatePreferences({ customerId: id, updates: cleaned });
    return NextResponse.json({ preferences });
  } catch {
    return NextResponse.json({ error: "Failed to update preferences" }, { status: 500 });
  }
}
