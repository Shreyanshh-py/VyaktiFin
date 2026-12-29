import crypto from "node:crypto";
import { NextResponse } from "next/server";
import type { UserRole } from "@/types/domain";

export const SESSION_COOKIE_NAME = "vf_demo_session";

export interface DemoSession {
  role: UserRole;
  customerId: string;
  issuedAt: number;
}

const FALLBACK_SECRET = crypto
  .createHash("sha256")
  .update(`vyaktifin-local-demo-${process.env.VYAKTIFIN_SESSION_SECRET ?? "v1"}`)
  .digest();

function getSecret(): Buffer {
  const env = process.env.VYAKTIFIN_SESSION_SECRET;
  if (env && env.length >= 16) return Buffer.from(env, "utf-8");
  return FALLBACK_SECRET;
}

export function signSessionToken(session: DemoSession): string {
  const payload = Buffer.from(JSON.stringify(session), "utf-8").toString("base64url");
  const sig = crypto
    .createHmac("sha256", getSecret())
    .update(payload)
    .digest("base64url");
  return `${payload}.${sig}`;
}

export function verifySessionToken(token: string | undefined): DemoSession | null {
  if (!token || !token.includes(".")) return null;
  const [payload, sig] = token.split(".");
  if (!payload || !sig) return null;
  const expected = crypto
    .createHmac("sha256", getSecret())
    .update(payload)
    .digest("base64url");
  const sigBuf = Buffer.from(sig, "utf-8");
  const expBuf = Buffer.from(expected, "utf-8");
  if (sigBuf.length !== expBuf.length) return null;
  if (!crypto.timingSafeEqual(sigBuf, expBuf)) return null;
  try {
    const parsed = JSON.parse(Buffer.from(payload, "base64url").toString("utf-8")) as DemoSession;
    if (
      (parsed.role === "customer" || parsed.role === "bank_admin") &&
      typeof parsed.customerId === "string"
    ) {
      return parsed;
    }
    return null;
  } catch {
    return null;
  }
}

function readCookieValue(cookieHeader: string | null, name: string): string | undefined {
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

export function getSessionFromRequest(req: Request): DemoSession | null {
  const raw = readCookieValue(req.headers.get("cookie"), SESSION_COOKIE_NAME);
  return verifySessionToken(raw);
}

/**
 * Enforces cross-customer isolation when a signed customer session cookie is present.
 * Bank administrators may inspect any customer profile.
 * If no cookie is present yet (initial unauthenticated demo load or curl),
 * callers can decide whether to allow fallback demo read.
 */
export function authorizeCustomerRequest(
  req: Request,
  targetCustomerId: string
): { allowed: true } | { allowed: false; response: NextResponse } {
  const session = getSessionFromRequest(req);
  if (!session) return { allowed: true };
  if (session.role === "bank_admin") return { allowed: true };
  if (session.customerId !== targetCustomerId) {
    return {
      allowed: false,
      response: NextResponse.json(
        { error: "Forbidden: cross-customer access denied." },
        { status: 403 }
      ),
    };
  }
  return { allowed: true };
}

export function authorizeBankRequest(
  req: Request
): { allowed: true } | { allowed: false; response: NextResponse } {
  const session = getSessionFromRequest(req);
  // In zero-config demo mode, direct navigation to /bank without switching cookie still works;
  // an explicit customer-only header/strict mode blocks customer sessions when strict enforcement is enabled.
  if (
    process.env.VYAKTIFIN_STRICT_ROLE_COOKIES === "true" &&
    session &&
    session.role !== "bank_admin"
  ) {
    return {
      allowed: false,
      response: NextResponse.json(
        { error: "Forbidden: bank_admin role required." },
        { status: 403 }
      ),
    };
  }
  return { allowed: true };
}

export function attachSessionCookie(res: NextResponse, session: DemoSession): void {
  res.cookies.set(SESSION_COOKIE_NAME, signSessionToken(session), {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: 60 * 60 * 24,
  });
}
