import assert from "node:assert/strict";
import test from "node:test";
import { simulateReplyStream, revealReply } from "../src/client/chat-render.ts";

test("streams all text chunks in their original order", async () => {
  let received = "";
  await simulateReplyStream("Hello world", (chunk) => { received += chunk; });
  assert.equal(received, "Hello world");
});

test("reveals markdown progressively and performs a final render", async () => {
  const content = { innerHTML: "" };
  const scroller = {};
  const renders = [];
  const follows = [];
  await revealReply(content, "one two", scroller,
    (source) => { renders.push(source); return "<p>" + source + "</p>"; },
    (target) => follows.push(target));
  assert.ok(renders.length >= 2);
  assert.equal(renders.at(-1), "one two");
  assert.equal(content.innerHTML, "<p>one two</p>");
  assert.ok(follows.length >= 2);
  assert.ok(follows.every((target) => target === scroller));
});
