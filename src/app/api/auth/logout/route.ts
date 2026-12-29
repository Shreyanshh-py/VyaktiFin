import { NextResponse } from "next/server";
import {
  clearBankCookie,
  clearCustomerCookie,
  getBankTokenFromRequest,
  getCustomerTokenFromRequest,
  revokeSessionToken,
} from "@/lib/security/session";

export async function POST(req: Request) {
  let scope: "customer" | "bank" | "all" = "all";
  try {
    const body = (await req.json().catch(() => ({}))) as { scope?: string };
    if (body?.scope === "customer" || body?.scope === "bank") {
      scope = body.scope;
    }
  } catch {
    scope = "all";
  }

  const res = NextResponse.json({ ok: true, scope });

  if (scope === "customer" || scope === "all") {
    await revokeSessionToken(getCustomerTokenFromRequest(req));
    clearCustomerCookie(res);
  }
  if (scope === "bank" || scope === "all") {
    await revokeSessionToken(getBankTokenFromRequest(req));
    clearBankCookie(res);
  }

  return res;
}
