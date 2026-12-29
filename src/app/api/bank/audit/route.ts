import { NextResponse } from "next/server";
import { getActiveRepository } from "@/repositories";
import { authorizeBankRequest } from "@/lib/security/session";

export async function GET(req: Request) {
  const auth = authorizeBankRequest(req);
  if (!auth.allowed) return auth.response;
  try {
    const url = new URL(req.url);
    const category = url.searchParams.get("category");
    const repo = getActiveRepository();
    const logs = await repo.getAuditLogs(200);
    const filtered =
      category && category !== "all" ? logs.filter((l) => l.category === category) : logs;
    return NextResponse.json({ logs: filtered });
  } catch {
    return NextResponse.json({ error: "Failed to load audit logs" }, { status: 500 });
  }
}
