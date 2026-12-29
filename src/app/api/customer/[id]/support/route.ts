import { NextResponse } from "next/server";
import { getRepository } from "@/repositories/demo-repository";
import { supportRequestSchema } from "@/lib/validation/schemas";

export async function POST(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    const body = await req.json();
    const parsed = supportRequestSchema.safeParse({ ...body, customerId: id });
    if (!parsed.success) {
      return NextResponse.json({ error: "Invalid support request" }, { status: 400 });
    }
    const repo = getRepository();
    const supportRequest = await repo.createSupportRequest(parsed.data);
    return NextResponse.json({ supportRequest });
  } catch {
    return NextResponse.json({ error: "Failed to create support request" }, { status: 500 });
  }
}
