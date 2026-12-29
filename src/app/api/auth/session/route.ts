import { NextResponse } from "next/server";
import { getSessionFromRequest } from "@/lib/security/session";

export async function GET(req: Request) {
  const session = getSessionFromRequest(req);
  if (!session) {
    return NextResponse.json({ authenticated: false, role: null, customerId: null });
  }
  return NextResponse.json({
    authenticated: true,
    role: session.role,
    customerId: session.customerId,
  });
}
