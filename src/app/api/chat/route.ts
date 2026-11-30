import { NextRequest, NextResponse } from "next/server";
import { checkRateLimit } from "@/server/security/rate-limit";

export const runtime = "nodejs";
export const maxDuration = 300;

const MAX_BODY_BYTES = 32 * 1024;
const MAX_PROMPT_LENGTH = 30_000;
const SESSION_ID_LIMIT = 200;
const REQUEST_TIMEOUT_MS = 295_000;
const PRIMARY_ENDPOINT = process.env.PAPER_PRIMARY_API_URL;
const SECONDARY_ENDPOINT = process.env.PAPER_SECONDARY_API_URL;
const MODEL_IDS = {
  minimax: process.env.PAPER_MODEL_ID_MINIMAX,
  stepfun: process.env.PAPER_MODEL_ID_STEPFUN,
} as const;
type Model = "gpt-6" | "minimax" | "stepfun";

function json(status: number, body: Record<string, unknown>, extra?: HeadersInit) {
  return NextResponse.json(body, { status, headers: { "Cache-Control": "no-store", "X-Content-Type-Options": "nosniff", ...extra } });
}
function getClientKey(req: NextRequest) {
  // Trust only the platform-provided client address header. Do not parse arbitrary
  // user-controlled X-Forwarded-For chains.
  return req.headers.get("x-vercel-forwarded-for")?.split(",")[0]?.trim()
    || req.headers.get("x-real-ip")?.trim() || "unknown";
}
function originAllowed(req: NextRequest) {
  const origin = req.headers.get("origin");
  if (!origin) return true; // Non-browser clients are still throttled; auth is a required next phase.
  try { return new URL(origin).host === req.nextUrl.host; } catch { return false; }
}

export async function POST(req: NextRequest) {
  // Fail closed until real user authentication and account quotas are connected.
  if (process.env.PAPER_API_ENABLED !== "true") return json(503, { success: false, error: "AI service is temporarily unavailable." });
  if (!originAllowed(req)) return json(403, { success: false, error: "Request rejected." });
  const limit = checkRateLimit(getClientKey(req));
  if (!limit.allowed) return json(429, { success: false, error: "Too many requests. Try again shortly." }, { "Retry-After": String(limit.retryAfter) });

  const declaredLength = Number(req.headers.get("content-length") || 0);
  if (declaredLength > MAX_BODY_BYTES) return json(413, { success: false, error: "Request is too large." });
  let raw: string;
  try { raw = await req.text(); } catch { return json(400, { success: false, error: "Invalid request." }); }
  if (new TextEncoder().encode(raw).byteLength > MAX_BODY_BYTES) return json(413, { success: false, error: "Request is too large." });

  let body: unknown;
  try { body = JSON.parse(raw); } catch { return json(400, { success: false, error: "Invalid request." }); }
  if (!body || typeof body !== "object" || Array.isArray(body)) return json(400, { success: false, error: "Invalid request." });
  const input = body as Record<string, unknown>;
  const prompt = typeof input.prompt === "string" ? input.prompt : "";
  const model: Model = input.model === "minimax" || input.model === "stepfun" ? input.model : "gpt-6";
  const sessionId = typeof input.sessionId === "string" ? input.sessionId.slice(0, SESSION_ID_LIMIT) : "";
  if (!prompt.trim() || prompt.length > MAX_PROMPT_LENGTH) return json(400, { success: false, error: "Invalid prompt." });

  const primaryKey = process.env.PAPER_PRIMARY_API_KEY?.trim();
  const secondaryKey = process.env.PAPER_SECONDARY_API_KEY?.trim();
  if ((model === "minimax" || model === "stepfun") && (!primaryKey || !PRIMARY_ENDPOINT || !MODEL_IDS[model])) return json(503, { success: false, error: "Selected model is temporarily unavailable." });
  if (model === "gpt-6" && (!secondaryKey || !SECONDARY_ENDPOINT)) return json(503, { success: false, error: "Selected model is temporarily unavailable." });

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);
  let responseStreaming = false;
  req.signal.addEventListener("abort", () => controller.abort(), { once: true });
  try {
    if (model === "minimax" || model === "stepfun") {
      const isStepfun = model === "stepfun";
      const upstream = await fetch(PRIMARY_ENDPOINT!, {
        method: "POST",
        headers: { Authorization: `Bearer ${primaryKey}`, "Content-Type": "application/json", Accept: "text/event-stream" },
        body: JSON.stringify({
          model: MODEL_IDS[model]!, messages: [{ role: "user", content: prompt }],
          temperature: isStepfun ? 1 : 0.7, top_p: isStepfun ? 0.95 : 0.9,
          max_tokens: isStepfun ? 32768 : 16384,
          ...(isStepfun ? { chat_template_kwargs: { enable_thinking: true, preserve_thinking: true } } : { reasoning_effort: "high" }),
          stream: true,
        }), signal: controller.signal,
      });
      if (!upstream.ok || !upstream.body) return json(502, { success: false, error: "The selected model could not complete the request." });
      responseStreaming = true;
      const reader = upstream.body.getReader();
      const stream = new ReadableStream<Uint8Array>({
        async pull(target) {
          try {
            const part = await reader.read();
            if (part.done) { target.close(); clearTimeout(timeout); reader.releaseLock(); return; }
            target.enqueue(part.value);
          } catch {
            target.error(new Error("Stream interrupted."));
            clearTimeout(timeout);
            try { reader.releaseLock(); } catch {}
          }
        },
        async cancel() {
          controller.abort();
          clearTimeout(timeout);
          try { await reader.cancel(); } catch {}
        },
      });
      return new Response(stream, { status: 200, headers: {
        "Content-Type": "text/event-stream; charset=utf-8", "Cache-Control": "no-store, no-transform",
        Connection: "keep-alive", "X-Accel-Buffering": "no", "X-Content-Type-Options": "nosniff",
      }});
    }

    const upstream = await fetch(SECONDARY_ENDPOINT!, {
      method: "POST", headers: { Authorization: `Bearer ${secondaryKey}`, "Content-Type": "application/json", Accept: "application/json" },
      body: JSON.stringify({ message: prompt, model: "default", ...(sessionId ? { sessionId } : {}) }), signal: controller.signal,
    });
    const data = await upstream.json().catch(() => null) as Record<string, unknown> | null;
    if (!upstream.ok || !data || data.success === false) return json(502, { success: false, error: "The selected model could not complete the request." });
    return json(200, data);
  } catch {
    return json(502, { success: false, error: "The AI request failed. Please retry." });
  } finally { if (!responseStreaming) clearTimeout(timeout); }
}
