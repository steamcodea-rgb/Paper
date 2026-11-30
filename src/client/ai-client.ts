export type ModelId = "gpt-6" | "minimax" | "stepfun";
export type ApiStage =
  | "sending" | "waiting" | "first_token" | "reasoning"
  | "answer_start" | "streaming" | "completed" | "parsed" | "failed";

export interface StreamDelta {
  type: "reasoning" | "content";
  text: string;
  total: string;
}

export interface ApiResult {
  ok: true;
  text: string;
  reasoning: string;
}
export interface ApiFailure {
  ok: false;
  msg: string;
  failureType?: "stopped" | "provider" | "request" | "connection";
}
export type ApiResponse = ApiResult | ApiFailure;

export interface CallApiOptions {
  prompt: string;
  model?: ModelId;
  key?: string;
  sessionId?: string | null;
  signal?: AbortSignal;
  onRetry?: (message: string) => void;
  onSession?: (sessionId: string) => void;
  onStage?: (stage: ApiStage) => void;
  onDelta?: (delta: StreamDelta) => void;
}

interface ModelMessage {
  content?: unknown;
  reasoning?: unknown;
  reasoning_content?: unknown;
  thinking?: unknown;
  thought?: unknown;
  reasoning_details?: unknown;
}
interface ModelPayload {
  success?: boolean;
  error?: string;
  message?: string;
  response?: string;
  text?: string;
  sessionId?: string;
  result?: { message?: string; think?: string };
  choices?: Array<{ message?: ModelMessage }>;
}
interface ApiError extends Error {
  status?: number;
  failureType?: "provider" | "request";
}

function normalizeReasoning(source: ModelMessage | null | undefined): string {
  if (!source) return "";
  for (const value of [source.reasoning, source.reasoning_content, source.thinking, source.thought]) {
    if (typeof value === "string" && value.trim()) return value;
  }
  const details = source.reasoning_details;
  if (Array.isArray(details)) {
    return details.map((item: unknown) => {
      if (typeof item === "string") return item;
      if (item && typeof item === "object") {
        const value = item as { text?: unknown; content?: unknown };
        return typeof value.text === "string" ? value.text : typeof value.content === "string" ? value.content : "";
      }
      return "";
    }).filter(Boolean).join("\n");
  }
  return typeof details === "string" ? details : "";
}

function extractContent(value: unknown): string {
  if (typeof value === "string") return value;
  if (!Array.isArray(value)) return "";
  return value.map((part: unknown) => {
    if (typeof part === "string") return part;
    if (part && typeof part === "object" && typeof (part as { text?: unknown }).text === "string") {
      return (part as { text: string }).text;
    }
    return "";
  }).join("");
}

async function readModelStream(
  response: Response,
  onStage?: CallApiOptions["onStage"],
  onDelta?: CallApiOptions["onDelta"],
): Promise<{ text: string; reasoning: string }> {
  let answer = "", reasoning = "", firstEvent = false, reasoningStarted = false, answerStarted = false;
  const emit = (type: StreamDelta["type"], piece: string): void => {
    if (!piece) return;
    if (!firstEvent) { firstEvent = true; onStage?.("first_token"); }
    if (type === "reasoning") {
      reasoning += piece;
      if (!reasoningStarted) { reasoningStarted = true; onStage?.("reasoning"); }
      onDelta?.({ type, text: piece, total: reasoning });
    } else {
      answer += piece;
      if (!answerStarted) { answerStarted = true; onStage?.("answer_start"); }
      onStage?.("streaming");
      onDelta?.({ type, text: piece, total: answer });
    }
  };

  if (!response.body?.getReader) {
    const data = await response.json().catch(() => ({})) as ModelPayload;
    const message = data.choices?.[0]?.message;
    emit("reasoning", normalizeReasoning(message));
    emit("content", extractContent(message?.content));
    onStage?.("completed");
    return { text: answer, reasoning };
  }

  const reader = response.body.getReader();
  const decoder = new TextDecoder();
  let buffer = "", dataLines: string[] = [];
  const emitEvent = (): void => {
    if (!dataLines.length) return;
    const raw = dataLines.join("\n").trim();
    dataLines = [];
    if (!raw || raw === "[DONE]") return;
    let item: ModelPayload;
    try { item = JSON.parse(raw) as ModelPayload; } catch { return; }
    if (item.error) throw new Error("The model request failed.");
    const delta = item.choices?.[0]?.message as ModelMessage | undefined
      ?? (item as unknown as { choices?: Array<{ delta?: ModelMessage }> }).choices?.[0]?.delta;
    emit("reasoning", normalizeReasoning(delta));
    emit("content", extractContent(delta?.content));
  };
  const processLine = (line: string): void => {
    if (line === "") { emitEvent(); return; }
    if (line.startsWith("data:")) dataLines.push(line.slice(5).replace(/^ /, ""));
  };

  try {
    while (true) {
      const { value, done } = await reader.read();
      if (done) break;
      buffer += decoder.decode(value, { stream: true });
      const lines = buffer.split(/\r\n|\r|\n/);
      buffer = lines.pop() || "";
      for (const line of lines) processLine(line);
    }
    buffer += decoder.decode();
    if (buffer) processLine(buffer);
    emitEvent();
  } finally {
    reader.releaseLock();
  }

  const hiddenThinking = [...answer.matchAll(/<mm:think>([\s\S]*?)<\/mm:think>/gi)]
    .map((match) => match[1].trim()).filter(Boolean);
  if (hiddenThinking.length) {
    reasoning = [reasoning, ...hiddenThinking].filter(Boolean).join("\n\n");
    answer = answer.replace(/<mm:think>[\s\S]*?<\/mm:think>/gi, "").trim();
    onDelta?.({ type: "reasoning", text: reasoning, total: reasoning });
  }
  onStage?.("completed");
  return { text: answer, reasoning };
}

