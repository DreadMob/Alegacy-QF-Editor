import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";

const root = process.env.AQE_ROOT ?? ".";
const source = (file: string) => readFileSync(join(root, "src/components", file), "utf8");

test("shop-family tabs render promo and quiz instead of being swallowed by the shops branch", () => {
  const text = source("ShopsEditor.svelte");
  assert.match(text, /\{#if \(tab === "shops" \|\| tab === "private"\) && currentShops\(\)\.length > 0\}/);
});

test("the encounter editor saves every dirty file instead of only the selected one", () => {
  const text = source("EncounterEditor.svelte");
  assert.match(text, /await saveDrafts\(unsavedPaths/);
  assert.doesNotMatch(text, /saveJsonFile\(current\.path/);
});

test("set-based dirty collections register a boolean with the navigation guard", () => {
  assert.match(source("AltarsEditor.svelte"), /onEditorSave\(save, dirty\.size > 0\)/);
  assert.match(source("ConfigSetsEditor.svelte"), /onEditorSave\(save, unsaved\.size > 0\)/);
});
