import { NextResponse } from "next/server";
import {
  getBankSessionFromRequest,
  getBankTokenFromRequest,
  getCustomerSessionFromRequest,
  getCustomerTokenFromRequest,
  isSessionActiveInDb,
} from "@/lib/security/session";
import { ROLE_PERMISSIONS } from "@/lib/security/permissions";

export async function GET(req: Request) {
  const url = new URL(req.url);
  const scope = url.searchParams.get("scope");

  if (scope === "bank") {
    const bank = getBankSessionFromRequest(req);
    if (!bank) {
      return NextResponse.json({ authenticated: false, scope: "bank", employee: null });
    }
    const active = await isSessionActiveInDb(getBankTokenFromRequest(req), "bank");
    if (!active) {
      return NextResponse.json({ authenticated: false, scope: "bank", employee: null });
    }
    return NextResponse.json({
      authenticated: true,
      scope: "bank",
      role: "bank_admin",
      employee: {
        staffId: bank.staffId,
        employeeCode: bank.employeeCode,
        displayName: bank.displayName,
        email: bank.email,
        department: bank.department,
        roleCode: bank.roleCode,
        tenantId: bank.tenantId,
        permissions: ROLE_PERMISSIONS[bank.roleCode] ?? [],
      },
    });
  }

  if (scope === "customer") {
    const cust = getCustomerSessionFromRequest(req);
    if (!cust) {
      return NextResponse.json({ authenticated: false, scope: "customer", customerId: null });
    }
    const active = await isSessionActiveInDb(getCustomerTokenFromRequest(req), "customer");
    if (!active) {
      return NextResponse.json({ authenticated: false, scope: "customer", customerId: null });
    }
    return NextResponse.json({
      authenticated: true,
      scope: "customer",
      role: "customer",
      customerId: cust.customerId,
      tenantId: cust.tenantId,
    });
  }

  // Generic status (returns separate flags, never mixes cookies)
  const cust = getCustomerSessionFromRequest(req);
  const bank = getBankSessionFromRequest(req);
  const custActive = cust ? await isSessionActiveInDb(getCustomerTokenFromRequest(req), "customer") : false;
  const bankActive = bank ? await isSessionActiveInDb(getBankTokenFromRequest(req), "bank") : false;

  return NextResponse.json({
    customerAuthenticated: custActive,
    customerId: custActive ? cust?.customerId ?? null : null,
    bankAuthenticated: bankActive,
    bankRoleCode: bankActive ? bank?.roleCode ?? null : null,
    // Backward-compatibility fields for existing UI checks
    authenticated: bankActive || custActive,
    role: bankActive ? "bank_admin" : custActive ? "customer" : null,
  });
}
