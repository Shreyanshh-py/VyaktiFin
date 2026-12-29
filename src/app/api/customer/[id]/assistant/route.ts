import { NextResponse } from "next/server";
import { assistantRequestSchema } from "@/lib/validation/schemas";
import { generateAssistantResponse } from "@/services/intelligence/conversational-assistant";
import { checkRateLimit } from "@/lib/security/rate-limit";
import { authorizeCustomerRequestStrict } from "@/lib/security/session";
import { getSupabaseAdmin } from "@/lib/supabase/server";
import { getCustomerBundleFromDb } from "@/services/customer/customer-data-service";

async function loadOrCreateConversation(customerId: string, locale: "en" | "hi" | "gu") {
  const admin = getSupabaseAdmin();
  if (!admin) {
    return { id: `conv_${customerId}`, customerId, locale, messages: [], updatedAt: new Date().toISOString() };
  }

  let { data: conv } = await admin
    .from("assistant_conversations")
    .select("id,customer_id,locale,updated_at")
    .eq("customer_id", customerId)
    .order("created_at", { ascending: false })
    .limit(1)
    .maybeSingle();

  if (!conv) {
    const { data: created } = await admin
      .from("assistant_conversations")
      .insert({ customer_id: customerId, locale })
      .select("id,customer_id,locale,updated_at")
      .single();
    conv = created;
  }

  if (!conv) {
    return { id: `conv_${customerId}`, customerId, locale, messages: [], updatedAt: new Date().toISOString() };
  }

  const { data: msgs } = await admin
    .from("assistant_messages")
    .select("id,conversation_id,role,content,locale,provider_used,created_at")
    .eq("conversation_id", String(conv.id))
    .order("created_at", { ascending: true })
    .limit(60);

  return {
    id: String(conv.id),
    customerId: String(conv.customer_id),
    locale: String(conv.locale) as "en" | "hi" | "gu",
    messages: (msgs ?? []).map((m) => ({
      id: String(m.id),
      conversationId: String(m.conversation_id),
      role: String(m.role) as "user" | "assistant",
      content: String(m.content),
      locale: String(m.locale) as "en" | "hi" | "gu",
      providerUsed: String(m.provider_used) as "deterministic_fallback" | "openai" | "anthropic" | "gemini",
      timestamp: String(m.created_at),
    })),
    updatedAt: String(conv.updated_at),
  };
}

export async function GET(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    const auth = await authorizeCustomerRequestStrict(req, id);
    if (!auth.allowed) return auth.response;

    const url = new URL(req.url);
    const locale = (url.searchParams.get("locale") as "en" | "hi" | "gu") || "en";
    const conversation = await loadOrCreateConversation(id, locale);
    return NextResponse.json({ conversation });
  } catch (err) {
    console.error("[assistant GET] error:", err);
    return NextResponse.json({ error: "Failed to load conversation" }, { status: 500 });
  }
}

export async function POST(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    const auth = await authorizeCustomerRequestStrict(req, id);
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

    const admin = getSupabaseAdmin();
    if (!admin) {
      return NextResponse.json({ error: "Database unavailable" }, { status: 503 });
    }

    if (parsed.data.action === "reset") {
      const existing = await loadOrCreateConversation(id, parsed.data.locale);
      if (/^[0-9a-f-]{36}$/i.test(existing.id)) {
        await admin.from("assistant_messages").delete().eq("conversation_id", existing.id);
      }
      const fresh = await loadOrCreateConversation(id, parsed.data.locale);
      return NextResponse.json({ conversation: fresh });
    }

    const [data, existingConv] = await Promise.all([
      getCustomerBundleFromDb({ customerId: id, tenantId: auth.session.tenantId }),
      loadOrCreateConversation(id, parsed.data.locale),
    ]);

    if (!data) {
      return NextResponse.json({ error: "Customer not found" }, { status: 404 });
    }

    const recentHistory = existingConv.messages.slice(-6).map((m) => ({
      role: m.role,
      content: m.content,
    }));

    const reply = await generateAssistantResponse(
      parsed.data.message,
      data.bundle,
      parsed.data.locale,
      recentHistory
    );

    if (/^[0-9a-f-]{36}$/i.test(existingConv.id)) {
      await admin.from("assistant_messages").insert([
        {
          conversation_id: existingConv.id,
          role: "user",
          content: parsed.data.message,
          locale: parsed.data.locale,
          provider_used: "deterministic_fallback",
        },
        {
          conversation_id: existingConv.id,
          role: "assistant",
          content: reply.content,
          locale: parsed.data.locale,
          provider_used: reply.providerUsed,
        },
      ]);
      await admin
        .from("assistant_conversations")
        .update({ locale: parsed.data.locale, updated_at: new Date().toISOString() })
        .eq("id", existingConv.id);
    }

    await admin.from("audit_logs").insert({
      tenant_id: auth.session.tenantId,
      customer_id: id,
      category: "assistant",
      actor: `customer:${id.slice(0, 8)}`,
      action: "assistant_message_exchanged",
      description: `Multilingual assistant replied in ${parsed.data.locale.toUpperCase()} via ${reply.providerUsed}.`,
      outcome: "info",
    });

    const updatedConv = await loadOrCreateConversation(id, parsed.data.locale);
    return NextResponse.json({ conversation: updatedConv, reply });
  } catch (err) {
    console.error("[assistant POST] error:", err);
    return NextResponse.json({ error: "Assistant service unavailable" }, { status: 500 });
  }
}
