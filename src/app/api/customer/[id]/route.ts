import { NextResponse } from "next/server";
import { authorizeCustomerRequestStrict } from "@/lib/security/session";
import { getCustomerBundleFromDb } from "@/services/customer/customer-data-service";

export async function GET(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    const auth = await authorizeCustomerRequestStrict(req, id);
    if (!auth.allowed) return auth.response;

    const url = new URL(req.url);
    const windowDaysRaw = Number(url.searchParams.get("windowDays") ?? "180");
    const windowDays = Number.isFinite(windowDaysRaw)
      ? Math.max(7, Math.min(365, windowDaysRaw))
      : 180;

    const data = await getCustomerBundleFromDb({
      customerId: id,
      tenantId: auth.session.tenantId,
      windowDays,
    });
    if (!data) {
      return NextResponse.json({ error: "Customer not found" }, { status: 404 });
    }
    return NextResponse.json({
      bundle: data.bundle,
      transactions: data.transactions,
      notifications: data.notifications,
      dataMode: "SIMULATED_BANKING_DATA",
    });
  } catch (err) {
    console.error("[customer GET] error:", err);
    return NextResponse.json({ error: "Unable to load customer data" }, { status: 500 });
  }
}
