import { test } from "node:test";
import assert from "node:assert/strict";
import { parseJsonText } from "../src/lib/jsonText";
import { parseActionString, resolveNamedArgs } from "../src/lib/questNormalize";

test("JSON with comments, trailing commas and a BOM reads like the game reads it", () => {
  const v = parseJsonText('﻿{\n // note\n "url": "http://x/*y*/", /* block */\n "list": [1, 2,],\n}');
  assert.deepEqual(v, { url: "http://x/*y*/", list: [1, 2] });
  assert.throws(() => parseJsonText("{ broken"));
});

test("VS JSON5 unquoted keys and single-quoted strings parse like the Rust loader", () => {
  assert.deepEqual(parseJsonText('{\n\tcode: "warden-aegis",\n\tbrokenAtZero: true,\n\tname: \'Warden\\\'s "aegis"\',\n}'), {
    code: "warden-aegis",
    brokenAtZero: true,
    name: "Warden's \"aegis\"",
  });
  assert.deepEqual(parseJsonText('{ outer /* comment */ : { inner-key: \'x\' } }'), { outer: { "inner-key": "x" } });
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
