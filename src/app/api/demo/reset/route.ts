import { NextResponse } from "next/server";
import { getActiveRepository } from "@/repositories";
import { authorizeBankRequestStrict } from "@/lib/security/session";

export async function POST(req: Request) {
  const auth = await authorizeBankRequestStrict(req, "settings:manage");
  if (!auth.allowed) return auth.response;

  try {
    const repo = getActiveRepository();
    await repo.resetDemo();
    return NextResponse.json({ ok: true, message: "Demo data restored to original seeded state." });
  } catch {
    return NextResponse.json({ error: "Failed to reset demo data" }, { status: 500 });
  }
}
