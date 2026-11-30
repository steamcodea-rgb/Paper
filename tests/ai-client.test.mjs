import test from "node:test";
import assert from "node:assert/strict";
import { paperAIClient } from "../src/client/ai-client.ts";

test("typed AI client sends an allowlisted request and preserves its session", async () => {
  const originalFetch = globalThis.fetch;
  let request: Request | undefined;
  try {
    globalThis.fetch = async (input, init) => {
      request = new Request(input, init);
      return new Response(JSON.stringify({
        success: true,
        result: { message: "page code", think: "reasoning" },
        sessionId: "session-next",
      }), { status: 200, headers: { "Content-Type": "application/json" } });
    };
    let session = "";
    const result = await paperAIClient.callApi({
      prompt: "Build a page",
      model: "gpt-6",
      key: "builder",
      sessionId: "session-current",
      onSession: (value) => { session = value; },
    });
    assert.equal(result.ok, true);
    if (!result.ok) return;
    assert.equal(result.text, "page code");
    assert.equal(result.reasoning, "reasoning");
    assert.equal(session, "session-next");
    assert.equal(request?.url, "http://localhost/api/chat");
    assert.deepEqual(await request?.json(), {
      prompt: "Build a page",
      sessionId: "session-current",
      model: "gpt-6",
    });
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test("typed AI client reads streamed reasoning and answer deltas", async () => {
  const originalFetch = globalThis.fetch;
  const events: string[] = [];
  try {
    const stream = [
      'data: {"choices":[{"delta":{"reasoning_content":"thinking"}}]}\n\n',
      'data: {"choices":[{"delta":{"content":"hello"}}]}\n\n',
      "data: [DONE]\n\n",
    ].join("");
    globalThis.fetch = async () => new Response(stream, {
      status: 200,
      headers: { "Content-Type": "text/event-stream" },
    });
    const result = await paperAIClient.callApi({
      prompt: "test",
      model: "minimax",
      onDelta: (event) => events.push(event.type + ":" + event.total),
    });
    assert.equal(result.ok, true);
    if (!result.ok) return;
    assert.equal(result.text, "hello");
    assert.equal(result.reasoning, "thinking");
    assert.deepEqual(events, ["reasoning:thinking", "content:hello"]);
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test("typed AI client returns a bounded failure after empty model output", async () => {
  const originalFetch = globalThis.fetch;
  try {
    globalThis.fetch = async () => new Response(JSON.stringify({
      success: true, result: { message: "" },
    }), { status: 200, headers: { "Content-Type": "application/json" } });
    const result = await paperAIClient.callApi({ prompt: "test" });
    assert.equal(result.ok, false);
    if (result.ok) return;
    assert.match(result.msg, /استجابة فارغة/);
  } finally {
    globalThis.fetch = originalFetch;
  }
});
