import { NextResponse } from "next/server";
import { authorizeCustomerRequestStrict } from "@/lib/security/session";
import { apiError, getCorrelationId } from "@/lib/security/http";
import { getCustomerBundleFromDb } from "@/services/customer/customer-data-service";

export async function GET(req: Request) {
  const correlationId = getCorrelationId(req);
  const auth = await authorizeCustomerRequestStrict(req);
  if (!auth.allowed) return auth.response;

  try {
    const url = new URL(req.url);
    const windowDaysRaw = Number(url.searchParams.get("windowDays") ?? "180");
    const windowDays = Number.isFinite(windowDaysRaw)
      ? Math.max(7, Math.min(365, windowDaysRaw))
      : 180;

    const data = await getCustomerBundleFromDb({
      customerId: auth.session.customerId,
      tenantId: auth.session.tenantId,
      windowDays,
    });

    if (!data) {
      return apiError("Customer account not found.", 404, "CUSTOMER_NOT_FOUND", correlationId);
    }

    const res = NextResponse.json({
      ...data,
      dataMode: "SIMULATED_BANKING_DATA",
      correlationId,
    });
    res.headers.set("x-correlation-id", correlationId);
    return res;
  } catch (err) {
    console.error("[v1/me GET] error:", err);
    return apiError("Unable to load customer data.", 500, "CUSTOMER_FETCH_ERROR", correlationId);
  }
}
