import { NextResponse } from "next/server";
import { getRepository } from "@/repositories/demo-repository";
import { fraudCaseUpdateSchema } from "@/lib/validation/schemas";

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const parsed = fraudCaseUpdateSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "Invalid fraud case update" }, { status: 400 });
    }
    const repo = getRepository();
    const fraudCase = await repo.updateFraudCase(parsed.data);
    return NextResponse.json({ fraudCase });
  } catch {
    return NextResponse.json({ error: "Failed to update fraud case" }, { status: 500 });
  }
}
