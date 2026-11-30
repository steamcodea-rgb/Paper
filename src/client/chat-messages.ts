import type { ModelId } from "./ai-client";
import type { ChatTurnOutcome, ChatTurnStatus } from "./chat-turn";

export interface ConversationReplyEntry {
  r: "a";
  t: string;
  e: 0 | 1;
  retryText: string | null;
  thinkingDurationMs: number;
  thinkingReasoning: string;
  thinkingModel: ModelId;
  thinkingExpanded: boolean;
  answerStarted: boolean;
  thinkingStatus: ChatTurnStatus;
}

export function createConversationReply(
  outcome: ChatTurnOutcome,
  retryText: string,
  model: ModelId,
  thinkingExpanded = false,
  fallbackReasoning = "",
): ConversationReplyEntry {
  const partial = outcome.partialAnswer.trim();
  const stopped = outcome.status === "stopped";
  const text = outcome.result.ok
    ? outcome.result.text.trim() || "..."
    : partial
      ? partial + "\n\n" + (stopped
        ? "تم إيقاف التوليد مع الاحتفاظ بالجزء المكتمل."
        : "توقف الاتصال قبل اكتمال الرد.")
      : outcome.result.msg;

  return {
    r: "a",
    t: text,
    e: outcome.result.ok || Boolean(partial) ? 0 : 1,
    retryText: outcome.result.ok ? null : retryText,
    thinkingDurationMs: outcome.durationMs,
    thinkingReasoning: outcome.reasoning || fallbackReasoning,
    thinkingModel: model,
    thinkingExpanded,
    answerStarted: outcome.answerStarted,
    thinkingStatus: outcome.status,
  };
}

export const paperChatMessages = Object.freeze({ createConversationReply });
