import { NextResponse } from "next/server";
import { getActiveRepository } from "@/repositories";
import { assistantRequestSchema } from "@/lib/validation/schemas";
import { generateAssistantResponse } from "@/services/intelligence/conversational-assistant";
import { checkRateLimit } from "@/lib/security/rate-limit";
import { authorizeCustomerRequest } from "@/lib/security/session";

export async function GET(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    const auth = authorizeCustomerRequest(req, id);
    if (!auth.allowed) return auth.response;
    const url = new URL(req.url);
    const locale = (url.searchParams.get("locale") as "en" | "hi" | "gu") || "en";
    const repo = getActiveRepository();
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
    const auth = authorizeCustomerRequest(req, id);
    if (!auth.allowed) return auth.response;
    const rl = checkRateLimit(`assistant:${id}`, 40, 60_000);
    if (!rl.allowed) {
      return NextResponse.json({ error: "Too many messages. Please pause briefly." }, { status: 429 });
    }
    const body = await req.json();
    const parsed = assistantRequestSchema.safeParse({ ...body, customerId: id });
    if (!parsed.success) {
      return NextResponse.json({ error: "Invalid assistant payload" }, { status: 400 });
    }
    const repo = getActiveRepository();
    if (parsed.data.action === "reset") {
      await repo.resetConversation(id);
      const conversation = await repo.getConversation(id, parsed.data.locale);
      return NextResponse.json({ conversation });
    }

    const [bundle, existingConv] = await Promise.all([
      repo.getCustomerBundle(id),
      repo.getConversation(id, parsed.data.locale),
    ]);
    const recentHistory = existingConv.messages.slice(-6).map((m) => ({
      role: m.role,
      content: m.content,
    }));

    const reply = await generateAssistantResponse(
      parsed.data.message,
      bundle,
      parsed.data.locale,
      recentHistory
    );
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
