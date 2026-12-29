import crypto from "node:crypto";
import { NextResponse } from "next/server";

export function getCorrelationId(req: Request): string {
  const incoming = req.headers.get("x-correlation-id")?.trim();
  if (incoming && /^[a-zA-Z0-9._:-]{6,80}$/.test(incoming)) {
    return incoming;
  }
  return `vf_${crypto.randomUUID()}`;
}

export function apiError(
  error: string,
  status: number,
  code: string,
  correlationId?: string
): NextResponse {
  const cid = correlationId ?? `vf_${crypto.randomUUID()}`;
  const res = NextResponse.json({ error, code, correlationId: cid }, { status });
  res.headers.set("x-correlation-id", cid);
  return res;
}

export function apiOk<T>(data: T, correlationId?: string, status = 200): NextResponse {
  const cid = correlationId ?? `vf_${crypto.randomUUID()}`;
  const res = NextResponse.json(data, { status });
  res.headers.set("x-correlation-id", cid);
  return res;
}

/**
 * Lightweight same-origin check for browser state-changing mutations.
 * Non-browser server/test requests without an Origin header are permitted (still gated by auth cookies or internal secrets).
 */
export function verifySameOrigin(req: Request): boolean {
  const origin = req.headers.get("origin");
  if (!origin) return true;
  const host = req.headers.get("host");
  if (!host) return false;
  try {
    const parsed = new URL(origin);
    return parsed.host === host;
  } catch {
    return false;
  }
}