async function callApi(options: CallApiOptions): Promise<ApiResponse> {
  const { prompt, onRetry, key, sessionId, onSession, onStage, onDelta, model, signal } = options;
  for (let attempt = 0; attempt < 2; attempt++) {
    try {
      onStage?.("sending");
      const timeout = AbortSignal.timeout(300_000);
      const requestSignal = signal ? AbortSignal.any([signal, timeout]) : timeout;
      const response = await fetch("/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json", "Accept": "application/json, text/event-stream" },
        body: JSON.stringify({ prompt, sessionId: sessionId || null, model: model || "gpt-6" }),
        signal: requestSignal,
      });
      onStage?.("waiting");
      const type = response.headers.get("content-type") || "";
      if (!response.ok) {
        let detail = "تعذّر تنفيذ الطلب.";
        if (type.includes("application/json")) {
          const data = await response.json().catch(() => ({})) as ModelPayload;
          detail = data.error || data.message || detail;
        }
        const error = new Error(detail.slice(0, 300)) as ApiError;
        error.status = response.status;
        error.failureType = response.status >= 500 ? "provider" : "request";
        throw error;
      }

      let answer = "", reasoning = "";
      if (type.includes("text/event-stream")) {
        const streamed = await readModelStream(response, onStage, onDelta);
        answer = streamed.text;
        reasoning = streamed.reasoning;
      } else {
        const data = await response.json().catch(() => ({})) as ModelPayload;
        if (data.success === false) throw new Error(data.error || "فشل مزود الذكاء الاصطناعي.");
        const message = data.choices?.[0]?.message;
        reasoning = normalizeReasoning(message) || (typeof data.result?.think === "string" ? data.result.think : "");
        answer = data.result?.message || data.response || data.text || extractContent(message?.content);
        if (reasoning) {
          onStage?.("first_token"); onStage?.("reasoning");
          onDelta?.({ type: "reasoning", text: reasoning, total: reasoning });
        }
        if (answer) {
          onStage?.("first_token"); onStage?.("answer_start"); onStage?.("streaming");
          onDelta?.({ type: "content", text: answer, total: answer });
        }
        if (key && data.sessionId) onSession?.(data.sessionId);
        onStage?.("completed");
      }
      if (answer.trim()) {
        onStage?.("parsed");
        return { ok: true, text: answer, reasoning };
      }
      throw new Error("أعاد مزود الذكاء الاصطناعي استجابة فارغة.");
    } catch (caught: unknown) {
      const error = caught instanceof Error ? caught as ApiError : new Error(String(caught));
      const status = error.status || 0;
      const detail = error.message || "";
      if (signal?.aborted || error.name === "AbortError") {
        return { ok: false, msg: "تم إيقاف الاستجابة.", failureType: "stopped" };
      }
      if (attempt === 0 && (status === 429 || status >= 500 || error instanceof TypeError)) {
        onRetry?.("تعذّر إكمال الطلب، تجري إعادة المحاولة...");
        continue;
      }
      onStage?.("failed");
      if (status === 401 || status === 403) return { ok: false, msg: "رفض الخادم الطلب أو لم يسمح به.", failureType: "provider" };
      if (status === 429) return { ok: false, msg: "الخدمة مشغولة مؤقتاً. أعد المحاولة بعد قليل.", failureType: "provider" };
      if (status === 400) return { ok: false, msg: "الطلب غير صالح: " + detail.slice(0, 220), failureType: "provider" };
      if (status === 503) return { ok: false, msg: detail || "الخدمة غير متاحة مؤقتاً.", failureType: "provider" };
      if (error.name === "TimeoutError") return { ok: false, msg: "انتهت مهلة الاتصال بعد 300 ثانية.", failureType: "connection" };
      if (error.name === "AbortError") return { ok: false, msg: "تم إيقاف الاستجابة.", failureType: "stopped" };
      if (error instanceof TypeError) return { ok: false, msg: "تعذّر الاتصال بالخادم. تحقق من اتصال الإنترنت ثم أعد المحاولة.", failureType: "connection" };
      return { ok: false, msg: "فشل طلب النموذج: " + detail.slice(0, 220), failureType: error.failureType || "provider" };
    }
  }
  onStage?.("failed");
  return { ok: false, msg: "تعذّر إكمال الطلب بعد إعادة المحاولة." };
}

export const paperAIClient = Object.freeze({ callApi });
