import { NextResponse } from "next/server";
import { getRepository } from "@/repositories/demo-repository";

export async function GET() {
  try {
    const repo = getRepository();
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
