import { NextResponse, type NextRequest } from "next/server";
import { readLimitedBody, sameOriginBrowserRequest } from "@/server/security/request";
import { validateChatInput } from "@/server/ai/validation";

export const runtime = "nodejs";
export const maxDuration = 300;

const MAX_BODY_BYTES = 160 * 1024;
const MAX_SESSION_ID_LENGTH = 200;
const REQUEST_TIMEOUT_MS = 295_000;

type Model = "gpt-6" | "minimax" | "stepfun";

function json(status: number, body: Record<string, unknown>, extra?: HeadersInit) {
  return NextResponse.json(body, { status, headers: {
    "Cache-Control": "no-store", "X-Content-Type-Options": "nosniff",
    "Referrer-Policy": "no-referrer", ...extra,
  }});
}

function privateHttpsEndpoint(value: string | undefined): string | null {
  if (!value) return null;
  try {
    const url = new URL(value);
    if (url.protocol !== "https:" || url.username || url.password || url.hash) return null;
    return url.toString();
  } catch { return null; }
}

function extractText(value: unknown): string {
  if (typeof value === "string") return value;
  if (!Array.isArray(value)) return "";
  return value.map((part) => {
    if (typeof part === "string") return part;
    if (part && typeof part === "object" && typeof (part as Record<string, unknown>).text === "string") {
      return (part as Record<string, string>).text;
    }
    return "";
  }).join("");
}

function getReasoning(source: Record<string, unknown>) {
  for (const key of ["reasoning", "reasoning_content", "thinking", "thought"]) {
    if (typeof source[key] === "string") return source[key] as string;
  }
  return extractText(source.reasoning_details);
}

function getContent(source: Record<string, unknown>) {
  return extractText(source.content);
}

function sanitizeStreamEvent(payload: unknown): string | null {
  if (!payload || typeof payload !== "object") return null;
  const item = payload as Record<string, unknown>;
  const first = Array.isArray(item.choices) ? item.choices[0] : null;
  if (!first || typeof first !== "object") return null;
  const delta = (first as Record<string, unknown>).delta;
  if (!delta || typeof delta !== "object") return null;
  const source = delta as Record<string, unknown>;
  const clean: Record<string, string> = {};
  const content = getContent(source), reasoning = getReasoning(source);
  if (content) clean.content = content;
  if (reasoning) clean.reasoning_content = reasoning;
  return Object.keys(clean).length ? `data: ${JSON.stringify({ choices: [{ delta: clean }] })}\n\n` : null;
}

function filteredEventStream(upstream: ReadableStream<Uint8Array>, controller: AbortController, timeout: ReturnType<typeof setTimeout>) {
  const reader = upstream.getReader(), decoder = new TextDecoder(), encoder = new TextEncoder();
  let buffer = "", finished = false;
  return new ReadableStream<Uint8Array>({
    async pull(target) {
      try {
        while (!finished) {
          const part = await reader.read();
          if (part.done) {
            buffer += decoder.decode();
            if (buffer.trim()) emit(buffer, target);
            if (!finished) target.enqueue(encoder.encode("data: [DONE]\n\n"));
            finished = true; target.close(); clearTimeout(timeout);
            try { reader.releaseLock(); } catch {}
            return;
          }
          buffer += decoder.decode(part.value, { stream: true });
          const events = buffer.split(/\r\n\r\n|\n\n|\r\r/);
          buffer = events.pop() || "";
          for (const event of events) emit(event, target);
          if (finished) {
            controller.abort(); await reader.cancel().catch(() => undefined);
            target.close(); clearTimeout(timeout);
            try { reader.releaseLock(); } catch {}
            return;
          }
          if (events.length) return;
        }
      } catch {
        finished = true; target.error(new Error("Response stream interrupted."));
        clearTimeout(timeout); try { reader.releaseLock(); } catch {}
      }
    },
    async cancel() {
      finished = true; controller.abort(); clearTimeout(timeout);
      await reader.cancel().catch(() => undefined);
    },
  });

  function emit(event: string, target: ReadableStreamDefaultController<Uint8Array>) {
    const data = event.split(/\r\n|\r|\n/)
      .filter((line) => line.startsWith("data:"))
      .map((line) => line.slice(5).trimStart()).join("\n");
    if (!data) return;
    if (data === "[DONE]") {
      target.enqueue(encoder.encode("data: [DONE]\n\n")); finished = true; return;
    }
    try {
      const clean = sanitizeStreamEvent(JSON.parse(data));
      if (clean) target.enqueue(encoder.encode(clean));
    } catch {
      // Malformed upstream events are discarded; raw upstream payloads are never forwarded.
    }
  }
}

