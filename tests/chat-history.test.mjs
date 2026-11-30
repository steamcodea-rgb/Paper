import assert from "node:assert/strict";
import test from "node:test";
import {
  clearProjectSnapshot,
  loadChatHistory,
  loadProjectSnapshot,
  saveChatHistory,
  saveProjectSnapshot,
} from "../src/client/chat-history.ts";

function memoryStorage(initial = {}) {
  const data = new Map(Object.entries(initial));
  return {
    getItem(key) { return data.has(key) ? data.get(key) : null; },
    setItem(key, value) { data.set(key, value); },
    removeItem(key) { data.delete(key); },
    data,
  };
}

test("loads only valid conversation entries and applies the history limit", () => {
  const storage = memoryStorage({ chat: JSON.stringify([
    { r: "u", t: "one" }, { r: "a", t: "two" }, { r: "invalid" }, { r: "u", t: "three" },
  ]) });
  assert.deepEqual(loadChatHistory(storage, "chat", 2).map((item) => item.t), ["two", "three"]);
});

test("returns an empty history for malformed or unavailable storage", () => {
  const storage = memoryStorage({ chat: "{" });
  assert.deepEqual(loadChatHistory(storage, "chat", 40), []);
  const blocked = { getItem() { throw new Error("blocked"); }, setItem() {}, removeItem() {} };
  assert.deepEqual(loadChatHistory(blocked, "chat", 40), []);
});

test("saves only the latest requested number of chat entries", () => {
  const storage = memoryStorage();
  saveChatHistory(storage, "chat", [
    { r: "u", t: "one" }, { r: "a", t: "two" }, { r: "u", t: "three" },
  ], 2);
  assert.deepEqual(JSON.parse(storage.getItem("chat")), [
    { r: "a", t: "two" }, { r: "u", t: "three" },
  ]);
});

test("loads project state with safe defaults for legacy fields", () => {
  const storage = memoryStorage({ project: JSON.stringify({ html: "<html/>", pid: 12, chatLog: "bad" }) });
  assert.deepEqual(loadProjectSnapshot(storage, "project"), {
    html: "<html/>", chatLog: [], vers: ["<html/>"],
  });
});

test("round-trips project state while preserving existing retention limits", () => {
  const storage = memoryStorage();
  const messages = Array.from({ length: 33 }, (_, i) => ({ r: "a", t: String(i) }));
  const versions = Array.from({ length: 7 }, (_, i) => String(i));
  saveProjectSnapshot(storage, "project", { html: "<main/>", pid: "p1", chatLog: messages, versions });
  const saved = loadProjectSnapshot(storage, "project");
  assert.equal(saved.html, "<main/>");
  assert.equal(saved.pid, "p1");
  assert.equal(saved.chatLog.length, 30);
  assert.equal(saved.chatLog[0].t, "3");
  assert.deepEqual(saved.vers, ["2", "3", "4", "5", "6"]);
});

test("clears a project snapshot without throwing", () => {
  const storage = memoryStorage({ project: "{}" });
  clearProjectSnapshot(storage, "project");
  assert.equal(storage.getItem("project"), null);
});
