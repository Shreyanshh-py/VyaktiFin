import { NextResponse } from "next/server";
import { getRepository } from "@/repositories/demo-repository";
import { assistantRequestSchema } from "@/lib/validation/schemas";
import { generateAssistantResponse } from "@/services/intelligence/conversational-assistant";
import { checkRateLimit } from "@/lib/security/rate-limit";

export async function GET(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    const url = new URL(req.url);
    const locale = (url.searchParams.get("locale") as "en" | "hi" | "gu") || "en";
    const repo = getRepository();
    const conversation = await repo.getConversation(id, locale);
    return NextResponse.json({ conversation });
  } catch {
    return NextResponse.json({ error: "Failed to load conversation" }, { status: 500 });
  }
}

export async function POST(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    const rl = checkRateLimit(`assistant:${id}`, 40, 60_000);
    if (!rl.allowed) {
      return NextResponse.json({ error: "Too many messages. Please pause briefly." }, { status: 429 });
    }
    const body = await req.json();
    const parsed = assistantRequestSchema.safeParse({ ...body, customerId: id });
    if (!parsed.success) {
      return NextResponse.json({ error: "Invalid assistant payload" }, { status: 400 });
    }
    const repo = getRepository();
    if (parsed.data.action === "reset") {
      await repo.resetConversation(id);
      const conversation = await repo.getConversation(id, parsed.data.locale);
      return NextResponse.json({ conversation });
    }

    const bundle = await repo.getCustomerBundle(id);
    const reply = await generateAssistantResponse(parsed.data.message, bundle, parsed.data.locale);
    const conversation = await repo.appendAssistantExchange({
      customerId: id,
      locale: parsed.data.locale,
      userMessage: parsed.data.message,
      assistantMessage: reply.content,
      providerUsed: reply.providerUsed,
      suggestedLinks: reply.suggestedLinks,
    });
    return NextResponse.json({ conversation, reply });
  } catch {
    return NextResponse.json({ error: "Assistant service unavailable" }, { status: 500 });
  }
}
