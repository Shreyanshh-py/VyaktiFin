import { NextResponse } from "next/server";
import { getActiveRepository } from "@/repositories";
import { budgetTargetSchema } from "@/lib/validation/schemas";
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
    const parsed = budgetTargetSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "Budget allocations must total 100%." }, { status: 400 });
    }
    const repo = getActiveRepository();
    const preferences = await repo.updatePreferences({
      customerId: id,
      updates: {
        budgetTarget: {
          ...parsed.data,
          updatedAt: new Date().toISOString(),
        },
      },
    });
    return NextResponse.json({ preferences });
  } catch {
    return NextResponse.json({ error: "Failed to save budget plan" }, { status: 500 });
  }
}
