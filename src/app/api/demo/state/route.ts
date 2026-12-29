import { NextResponse } from "next/server";
import { getActiveRepository } from "@/repositories";
import { scenarioSwitchSchema } from "@/lib/validation/schemas";
import { attachSessionCookie, getSessionFromRequest } from "@/lib/security/session";

export async function GET(req: Request) {
  try {
    const repo = getActiveRepository();
    const [session, customers] = await Promise.all([
      repo.getActiveSession(),
      repo.listCustomers(),
    ]);
    const existing = getSessionFromRequest(req);
    const res = NextResponse.json({
      session: existing
        ? { activeCustomerId: existing.role === "customer" ? existing.customerId : session.activeCustomerId, activeRole: existing.role }
        : session,
      customers,
    });
    // Preserve signed bank_admin or customer session cookie instead of overwriting it
    if (!existing) {
      attachSessionCookie(res, {
        role: session.activeRole,
        customerId: session.activeCustomerId,
        issuedAt: Date.now(),
      });
    }
    return res;
  } catch {
    return NextResponse.json({ error: "Failed to load demo state" }, { status: 500 });
  }
}

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const parsed = scenarioSwitchSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Invalid scenario switch payload", details: parsed.error.flatten() },
        { status: 400 }
      );
    }
    const repo = getActiveRepository();
    const result = await repo.switchSession(parsed.data);
    const res = NextResponse.json(result);
    attachSessionCookie(res, {
      role: result.activeRole,
      customerId: result.activeCustomerId,
      issuedAt: Date.now(),
    });
    return res;
  } catch (err) {
    const msg = err instanceof Error ? err.message : "Failed to switch session";
    return NextResponse.json({ error: msg }, { status: msg === "CUSTOMER_NOT_FOUND" ? 404 : 500 });
  }
}
