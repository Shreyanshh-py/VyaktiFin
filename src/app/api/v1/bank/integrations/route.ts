import { NextResponse } from "next/server";
import { authorizeBankRequestStrict } from "@/lib/security/session";
import { getCorrelationId } from "@/lib/security/http";
import { getIntegrationRegistry } from "@/integrations";

export async function GET(req: Request) {
  const correlationId = getCorrelationId(req);
  const auth = await authorizeBankRequestStrict(req, "settings:manage");
  if (!auth.allowed) return auth.response;

  const integrations = getIntegrationRegistry();
  const res = NextResponse.json({ integrations, correlationId });
  res.headers.set("x-correlation-id", correlationId);
  return res;
}
