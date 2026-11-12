import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { checkValue, defaultFor, effective, kindOf, resolve } from "../src/lib/schemaForm";
import { CONFIG_KINDS } from "../src/lib/configKinds";

const root = {
  definitions: {
    rule: { type: "object", required: ["code"], properties: { code: { type: "string" }, chance: { type: "number", default: 0.05 } } },
  },
  type: "object",
  properties: {
    rules: { type: "array", items: { $ref: "#/definitions/rule" } },
    mode: { enum: ["all", "nearby", "off"] },
    pools: { anyOf: [{ type: "array", items: { type: "string" } }, { type: "object", required: ["code"], properties: { code: { type: "string" } } }] },
    names: { type: "object", additionalProperties: { type: "string" } },
  },
};

test("refs resolve and fields get the input their schema asks for", () => {
  const rule = resolve(root.properties.rules.items, root);
  assert.deepEqual(rule.required, ["code"]);
  assert.equal(kindOf(resolve(root.properties.mode, root), "all"), "enum");
  assert.equal(kindOf(resolve(root.properties.names, root), {}), "map");
  assert.equal(kindOf(effective(root.properties.pools, root, ["a"]), ["a"]), "array");
  assert.equal(kindOf(effective(root.properties.pools, root, { code: "x" }), { code: "x" }), "object");
  assert.equal(kindOf(effective(root.properties.pools, root, 5), 5), "json");
  const either = { type: "object", properties: { a: { type: "string" } }, anyOf: [{ required: ["a"] }, { required: ["b"] }] };
  assert.equal(kindOf(effective(either, either, { b: 1 }), { b: 1 }), "object");
});

test("if/then parts apply only to the values they match", () => {
  const effect = {
    type: "object",
    properties: { type: { enum: ["Dash", "Heal"] }, args: { type: "object" } },
    allOf: [
      { if: { properties: { type: { const: "Dash" } }, required: ["type"] }, then: { properties: { args: { type: "object", properties: { speed: { type: "number" } } } } } },
    ],
  };
  const dash = effective(effect, effect, { type: "Dash", args: {} });
  assert.ok(dash.properties.args.properties.speed);
  assert.equal(effective(effect, effect, { type: "Heal" }).properties.args.properties, undefined);
  assert.deepEqual(checkValue({ type: "Dash", args: { speed: "fast" } }, effect, effect).map((i) => i.path), ["/args/speed"]);
});

test("a new entry gets defaults and its required fields", () => {
  assert.deepEqual(defaultFor(root.properties.rules.items, root), { code: "" });
  assert.equal(defaultFor(root.definitions.rule.properties.chance, root), 0.05);
  assert.equal(defaultFor(root.properties.mode, root), "all");
});

test("checks name the path of a wrong value", () => {
  const issues = checkValue({ rules: [{ chance: "x" }], mode: "loud" }, root, root);
  assert.deepEqual(issues.map((i) => i.path).sort(), ["/mode", "/rules/0/chance", "/rules/0/code"]);
});

// Every pack file of a config kind the generic editor offers passes the same checks the form shows.
test("real pack configs pass the form checks", () => {
  const fw = process.env.AQF_FRAMEWORK_DIR ?? join(process.env.AQE_ROOT ?? process.cwd(), "..", "Alegacy-Quest-Framework");
  let checked = 0;
  const failures: string[] = [];
  for (const pack of readdirSync(join(fw, "quests"))) {
    if (pack === "archive") continue;
    let domains: string[] = [];
    try { domains = readdirSync(join(fw, "quests", pack, "assets")); } catch { continue; }
    for (const domain of domains) {
      const config = join(fw, "quests", pack, "assets", domain, "config");
      let entries: string[] = [];
      try { entries = readdirSync(config); } catch { continue; }
      for (const kind of CONFIG_KINDS) {
        const files = entries.filter((e) => e === `${kind.name}.json` || (e.startsWith(`${kind.name}-`) && e.endsWith(".json")))
          .map((e) => join(config, e));
        if (entries.includes(kind.name)) {
          const walk = (dir: string): string[] => readdirSync(dir, { withFileTypes: true })
            .flatMap((d) => d.isDirectory() ? walk(join(dir, d.name)) : d.name.endsWith(".json") ? [join(dir, d.name)] : []);
          try { files.push(...walk(join(config, kind.name))); } catch {}
        }
        for (const file of files) {
          const text = readFileSync(file, "utf8").replace(/^﻿/, "");
          let data: unknown;
          try { data = JSON.parse(text); } catch { continue; } // relaxed JSON is covered by the text tests
          checked++;
          for (const issue of checkValue(data, kind.schema, kind.schema)) failures.push(`${file}${issue.path}: ${issue.message}`);
        }
      }
    }
  }
  assert.ok(checked > 20, `only ${checked} files checked`);
  assert.deepEqual(failures, []);
});
