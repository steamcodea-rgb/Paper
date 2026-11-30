export type Model = "gpt-6" | "minimax" | "stepfun";

export type ChatValidation =
  | { ok: true; prompt: string; model: Model; sessionId: string }
  | { ok: false; status: number; error: string };

const MAX_PROMPT_LENGTH = 30_000;
const MAX_SESSION_ID_LENGTH = 200;

export function validateChatInput(body: unknown): ChatValidation {
  if (!body || typeof body !== "object" || Array.isArray(body)) {
    return { ok: false, status: 400, error: "Invalid request." };
  }

  const input = body as Record<string, unknown>;
  const allowed = new Set(["prompt", "sessionId", "model"]);
  if (Object.keys(input).some((key) => !allowed.has(key))) {
    return { ok: false, status: 400, error: "Invalid request." };
  }

  const prompt = typeof input.prompt === "string" ? input.prompt : "";
  const modelValue = input.model ?? "gpt-6";
  if (modelValue !== "gpt-6" && modelValue !== "minimax" && modelValue !== "stepfun") {
    return { ok: false, status: 400, error: "Unsupported model." };
  }

  const sessionId = input.sessionId == null
    ? ""
    : typeof input.sessionId === "string" ? input.sessionId : null;
  if (sessionId === null || sessionId.length > MAX_SESSION_ID_LENGTH || /[\u0000-\u001f]/.test(sessionId)) {
    return { ok: false, status: 400, error: "Invalid session." };
  }
  if (!prompt.trim() || prompt.length > MAX_PROMPT_LENGTH || prompt.includes("\u0000")) {
    return { ok: false, status: 400, error: "Invalid prompt." };
  }

  return { ok: true, prompt, model: modelValue, sessionId };
}
