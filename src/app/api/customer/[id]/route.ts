import { NextResponse } from "next/server";
import { getActiveRepository } from "@/repositories";
import { DemoRepository } from "@/repositories/demo-repository";
import { authorizeCustomerRequest } from "@/lib/security/session";
import { getSupabaseAdmin } from "@/lib/supabase/server";

export async function GET(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    const auth = authorizeCustomerRequest(req, id);
    if (!auth.allowed) return auth.response;

    const url = new URL(req.url);
    const windowDaysRaw = Number(url.searchParams.get("windowDays") ?? "180");
    const windowDays = Number.isFinite(windowDaysRaw)
      ? Math.max(7, Math.min(365, windowDaysRaw))
      : 180;

    const repo = getActiveRepository();
    try {
      const [bundle, transactions] = await Promise.all([
        repo.getCustomerBundle(id, windowDays),
        repo.getCustomerTransactions(id, windowDays),
      ]);
      return NextResponse.json({ bundle, transactions });
    } catch {
      // Hydrate from Supabase if local cache reset after cold start
      const admin = getSupabaseAdmin();
      if (admin) {
        const { data: prof } = await admin
          .from("customer_profiles")
          .select("id,user_id,full_name,occupation,city,tier,preferred_locale,account_number_masked,goals")
          .eq("id", id)
          .maybeSingle();
        if (prof) {
          const { data: acc } = await admin
            .from("accounts")
            .select("balance,account_type")
            .eq("customer_id", id)
            .maybeSingle();
          const demo = new DemoRepository();
          const goalsArr = Array.isArray(prof.goals) ? (prof.goals as { title?: string }[]) : [];
          await demo
            .createCustomerAccount({
              fullName: String(prof.full_name),
              email: `${id}@restored.vyaktifin.local`,
              password: "RestoredUser#2026",
              city: String(prof.city),
              tier: (prof.tier ?? "Tier 2") as "Tier 1" | "Tier 2" | "Tier 3",
              accountType: (acc?.account_type ?? "savings") as "savings" | "current",
              occupation: String(prof.occupation),
              locale: (prof.preferred_locale ?? "en") as "en" | "hi" | "gu",
              goalTitle: goalsArr[0]?.title ?? "Emergency Savings Buffer",
              initialDeposit: Number(acc?.balance ?? 25000),
              consentsGranted: [
                "transaction_analysis",
                "personalised_recommendations",
                "financial_wellness",
                "assistant_context",
                "fraud_analysis",
                "communication_preferences",
              ],
              kycSimulated: true,
              forcedId: String(prof.id),
              forcedUserId: String(prof.user_id),
              maskedAccount: String(prof.account_number_masked),
            })
            .catch(() => {});
          const [bundle, transactions] = await Promise.all([
            demo.getCustomerBundle(id, windowDays),
            demo.getCustomerTransactions(id, windowDays),
          ]);
          return NextResponse.json({ bundle, transactions });
        }
      }
      return NextResponse.json({ error: "Customer not found" }, { status: 404 });
    }
  } catch (err) {
    console.error("[customer GET] error:", err);
    return NextResponse.json({ error: "Unable to load customer data" }, { status: 500 });
  }
}
