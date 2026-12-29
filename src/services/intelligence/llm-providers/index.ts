export interface LlmTurn {
  role: "user" | "assistant";
  content: string;
}

export interface LlmCallOptions {
  systemPrompt: string;
  userMessage: string;
  history: LlmTurn[];
  timeoutMs?: number;
}

async function fetchWithTimeout(
  url: string,
  init: RequestInit,
  timeoutMs = 8000
): Promise<Response> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetch(url, { ...init, signal: controller.signal });
  } finally {
    clearTimeout(timer);
  }
}

export async function callOpenAI(opts: LlmCallOptions): Promise<string | null> {
  const key = process.env.OPENAI_API_KEY;
  if (!key) return null;
  const res = await fetchWithTimeout(
    "https://api.openai.com/v1/chat/completions",
    {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${key}`,
      },
      body: JSON.stringify({
        model: process.env.VYAKTIFIN_LLM_MODEL || "gpt-4o-mini",
        temperature: 0.2,
        max_tokens: 350,
        messages: [
          { role: "system", content: opts.systemPrompt },
          ...opts.history.slice(-6),
          { role: "user", content: opts.userMessage },
        ],
      }),
    },
    opts.timeoutMs
  );
  if (!res.ok) return null;
  const json = (await res.json()) as {
    choices?: { message?: { content?: string } }[];
  };
  return json.choices?.[0]?.message?.content?.trim() ?? null;
}

export async function callAnthropic(opts: LlmCallOptions): Promise<string | null> {
  const key = process.env.ANTHROPIC_API_KEY;
  if (!key) return null;
  const res = await fetchWithTimeout(
    "https://api.anthropic.com/v1/messages",
    {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-api-key": key,
        "anthropic-version": "2023-06-01",
      },
      body: JSON.stringify({
        model: process.env.VYAKTIFIN_LLM_MODEL || "claude-3-5-haiku-latest",
        max_tokens: 350,
        system: opts.systemPrompt,
        messages: [
          ...opts.history.slice(-6),
          { role: "user", content: opts.userMessage },
        ],
      }),
    },
    opts.timeoutMs
  );
  if (!res.ok) return null;
  const json = (await res.json()) as {
    content?: { type?: string; text?: string }[];
  };
  return json.content?.find((b) => b.type === "text")?.text?.trim() ?? null;
}

export async function callGemini(opts: LlmCallOptions): Promise<string | null> {
  const key = process.env.GEMINI_API_KEY;
  if (!key) return null;
  const model = process.env.VYAKTIFIN_LLM_MODEL || "gemini-2.0-flash";
  const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent?key=${encodeURIComponent(key)}`;
  const contents = [
    ...opts.history.slice(-6).map((t) => ({
      role: t.role === "assistant" ? "model" : "user",
      parts: [{ text: t.content }],
    })),
    { role: "user", parts: [{ text: opts.userMessage }] },
  ];
  const res = await fetchWithTimeout(
    url,
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        system_instruction: { parts: [{ text: opts.systemPrompt }] },
        contents,
        generationConfig: { temperature: 0.2, maxOutputTokens: 350 },
      }),
    },
    opts.timeoutMs
  );
  if (!res.ok) return null;
  const json = (await res.json()) as {
    candidates?: { content?: { parts?: { text?: string }[] } }[];
  };
  return json.candidates?.[0]?.content?.parts?.[0]?.text?.trim() ?? null;
}
