import { NextResponse } from "next/server";
import { getActiveRepository } from "@/repositories";
import { authorizeCustomerRequest } from "@/lib/security/session";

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
    const [bundle, transactions] = await Promise.all([
      repo.getCustomerBundle(id, windowDays),
      repo.getCustomerTransactions(id, windowDays),
    ]);
    return NextResponse.json({ bundle, transactions });
  } catch (err) {
    const msg = err instanceof Error ? err.message : "Error";
    return NextResponse.json(
      { error: msg.startsWith("CUSTOMER_NOT_FOUND") ? "Customer not found" : "Unable to load customer data" },
      { status: msg.startsWith("CUSTOMER_NOT_FOUND") ? 404 : 500 }
    );
  }
}
