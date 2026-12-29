import { NextResponse } from "next/server";
import { authorizeBankRequestStrict } from "@/lib/security/session";
import { apiError, getCorrelationId } from "@/lib/security/http";
import { getBankCustomer360 } from "@/services/bank/bank-data-service";

export async function GET(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  const correlationId = getCorrelationId(req);
  const auth = await authorizeBankRequestStrict(req, "customers:read");
  if (!auth.allowed) return auth.response;

  try {
    const { id } = await context.params;
    const data = await getBankCustomer360({
      tenantId: auth.session.tenantId,
      customerId: id,
      staff: auth.session,
      correlationId,
    });
    if (!data) {
      return apiError("Customer not found in authorised tenant.", 404, "CUSTOMER_NOT_FOUND", correlationId);
    }
    const res = NextResponse.json({ ...data, correlationId });
    res.headers.set("x-correlation-id", correlationId);
    return res;
  } catch (err) {
    console.error("[v1/bank/customers/[id]] error:", err);
    return apiError("Failed to load Customer 360.", 500, "CUSTOMER_360_ERROR", correlationId);
  }
}
