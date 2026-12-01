import test from "node:test";
import assert from "node:assert/strict";
import { createProjectZip } from "../src/client/project-export.ts";

test("project ZIP contains the HTML and README entries", async () => {
  const html = "<!doctype html><html><body>Paper export</body></html>";
  const archive = await createProjectZip(html, new Date("2026-12-01T12:34:56"));
  const bytes = new Uint8Array(await archive.arrayBuffer());
  const view = new DataView(bytes.buffer);

  assert.equal(archive.type, "application/zip");
  assert.equal(view.getUint32(0, true), 0x04034b50);
  assert.equal(view.getUint16(8, true), 0);
  assert.equal(view.getUint32(bytes.length - 22, true), 0x06054b50);
  assert.equal(view.getUint16(bytes.length - 14, true), 2);

  const content = new TextDecoder().decode(bytes);
  assert.ok(content.includes("index.html"));
  assert.ok(content.includes("README.txt"));
  assert.ok(content.includes(html));
});
