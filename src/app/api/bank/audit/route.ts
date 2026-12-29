import { NextResponse } from "next/server";
import { getRepository } from "@/repositories/demo-repository";

export async function GET(req: Request) {
  try {
    const url = new URL(req.url);
    const category = url.searchParams.get("category");
    const repo = getRepository();
    const logs = await repo.getAuditLogs(200);
    const filtered =
      category && category !== "all" ? logs.filter((l) => l.category === category) : logs;
    return NextResponse.json({ logs: filtered });
  } catch {
    return NextResponse.json({ error: "Failed to load audit logs" }, { status: 500 });
  }
}
