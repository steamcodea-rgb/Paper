import assert from "node:assert/strict";
import test from "node:test";
import { deleteProject, findProject, readProjects, saveProject, writeProjects } from "../src/client/projects.ts";

function storage(initial = {}) {
  const values = new Map(Object.entries(initial));
  return {
    values,
    getItem: (key) => values.get(key) ?? null,
    setItem: (key, value) => values.set(key, value),
  };
}

test("reads existing projects and safely handles malformed data", () => {
  assert.deepEqual(readProjects(storage({ pb_works: "{bad" })), []);
  assert.deepEqual(readProjects(storage({ pb_works: JSON.stringify([{ id: "x", h: "<p>x</p>" }, null]) })), [{ id: "x", h: "<p>x</p>" }]);
});

test("saves, updates and limits projects while preserving the existing schema", () => {
  const db = storage();
  for (let i = 0; i < 10; i++) saveProject(db, "p" + i, "<title>Project " + i + "</title><p>body</p>", i);
  saveProject(db, "p9", "<title>Renamed</title><p>updated</p>", 99);
  const projects = readProjects(db);
  assert.equal(projects.length, 8);
  assert.equal(projects[0].id, "p9");
  assert.equal(projects[0].t, "Renamed");
  assert.equal(projects[0].ts, 99);
  assert.equal(projects[0].h, "<title>Renamed</title><p>updated</p>");
});

test("finds and deletes a saved project without changing others", () => {
  const db = storage();
  saveProject(db, "a", "<p>A</p>");
  saveProject(db, "b", "<p>B</p>");
  assert.equal(findProject(db, "a")?.id, "a");
  assert.equal(deleteProject(db, "a"), true);
  assert.equal(findProject(db, "a"), null);
  assert.deepEqual(readProjects(db).map((item) => item.id), ["b"]);
});

test("falls back to three projects when the full write exceeds storage", () => {
  let attempts = 0;
  const db = { getItem: () => null, setItem: (_key, value) => { attempts++; if (attempts === 1) throw new Error("quota"); db.saved = value; }, saved: "" };
  assert.equal(writeProjects(db, Array.from({ length: 5 }, (_, i) => ({ id: String(i), t: "", ts: i, h: "" }))), true);
  assert.equal(JSON.parse(db.saved).length, 3);
});

test("rejects empty project saves", () => {
  assert.equal(saveProject(storage(), "", "<p>x</p>"), false);
  assert.equal(saveProject(storage(), "x", ""), false);
});
