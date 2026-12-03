import { test } from "node:test";
import assert from "node:assert/strict";
import { retainDrafts, saveDrafts } from "../src/lib/editorDrafts";
import { dirtyTargetLabels, dropFile, markSaved, recordChange, resetEditorSnapshots, seedSnapshot } from "../src/lib/dirtyStore";
import { parseJsonText } from "../src/lib/jsonText";
import { validateAll } from "../src/lib/validation";

test("refresh preserves drafts and loads the newly created file", () => {
  const draft = { path: "a.json", data: { id: "edited" } };
  const fresh = { path: "b.json", data: { id: "new" } };
  assert.deepEqual(retainDrafts([{ path: "a.json", data: { id: "old" } }, fresh], [draft], new Set(["a.json"])), [draft, fresh]);
});

test("save processes all files and keeps edits made during an in-flight write dirty", async () => {
  const files = [{ path: "a.json", data: { id: "one" } }, { path: "b.json", data: { id: "two" } }];
  const dirty = new Set(files.map(file => file.path));
  const writes: unknown[] = [];
  await saveDrafts(dirty, path => files.find(file => file.path === path), async (path, data) => {
    writes.push(data);
    if (path === "b.json") files[1].data.id = "newer";
  }, path => dirty.delete(path));
  assert.deepEqual(writes, [{ id: "one" }, { id: "two" }]);
  assert.deepEqual([...dirty], ["b.json"]);
});

test("saving stops at a failed draft and keeps it available for retry", async () => {
  const files = ["a.json", "b.json", "c.json"].map(path => ({ path, data: { id: path } }));
  const pending = new Set(files.map(file => file.path));
  const writes: string[] = [];
  const getEntry = (path: string) => files.find(file => file.path === path);
  const saved = (path: string) => pending.delete(path);
  await assert.rejects(saveDrafts(pending, getEntry, async path => {
    if (path === "b.json") throw new Error("Write failed");
    writes.push(path);
  }, saved), /Write failed/);
  assert.deepEqual([...pending], ["b.json", "c.json"]);
  await saveDrafts(pending, getEntry, async path => { writes.push(path); }, saved);
  assert.deepEqual(writes, ["a.json", "b.json", "c.json"]);
  assert.equal(pending.size, 0);
});

test("dirty target labels name the edited file or section and clear after saving", () => {
  const path = `/tmp/pack-${process.pid}/assets/demo/config/quests/a.json`;
  const scope = `/tmp/pack-${process.pid}::shops`;
  try {
    seedSnapshot(path, { a: 1 });
    recordChange(path, "quest", "demo:a", { a: 2 });
    assert.deepEqual(dirtyTargetLabels(), ["assets/demo/config/quests/a.json"]);
    markSaved(path, { a: 2 });
    assert.deepEqual(dirtyTargetLabels(), []);

    seedSnapshot(scope, { shops: [] });
    recordChange(scope, "config", "shops", { shops: [1] });
    assert.deepEqual(dirtyTargetLabels(), ["shops"]);
  } finally {
    dropFile(path);
    dropFile(scope);
  }
});

test("leaving an editor removes its draft labels and history baseline", () => {
  const old = "/pack-one/assets/demo/config/quests/old.json";
  const current = "/pack-two/assets/demo/config/quests/current.json";
  try {
    seedSnapshot(old, { a: 1 });
    recordChange(old, "quest", "demo:old", { a: 2 });
    resetEditorSnapshots();
    recordChange(old, "quest", "demo:old", { a: 3 });
    seedSnapshot(current, { b: 1 });
    recordChange(current, "quest", "demo:current", { b: 2 });
    assert.deepEqual(dirtyTargetLabels(), ["assets/demo/config/quests/current.json"]);
  } finally {
    resetEditorSnapshots();
  }
});

test("relaxed JSON handles comments following trailing commas without joining tokens", () => {
  assert.deepEqual(parseJsonText('{"text":"https://demo.com/", "list":[42, /* note */], // note\n}'), {
    text: "https://demo.com/", list: [42],
  });
  assert.throws(() => parseJsonText("[1/* invalid separator */2]"), SyntaxError);
});

test("validation reports files the loaders could not parse", () => {
  assert.ok(validateAll({ readErrors: [{ path: "assets/demo/config/quest.json", message: "Bad JSON" }] })
    .some(issue => issue.severity === "error" && issue.entityId.endsWith("quest.json")));
});
