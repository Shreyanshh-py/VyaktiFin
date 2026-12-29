import crypto from "node:crypto";
import { NextResponse } from "next/server";
import { getSupabaseAdmin } from "@/lib/supabase/server";
import {
  DEFAULT_TENANT_ID,
  roleHasPermission,
  type StaffPermission,
  type StaffRoleCode,
} from "./permissions";
import { safeEqualString, sha256Hex } from "./password";
import { apiError } from "./http";

/**
 * Strictly separated cookie namespaces for the two independent applications:
 * - Consumer Banking App: `vf_customer_session`
 * - Bank Employee Intelligence Portal: `vf_bank_session`
 */
export const CUSTOMER_COOKIE_NAME = "vf_customer_session";
export const BANK_COOKIE_NAME = "vf_bank_session";

// Legacy alias kept only so logout can clear stale cookies from earlier versions.
export const SESSION_COOKIE_NAME = "vf_demo_session";

export interface CustomerSessionPayload {
  type: "customer";
  sid: string;
  customerId: string;
  userId?: string;
  tenantId: string;
  issuedAt: number;
  expiresAt: number;
}

export interface BankSessionPayload {
  type: "bank";
  sid: string;
  staffId: string;
  userId?: string;
  employeeCode: string;
  displayName: string;
  email: string;
  department: string;
  roleCode: StaffRoleCode;
  tenantId: string;
  issuedAt: number;
  expiresAt: number;
}

export type AnySessionPayload = CustomerSessionPayload | BankSessionPayload;

// In-memory revocation fallback strictly for unit tests / offline mode when Supabase isn't queried.
const localRevokedTokenHashes = new Set<string>();

const FALLBACK_SECRET = crypto
  .createHash("sha256")
  .update(`vyaktifin-local-demo-${process.env.VYAKTIFIN_SESSION_SECRET ?? "v2"}`)
  .digest();

function getSecret(): Buffer {
  const env = process.env.VYAKTIFIN_SESSION_SECRET;
  if (env && env.length >= 16) return Buffer.from(env, "utf-8");
  return FALLBACK_SECRET;
}

export function signSessionToken(payload: AnySessionPayload): string {
  const encoded = Buffer.from(JSON.stringify(payload), "utf-8").toString("base64url");
  const sig = crypto
    .createHmac("sha256", getSecret())
    .update(encoded)
    .digest("base64url");
  return `${encoded}.${sig}`;
}

export function verifySessionToken<T extends AnySessionPayload = AnySessionPayload>(
  token: string | undefined,
  expectedType?: "customer" | "bank"
): T | null {
  if (!token || !token.includes(".")) return null;
  const parts = token.split(".");
  if (parts.length !== 2) return null;
  const [encoded, sig] = parts;
  if (!encoded || !sig) return null;
  const expected = crypto
    .createHmac("sha256", getSecret())
    .update(encoded)
    .digest("base64url");
  const sigBuf = Buffer.from(sig, "utf-8");
  const expBuf = Buffer.from(expected, "utf-8");
  if (sigBuf.length !== expBuf.length) return null;
  if (!crypto.timingSafeEqual(sigBuf, expBuf)) return null;

  const tokenHash = sha256Hex(token);
  if (localRevokedTokenHashes.has(tokenHash)) return null;

  try {
    const parsed = JSON.parse(Buffer.from(encoded, "base64url").toString("utf-8")) as AnySessionPayload;
    if (!parsed || typeof parsed !== "object") return null;
    if (parsed.type !== "customer" && parsed.type !== "bank") return null;
    if (expectedType && parsed.type !== expectedType) return null;
    if (typeof parsed.expiresAt !== "number" || Date.now() > parsed.expiresAt) return null;
    if (typeof parsed.sid !== "string" || typeof parsed.tenantId !== "string") return null;

    if (parsed.type === "customer" && typeof parsed.customerId !== "string") return null;
    if (
      parsed.type === "bank" &&
      (typeof parsed.staffId !== "string" || typeof parsed.roleCode !== "string")
    ) {
      return null;
    }

    return parsed as T;
  } catch {
    return null;
  }
}

export function readCookieValue(cookieHeader: string | null, name: string): string | undefined {
  if (!cookieHeader) return undefined;
  const parts = cookieHeader.split(";");
  for (const part of parts) {
    const trimmed = part.trim();
    if (trimmed.startsWith(`${name}=`)) {
      return decodeURIComponent(trimmed.slice(name.length + 1));
    }
  }
  return undefined;
}

export function getCustomerTokenFromRequest(req: Request): string | undefined {
  return readCookieValue(req.headers.get("cookie"), CUSTOMER_COOKIE_NAME);
}

export function getBankTokenFromRequest(req: Request): string | undefined {
  return readCookieValue(req.headers.get("cookie"), BANK_COOKIE_NAME);
}

export function getCustomerSessionFromRequest(req: Request): CustomerSessionPayload | null {
  return verifySessionToken<CustomerSessionPayload>(getCustomerTokenFromRequest(req), "customer");
}

