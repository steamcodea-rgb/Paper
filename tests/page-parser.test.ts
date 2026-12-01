import test from "node:test";
import assert from "node:assert/strict";
import { parsePageReply, polishPageHtml } from "../src/client/page-parser.ts";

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


test("page polishing adds document defaults and preserves existing metadata", () => {
  const arabic = polishPageHtml("<html><head></head><body>مرحبا</body></html>");
  assert.match(arabic, /<!DOCTYPE html>/i);
  assert.match(arabic, /<html lang="ar" dir="rtl">/);
  assert.match(arabic, /<meta name="viewport"/);
  assert.match(arabic, /<meta charset="utf-8"/);

  const existing = polishPageHtml('<html lang="en" dir="ltr"><head><meta charset="iso-8859-1"><meta name="viewport" content="width=device-width"></head><body>ok</body></html>');
  assert.match(existing, /lang="en" dir="ltr"/);
  assert.equal((existing.match(/name="viewport"/g) || []).length, 1);
  assert.equal((existing.match(/charset=/g) || []).length, 1);
  assert.equal(polishPageHtml("<main>fragment</main>"), "<main>fragment</main>");
});
