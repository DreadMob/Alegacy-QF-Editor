import { test } from "node:test";
import assert from "node:assert/strict";
import { validateAll } from "../src/lib/validation";
import { objectiveSeedArgs } from "../src/lib/questEditorHelpers";
import { createNpcTemplate } from "../src/lib/templates";
import { QUEST_ACTION_PICKER_CODES } from "../src/lib/types";

test("new action objectives start laid out by their signature, not always with the quest id", () => {
  assert.deepEqual(objectiveSeedArgs("reachwaypoint", "x:q"), [""]);
  assert.deepEqual(objectiveSeedArgs("hasitem", "x:q"), ["", ""]);
  assert.deepEqual(objectiveSeedArgs("interactwithentity", "x:q"), ["x:q", "", ""]);
  assert.deepEqual(objectiveSeedArgs("no-such-objective", "x:q"), ["x:q"]);
});

test("an empty rotationpool is reported: the NPC would offer none of its quests", () => {
  const issues = validateAll({ npcs: [{ code: "x:npc", questGiver: { quests: [], rotationpool: [] } }] } as any);
  assert.ok(issues.some((i) => i.field === "quest_giver.rotationpool" && /Empty rotationpool/.test(i.message)));
});

test("NPC templates write no empty rotationpool", () => {
  for (const kind of ["questgiver", "trader"] as const) {
    const qg = createNpcTemplate("x:npc", kind).server.behaviors.find((b: any) => b.code === "questgiver");
    assert.ok(qg && !("rotationpool" in qg), kind);
  }
});

test("actions that do nothing in the framework are not offered", () => {
  for (const id of ["closedialogue", "checkobjective", "consumeactionitem"]) assert.ok(!QUEST_ACTION_PICKER_CODES.includes(id), id);
});
