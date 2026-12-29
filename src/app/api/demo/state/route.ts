import { NextResponse } from "next/server";
import { getRepository } from "@/repositories/demo-repository";
import { scenarioSwitchSchema } from "@/lib/validation/schemas";

export async function GET() {
  try {
    const repo = getRepository();
    const [session, customers] = await Promise.all([
      repo.getActiveSession(),
      repo.listCustomers(),
    ]);
    return NextResponse.json({ session, customers });
  } catch {
    return NextResponse.json({ error: "Failed to load demo state" }, { status: 500 });
  }
}

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const parsed = scenarioSwitchSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Invalid scenario switch payload", details: parsed.error.flatten() },
        { status: 400 }
      );
    }
    const repo = getRepository();
    const result = await repo.switchSession(parsed.data);
    return NextResponse.json(result);
  } catch (err) {
    const msg = err instanceof Error ? err.message : "Failed to switch session";
    return NextResponse.json({ error: msg }, { status: msg === "CUSTOMER_NOT_FOUND" ? 404 : 500 });
  }
}
