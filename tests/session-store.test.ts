import assert from "node:assert/strict";
import test from "node:test";
import {
  getStoredValue,
  loadSessions,
  saveSessions,
  setStoredValue,
  SESSION_STORAGE_KEY,
} from "../src/client/session-store.ts";

function memoryStorage(initial: Record<string, string> = {}) {
  const data = new Map(Object.entries(initial));
  return {
    getItem(key: string) { return data.has(key) ? data.get(key)! : null; },
    setItem(key: string, value: string) { data.set(key, value); },
    data,
  };
}

test("loads the existing pb_sess map and preserves per-surface session IDs", () => {
  const storage = memoryStorage({
    pb_sess: JSON.stringify({ studio: "studio-session", chat: "chat-session", "api-key": "key-session" }),
  });
  assert.equal(SESSION_STORAGE_KEY, "pb_sess");
  assert.deepEqual(loadSessions(storage), {
    studio: "studio-session",
    chat: "chat-session",
    "api-key": "key-session",
  });
});

test("invalid, non-object, and unavailable session data safely falls back to an empty map", () => {
  assert.deepEqual(loadSessions(memoryStorage({ pb_sess: "{" })), {});
  assert.deepEqual(loadSessions(memoryStorage({ pb_sess: "null" })), {});
  assert.deepEqual(loadSessions(memoryStorage({ pb_sess: "[]" })), {});
  const blocked = { getItem() { throw new Error("blocked"); }, setItem() { throw new Error("blocked"); } };
  assert.deepEqual(loadSessions(blocked), {});
  saveSessions(blocked, { studio: "session" });
});

test("saving sessions retains the same storage key and JSON map format", () => {
  const storage = memoryStorage();
  saveSessions(storage, { studio: "s1", chat: "c1" });
  assert.equal(storage.getItem("pb_sess"), JSON.stringify({ studio: "s1", chat: "c1" }));
  assert.deepEqual(loadSessions(storage), { studio: "s1", chat: "c1" });
});

test("safe value helpers preserve empty-string and silent storage-failure behavior", () => {
  const storage = memoryStorage({ present: "value", empty: "" });
  assert.equal(getStoredValue(storage, "present"), "value");
  assert.equal(getStoredValue(storage, "empty"), "");
  assert.equal(getStoredValue(storage, "missing"), "");
  setStoredValue(storage, "next", "saved");
  assert.equal(storage.getItem("next"), "saved");
  const blocked = { getItem() { throw new Error("blocked"); }, setItem() { throw new Error("blocked"); } };
  assert.equal(getStoredValue(blocked, "x"), "");
  setStoredValue(blocked, "x", "ignored");
});
