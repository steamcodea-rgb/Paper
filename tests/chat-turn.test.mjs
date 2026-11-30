import assert from "node:assert/strict";
import test from "node:test";
import { getChatTurnStatus, runChatTurn } from "../src/client/chat-turn.ts";

const success = { ok: true, text: "Final answer", reasoning: "Reasoning" };

test("collects answer, reasoning, status, and duration for a completed turn", async () => {
  let clock = 100;
  const outcome = await runChatTurn({
    prompt: "hello", model: "gpt-6", signal: new AbortController().signal,
    now: () => clock,
    request: async (_prompt, _model, _signal, onDelta) => {
      onDelta({ type: "reasoning", text: "Thinking", total: "Thinking" });
      onDelta({ type: "content", text: "Final", total: "Final" });
      clock = 145;
      return success;
    },
  });
  assert.equal(outcome.result.ok, true);
  assert.equal(outcome.partialAnswer, "Final answer");
  assert.equal(outcome.reasoning, "Reasoning");
  assert.equal(outcome.durationMs, 45);
  assert.equal(outcome.status, "complete");
  assert.equal(outcome.answerStarted, true);
});

test("preserves partial content when a request is interrupted", async () => {
  const outcome = await runChatTurn({
    prompt: "hello", model: "stepfun", signal: new AbortController().signal,
    request: async (_prompt, _model, _signal, onDelta) => {
      onDelta({ type: "content", text: "partial", total: "partial" });
      return { ok: false, msg: "connection lost", failureType: "connection" };
    },
  });
  assert.equal(outcome.partialAnswer, "partial");
  assert.equal(outcome.status, "interrupted");
  assert.equal(outcome.answerStarted, true);
});

test("maps stop, provider, and generic failures", () => {
  assert.equal(getChatTurnStatus({ ok: false, msg: "stopped", failureType: "stopped" }), "stopped");
  assert.equal(getChatTurnStatus({ ok: false, msg: "provider", failureType: "provider" }), "provider_error");
  assert.equal(getChatTurnStatus({ ok: false, msg: "failed", failureType: "request" }), "failed");
});

test("converts unexpected request exceptions into a safe failure", async () => {
  const outcome = await runChatTurn({
    prompt: "hello", model: "minimax", signal: new AbortController().signal,
    request: async () => { throw new Error("private provider detail"); },
  });
  assert.equal(outcome.status, "interrupted");
  assert.equal(outcome.result.ok, false);
  if (!outcome.result.ok) assert.doesNotMatch(outcome.result.msg, /private provider detail/);
});

test("recognizes aborts thrown by the request adapter", async () => {
  const controller = new AbortController();
  const outcome = await runChatTurn({
    prompt: "hello", model: "gpt-6", signal: controller.signal,
    request: async () => { controller.abort(); throw new Error("AbortError"); },
  });
  assert.equal(outcome.status, "stopped");
});
