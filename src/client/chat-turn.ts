import type { ApiResponse, ModelId, StreamDelta } from "./ai-client";

export type ChatTurnStatus =
  | "complete" | "stopped" | "interrupted" | "provider_error" | "failed";

export interface ChatTurnOutcome {
  result: ApiResponse;
  partialAnswer: string;
  reasoning: string;
  durationMs: number;
  status: ChatTurnStatus;
  answerStarted: boolean;
}

export interface ChatTurnOptions {
  prompt: string;
  model: ModelId;
  signal: AbortSignal;
  request: (
    prompt: string,
    model: ModelId,
    signal: AbortSignal,
    onDelta: (event: StreamDelta) => void,
  ) => Promise<ApiResponse>;
  onDelta?: (event: StreamDelta) => void;
  now?: () => number;
}

export function getChatTurnStatus(result: ApiResponse): ChatTurnStatus {
  if (result.ok) return "complete";
  if (result.failureType === "stopped") return "stopped";
  if (result.failureType === "connection") return "interrupted";
  if (result.failureType === "provider") return "provider_error";
  return "failed";
}

export async function runChatTurn(options: ChatTurnOptions): Promise<ChatTurnOutcome> {
  const now = options.now || Date.now;
  const startedAt = now();
  let partialAnswer = "";
  let reasoning = "";
  let answerStarted = false;

  const onDelta = (event: StreamDelta): void => {
    if (event.type === "content") {
      partialAnswer = event.total;
      answerStarted ||= event.total.length > 0;
    } else if (event.type === "reasoning") {
      reasoning = event.total;
    }
    options.onDelta?.(event);
  };

  let result: ApiResponse;
  try {
    result = await options.request(options.prompt, options.model, options.signal, onDelta);
  } catch {
    result = options.signal.aborted
      ? { ok: false, msg: "تم إيقاف الاستجابة.", failureType: "stopped" }
      : {
          ok: false,
          msg: "تعذّر إكمال الطلب بسبب خطأ غير متوقع.",
          failureType: "connection",
        };
  }

  if (result.ok) {
    partialAnswer = result.text;
    reasoning = result.reasoning || reasoning;
    answerStarted ||= result.text.length > 0;
  }

  return {
    result,
    partialAnswer,
    reasoning,
    durationMs: Math.max(0, now() - startedAt),
    status: getChatTurnStatus(result),
    answerStarted,
  };
}

export const paperChatTurn = Object.freeze({ runChatTurn, getChatTurnStatus });

