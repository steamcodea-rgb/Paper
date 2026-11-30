import assert from "node:assert/strict";
import test from "node:test";
import { createConversationReply } from "../src/client/chat-messages.ts";

const base = {
  result: { ok: true, text: "  Answer  ", reasoning: "Model reasoning" },
  partialAnswer: "Answer",
  reasoning: "Model reasoning",
  durationMs: 1250,
  status: "complete",
  answerStarted: true,
};

test("builds a successful conversation reply without changing its text", () => {
  const entry = createConversationReply(base, "retry me", "gpt-6", true);
  assert.equal(entry.r, "a");
  assert.equal(entry.t, "Answer");
  assert.equal(entry.e, 0);
  assert.equal(entry.retryText, null);
  assert.equal(entry.thinkingDurationMs, 1250);
  assert.equal(entry.thinkingReasoning, "Model reasoning");
  assert.equal(entry.thinkingExpanded, true);
  assert.equal(entry.answerStarted, true);
  assert.equal(entry.thinkingStatus, "complete");
});

test("preserves partial output and adds the interrupted notice", () => {
  const entry = createConversationReply({
    ...base,
    result: { ok: false, msg: "connection lost", failureType: "connection" },
    partialAnswer: "Partial answer",
    reasoning: "",
    status: "interrupted",
  }, "original prompt", "stepfun", false, "fallback reasoning");
  assert.equal(entry.t, "Partial answer\n\nتوقف الاتصال قبل اكتمال الرد.");
  assert.equal(entry.e, 0);
  assert.equal(entry.retryText, "original prompt");
  assert.equal(entry.thinkingReasoning, "fallback reasoning");
  assert.equal(entry.thinkingStatus, "interrupted");
});

test("keeps stopped partial output and marks it non-error", () => {
  const entry = createConversationReply({
    ...base,
    result: { ok: false, msg: "stopped", failureType: "stopped" },
    partialAnswer: "Part",
    status: "stopped",
  }, "prompt", "minimax");
  assert.equal(entry.t, "Part\n\nتم إيقاف التوليد مع الاحتفاظ بالجزء المكتمل.");
  assert.equal(entry.e, 0);
  assert.equal(entry.thinkingStatus, "stopped");
});

test("uses provider error message when there is no partial answer", () => {
  const entry = createConversationReply({
    ...base,
    result: { ok: false, msg: "Provider unavailable", failureType: "provider" },
    partialAnswer: "",
    answerStarted: false,
    status: "provider_error",
  }, "retry prompt", "gpt-6");
  assert.equal(entry.t, "Provider unavailable");
  assert.equal(entry.e, 1);
  assert.equal(entry.retryText, "retry prompt");
});
