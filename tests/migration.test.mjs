import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import vm from "node:vm";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const read = (file) => fs.readFileSync(path.join(root, file), "utf8");

test("Next.js page mounts the workspace directly in the React document", () => {
  const page = read("src/app/page.tsx");
  const component = read("src/components/paper/LegacyWorkspace.tsx");
  assert.match(page, /LegacyWorkspace/);
  assert.match(read("src/components/paper/DialogLayer.tsx"), /<dialog id="kdlg">/);
  assert.doesNotMatch(read("src/components/paper/DialogLayer.tsx"), /dangerouslySetInnerHTML/);
  assert.match(component, /paperAIClient/);
  assert.match(component, /window\.PaperAIClient = paperAIClient/);
  assert.match(component, /loadScript\("\/legacy\.js"/);
  assert.doesNotMatch(component, /<iframe/);
});

test("AI transport is loaded before the legacy application", () => {
  const html = read("public/legacy.html");
  assert.ok(html.indexOf("/modules/ai-client.js") >= 0);
  assert.ok(html.indexOf("/modules/ai-client.js") < html.indexOf("/legacy.js"));
  assert.match(read("public/legacy.js"), /window\.PaperAIClient\.callApi/);
  assert.match(read("src/client/ai-client.ts"), /export const paperAIClient/);
});

test("browser assets do not contain provider endpoints or secret variable names", () => {
  const assets = [
    read("public/legacy.html"),
    read("public/legacy.css"),
    read("public/legacy.js"),
    read("public/modules/ai-client.js"),
  ].join("\n");
  for (const forbidden of [
    "integrate.api.nvidia.com",
    "nox.bmg-inc.web.id",
    "NVIDIA_API_KEY",
    "NOX_API_KEY",
  ]) assert.equal(assets.includes(forbidden), false, `browser asset exposed ${forbidden}`);
});

test("legacy scripts and the extracted AI client are syntactically valid JavaScript", () => {
  assert.doesNotThrow(() => new vm.Script(read("public/legacy.js")));
  assert.doesNotThrow(() => new vm.Script(read("public/modules/ai-client.js")));
});

test("open-use gateway has no per-user or per-IP usage quota", () => {
  const route = read("src/app/api/chat/route.ts");
  assert.doesNotMatch(route, /checkRateLimit|MAX_REQUESTS|PAPER_API_ENABLED/);
  assert.match(route, /MAX_BODY_BYTES/);
  assert.match(read("src/server/ai/validation.ts"), /MAX_PROMPT_LENGTH/);
  assert.match(route, /sameOriginBrowserRequest/);
  assert.match(route, /sanitizeStreamEvent/);
  assert.doesNotMatch(route, /new Response\(upstream\.body/);
});

test("AI client normalizes JSON responses and preserves the model session", async () => {
  let request;
  let storedSession;
  const context = {
    window: {},
    AbortSignal,
    TextDecoder,
    Response,
    fetch: async (url, init) => {
      request = { url, init };
      return new Response(JSON.stringify({
        success: true,
        result: { message: "page code", think: "reasoning" },
        sessionId: "session-42",
      }), { status: 200, headers: { "Content-Type": "application/json" } });
    },
  };
  vm.runInNewContext(read("public/modules/ai-client.js"), context);
  const result = await context.window.PaperAIClient.callApi({
    prompt: "Build a page",
    model: "gpt-6",
    key: "chat",
    sessionId: "session-previous",
    onSession: (value) => { storedSession = value; },
  });
  assert.equal(result.ok, true);
  assert.equal(result.text, "page code");
  assert.equal(result.reasoning, "reasoning");
  assert.equal(storedSession, "session-42");
  assert.equal(request.url, "/api/chat");
  assert.deepEqual(JSON.parse(request.init.body), {
    prompt: "Build a page",
    sessionId: "session-previous",
    model: "gpt-6",
  });
});

test("AI client reads sanitized SSE reasoning and content events", async () => {
  const events = [];
  const sse = [
    'data: {"choices":[{"delta":{"reasoning_content":"thinking"}}]}\n\n',
    'data: {"choices":[{"delta":{"content":"hello"}}]}\n\n',
    "data: [DONE]\n\n",
  ].join("");
  const context = {
    window: {},
    AbortSignal,
    TextDecoder,
    Response,
    fetch: async () => new Response(sse, {
      status: 200,
      headers: { "Content-Type": "text/event-stream" },
    }),
  };
  vm.runInNewContext(read("public/modules/ai-client.js"), context);
  const result = await context.window.PaperAIClient.callApi({
    prompt: "test",
    model: "minimax",
    onDelta: (event) => events.push(event),
  });
  assert.equal(result.ok, true);
  assert.equal(result.text, "hello");
  assert.equal(result.reasoning, "thinking");
  assert.deepEqual(events.map((event) => event.type), ["reasoning", "content"]);
});

test("model artwork resolves from embedded assets instead of broken root-relative URLs", () => {
  const html = read("public/legacy.html");
  const app = read("public/legacy.js");
  const builder = read("src/components/paper/BuilderView.tsx");
  const studio = read("src/components/paper/StudioView.tsx");
  assert.ok(builder.includes("data:image/gif;base64,") || studio.includes("data:image/gif;base64,"));
  assert.match(html, /name="paper-model-image-gpt6" content="data:image\/png;base64,/);
  assert.match(html, /name="paper-model-image-minimax" content="data:image\/webp;base64,/);
  assert.match(html, /name="paper-model-image-stepfun" content="data:image\/webp;base64,/);
  assert.match(app, /MODEL_IMAGE_URLS/);
  assert.doesNotMatch(html + app, /\.\/images(?:%20| )\(1\)\.png|\.\/minimax-color\.webp|\.\/stepfun-color\.webp/);
});


test("React document provides all embedded model artwork metadata", () => {
  const assets = read("src/components/paper/ModelAssets.tsx");
  const values = read("src/components/paper/model-assets.ts");
  const layout = read("src/app/layout.tsx");
  for (const name of ["paper-model-image-gpt6", "paper-model-image-minimax", "paper-model-image-stepfun"]) {
    assert.ok(assets.includes(name));
  }
  assert.match(values, /data:image\/png;base64,/);
  assert.match(values, /data:image\/webp;base64,/);
  assert.match(layout, /ModelAssets/);
});

test("all legacy application ID selectors still exist across extracted React views", () => {
  const source = read("src/components/paper/legacy-markup.ts");
  const beforeMatch = source.match(/export const overlaysBefore = ([\s\S]*);\nexport const overlaysAfter = ([\s\S]*);/);
  assert.ok(beforeMatch, "overlay markup exports are readable");
  const before = JSON.parse(beforeMatch[1]);
  const after = JSON.parse(beforeMatch[2]);
  const header = read("src/components/paper/WorkspaceHeader.tsx");
  const viewSources = ["BuilderView.tsx", "ChatView.tsx", "LibraryView.tsx", "StudioView.tsx"]
    .map((file) => read("src/components/paper/" + file));
  const viewMarkup = viewSources.map((view) => {
    const match = view.match(/const markup = ("(?:\\.|[^"])*");/);
    assert.ok(match, "view markup export is readable");
    return JSON.parse(match[1]);
  });
  const combined = [before, after, header, ...viewSources, ...viewMarkup].join("\n");
  const ids = new Set([...combined.matchAll(/id="([^"]+)"/g)].map((item) => item[1]));
  const app = read("public/legacy.js");
  const selectors = [...app.matchAll(/\$\(\s*['"]#([A-Za-z0-9_-]+)['"]\s*\)/g)].map((item) => item[1]);
  const missing = [...new Set(selectors.filter((id) => !ids.has(id)))];
  assert.deepEqual(missing, []);
  for (const id of ["nav", "kBtn", "worksBtn", "v-build", "v-chat", "v-lib", "pv", "spv", "studio"]) {
    assert.ok(ids.has(id), "missing DOM anchor: " + id);
  }
});

test("the header and navigation are rendered as React JSX components", () => {
  const header = read("src/components/paper/WorkspaceHeader.tsx");
  const workspace = read("src/components/paper/LegacyWorkspace.tsx");
  assert.match(header, /<header>/);
  assert.match(header, /<nav className="nav" id="nav"/);
  assert.match(workspace, /<WorkspaceHeader \/>/);
  assert.doesNotMatch(read("src/components/paper/DialogLayer.tsx"), /<header>|<nav class=/);
});

test("builder, chat, and library are separated React view components", () => {
  const workspace = read("src/components/paper/LegacyWorkspace.tsx");
  for (const [file, component] of [
    ["BuilderView.tsx", /id="v-build"/],
    ["ChatView.tsx", /id="v-chat"/],
    ["LibraryView.tsx", /id="v-lib"/],
  ]) {
    const source = read("src/components/paper/" + file);
    assert.match(source, component);
    assert.match(source, /dangerouslySetInnerHTML/);
    assert.match(workspace, new RegExp(file.replace(".tsx", "")));
  }
  assert.doesNotMatch(read("src/components/paper/legacy-markup.ts"), /id="v-build"|id="v-chat"|id="v-lib"/);
});

test("the development workshop is an independent React view", () => {
  const studio = read("src/components/paper/StudioView.tsx");
  const workspace = read("src/components/paper/LegacyWorkspace.tsx");
  assert.match(studio, /className="studio" id="studio"/);
  assert.match(studio, /dangerouslySetInnerHTML/);
  assert.ok(studio.includes('id=\\"spv\\"'));
  assert.ok(workspace.includes("<StudioView />"));
});

test("builder thinking and preview markup are extracted into dedicated modules", () => {
  const builder = read("src/components/paper/BuilderView.tsx");
  const thinking = read("src/components/paper/BuildThinking.tsx");
  const preview = read("src/components/paper/PreviewFrame.tsx");
  assert.match(builder, /createPortal\(<BuildThinking \/>/);
  assert.match(builder, /createPortal\(<PreviewFrame \/>/);
  assert.match(builder, /buildThinkingMount/);
  assert.match(builder, /previewFrameMount/);
  assert.match(thinking, /id="buildThinking"/);
  assert.match(thinking, /export default function BuildThinking/);
  assert.match(thinking, /id="buildThinkingText"/);
  assert.match(preview, /id="frame"/);
  assert.match(preview, /id="pv"/);
  assert.match(preview, /export default function PreviewFrame/);
});

test("dialog and overlay layer is composed independently from the studio view", () => {
  const workspace = read("src/components/paper/LegacyWorkspace.tsx");
  const dialogs = read("src/components/paper/DialogLayer.tsx");
  assert.match(workspace, /<DialogLayer><StudioView \/><\/DialogLayer>/);
  for (const id of ["kdlg", "feedbackDialog", "edlg", "pdlg", "wdlg", "versionHistoryDialog", "versionSettingsDialog"]) {
    assert.ok(dialogs.includes(`id="${id}"`));
  }
});

test("the application runtime imports its typed AI client instead of loading a JavaScript transport", () => {
  const workspace = read("src/components/paper/LegacyWorkspace.tsx");
  const client = read("src/client/ai-client.ts");
  const config = JSON.parse(read("tsconfig.json"));
  assert.match(workspace, /@\/client\/ai-client/);
  assert.match(workspace, /window\.PaperAIClient = paperAIClient/);
  assert.match(client, /export type ModelId/);
  assert.match(client, /export interface CallApiOptions/);
  assert.equal(config.compilerOptions.allowJs, false);
  assert.match(read("package.json"), /"typecheck": "tsc --noEmit"/);
});

test("thinking and preview runtime helpers are owned by typed TypeScript modules", () => {
  const workspace = read("src/components/paper/LegacyWorkspace.tsx");
  const app = read("public/legacy.js");
  const thinking = read("src/client/thinking.ts");
  const preview = read("src/client/preview.ts");
  assert.match(workspace, /window\.PaperThinking = paperThinking/);
  assert.match(workspace, /window\.PaperPreview = paperPreview/);
  assert.match(app, /window\.PaperThinking\.getThinkingStatus/);
  assert.match(app, /window\.PaperThinking\.createThinkingToggle/);
  assert.match(app, /window\.PaperThinking\.createStudioThinkingIndicator/);
  assert.match(app, /window\.PaperThinking\.createGPTThinkingStatus/);
  assert.match(app, /window\.PaperPreview\.normalizePreviewPath/);
  assert.match(app, /window\.PaperPreview\.extractPreviewCode/);
  assert.match(app, /window\.PaperPreview\.appendStudioPreview/);
  assert.match(preview, /export function appendStudioPreview/);
  assert.match(thinking, /export interface ThinkingEntry/);
  assert.match(thinking, /export function createThinkingToggle/);
  assert.match(thinking, /export function createStudioThinkingIndicator/);
  assert.match(preview, /export type PreviewCodePart/);
});
