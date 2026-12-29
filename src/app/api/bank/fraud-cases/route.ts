import { NextResponse } from "next/server";
import { getActiveRepository } from "@/repositories";
import { fraudCaseUpdateSchema } from "@/lib/validation/schemas";
import { authorizeBankRequest } from "@/lib/security/session";

export async function POST(req: Request) {
  const auth = authorizeBankRequest(req);
  if (!auth.allowed) return auth.response;
  try {
    const body = await req.json();
    const parsed = fraudCaseUpdateSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "Invalid fraud case update" }, { status: 400 });
    }
    const repo = getActiveRepository();
    const fraudCase = await repo.updateFraudCase(parsed.data);
    return NextResponse.json({ fraudCase });
  } catch {
    return NextResponse.json({ error: "Failed to update fraud case" }, { status: 500 });
  }
}
