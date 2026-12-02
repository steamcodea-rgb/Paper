import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const read = (file) => fs.readFileSync(path.join(root, file), "utf8");

test("Next.js mounts the workspace and dynamically imports its TypeScript controller", () => {
  const page = read("src/app/page.tsx");
  const component = read("src/components/paper/LegacyWorkspace.tsx");
  assert.match(page, /LegacyWorkspace/);
  assert.match(read("src/components/paper/DialogLayer.tsx"), /<dialog id="kdlg">/);
  assert.doesNotMatch(read("src/components/paper/DialogLayer.tsx"), /dangerouslySetInnerHTML/);
  assert.match(component, /window\.PaperAIClient = paperAIClient/);
  assert.match(component, /await import\("@\/client\/legacy"\)/);
  assert.doesNotMatch(component, /loadScript\("\/legacy\.js"/);
  assert.doesNotMatch(component, /<iframe/);
});

test("the legacy controller is strict TypeScript without compiler suppression directives", () => {
  const app = read("src/client/legacy.ts");
  const config = JSON.parse(read("tsconfig.json"));
  assert.equal(config.compilerOptions.strict, true);
  assert.doesNotMatch(app, /^\s*\/\/\s*@ts-(?:nocheck|ignore|expect-error)\b/m);
});

test("typed AI services are registered before the TypeScript DOM controller starts", () => {
  const component = read("src/components/paper/LegacyWorkspace.tsx");
  const app = read("src/client/legacy.ts");
  assert.ok(component.indexOf("window.PaperAIClient = paperAIClient") < component.indexOf('await import("@/client/legacy")'));
  assert.match(app, /window\.PaperAIClient\.callApi/);
  assert.match(read("src/client/ai-client.ts"), /export const paperAIClient/);
});

test("browser-delivered assets contain no upstream provider endpoints or secrets", () => {
  const assets = [
    read("public/legacy.html"),
    read("public/legacy.css"),
    read("src/client/legacy.ts"),
    read("src/client/ai-client.ts"),
  ].join("\n");
  for (const forbidden of [
    "integrate.api.nvidia.com",
    "nox.bmg-inc.web.id",
    "NVIDIA_API_KEY",
    "NOX_API_KEY",
  ]) assert.equal(assets.includes(forbidden), false, `browser asset exposed ${forbidden}`);
});

test("legacy browser JavaScript assets are retired and the workspace controller is TypeScript", () => {
  assert.ok(fs.existsSync(path.join(root, "src/client/legacy.ts")));
  assert.equal(fs.existsSync(path.join(root, "public/legacy.js")), false);
  assert.equal(fs.existsSync(path.join(root, "public/modules/ai-client.js")), false);
  assert.match(read("public/legacy.html"), /http-equiv="refresh"/);
  assert.match(read("src/client/legacy.ts"), /function shim\(\)/);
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

test("Nox GPT-6 requests use the documented model identifier and message contract", () => {
  const route = read("src/app/api/chat/route.ts");
  assert.match(route, /JSON\.stringify\(\{ message: prompt, model: "GPT-6"/);
  assert.doesNotMatch(route, /model: "default"/);
});

test("model artwork resolves from embedded assets instead of broken root-relative URLs", () => {
  const app = read("src/client/legacy.ts");
  const builder = read("src/components/paper/BuilderView.tsx");
  const studio = read("src/components/paper/StudioView.tsx");
  const html = read("src/components/paper/ModelAssets.tsx");
  assert.ok(builder.includes("data:image/gif;base64,") || studio.includes("data:image/gif;base64,"));
  for (const name of ["paper-model-image-gpt6", "paper-model-image-minimax", "paper-model-image-stepfun"]) {
    assert.ok(html.includes(name));
  }
  assert.match(app, /MODEL_IMAGE_URLS/);
  assert.doesNotMatch(app, /\.\/images(?:%20| )\(1\)\.png|\.\/minimax-color\.webp|\.\/stepfun-color\.webp/);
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
  const dialogs = read("src/components/paper/DialogLayer.tsx");
  const header = read("src/components/paper/WorkspaceHeader.tsx");
  const viewSources = ["BuilderView.tsx", "ChatView.tsx", "LibraryView.tsx", "StudioView.tsx"]
    .map((file) => read("src/components/paper/" + file));
  const viewMarkup = viewSources.map((view) => {
    const match = view.match(/const markup = ("(?:\\.|[^"])*");/);
    assert.ok(match, "view markup export is readable");
    return JSON.parse(match[1]);
  });
  const combined = [dialogs, header, ...viewSources, ...viewMarkup].join("\n");
  const ids = new Set([...combined.matchAll(/id="([^"]+)"/g)].map((item) => item[1]));
  const app = read("src/client/legacy.ts");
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
  assert.doesNotMatch(read("src/components/paper/DialogLayer.tsx"), /id="v-build"|id="v-chat"|id="v-lib"/);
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
  for (const id of ["kdlg", "edlg", "pdlg", "wdlg", "versionHistoryDialog", "versionSettingsDialog"]) {
    assert.ok(dialogs.includes(`id="${id}"`));
  }
  assert.doesNotMatch(dialogs, /chatFeedbackSheet|chatFeedbackBackdrop|feedback-category/);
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
  const app = read("src/client/legacy.ts");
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



test("legacy page and preview helpers delegate to typed TypeScript modules", () => {
  const app = read("src/client/legacy.ts");
  assert.match(app, /return polishPageHtml\(h\)/);
  assert.match(app, /function normalizePreviewPath\(value(?:: string)?\)\{\s*return window\.PaperPreview\.normalizePreviewPath\(value\);\s*\}/);
  assert.match(app, /return window\.PaperPreview\.appendStudioPreview\(/);
  assert.match(app, /window\.PaperPreview\.extractPreviewCode\(source,part\)/);
  assert.match(read("src/client/page-parser.ts"), /export function polishPageHtml\(input: string\)/);
});


test("session persistence is owned by the typed session-store module before legacy boot", () => {
  const workspace = read("src/components/paper/LegacyWorkspace.tsx");
  const app = read("src/client/legacy.ts");
  const store = read("src/client/session-store.ts");
  assert.match(workspace, /window\.PaperSessionStore = paperSessionStore/);
  assert.ok(workspace.indexOf("window.PaperSessionStore = paperSessionStore") < workspace.indexOf('await import("@/client/legacy")'));
  assert.match(app, /window\.PaperSessionStore\.loadSessions\(localStorage\)/);
  assert.match(app, /window\.PaperSessionStore\.saveSessions\(localStorage,sess\)/);
  assert.match(store, /SESSION_STORAGE_KEY = "pb_sess"/);
  assert.doesNotMatch(app, /JSON\.parse\(localStorage\.getItem\('pb_sess'/);
});

test("legacy project and conversation persistence delegate to typed storage modules", () => {
  const app = read("src/client/legacy.ts");
  assert.match(app, /function works\(\)\{return window\.PaperProjects\.readProjects\(localStorage\)\}/);
  assert.match(app, /function saveWork\(h(?:: string)?\)(?:: void)?\s*\{window\.PaperProjects\.saveProject\(localStorage,pid,h\)\}/);
  assert.match(app, /window\.PaperProjects\.deleteProject\(localStorage,(?:b\.dataset\.id|projectId)\)/);
  assert.match(app, /window\.PaperProjects\.findProject\(localStorage,(?:b\.dataset\.id|projectId)\)/);
  assert.match(app, /window\.PaperChatHistory\.loadChatHistory\(localStorage,'pb_gchat',40\)/);
  assert.match(app, /function gsave\(\)\{window\.PaperChatHistory\.saveChatHistory\(localStorage,'pb_gchat',gchat,40\)\}/);
  assert.match(app, /function save\(\)\{window\.PaperChatHistory\.saveProjectSnapshot\(localStorage,'pb_project'/);
  assert.match(app, /window\.PaperChatHistory\.loadProjectSnapshot\(localStorage,'pb_project'\)/);
  assert.doesNotMatch(app, /localStorage\.(?:getItem|setItem)\(['"]pb_(?:works|gchat|project)['"]/);
});

test("feedback storage and both bottom-sheet interfaces use typed modules", () => {
  const app = read("src/client/legacy.ts");
  const workspace = read("src/components/paper/LegacyWorkspace.tsx");
  const feedback = read("src/client/chat-feedback.ts");
  const feedbackUI = read("src/client/chat-feedback-ui.ts");
  const storage = read("src/client/session-store.ts");
  assert.match(feedback, /export function saveFeedback/);
  assert.match(feedback, /storage\\.setItem\\("pb_feedback", JSON\\.stringify\\(history\\.slice\\(-100\\)\\)\\)/);
  assert.match(workspace, /window\\.PaperChatFeedbackUI = paperChatFeedbackUI/);
  assert.match(app, /window\\.PaperChatFeedbackUI\\.open/);
  assert.match(feedbackUI, /const LIKE_OPTIONS = \\[/);
  assert.match(feedbackUI, /const DISLIKE_OPTIONS = \\[/);
  assert.match(feedbackUI, /role="dialog"/);
  assert.match(feedbackUI, /data-feedback-option/);
  assert.match(feedbackUI, /data-feedback-category/);
  assert.match(app, /window\\.PaperSessionStore\\.getStoredValue\\(localStorage,'pb_build_model'\\)/);
  assert.match(app, /window\\.PaperSessionStore\\.setStoredValue\\(localStorage,'pb_build_model',selectedBuildModel\\)/);
  assert.match(storage, /export function getStoredValue/);
  assert.match(storage, /export function setStoredValue/);
  assert.doesNotMatch(app, /localStorage\\.(?:getItem|setItem)\\(['"]pb_(?:build_model|feedback)['"]/);
});

test("clearing a fresh project always uses the typed chat-history storage module", () => {
  const app = read("src/client/legacy.ts");
  assert.match(app, /window\.PaperChatHistory\.clearProjectSnapshot\(localStorage,'pb_project'\)/);
  assert.doesNotMatch(app, /localStorage\.removeItem\(['"]pb_project['"]/);
});

test("legacy version history and settings use the registered typed version module", () => {
  const app = read("src/client/legacy.ts");
  const workspace = read("src/components/paper/LegacyWorkspace.tsx");
  const versions = read("src/client/project-versions.ts");
  assert.match(workspace, /window\.PaperProjectVersions = paperProjectVersions/);
  assert.match(app, /window\.PaperProjectVersions\.getVersionSettings\(localStorage,pid\)/);
  assert.match(app, /window\.PaperProjectVersions\.readVersionSnapshots\(localStorage,pid\)/);
  assert.match(app, /window\.PaperProjectVersions\.saveVersionSnapshot\(localStorage,pid,html,chatLog,label\)/);
  assert.match(app, /window\.PaperProjectVersions\.saveVersionSettings\(localStorage,pid,settings\)/);
  assert.match(versions, /export function getVersionSettings/);
  assert.match(versions, /export function saveVersionSnapshot/);
  assert.doesNotMatch(app, /PaperProjectVersions\?\./);
});

test("legacy chat rendering and response helpers delegate exclusively to typed modules", () => {
  const app = read("src/client/legacy.ts");
  const workspace = read("src/components/paper/LegacyWorkspace.tsx");
  for (const registration of [
    "window.PaperChatRenderer = paperChatRenderer",
    "window.PaperChatView = paperChatView",
    "window.PaperThinking = paperThinking",
    "window.PaperChatMessages = paperChatMessages",
  ]) {
    assert.ok(workspace.includes(registration), registration + " must be registered");
    assert.ok(workspace.indexOf(registration) < workspace.indexOf('await import("@/client/legacy")'));
  }
  assert.match(app, /return window\.PaperChatRenderer\.revealReply\(/);
  assert.match(app, /return window\.PaperChatView\.renderChatMessage\(entry/);
  assert.match(app, /return window\.PaperThinking\.getThinkingStatus\(result\)/);
  assert.match(app, /return window\.PaperThinking\.createThinkingToggle\(/);
  assert.match(app, /window\.PaperChatMessages\.prepareRetry\(list,entry\)/);
  assert.match(app, /window\.PaperChatMessages\.createConversationReply\(/);
  assert.doesNotMatch(app, /function simulateSSE|function fallbackMessageActions|if\(window\.Paper(?:ChatRenderer|ChatView|Thinking|ChatMessages)\)/);
});

test("legacy prompt, chat-turn, and Markdown behavior is owned by typed modules", () => {
  const app = read("src/client/legacy.ts");
  const workspace = read("src/components/paper/LegacyWorkspace.tsx");
  for (const registration of [
    "window.PaperPrompts = paperPrompts",
    "window.PaperChatTurn = paperChatTurn",
    "window.PaperChatMarkdown = paperChatMarkdown",
  ]) {
    assert.ok(workspace.includes(registration), registration + " must be registered");
    assert.ok(workspace.indexOf(registration) < workspace.indexOf('await import("@/client/legacy")'));
  }
  assert.match(app, /return window\.PaperPrompts\.composePagePrompt\(/);
  assert.match(app, /return window\.PaperPrompts\.composePageChatPrompt\(/);
  assert.match(app, /return window\.PaperPrompts\.composeGeneralChatPrompt\(/);
  assert.match(app, /return window\.PaperChatTurn\.runChatTurn\(/);
  assert.match(app, /function md\(t(?:: string)?\)\{return window\.PaperChatMarkdown\.render\(t\)\}/);
  assert.doesNotMatch(app, /legacyMarkdownFallback|function squeeze\(|if\(window\.Paper(?:Prompts|ChatTurn|ChatMarkdown)\)/);
});
test("chat retry handlers receive the original stored message object", () => {
  const app = read("src/client/legacy.ts");
  assert.match(app, /function bubble\(entry: ChatMessageRecord,animate=false\)\{return renderStudioMessage\(entry,animate\)\}/);
  assert.match(app, /function cbub\(entry: ChatMessageRecord,animate=false\)\{return renderGeneralMessage\(entry,animate\)\}/);
  assert.match(app, /chatLog\.forEach\(\(m,i\)=>bubble\(m,/);
  assert.match(app, /gchat\.forEach\(\(m,i\)=>cbub\(m,/);
});
