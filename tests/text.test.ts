import { test } from "node:test";
import assert from "node:assert/strict";
import { parseJsonText } from "../src/lib/jsonText";
import { parseActionString, resolveNamedArgs } from "../src/lib/questNormalize";

test("JSON with comments, trailing commas and a BOM reads like the game reads it", () => {
  const v = parseJsonText('﻿{\n // note\n "url": "http://x/*y*/", /* block */\n "list": [1, 2,],\n}');
  assert.deepEqual(v, { url: "http://x/*y*/", list: [1, 2] });
  assert.throws(() => parseJsonText("{ broken"));
});

test("action strings split on ';' and keep quoted args", () => {
  assert.deepEqual(parseActionString("notify x:hi; playsound 'game:sounds/a b' 1"), [
    { id: "notify", args: ["x:hi"] },
    { id: "playsound", args: ["game:sounds/a b", "1"] },
  ]);
});

test("named objective args resolve like the framework", () => {
  assert.deepEqual(resolveNamedArgs("timer", "t1", { seconds: 30 }).args, ["$quest", "t1", "30"]);
  assert.match(resolveNamedArgs("timer", "t1", { secnds: 30 }).error ?? "", /missing|unknown/);
});
