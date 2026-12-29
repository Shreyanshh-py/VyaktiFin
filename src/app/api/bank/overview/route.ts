import { NextResponse } from "next/server";
import { getActiveRepository } from "@/repositories";
import { authorizeBankRequestStrict } from "@/lib/security/session";
import { getBankOverviewFromDb } from "@/services/bank/bank-data-service";

export async function GET(req: Request) {
  const auth = await authorizeBankRequestStrict(req, "customers:read");
  if (!auth.allowed) return auth.response;
  try {
    const dbOverview = await getBankOverviewFromDb(auth.session.tenantId);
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
      overview: dbOverview
        ? {
            ...overview,
            totalCustomers: dbOverview.totalCustomers,
            activeCustomerProfiles: dbOverview.activeCustomerProfiles,
            recommendationsGenerated: Math.max(dbOverview.recommendationsGenerated, overview.recommendationsGenerated),
            stressAlertsElevated: Math.max(dbOverview.stressAlertsElevated, overview.stressAlertsElevated),
            suspiciousTransactions: Math.max(dbOverview.suspiciousTransactions, overview.suspiciousTransactions),
            totalTransactionVolume: dbOverview.totalTransactionVolume,
            totalSimulatedDeposits: dbOverview.totalSimulatedDeposits,
            pendingOutboxEvents: dbOverview.pendingOutboxEvents,
            recentActivity: dbOverview.recentActivity.length > 0 ? dbOverview.recentActivity : overview.recentActivity,
          }
        : overview,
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
