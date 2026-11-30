import assert from "node:assert/strict";
import test from "node:test";
import {
  getVersionSettings,
  readVersionSnapshots,
  saveVersionSnapshot,
  saveVersionSettings,
  trimVersionSnapshots,
  versionStorageKey,
} from "../src/client/project-versions.ts";

function createStorage(initial = {}) {
  const values = new Map(Object.entries(initial));
  return {
    getItem: (key) => values.get(key) ?? null,
    setItem: (key, value) => values.set(key, value),
    values,
  };
}

test("uses defaults and recovers from malformed version settings", () => {
  const storage = createStorage({ "pb_version_settings_p1": "{broken" });
  assert.deepEqual(getVersionSettings(storage, "p1"), { maxCount: 20, maxMB: 4, autoTrim: true });
});

test("saves snapshots with bounded chat history and replaces duplicate page versions", () => {
  const storage = createStorage();
  const history = Array.from({ length: 35 }, (_, index) => ({ t: String(index) }));
  assert.equal(saveVersionSnapshot(storage, "p1", "<title>First</title><main>1</main>", history, "First", 100), true);
  assert.equal(saveVersionSnapshot(storage, "p1", "<title>First</title><main>1</main>", history, "Updated label", 200), true);
  const snapshots = readVersionSnapshots(storage, "p1");
  assert.equal(snapshots.length, 1);
  assert.equal(snapshots[0].label, "Updated label");
  assert.equal(snapshots[0].title, "First");
  assert.equal(snapshots[0].chatLog.length, 30);
  assert.equal(snapshots[0].at, 200);
});

test("trims snapshots to configured count and retains at least one snapshot", () => {
  const snapshots = Array.from({ length: 5 }, (_, index) => ({
    id: String(index), html: "<p>" + index + "</p>", title: "Page",
    label: "Version", at: index, chatLog: [],
  }));
  assert.deepEqual(trimVersionSnapshots(snapshots, 2, 4).map((item) => item.id), ["3", "4"]);
  assert.equal(trimVersionSnapshots(snapshots, 0, 0).length, 1);
});

test("saves version settings and trims existing snapshots", () => {
  const storage = createStorage();
  for (let index = 0; index < 4; index++) {
    saveVersionSnapshot(storage, "p1", "<p>" + index + "</p>", [], "v" + index, index);
  }
  assert.equal(saveVersionSettings(storage, "p1", { maxCount: 2, maxMB: 4, autoTrim: true }), true);
  assert.deepEqual(readVersionSnapshots(storage, "p1").map((item) => item.label), ["v2", "v3"]);
  assert.ok(storage.values.has(versionStorageKey("p1")));
});

test("reports storage failures without throwing", () => {
  const blocked = { getItem: () => null, setItem: () => { throw new Error("blocked"); } };
  assert.equal(saveVersionSnapshot(blocked, "p1", "<p>page</p>", [], "save"), false);
  assert.equal(saveVersionSettings(blocked, "p1", { maxCount: 2, maxMB: 4, autoTrim: true }), false);
});
