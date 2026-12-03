import { test } from "node:test";
import assert from "node:assert/strict";
import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { questFrameworkRules, validateAll } from "../src/lib/validation";
import { normalizeQuest } from "../src/lib/questNormalize";
import { createQuestTemplate, QUEST_TEMPLATES } from "../src/lib/templates";

const codes = (q: any) => questFrameworkRules(normalizeQuest(q)).map((i) => i.code).sort();

test("unknown fields are reported with the closest real one; notes are left alone", () => {
  const issues = questFrameworkRules({
    id: "x:a", cooldwn: 3, $schema: "s", _note: 1, comment: "c", Cooldown: 2,
    stages: [{ killObjectives: [{ validCodes: ["a"], demand: 1, demnd: 2 }] }],
  });
  const q007 = issues.filter((i) => i.code === "Q007");
  assert.deepEqual(q007.map((i) => i.field), ["cooldwn", "stages[0].killObjectives[0].demnd"]);
  assert.match(q007[0].hint ?? "", /cooldown/);
});

test("too few args: action lists and action strings (Q045)", () => {
  assert.deepEqual(codes({ id: "x:a", onAcceptedActions: "randomkill 1 5 5 x:k; notify" }), ["Q045", "Q045", "Q046"]);
  assert.deepEqual(codes({ id: "x:a", actionRewards: [{ id: "giveitem", args: ["game:stick", "2"] }] }), []);
});

test("random targets need both halves and takerandomitems (Q046–Q048)", () => {
  const kill = { id: "x:a", onAcceptedActions: [{ id: "randomkill", args: ["1", "1", "2", "k", "drifter"] }] };
  assert.deepEqual(codes(kill), ["Q046"]);
  assert.deepEqual(codes({ ...kill, actionObjectives: [{ id: "randomkill", args: ["x:a"] }] }), []);
  const item = { id: "x:a", actionObjectives: [{ id: "randomitem", args: ["x:a"] }] };
  assert.deepEqual(codes(item), ["Q047", "Q048"]);
  assert.deepEqual(codes({ ...item, onAcceptedActions: [{ id: "randomitem", args: ["1", "1", "2", "game:clay-blue"] }], actionRewards: [{ id: "takerandomitems" }] }), []);
});

test("old alias rollkillobjectives counts as rolling and is reported (Q043)", () => {
  assert.deepEqual(codes({
    id: "x:a",
    onAcceptedActions: [{ id: "rollkillobjectives", args: ["1", "1", "2", "k", "drifter"] }],
    actionObjectives: [{ id: "randomkill", args: ["x:a"] }],
  }), ["Q043"]);
});

test("quest item rewards are checked against pack asset codes, not action item ids", () => {
  const quest = (itemCode: string) => ({
    path: "/pack/assets/alzenith/config/quests/moon.json",
    data: { id: "alzenith:q", itemRewards: [{ itemCode, amount: 1 }] },
  });
  const rewardIssues = (itemCode: string, assetCodes: string[]) =>
    validateAll({ quests: [quest(itemCode)] as any, assetCodes }).filter((i) => i.field.startsWith("itemRewards"));

  assert.deepEqual(rewardIssues("alzenith:moondust", ["alzenith:moondust"]), []);
  assert.equal(rewardIssues("alzenith:missing", ["alzenith:moondust"]).length, 1);
  assert.deepEqual(rewardIssues("otherpack:unresolved", ["alzenith:moondust"]), []);
});

test("every quest template passes the framework rules", () => {
  for (const kind of Object.keys(QUEST_TEMPLATES)) {
    assert.deepEqual(codes(createQuestTemplate("x:q", kind as any)), [], kind);
  }
});

// The framework's own packs, when its checkout sits next to this repo: no false alarms.
test("framework quest packs raise no field, arg or random-target warnings", (t) => {
  const fw = process.env.AQF_FRAMEWORK_DIR ?? join(process.env.AQE_ROOT ?? ".", "..", "Alegacy-Quest-Framework");
  const quests = join(fw, "quests");
  if (!existsSync(quests)) return t.skip("framework checkout not found");
  const files: string[] = [];
  const walk = (d: string) => {
    for (const e of readdirSync(d)) {
      const p = join(d, e);
      if (statSync(p).isDirectory()) { if (e !== "archive") walk(p); }
      else if (p.endsWith(".json") && p.includes("/config/quests/")) files.push(p);
    }
  };
  walk(quests);
  assert.ok(files.length > 0);
  for (const f of files) {
    const data = JSON.parse(readFileSync(f, "utf8").replace(/^﻿/, ""));
    for (const q of Array.isArray(data) ? data : [data]) {
      const bad = questFrameworkRules(normalizeQuest(q)).filter((i) => i.code !== "Q043");
      assert.deepEqual(bad.map((i) => `${i.code} ${i.message}`), [], f);
    }
  }
});
