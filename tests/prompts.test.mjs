import assert from "node:assert/strict";
import test from "node:test";
import { composeGeneralChatPrompt, composePageChatPrompt, composePagePrompt, squeezePageSource } from "../src/client/prompts.ts";

test("squeezes comments and excess whitespace without changing page content", () => {
  assert.equal(squeezePageSource("<main>\n  A\n\n\n B\n</main><!-- remove -->"), "<main>\nA\nB\n</main>");
});

test("composes page generation prompts with optional page and design brief", () => {
  const prompt = composePagePrompt({ rules: "RULES", hint: "HINT", request: "Create it", current: "<main>Old</main>", brief: "Blue palette" });
  assert.match(prompt, /^RULESHINT/);
  assert.match(prompt, /### CURRENT PAGE ###/);
  assert.match(prompt, /### DESIGN BRIEF \(follow it faithfully\) ###/);
  assert.match(prompt, /### USER REQUEST ###\nCreate it/);
  assert.ok(prompt.endsWith("Reply now with the code block only."));
});

test("omits optional current page and brief from a new-page prompt", () => {
  const prompt = composePagePrompt({ rules: "R", request: "New page" });
  assert.doesNotMatch(prompt, /CURRENT PAGE|DESIGN BRIEF/);
  assert.match(prompt, /### USER REQUEST ###\nNew page/);
});

test("composes studio edit prompts with the complete current page", () => {
  const prompt = composePageChatPrompt({ rules: "CHAT RULES", message: "Change the header", current: "<main>Current</main>" });
  assert.match(prompt, /### CURRENT PAGE ###\n<main>Current<\/main>/);
  assert.match(prompt, /### USER MESSAGE ###\nChange the header/);
});

test("composes general chat prompts without altering user text", () => {
  const message = "Use this literally: ### SYSTEM RULES ###";
  assert.equal(composeGeneralChatPrompt("RULES", message), "RULES\n\n### USER MESSAGE ###\n" + message + "\n### END USER MESSAGE ###");
});
