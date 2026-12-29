import { NextResponse } from "next/server";
import { getActiveRepository } from "@/repositories";
import { authorizeBankRequest } from "@/lib/security/session";

export async function GET(req: Request) {
  const auth = authorizeBankRequest(req);
  if (!auth.allowed) return auth.response;
  try {
    const repo = getActiveRepository();
    const [overview, bundles, journeys, fraudCases, modelVersions, analyticsEvents] =
      await Promise.all([
        repo.getBankOverview(),
        repo.getAllCustomerBundles(),
        repo.getAllJourneys(),
        repo.getAllFraudCases(),
        repo.getModelVersions(),
        repo.getAnalyticsEvents(),
      ]);
    return NextResponse.json({
      overview,
      bundles,
      journeys,
      fraudCases,
      modelVersions,
      analyticsEvents,
    });
  } catch {
    return NextResponse.json({ error: "Failed to load bank intelligence overview" }, { status: 500 });
  }
}