export function getBankSessionFromRequest(req: Request): BankSessionPayload | null {
  return verifySessionToken<BankSessionPayload>(getBankTokenFromRequest(req), "bank");
}

/**
 * Checks whether a signed token is still active in Postgres `app_sessions`
 * (fail-closed if revoked or expired in DB). Returns true when DB has no record
 * only if `strictDbCheck` is false (e.g., offline unit tests without Supabase).
 */
export async function isSessionActiveInDb(
  token: string | undefined,
  expectedType: "customer" | "bank"
): Promise<boolean> {
  if (!token) return false;
  const tokenHash = sha256Hex(token);
  if (localRevokedTokenHashes.has(tokenHash)) return false;

  const admin = getSupabaseAdmin();
  if (!admin) return true;

  try {
    const { data, error } = await admin
      .from("app_sessions")
      .select("id,session_type,expires_at,revoked_at")
      .eq("token_hash", tokenHash)
      .maybeSingle();

    if (error || !data) return false;
    if (data.session_type !== expectedType) return false;
    if (data.revoked_at) return false;
    if (new Date(String(data.expires_at)).getTime() <= Date.now()) return false;
    return true;
  } catch {
    return false;
  }
}

export async function createPersistedSession(params: {
  payload: AnySessionPayload;
}): Promise<string> {
  const token = signSessionToken(params.payload);
  const tokenHash = sha256Hex(token);
  const admin = getSupabaseAdmin();
  if (admin) {
    const subjectId =
      params.payload.type === "customer"
        ? params.payload.customerId
        : params.payload.staffId;
    const isUuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
    if (isUuid.test(subjectId) && isUuid.test(params.payload.tenantId)) {
      await admin.from("app_sessions").insert({
        id: isUuid.test(params.payload.sid) ? params.payload.sid : crypto.randomUUID(),
        session_type: params.payload.type,
        tenant_id: params.payload.tenantId,
        subject_id: subjectId,
        user_id: params.payload.userId && isUuid.test(params.payload.userId) ? params.payload.userId : null,
        role_code: params.payload.type === "customer" ? "CUSTOMER" : params.payload.roleCode,
        token_hash: tokenHash,
        expires_at: new Date(params.payload.expiresAt).toISOString(),
      });
    }
  }
  return token;
}

export async function revokeSessionToken(token: string | undefined): Promise<void> {
  if (!token) return;
  const tokenHash = sha256Hex(token);
  localRevokedTokenHashes.add(tokenHash);
  const admin = getSupabaseAdmin();
  if (admin) {
    await admin
      .from("app_sessions")
      .update({ revoked_at: new Date().toISOString() })
      .eq("token_hash", tokenHash);
  }
}

export function attachCustomerCookie(res: NextResponse, token: string, maxAgeSeconds = 60 * 60 * 24): void {
  res.cookies.set(CUSTOMER_COOKIE_NAME, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: maxAgeSeconds,
  });
}

export function attachBankCookie(res: NextResponse, token: string, maxAgeSeconds = 60 * 60 * 8): void {
  res.cookies.set(BANK_COOKIE_NAME, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: maxAgeSeconds,
  });
}

export function clearCustomerCookie(res: NextResponse): void {
  res.cookies.set(CUSTOMER_COOKIE_NAME, "", {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: 0,
  });
  res.cookies.set(SESSION_COOKIE_NAME, "", {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: 0,
  });
}

export function clearBankCookie(res: NextResponse): void {
  res.cookies.set(BANK_COOKIE_NAME, "", {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: 0,
  });
  res.cookies.set(SESSION_COOKIE_NAME, "", {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: 0,
  });
}

/**
 * STRICT fail-closed customer authorization.
 * - Unauthenticated (missing/invalid/expired/revoked `vf_customer_session`) -> 401
 * - Wrong customer ID (cross-customer attempt) -> 403
 * - Bank cookie does NOT grant access to customer `/me` endpoints (separate session namespaces!)
 */
export function authorizeCustomerRequest(
  req: Request,
  targetCustomerId?: string
):
  | { allowed: true; session: CustomerSessionPayload }
  | { allowed: false; response: NextResponse } {
  const session = getCustomerSessionFromRequest(req);
  if (!session) {
    return {
      allowed: false,
      response: apiError("Authentication required. Please sign in to your customer account.", 401, "UNAUTHENTICATED"),
    };
  }
  if (targetCustomerId && session.customerId !== targetCustomerId) {
    return {
      allowed: false,
      response: apiError("Forbidden: cross-customer access denied.", 403, "CROSS_CUSTOMER_FORBIDDEN"),
    };
  }
  return { allowed: true, session };
}

export async function authorizeCustomerRequestStrict(
  req: Request,
  targetCustomerId?: string
): Promise<
  | { allowed: true; session: CustomerSessionPayload }
  | { allowed: false; response: NextResponse }
