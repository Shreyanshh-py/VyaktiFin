import { NextResponse } from "next/server";
import { getActiveRepository } from "@/repositories";
import { goalCreateSchema, goalDeleteSchema } from "@/lib/validation/schemas";
import { authorizeCustomerRequest } from "@/lib/security/session";

export async function POST(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    const auth = authorizeCustomerRequest(req, id);
    if (!auth.allowed) return auth.response;
    const body = await req.json();
    const parsed = goalCreateSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "Invalid goal payload", details: parsed.error.flatten() }, { status: 400 });
    }
    const repo = getActiveRepository();
    const profile = await repo.addGoal({ customerId: id, ...parsed.data });
    const bundle = await repo.getCustomerBundle(id);
    return NextResponse.json({ profile, bundle });
  } catch {
    return NextResponse.json({ error: "Failed to create savings goal" }, { status: 500 });
  }
}

export async function DELETE(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    const auth = authorizeCustomerRequest(req, id);
    if (!auth.allowed) return auth.response;
    const body = await req.json();
    const parsed = goalDeleteSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "Invalid goal delete payload" }, { status: 400 });
    }
    const repo = getActiveRepository();
    const profile = await repo.deleteGoal({ customerId: id, goalId: parsed.data.goalId });
    return NextResponse.json({ profile });
  } catch {
    return NextResponse.json({ error: "Failed to delete savings goal" }, { status: 500 });
  }
}
