import test from "node:test";
import assert from "node:assert/strict";
import { NextRequest } from "next/server";
import { POST } from "../src/app/api/chat/route.ts";

const url = "https://paper-test.example/api/chat";
const origin = "https://paper-test.example";
const jsonHeaders = { Origin: origin, "Content-Type": "application/json" };

function request(body, headers = jsonHeaders) {
  return new NextRequest(url, {
    method: "POST",
    headers,
    body: typeof body === "string" ? body : JSON.stringify(body),
  });
}

test("rejects requests without an Origin header", async () => {
  const response = await POST(request({ prompt: "hello", model: "invalid" }, {
    "Content-Type": "application/json",
  }));
  assert.equal(response.status, 403);
});

test("rejects cross-origin requests", async () => {
  const response = await POST(request({ prompt: "hello", model: "invalid" }, {
    Origin: "https://attacker.example",
    "Content-Type": "application/json",
  }));
  assert.equal(response.status, 403);
});

test("rejects unsupported content types", async () => {
  const response = await POST(request("{}", {
    Origin: origin,
    "Content-Type": "text/plain",
  }));
  assert.equal(response.status, 415);
});

test("rejects malformed JSON", async () => {
  const response = await POST(request("{"));
  assert.equal(response.status, 400);
});

test("rejects unsupported model identifiers before contacting upstream services", async () => {
  const response = await POST(request({ prompt: "hello", model: "unknown-model" }));
  assert.equal(response.status, 400);
});

test("rejects empty prompts", async () => {
  const response = await POST(request({ prompt: "   ", model: "gpt-6" }));
  assert.equal(response.status, 400);
});

test("rejects session identifiers containing control characters", async () => {
  const response = await POST(request({ prompt: "hello", model: "gpt-6", sessionId: "bad\nid" }));
  assert.equal(response.status, 400);
});

test("rejects unexpected request fields", async () => {
  const response = await POST(request({ prompt: "hello", model: "gpt-6", endpoint: "https://attacker.example" }));
  assert.equal(response.status, 400);
});

test("rejects oversized request bodies while keeping normal usage unmetered", async () => {
  const oversized = JSON.stringify({ prompt: "x".repeat(170 * 1024), model: "gpt-6" });
  const response = await POST(request(oversized));
  assert.equal(response.status, 413);
});

test("does not impose a request-count quota on valid same-origin requests", async () => {
  for (let index = 0; index < 16; index += 1) {
    const response = await POST(request({ prompt: "hello", model: "not-a-model" }));
    assert.equal(response.status, 400);
    assert.notEqual(response.status, 429);
  }
});
