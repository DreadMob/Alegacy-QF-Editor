import { test } from "node:test";
import assert from "node:assert/strict";
import { buildDialoguePreview, dialogueText, resolveNpcDialogue, type DialogueEntry } from "../src/lib/npcDialogue";
import { createNpcTemplate, DEFAULT_NPC_SHAPE, repairNpcAppearance } from "../src/lib/templates";

test("NPC previews follow the configured asset across domains and subfolders", () => {
  const entry = (domain: string, name: string): DialogueEntry => ({
    path: name, domain, asset_code: `${domain}:config/dialogue/${name}`, data: { components: [] },
  });
  const builder = entry("demo", "breeder");
  const breeder = entry("shared", "village/breeder");
  const other = entry("shared", "harbor/breeder");
  const dialogues = [builder, other, breeder];
  const npc = (dialogue: string) => ({
    code: "breeder", server: { behaviors: [{ code: "conversable", dialogue }] },
  });

  assert.equal(resolveNpcDialogue(dialogues, "demo", npc("shared:config/dialogue/village/breeder.json")), breeder);
  assert.equal(resolveNpcDialogue(dialogues, "demo", npc("config/dialogue/missing")), undefined);
  assert.equal(resolveNpcDialogue(dialogues, "demo", { code: "demo:breeder" }), builder);
});

test("dialogue preview renders shared and looping branches once and labels the links", () => {
  const rows = buildDialoguePreview([
    { code: "intro", owner: "npc", type: "talk", text: [{ value: "Hello" }], jumpTo: "options" },
    { code: "options", owner: "player", type: "talk", text: [
      { value: "Work", jumpTo: "work" },
      { value: "Trade", jumpTo: "shop" },
    ] },
    { code: "work", owner: "npc", type: "talk", trigger: "openquests", jumpTo: "options" },
    { code: "shop", owner: "npc", type: "talk", jumpTo: "options" },
  ]);
  assert.deepEqual(rows.map(row => [row.component.code, !!row.reference]), [
    ["intro", false], ["options", false], ["work", false], ["options", true], ["shop", false], ["options", true],
  ]);
  assert.deepEqual(buildDialoguePreview([]), []);
});

test("dialogue preview keeps translations scoped to the referenced asset domain", () => {
  const lang = {
    ru: { "builder:intro": "Строитель" },
    en: { "builder:intro": "Builder", "farm:intro": "Breeder" },
  };
  assert.equal(dialogueText("intro", "farm", "ru", lang), "Breeder");
  assert.equal(dialogueText("builder:intro", "farm", "ru", lang), "Строитель");
  assert.equal(dialogueText("missing:intro", "farm", "ru", lang), "missing:intro");
  assert.equal(dialogueText("Hello!", "farm", "ru", lang), "Hello!");
});

test("new NPCs have a renderer, a matching dialogue on both sides, and quest behavior when chosen", () => {
  for (const kind of ["plain", "questgiver", "trader"] as const) {
    const npc = createNpcTemplate("breeder", kind, { withDialogue: true });
    assert.equal(npc.class, "EntityAgent");
    assert.equal(npc.client.renderer, "Shape");
    assert.equal(npc.client.shape.base, DEFAULT_NPC_SHAPE);
    for (const side of [npc.client, npc.server]) {
      assert.equal(side.behaviors.find((b: { code: string }) => b.code === "conversable").dialogue, "config/dialogue/breeder");
      assert.equal(side.behaviors.some((b: { code: string }) => b.code === "questgiver"), kind !== "plain");
    }
  }
});

test("legacy NPC appearance repair preserves authored behavior, texture, and model settings", () => {
  const legacy = {
    code: "breeder",
    server: { behaviors: [{ code: "questgiver", quests: ["demo:gather"] }] },
    client: { size: 2, shape: { base: "game:entity/humanoid/trader", rotateY: 90 }, texture: { base: "demo:skin" } },
  };
  const repaired = repairNpcAppearance(legacy, "demo:config/dialogue/breeder");
  assert.equal(repaired.client.shape.base, DEFAULT_NPC_SHAPE);
  assert.equal(repaired.client.shape.rotateY, 90);
  assert.equal(repaired.client.size, 2);
  assert.equal(repaired.client.texture.base, "demo:skin");
  assert.deepEqual(repaired.server.behaviors.find((b: { code: string }) => b.code === "questgiver").quests, ["demo:gather"]);
  assert.equal(repaired.server.behaviors.find((b: { code: string }) => b.code === "conversable").dialogue, "demo:config/dialogue/breeder");
});
