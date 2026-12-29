import { NextResponse } from "next/server";
import { authorizeBankRequestStrict } from "@/lib/security/session";
import { apiError, getCorrelationId } from "@/lib/security/http";
import { getBankOverviewFromDb } from "@/services/bank/bank-data-service";

export async function GET(req: Request) {
  const correlationId = getCorrelationId(req);
  const auth = await authorizeBankRequestStrict(req, "customers:read");
  if (!auth.allowed) return auth.response;

  try {
    const overview = await getBankOverviewFromDb(auth.session.tenantId);
    if (!overview) {
      return apiError("Database unavailable.", 503, "DB_UNAVAILABLE", correlationId);
    }
    const res = NextResponse.json({ overview, correlationId });
    res.headers.set("x-correlation-id", correlationId);
    return res;
  } catch (err) {
    console.error("[v1/bank/overview] error:", err);
    return apiError("Failed to load bank overview.", 500, "BANK_OVERVIEW_ERROR", correlationId);
  }
}
