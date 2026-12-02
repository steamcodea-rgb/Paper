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


test("retry removes the failed reply and its immediately preceding user message", async () => {
  const { prepareRetry } = await import("../src/client/chat-messages.ts");
  const user = { r: "u", t: "question" };
  const reply = { r: "a", t: "failed", retryText: "question" };
  const history = [user, reply, { r: "a", t: "older reply" }];
  assert.equal(prepareRetry(history, reply), "question");
  assert.deepEqual(history, [{ r: "a", t: "older reply" }]);
});

test("retry removes only the target reply when it has no adjacent user message", async () => {
  const { prepareRetry } = await import("../src/client/chat-messages.ts");
  const reply = { r: "a", t: "failed", retryText: "again" };
  const history = [{ r: "a", t: "older reply" }, reply];
  assert.equal(prepareRetry(history, reply), "again");
  assert.deepEqual(history, [{ r: "a", t: "older reply" }]);
});

test("retry safely ignores missing entries and entries without retry text", async () => {
  const { prepareRetry } = await import("../src/client/chat-messages.ts");
  const reply = { r: "a", t: "reply", retryText: null };
  const history = [reply];
  assert.equal(prepareRetry(history, reply), null);
  assert.equal(prepareRetry(history, { r: "a", t: "detached", retryText: "x" }), null);
  assert.deepEqual(history, [reply]);
});


test("stores feedback on the message and in the bounded local history", async () => {
  const { saveFeedback } = await import("../src/client/chat-feedback.ts");
  const values = new Map();
  const storage = {
    getItem: (key) => values.get(key) ?? null,
    setItem: (key, value) => values.set(key, value),
  };
  const entry = { r: "a", t: "Useful answer" };
  const feedback = saveFeedback(storage, entry, "like", "chat", "Clear explanation", "2026-11-30T12:00:00.000Z", "unhelpful");
  assert.deepEqual(entry.feedback, { type: "like", note: "Clear explanation", at: "2026-11-30T12:00:00.000Z", category: "unhelpful" });
  assert.deepEqual(feedback, { type: "like", note: "Clear explanation", at: "2026-11-30T12:00:00.000Z", category: "unhelpful" });
  assert.deepEqual(JSON.parse(values.get("pb_feedback")), [{
    type: "like", note: "Clear explanation", message: "Useful answer",
    at: "2026-11-30T12:00:00.000Z", source: "chat", category: "unhelpful",
  }]);
});

test("keeps only the latest 100 feedback records", async () => {
  const { saveFeedback } = await import("../src/client/chat-feedback.ts");
  let stored = JSON.stringify(Array.from({ length: 100 }, (_, i) => ({ id: i })));
  const storage = { getItem: () => stored, setItem: (_key, value) => { stored = value; } };
  saveFeedback(storage, { t: "Newest" }, "dislike", "studio", "Issue", "2026-11-30T12:00:00.000Z");
  const result = JSON.parse(stored);
  assert.equal(result.length, 100);
  assert.deepEqual(result[0], { id: 1 });
  assert.equal(result[99].message, "Newest");
});

test("recovers from malformed feedback history and unavailable storage", async () => {
  const { saveFeedback } = await import("../src/client/chat-feedback.ts");
  let stored = "{broken";
  const storage = { getItem: () => stored, setItem: (_key, value) => { stored = value; } };
  const entry = { t: "Answer" };
  assert.doesNotThrow(() => saveFeedback(storage, entry, "dislike", "studio", "", "2026-11-30T12:00:00.000Z"));
  assert.equal(JSON.parse(stored).length, 1);
  const blocked = { getItem: () => { throw new Error("blocked"); }, setItem: () => { throw new Error("blocked"); } };
  assert.doesNotThrow(() => saveFeedback(blocked, entry, "like", "chat", "ok", "2026-11-30T12:00:00.000Z"));
  assert.equal(entry.feedback.type, "like");
});


test("resolves a successful studio page and returns the parsed HTML separately", async () => {
  const { resolveStudioReply } = await import("../src/client/chat-messages.ts");
  const resolution = resolveStudioReply(base, "make a page", "gpt-6", true, "", () => ({ html: "<!doctype html><html></html>", say: "Updated" }));
  assert.equal(resolution.html, "<!doctype html><html></html>");
  assert.equal(resolution.entry.t, "Updated");
  assert.equal(resolution.entry.ok, 1);
  assert.equal(resolution.entry.previewReady, 1);
  assert.equal(resolution.entry.thinkingStatus, "complete");
});

test("resolves a failed studio turn using the partial-output policy", async () => {
  const { resolveStudioReply } = await import("../src/client/chat-messages.ts");
  const outcome = { ...base, result: { ok: false, msg: "offline", failureType: "connection" }, partialAnswer: "Partial", status: "interrupted" };
  const resolution = resolveStudioReply(outcome, "retry this", "minimax", false, "reason", () => ({ html: "" }));
  assert.equal(resolution.html, undefined);
  assert.equal(resolution.entry.t, "Partial\n\nتوقف الاتصال قبل اكتمال الرد.");
  assert.equal(resolution.entry.retryText, "retry this");
  assert.equal(resolution.entry.thinkingReasoning, "Model reasoning");
});

test("does not apply HTML-like responses unless the parser returns a complete page", async () => {
  const { resolveStudioReply } = await import("../src/client/chat-messages.ts");
  const outcome = { ...base, result: { ok: true, text: "```html\\n<div>broken</div>```", reasoning: "" } };
  const resolution = resolveStudioReply(outcome, "prompt", "stepfun", false, "", () => ({ html: "", say: "broken code" }));
  assert.equal(resolution.html, undefined);
  assert.equal(resolution.entry.e, 1);
  assert.match(resolution.entry.t, /لم أطبّق التعديل/);
  assert.equal(resolution.entry.retryText, "prompt");
});

test("keeps ordinary studio chat replies as text without marking them as page changes", async () => {
  const { resolveStudioReply } = await import("../src/client/chat-messages.ts");
  const outcome = { ...base, result: { ok: true, text: "Here is an explanation.", reasoning: "" } };
  const resolution = resolveStudioReply(outcome, "prompt", "gpt-6", false, "", () => ({ html: "", say: "Here is an explanation." }));
  assert.equal(resolution.entry.t, "Here is an explanation.");
  assert.equal(resolution.entry.e, 0);
  assert.equal(resolution.entry.previewReady, undefined);
  assert.equal(resolution.html, undefined);
});
