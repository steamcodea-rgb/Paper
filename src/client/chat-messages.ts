import type { ModelId } from "./ai-client";
import type { ChatTurnOutcome, ChatTurnStatus } from "./chat-turn";

import type { ChatMessageRecord } from "./chat-view";

export interface ConversationReplyEntry extends ChatMessageRecord {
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

export const paperChatMessages = Object.freeze({ createConversationReply, resolveStudioReply, prepareRetry });


export interface RetryableConversationEntry {
  r: string;
  retryText?: string | null;
}

export function prepareRetry(
  entries: RetryableConversationEntry[],
  entry: RetryableConversationEntry,
): string | null {
  if (!entry.retryText) return null;

  const index = entries.indexOf(entry);
  if (index < 0) return null;

  const retryText = entry.retryText;
  if (index > 0 && entries[index - 1]?.r === "u") {
    entries.splice(index - 1, 2);
  } else {
    entries.splice(index, 1);
  }

  return retryText;
}


export interface StudioPageParseResult { html: string; say?: string }
export interface StudioReplyResolution { entry: ConversationReplyEntry; html?: string }

const HTML_LIKE_RESPONSE = /```|<!doctype|<html|<style|<script|@media|:root\s*\{|[.#]?[a-z][\w.-]*\s*\{[\s\S]{0,300}?:[\s\S]{0,300};/i;
const INVALID_STUDIO_HTML = "لم أطبّق التعديل لأن الرد لم يتضمن صفحة HTML كاملة قابلة للمعاينة. لم يتم تغيير الصفحة الحالية. أعد إرسال الطلب بصياغة مختصرة.";

export function resolveStudioReply(
  outcome: ChatTurnOutcome,
  retryText: string,
  model: ModelId,
  thinkingExpanded: boolean,
  fallbackReasoning: string,
  parsePage: (source: string) => StudioPageParseResult,
): StudioReplyResolution {
  if (!outcome.result.ok) {
    return {
      entry: createConversationReply(outcome, retryText, model, thinkingExpanded, fallbackReasoning),
    };
  }

  const page = parsePage(outcome.result.text);
  const common = {
    thinkingDurationMs: outcome.durationMs,
    thinkingModel: model,
    thinkingReasoning: outcome.reasoning || fallbackReasoning,
    thinkingExpanded,
    answerStarted: outcome.answerStarted,
    thinkingStatus: outcome.status,
  };

  if (page.html) {
    return {
      html: page.html,
      entry: {
        r: "a", t: page.say || "عدّلت الصفحة كما طلبت.", e: 0,
        retryText: null, ok: 1, previewReady: 1, ...common,
      } as ConversationReplyEntry,
    };
  }

  if (HTML_LIKE_RESPONSE.test(outcome.result.text)) {
    return {
      entry: {
        r: "a", t: INVALID_STUDIO_HTML, e: 1,
        retryText, ...common,
      },
    };
  }

  return {
    entry: {
      r: "a", t: page.say || "...", e: 0,
      retryText: null, ...common,
    },
  };
}
