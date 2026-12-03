import { test } from "node:test";
import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import { join } from "node:path";
import { DEFAULT_NPC_TEXTURE, EIDOLON_SHAPE, normalizeEntityAppearance } from "../src/lib/entityAppearance";
import { createBossTemplate, createNpcTemplate, type BossTemplateType } from "../src/lib/templates";
import { ENTITY_SHAPE_CODES } from "../src/lib/types";

test("new NPC and boss templates serialize an explicit class and renderer", () => {
  const variants: BossTemplateType[] = ["basic", "phased", "summoner", "tank", "fast"];
  const entities = [createNpcTemplate("skelly"), ...variants.map(kind => createBossTemplate("the-last-guard", 1000, 2.5, 2, kind))];
  for (const entity of entities) {
    const saved = JSON.parse(JSON.stringify(entity));
    assert.equal(saved.class, "EntityAgent");
    assert.equal(saved.client.renderer, "Shape");
    assert.ok(saved.client.shape.base);
    assert.equal(normalizeEntityAppearance(entity), entity);
  }
});

test("saving the legacy NPC fixes defaults and texture while preserving the chosen villager model", () => {
  const old = {
    code: "skelly", tags: ["quest-target"],
    server: { behaviors: [{ code: "questgiver", quests: ["demo:gather"] }] },
    client: {
      shape: { base: "game:entity/humanoid/villager-female", rotateY: 45 },
      texture: { base: "game:entity/humanoid/traderclothes/set1" },
    },
  };
  const fixed = normalizeEntityAppearance(old);
  assert.deepEqual(fixed, {
    ...old,
    class: "EntityAgent",
    client: { ...old.client, renderer: "Shape", texture: { base: DEFAULT_NPC_TEXTURE } },
  });
  assert.equal(old.client.texture.base, "game:entity/humanoid/traderclothes/set1");
});

test("saving the legacy boss repairs the Eidolon reference without adding any tags", () => {
  const old = { code: "the-last-guard", hitboxSize: { x: 2.5, y: 2 },
    client: { size: 1.5, shape: { base: "survival:entity/lore/eidolon/eidolon-normal" } } };
  assert.deepEqual(normalizeEntityAppearance(old), {
    ...old, class: "EntityAgent", client: { ...old.client, renderer: "Shape", shape: { base: EIDOLON_SHAPE } },
  });
  assert.ok(ENTITY_SHAPE_CODES.includes(EIDOLON_SHAPE));
  assert.ok(!ENTITY_SHAPE_CODES.includes(old.client.shape.base));
  const survivalAssets = join(process.env.AQE_ROOT!, "..", "vintagestory", "assets", "survival");
  if (existsSync(survivalAssets)) {
    assert.ok(existsSync(join(survivalAssets, "shapes", EIDOLON_SHAPE.slice(5) + ".json")));
    assert.ok(existsSync(join(survivalAssets, "textures", DEFAULT_NPC_TEXTURE.slice(5) + ".png")));
  }
});

test("appearance repair preserves explicit mod assets, classes and renderers", () => {
  const entity = { class: "CustomAgent", client: {
    renderer: "CustomShape", shape: { base: "survival:entity/custom/guard" }, texture: { base: "mymod:guard" },
  } };
  assert.equal(normalizeEntityAppearance(entity), entity);
});
