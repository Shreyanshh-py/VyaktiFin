import { NextResponse } from "next/server";
import { getActiveRepository } from "@/repositories";
import { supportRequestSchema } from "@/lib/validation/schemas";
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
    const parsed = supportRequestSchema.safeParse({ ...body, customerId: id });
    if (!parsed.success) {
      return NextResponse.json({ error: "Invalid support request" }, { status: 400 });
    }
    const repo = getActiveRepository();
    const supportRequest = await repo.createSupportRequest(parsed.data);
    return NextResponse.json({ supportRequest });
  } catch {
    return NextResponse.json({ error: "Failed to create support request" }, { status: 500 });
  }
}
