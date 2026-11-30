import test from "node:test";
import assert from "node:assert/strict";
import { parsePageReply } from "../src/client/page-parser.ts";

test("page parser extracts a complete HTML code block and separates commentary", () => {
  const result = parsePageReply("تم تجهيز الصفحة.\n\n```html\n<!doctype html><html><body><main>" + "x".repeat(90) + "</main></body></html>\n```");
  assert.match(result.html, /<!DOCTYPE html>/i);
  assert.match(result.html, /<main>/);
  assert.match(result.say, /تم تجهيز الصفحة/);
});

test("page parser attaches separate CSS and JavaScript blocks", () => {
  const result = parsePageReply([
    "```html",
    "<div>" + "x".repeat(90) + "</div>",
    "```",
    "```css",
    "body{color:red}",
    "```",
    "```js",
    "window.ready=true",
    "```",
  ].join("\n"));
  assert.match(result.html, /<style>body\{color:red\}\s*<\/style>/);
  assert.match(result.html, /<script>window.ready=true\s*<\/script>/);
});

test("page parser returns readable text when no page markup exists", () => {
  const result = parsePageReply("لا يمكن إنشاء الصفحة حالياً.");
  assert.equal(result.html, "");
  assert.match(result.say, /لا يمكن إنشاء الصفحة/);
});
