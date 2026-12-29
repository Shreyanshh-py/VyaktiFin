import { NextResponse } from "next/server";
import { authorizeBankRequestStrict } from "@/lib/security/session";
import { apiError, getCorrelationId } from "@/lib/security/http";
import { listBankCustomersPaginated } from "@/services/bank/bank-data-service";

export async function GET(req: Request) {
  const correlationId = getCorrelationId(req);
  const auth = await authorizeBankRequestStrict(req, "customers:read");
  if (!auth.allowed) return auth.response;

  try {
    const url = new URL(req.url);
    const result = await listBankCustomersPaginated({
      tenantId: auth.session.tenantId,
      search: url.searchParams.get("search") ?? undefined,
      locale: url.searchParams.get("locale") ?? undefined,
      accountStatus: url.searchParams.get("status") ?? undefined,
      page: Number(url.searchParams.get("page") ?? "1") || 1,
      pageSize: Number(url.searchParams.get("pageSize") ?? "20") || 20,
    });
    const res = NextResponse.json({ ...result, correlationId });
    res.headers.set("x-correlation-id", correlationId);
    return res;
  } catch (err) {
    console.error("[v1/bank/customers] error:", err);
    return apiError("Failed to load customer directory.", 500, "DIRECTORY_ERROR", correlationId);
  }
}
