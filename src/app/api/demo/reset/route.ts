import { NextResponse } from "next/server";
import { getRepository } from "@/repositories/demo-repository";

export async function POST() {
  try {
    const repo = getRepository();
    await repo.resetDemo();
    return NextResponse.json({ ok: true, message: "Demo state restored to original seeded data." });
  } catch {
    return NextResponse.json({ error: "Failed to reset demo state" }, { status: 500 });
  }
}
