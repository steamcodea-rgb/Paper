import assert from "node:assert/strict";
import test from "node:test";
import { runBuildPipeline } from "../src/client/build-pipeline.ts";

const page = { html: "<!doctype html><html><body><main>ok</main></body></html>", say: "" };
function base(overrides = {}) {
  const calls = [];
  return {
    calls,
    options: {
      text: "Build a page", currentHtml: "", brief: "", includePlan: false,
      planRules: "PLAN", hint: " HINT", activeModel: "gpt-6", signal: new AbortController().signal,
      wrapPrompt: (_idea, _current, plan) => "PROMPT:" + plan,
      callApi: async (prompt) => { calls.push(prompt); return { ok: true, text: "answer" }; },
      parseReply: () => page, onStage: () => {}, onDelta: () => {}, onPlan: () => {}, onCorrection: () => {},
      ...overrides,
    },
  };
}

test("runs the generation request and returns the parsed page", async () => {
  const { options, calls } = base();
  const result = await runBuildPipeline(options);
  assert.equal(calls.length, 1);
  assert.equal(result.ok, true);
  assert.equal(result.page.html, page.html);
});

test("creates an optional brief before generating and reports it to the UI", async () => {
  let planned = "";
  const { options, calls } = base({
    includePlan: true,
    callApi: async (prompt) => {
      calls.push(prompt);
      return { ok: true, text: calls.length === 1 ? "A detailed brief" : "generated" };
    },
    onPlan: (value) => { planned = value; },
  });
  const result = await runBuildPipeline(options);
  assert.equal(calls.length, 2);
  assert.match(calls[0], /USER IDEA/);
  assert.equal(planned, "A detailed brief");
  assert.equal(result.brief, "A detailed brief");
});

test("retries once when the model response contains no valid page", async () => {
  let parses = 0, corrections = 0;
  const { options, calls } = base({
    parseReply: () => ++parses === 1 ? { html: "", say: "not html" } : page,
    onCorrection: () => { corrections++; },
  });
  const result = await runBuildPipeline(options);
  assert.equal(calls.length, 2);
  assert.equal(corrections, 1);
  assert.equal(result.page.html, page.html);
});

test("returns provider errors without attempting parsing", async () => {
  let parsed = false;
  const { options, calls } = base({
    callApi: async (prompt) => { calls.push(prompt); return { ok: false, msg: "provider failed" }; },
    parseReply: () => { parsed = true; return page; },
  });
  const result = await runBuildPipeline(options);
  assert.equal(result.ok, false);
  assert.equal(result.error, "provider failed");
  assert.equal(parsed, false);
});

test("drops the brief when the composed prompt exceeds the existing size limit", async () => {
  let usedBrief = "not called";
  const { options } = base({
    brief: "x".repeat(30000),
    wrapPrompt: (_idea, _current, plan) => {
      usedBrief = plan;
      return plan ? "x".repeat(30000) : "small prompt";
    },
  });
  await runBuildPipeline(options);
  assert.equal(usedBrief, "");
});

test("stops after an aborted planning request without sending page generation", async () => {
  const controller = new AbortController();
  const { options, calls } = base({
    includePlan: true,
    signal: controller.signal,
    callApi: async (prompt) => {
      calls.push(prompt);
      controller.abort();
      return { ok: false, msg: "تم إيقاف الاستجابة.", failureType: "stopped" };
    },
  });
  const result = await runBuildPipeline(options);
  assert.equal(calls.length, 1);
  assert.equal(result.ok, false);
  assert.match(result.error, /إيقاف/);
});

test("converts unexpected provider exceptions into a controlled failure", async () => {
  let failedStage = false;
  const { options } = base({
    callApi: async () => { throw new Error("unexpected"); },
    onStage: (stage) => { if (stage === "failed") failedStage = true; },
  });
  const result = await runBuildPipeline(options);
  assert.equal(result.ok, false);
  assert.match(result.error, /غير متوقع/);
  assert.equal(failedStage, true);
});