> {
  const base = authorizeCustomerRequest(req, targetCustomerId);
  if (!base.allowed) return base;
  const active = await isSessionActiveInDb(getCustomerTokenFromRequest(req), "customer");
  if (!active) {
    return {
      allowed: false,
      response: apiError("Session expired or revoked. Please sign in again.", 401, "SESSION_REVOKED"),
    };
  }
  return base;
}

/**
 * STRICT fail-closed bank employee authorization with RBAC permission & tenant checks.
 * - Unauthenticated (missing/invalid/expired/revoked `vf_bank_session`) -> 401
 * - Customer cookie NEVER satisfies a bank route -> 401
 * - Missing RBAC permission -> 403
 * - Tenant mismatch -> 403
 */
export function authorizeBankRequest(
  req: Request,
  requiredPermission?: StaffPermission,
  targetTenantId?: string
):
  | { allowed: true; session: BankSessionPayload }
  | { allowed: false; response: NextResponse } {
  const session = getBankSessionFromRequest(req);
  if (!session) {
    return {
      allowed: false,
      response: apiError("Bank employee authentication required.", 401, "BANK_UNAUTHENTICATED"),
    };
  }
  if (targetTenantId && session.tenantId !== targetTenantId) {
    return {
      allowed: false,
      response: apiError("Forbidden: cross-tenant access denied.", 403, "CROSS_TENANT_FORBIDDEN"),
    };
  }
  if (requiredPermission && !roleHasPermission(session.roleCode, requiredPermission)) {
    return {
      allowed: false,
      response: apiError(
        `Forbidden: missing required permission (${requiredPermission}).`,
        403,
        "INSUFFICIENT_PERMISSION"
      ),
    };
  }
  return { allowed: true, session };
}

export async function authorizeBankRequestStrict(
  req: Request,
  requiredPermission?: StaffPermission,
  targetTenantId?: string
): Promise<
  | { allowed: true; session: BankSessionPayload }
  | { allowed: false; response: NextResponse }
> {
  const base = authorizeBankRequest(req, requiredPermission, targetTenantId);
  if (!base.allowed) return base;
  const active = await isSessionActiveInDb(getBankTokenFromRequest(req), "bank");
  if (!active) {
    return {
      allowed: false,
      response: apiError("Bank session expired or revoked. Please sign in again.", 401, "BANK_SESSION_REVOKED"),
    };
  }
  return base;
}

/**
 * Protects internal operational endpoints (`/api/v1/internal/*`).
 * Requires either `x-internal-key` matching `VYAKTIFIN_INTERNAL_API_KEY` (or `CRON_SECRET`),
 * OR an authenticated bank `SUPER_ADMIN` session with `settings:manage`.
 */
export function authorizeInternalRequest(
  req: Request
): { allowed: true; actor: string } | { allowed: false; response: NextResponse } {
  const configuredSecret =
    process.env.VYAKTIFIN_INTERNAL_API_KEY || process.env.CRON_SECRET || "";
  const providedSecret = req.headers.get("x-internal-key") ?? "";
  const authHeader = req.headers.get("authorization") ?? "";
  const bearerSecret = authHeader.startsWith("Bearer ") ? authHeader.slice(7).trim() : "";

  if (configuredSecret.length >= 16) {
    if (
      (providedSecret && safeEqualString(providedSecret, configuredSecret)) ||
      (bearerSecret && safeEqualString(bearerSecret, configuredSecret))
    ) {
      return { allowed: true, actor: "internal_service" };
    }
  }

  const bank = getBankSessionFromRequest(req);
  if (bank && roleHasPermission(bank.roleCode, "settings:manage")) {
    return { allowed: true, actor: bank.employeeCode };
  }

  return {
    allowed: false,
    response: apiError("Forbidden: internal service authentication required.", 401, "INTERNAL_UNAUTHORIZED"),
  };
}

export function buildCustomerSession(params: {
  customerId: string;
  userId?: string;
  tenantId?: string;
  ttlMs?: number;
}): CustomerSessionPayload {
  const now = Date.now();
  return {
    type: "customer",
    sid: crypto.randomUUID(),
    customerId: params.customerId,
    userId: params.userId,
    tenantId: params.tenantId ?? DEFAULT_TENANT_ID,
    issuedAt: now,
    expiresAt: now + (params.ttlMs ?? 24 * 60 * 60 * 1000),
  };
}

export function buildBankSession(params: {
  staffId: string;
  userId?: string;
  employeeCode: string;
  displayName: string;
  email: string;
  department: string;
  roleCode: StaffRoleCode;
  tenantId?: string;
  ttlMs?: number;
}): BankSessionPayload {
  const now = Date.now();
  return {
    type: "bank",
    sid: crypto.randomUUID(),
    staffId: params.staffId,
    userId: params.userId,
    employeeCode: params.employeeCode,
    displayName: params.displayName,
    email: params.email,
    department: params.department,
    roleCode: params.roleCode,
    tenantId: params.tenantId ?? DEFAULT_TENANT_ID,
    issuedAt: now,
    expiresAt: now + (params.ttlMs ?? 8 * 60 * 60 * 1000),
  };
}
