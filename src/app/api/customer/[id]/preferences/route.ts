import { NextResponse } from "next/server";
import { preferencesUpdateSchema } from "@/lib/validation/schemas";
import { authorizeCustomerRequestStrict } from "@/lib/security/session";
import { getSupabaseAdmin } from "@/lib/supabase/server";
import { getCustomerBundleFromDb } from "@/services/customer/customer-data-service";

export async function POST(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    const auth = await authorizeCustomerRequestStrict(req, id);
    if (!auth.allowed) return auth.response;

    const body = await req.json();
    const parsed = preferencesUpdateSchema.safeParse({ ...body, customerId: id });
    if (!parsed.success) {
      return NextResponse.json({ error: "Invalid preferences payload" }, { status: 400 });
    }

    const admin = getSupabaseAdmin();
    if (!admin) {
      return NextResponse.json({ error: "Database unavailable" }, { status: 503 });
    }

    const now = new Date().toISOString();
    const prefUpdate: Record<string, unknown> = {
      customer_id: id,
      updated_at: now,
    };
    if (parsed.data.preferredLocale !== undefined) prefUpdate.preferred_locale = parsed.data.preferredLocale;
    if (parsed.data.riskComfort !== undefined) prefUpdate.risk_comfort = parsed.data.riskComfort;
    if (parsed.data.communicationFrequency !== undefined) prefUpdate.communication_frequency = parsed.data.communicationFrequency;
    if (parsed.data.maxActiveRecommendations !== undefined) prefUpdate.max_active_recommendations = parsed.data.maxActiveRecommendations;
    if (parsed.data.darkMode !== undefined) prefUpdate.dark_mode = parsed.data.darkMode;
    if (parsed.data.interestedCategories !== undefined) prefUpdate.interested_categories = parsed.data.interestedCategories;

    await admin
      .from("customer_preferences")
      .upsert(prefUpdate, { onConflict: "customer_id" });

    if (parsed.data.preferredLocale) {
      await admin
        .from("customer_profiles")
        .update({ preferred_locale: parsed.data.preferredLocale, updated_at: now })
        .eq("id", id);
    }

    const data = await getCustomerBundleFromDb({ customerId: id, tenantId: auth.session.tenantId });
    return NextResponse.json({ preferences: data?.bundle.preferences });
  } catch (err) {
    console.error("[preferences POST] error:", err);
    return NextResponse.json({ error: "Failed to update preferences" }, { status: 500 });
  }
}
