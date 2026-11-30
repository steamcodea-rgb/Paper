import test from "node:test";
import assert from "node:assert/strict";
import { getThinkingStatus, formatThinkingDuration, getThinkingCaption } from "../src/client/thinking.ts";
import { normalizePreviewPath, extractPreviewCode } from "../src/client/preview.ts";

test("thinking status is classified consistently for completion, interruption, and provider failures", () => {
  assert.equal(getThinkingStatus({ ok: true }), "complete");
  assert.equal(getThinkingStatus({ msg: "تم إيقاف الاستجابة." }), "stopped");
  assert.equal(getThinkingStatus({ failureType: "connection" }), "interrupted");
  assert.equal(getThinkingStatus({ failureType: "provider" }), "provider_error");
  assert.equal(getThinkingStatus({ msg: "unknown" }), "failed");
});

test("thinking captions format elapsed time and active state", () => {
  assert.equal(formatThinkingDuration(61_000), "استغرق التفكير 1m 1s");
  assert.equal(getThinkingCaption({ thinkingStatus: "stopped", thinkingDurationMs: 2_000 }), "تم إيقاف الاستجابة · استغرق التفكير 2s");
  assert.equal(getThinkingCaption(null, true), "يفكر...");
});

test("preview path normalization resolves relative paths and traversal safely", () => {
  assert.equal(normalizePreviewPath(""), "/index.html");
  assert.equal(normalizePreviewPath("about"), "/about/index.html");
  assert.equal(normalizePreviewPath("/a/../b?x=1#top"), "/b/index.html");
  assert.equal(normalizePreviewPath("/about.html"), "/about.html");
  assert.equal(normalizePreviewPath("a\\\\b"), "/a/b/index.html");
});

test("preview code extraction returns the selected embedded CSS or JavaScript", () => {
  const source = "<html><head><style>body{color:red}</style></head><body><script>window.ready=true</script></body></html>";
  assert.equal(extractPreviewCode(source, "html"), source);
  assert.match(extractPreviewCode(source, "css"), /body\{color:red\}/);
  assert.match(extractPreviewCode(source, "js"), /window.ready=true/);
});
