import assert from "node:assert/strict";
import test from "node:test";
import { getChatMessageActions } from "../src/client/chat-view.ts";

test("successful assistant replies expose copy and feedback actions", () => {
  assert.deepEqual(getChatMessageActions({ r: "a", t: "answer" }), ["copy", "like", "dislike"]);
});

test("failed replies with retry text expose only retry", () => {
  assert.deepEqual(getChatMessageActions({ r: "a", t: "failed", e: 1, retryText: "prompt" }), ["retry"]);
});

test("failed replies without retry text expose no actions", () => {
  assert.deepEqual(getChatMessageActions({ r: "a", t: "failed", e: 1 }), []);
});

test("user messages never expose assistant actions", () => {
  assert.deepEqual(getChatMessageActions({ r: "u", t: "question", retryText: "x" }), []);
});

test("a partially completed error reply preserves retry and answer actions", () => {
  assert.deepEqual(getChatMessageActions({ r: "a", t: "partial", e: 0, retryText: "prompt" }), ["retry", "copy", "like", "dislike"]);
});
