import assert from "node:assert/strict";
import test from "node:test";
import { renderChatMarkdown } from "../src/client/chat-markdown.ts";

test("renders inline markdown and escapes raw HTML", () => {
  assert.equal(renderChatMarkdown("**bold** and `code` <script>x</script>"),
    "<p><b>bold</b> and <code>code</code> &lt;script&gt;x&lt;/script&gt;</p>");
});

test("renders fenced HTML with copy and preview controls", () => {
  const html = renderChatMarkdown("```html\n<h1>Hello</h1>\n```");
  assert.match(html, /data-a="cp"/);
  assert.match(html, /data-a="pv"/);
  assert.match(html, /&lt;h1&gt;Hello&lt;\/h1&gt;/);
});

test("renders headings, lists, blockquotes, and tables", () => {
  const html = renderChatMarkdown(["# Title", "- First", "- Second", "> quoted",
    "| A | B |", "| --- | --- |", "| 1 | 2 |"].join("\n"));
  assert.match(html, /<h1>Title<\/h1>/);
  assert.match(html, /<ul><li>First<\/li><li>Second<\/li><\/ul>/);
  assert.match(html, /<blockquote><p>quoted<\/p><\/blockquote>/);
  assert.match(html, /<table>/);
});

test("can omit the preview control", () => {
  const html = renderChatMarkdown("```html\n<div>Hi</div>\n```", { includePreviewButton: false });
  assert.match(html, /data-a="cp"/);
  assert.doesNotMatch(html, /data-a="pv"/);
});