export async function POST(req: NextRequest) {
  if (!sameOriginBrowserRequest(req.headers.get("origin"), req.nextUrl.host)) return json(403, { success: false, error: "Request rejected." });
  if (!(req.headers.get("content-type") || "").toLowerCase().includes("application/json")) {
    return json(415, { success: false, error: "Unsupported request format." });
  }

  const raw = await readLimitedBody(req.body, req.headers.get("content-length"), MAX_BODY_BYTES);
  if (raw === null) return json(413, { success: false, error: "Request is too large." });
  let body: unknown;
  try { body = JSON.parse(raw); } catch { return json(400, { success: false, error: "Invalid request." }); }
  if (!body || typeof body !== "object" || Array.isArray(body)) return json(400, { success: false, error: "Invalid request." });

  const validation = validateChatInput(body);
  if (!validation.ok) return json(validation.status, { success: false, error: validation.error });
  const { prompt, model, sessionId } = validation;

  const primaryEndpoint = privateHttpsEndpoint(process.env.PAPER_PRIMARY_API_URL);
  const secondaryEndpoint = privateHttpsEndpoint(process.env.PAPER_SECONDARY_API_URL);
  const primaryKey = (process.env.PAPER_PRIMARY_API_KEY || process.env.NVIDIA_API_KEY)?.trim();
  const secondaryKey = (process.env.PAPER_SECONDARY_API_KEY || process.env.NOX_API_KEY)?.trim();
  const modelId = model === "minimax" ? process.env.PAPER_MODEL_ID_MINIMAX?.trim()
    : model === "stepfun" ? process.env.PAPER_MODEL_ID_STEPFUN?.trim() : null;

  if (model === "gpt-6" && (!secondaryEndpoint || !secondaryKey)) {
    return json(503, { success: false, error: "Selected model is temporarily unavailable." });
  }
  if (model !== "gpt-6" && (!primaryEndpoint || !primaryKey || !modelId)) {
    return json(503, { success: false, error: "Selected model is temporarily unavailable." });
  }

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);
  let responseStreaming = false;
  req.signal.addEventListener("abort", () => controller.abort(), { once: true });
  try {
    if (model === "minimax" || model === "stepfun") {
      const step = model === "stepfun";
      const upstream = await fetch(primaryEndpoint!, {
        method: "POST",
        headers: { Authorization: `Bearer ${primaryKey}`, "Content-Type": "application/json", Accept: "text/event-stream" },
        body: JSON.stringify({
          model: modelId, messages: [{ role: "user", content: prompt }],
          temperature: step ? 1 : 0.7, top_p: step ? 0.95 : 0.9,
          max_tokens: step ? 32768 : 16384,
          ...(step ? { chat_template_kwargs: { enable_thinking: true, preserve_thinking: true } } : { reasoning_effort: "high" }),
          stream: true,
        }),
        signal: controller.signal,
      });
      if (!upstream.ok || !upstream.body) return json(502, { success: false, error: "The selected model could not complete the request." });
      responseStreaming = true;
      return new Response(filteredEventStream(upstream.body, controller, timeout), {
        status: 200,
        headers: {
          "Content-Type": "text/event-stream; charset=utf-8", "Cache-Control": "no-store, no-transform",
          "X-Content-Type-Options": "nosniff", "Referrer-Policy": "no-referrer", "X-Accel-Buffering": "no",
        },
      });
    }

    const upstream = await fetch(secondaryEndpoint!, {
      method: "POST",
      headers: { Authorization: `Bearer ${secondaryKey}`, "Content-Type": "application/json", Accept: "application/json" },
      body: JSON.stringify({ message: prompt, model: "default", ...(sessionId ? { sessionId } : {}) }),
      signal: controller.signal,
    });
    const data = await upstream.json().catch(() => null) as Record<string, unknown> | null;
    if (!upstream.ok || !data || data.success === false) {
      return json(502, { success: false, error: "The selected model could not complete the request." });
    }
    const result = data.result && typeof data.result === "object" ? data.result as Record<string, unknown> : {};
    const first = Array.isArray(data.choices) ? data.choices[0] : null;
    const choice = first && typeof first === "object" ? first as Record<string, unknown> : {};
    const choiceMessage = choice.message && typeof choice.message === "object" ? choice.message as Record<string, unknown> : {};
    const message = extractText(result.message ?? data.message ?? data.response ?? data.text ?? choiceMessage.content);
    const reasoning = extractText(result.think ?? data.reasoning ?? data.reasoning_content ?? choiceMessage.reasoning_content);
    const returnedSession = typeof data.sessionId === "string" && data.sessionId.length <= MAX_SESSION_ID_LENGTH ? data.sessionId : undefined;
    if (!message.trim()) return json(502, { success: false, error: "The selected model returned an empty response." });
    return json(200, {
      success: true, result: { message, ...(reasoning ? { think: reasoning } : {}) },
      ...(returnedSession ? { sessionId: returnedSession } : {}),
    });
  } catch {
    return json(502, { success: false, error: "The AI request failed. Please retry." });
  } finally {
    if (!responseStreaming) clearTimeout(timeout);
  }
}
