import { test } from "node:test";
import assert from "node:assert/strict";
import { argKind, argSlots, setArg, restIndex } from "../src/lib/argKinds";
import { parseActionString, serializeActionString } from "../src/lib/questNormalize";
import { ACTION_ARG_SIGNATURES, ACTION_OBJECTIVE_SIGNATURES } from "../src/lib/generated/frameworkCatalog";
import { argName } from "../src/lib/questEditorHelpers";

test("args get the input their framework name asks for", () => {
  assert.equal(argKind("giveitem", "count").kind, "number");
  assert.deepEqual(argKind("giveitem", "item"), { kind: "pick", source: "items", extra: undefined });
  assert.equal(argKind("notify", "langKey").kind, "lang");
  assert.equal(argKind("showquiz", "reset=true").kind, "bool");
  assert.deepEqual(argKind("addreputation", "scope"), { kind: "enum", options: ["npc", "faction", "progression"] });
  assert.deepEqual(argKind("addreputation", "target"), { kind: "pick", source: "reputation", extra: undefined });
  assert.deepEqual(argKind("openprivateshop", "shopId"), { kind: "pick", source: "privateShops", extra: undefined });
  assert.equal(argKind("acceptquest", "questGiverId?").kind, "text");
  // one name, two meanings: a slot number in walkdistance, a slot name in wearing
  assert.equal(argKind("walkdistance", "slot~").kind, "number");
  assert.equal(argKind("wearing", "slot?").kind, "text");
});

// Arg names that are free values on purpose. A new framework arg that is in neither list fails here,
// so someone decides whether it gets a picker.
const FREE = new Set([
  "sound", "url", "selector", "attribute", "type", "value", "variable", "statPath", "onceKey", "trait", "command",
  "npc", "questGiverId", "loreCode", "chapters", "name", "description", "attrs", "pos", "requiredKey", "code",
  "points", "point", "claim", "mode", "prefix", "sequenceId", "steps", "actions", "slot", "event", "shopId", "target",
]);

test("every framework arg name is typed or known to be free text", () => {
  const all = [
    ...Object.entries(ACTION_ARG_SIGNATURES).map(([id, sig]) => [id, sig] as const),
    ...Object.entries(ACTION_OBJECTIVE_SIGNATURES).map(([id, sig]) => [id, sig] as const),
  ];
  const untyped = new Set<string>();
  for (const [id, sig] of all) for (const entry of sig) {
    if (argKind(id, entry).kind === "text" && !FREE.has(argName(entry))) untyped.add(`${id}.${argName(entry)}`);
  }
  assert.deepEqual([...untyped], []);
});

test("slots cover the named args, then one field per rest value", () => {
  const slots = argSlots("giveitem", ["game:gear-rusty", "2", "Name", "line 1", "line 2"])!;
  assert.deepEqual(slots.map((s) => s.name), ["item", "count", "name", "description", "description"]);
  assert.deepEqual(slots.map((s) => s.idx), [0, 1, 2, 3, 4]);
  assert.equal(argSlots("nosuchaction", []), null);
  assert.equal(restIndex("giveitem", ["a", "1"]), 3);
  assert.equal(restIndex("takeitem", []), null);
  // args past a signature without a rest stay visible as text
  assert.deepEqual(argSlots("openshop", ["a", "b"])!.map((s) => s.kind.kind), ["pick", "text"]);
});

test("setting an arg fills the gap with defaults and drops trailing empties", () => {
  assert.deepEqual(setArg("playsound", ["s"], 2, "1.1"), ["s", "0.35", "1.1"]);
  assert.deepEqual(setArg("playsound", ["s", "0.35", "1.1"], 2, ""), ["s", "0.35"]);
  assert.deepEqual(setArg("addplayerint", ["a"], 3, "k"), ["a", "", "", "k"]);
});

test("action strings survive parse → serialize", () => {
  const text = "addreputation npc alguide:mentor 50; playsound game:sounds/effect/cashregister 0.35; giveitem game:gear-rusty 1 'Rusty gear' 'it''s'";
  const back = serializeActionString(parseActionString(text));
  assert.deepEqual(parseActionString(back), parseActionString(text));
  assert.equal(serializeActionString([{ id: "notify", args: ["a b"] }, { id: "x", args: [""] }]), "notify 'a b'; x ''");
});
