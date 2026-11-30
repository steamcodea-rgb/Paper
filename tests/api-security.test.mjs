import test from "node:test";
import assert from "node:assert/strict";
import { sameOriginBrowserRequest, readLimitedBody } from "../src/server/security/request.ts";
import { validateChatInput } from "../src/server/ai/validation.ts";

test("accepts only an exact same-origin HTTPS browser request", () => {
  assert.equal(sameOriginBrowserRequest("https://paper.example", "paper.example"), true);
  assert.equal(sameOriginBrowserRequest(null, "paper.example"), false);
  assert.equal(sameOriginBrowserRequest("https://attacker.example", "paper.example"), false);
  assert.equal(sameOriginBrowserRequest("http://paper.example", "paper.example"), false);
  assert.equal(sameOriginBrowserRequest("http://localhost:3000", "localhost:3000"), true);
});

test("reads a body within its configured byte budget", async () => {
  const body = new Response("hello").body;
  assert.equal(await readLimitedBody(body, null, 10), "hello");
});

test("rejects a declared oversized body before reading it", async () => {
  const body = new Response("hello").body;
  assert.equal(await readLimitedBody(body, "100", 10), null);
});

test("rejects a streamed body that exceeds its byte budget", async () => {
  const body = new Response("x".repeat(20)).body;
  assert.equal(await readLimitedBody(body, null, 10), null);
});

test("rejects a missing request body", async () => {
  assert.equal(await readLimitedBody(null, null, 10), null);
});

test("accepts valid chat input and defaults the model", () => {
  assert.deepEqual(validateChatInput({ prompt: "Build a page" }), {
    ok: true,
    prompt: "Build a page",
    model: "gpt-6",
    sessionId: "",
  });
});

test("rejects unsupported model identifiers", () => {
  const result = validateChatInput({ prompt: "hello", model: "unknown-model" });
  assert.equal(result.ok, false);
  if (!result.ok) assert.equal(result.error, "Unsupported model.");
});

test("rejects empty prompts and control characters in session IDs", () => {
  assert.equal(validateChatInput({ prompt: "  " }).ok, false);
  const session = validateChatInput({ prompt: "hello", sessionId: "bad\nid" });
  assert.equal(session.ok, false);
});

test("rejects unexpected request fields and non-object bodies", () => {
  assert.equal(validateChatInput({ prompt: "hello", endpoint: "https://attacker.example" }).ok, false);
  assert.equal(validateChatInput(null).ok, false);
  assert.equal(validateChatInput([]).ok, false);
});

test("accepts repeated normal-use validation without adding a usage quota", () => {
  for (let index = 0; index < 100; index += 1) {
    assert.equal(validateChatInput({ prompt: "hello", model: "minimax" }).ok, true);
  }
});
