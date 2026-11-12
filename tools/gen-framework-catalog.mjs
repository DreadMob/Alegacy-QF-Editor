#!/usr/bin/env node
/**
 * gen-framework-catalog.mjs
 *
 * Scans the Alegacy Quest Framework sources for registered quest action and
 * objective ids (registryService.RegisterAction("id", ...) /
 * RegisterObjective("id", ...) / RegisterObjectiveTracker("type", ...))
 * and emits src/lib/generated/frameworkCatalog.ts.
 *
 * Usage:
 *   node tools/gen-framework-catalog.mjs [path-to-framework-repo]
 *   npm run sync-framework -- ../Alegacy-Quest-Framework
 *
 * Default framework path: ../Alegacy-Quest-Framework relative to this repo.
 * Env override: AQF_FRAMEWORK_DIR.
 */

import { readFileSync, writeFileSync, readdirSync, statSync, existsSync } from "node:fs";
import { join, dirname, resolve, relative } from "node:path";
import { fileURLToPath } from "node:url";

const here = dirname(fileURLToPath(import.meta.url));
const repoRoot = resolve(here, "..");
const frameworkRoot = resolve(
  process.argv[2] ||
    process.env.AQF_FRAMEWORK_DIR ||
    join(repoRoot, "..", "Alegacy-Quest-Framework")
);
const srcDir = join(frameworkRoot, "src");
const outFile = join(repoRoot, "src", "lib", "generated", "frameworkCatalog.ts");

if (!existsSync(srcDir)) {
  console.error(`Framework sources not found at ${srcDir}`);
  console.error(`Pass the repo path: node tools/gen-framework-catalog.mjs <path>`);
  process.exit(1);
}

function* walk(dir) {
  for (const entry of readdirSync(dir)) {
    const p = join(dir, entry);
    const st = statSync(p);
    if (st.isDirectory()) yield* walk(p);
    else if (entry.endsWith(".cs")) yield p;
  }
}

// Source without // and /// comment lines, so ids named in doc comments ("ObjectiveTrackerRegistry.Register(\"escort\", …)") don't count.
const readCode = (file) => readFileSync(file, "utf8").split("\n").filter((l) => !l.trim().startsWith("//")).join("\n");

const actions = new Map(); // id -> file
const objectives = new Map();
const trackers = new Map();

const re = /Register(Action|Objective)\(\s*"([a-zA-Z0-9_:-]+)"/g;
const reTracker = /ObjectiveTrackerRegistry\.Register\(\s*("[a-zA-Z0-9_:-]+"|[A-Za-z0-9_.]+\.ObjectiveTypeId)/g;
const reTypeId = /const\s+string\s+ObjectiveTypeId\s*=\s*"([a-zA-Z0-9_:-]+)"/g;

const typeIds = new Map(); // "KillPlayerObjectiveTracker" -> "killplayer"
for (const file of walk(srcDir)) {
  const text = readCode(file);
  for (const m of text.matchAll(reTypeId)) {
    const cls = file.match(/([A-Za-z0-9_]+)\.cs$/)?.[1];
    if (cls) typeIds.set(cls, m[1]);
  }
}

for (const file of walk(srcDir)) {
  const text = readCode(file);
  const rel = relative(frameworkRoot, file).replaceAll("\\", "/");
  for (const m of text.matchAll(re)) {
    const [, kind, id] = m;
    const map = kind === "Action" ? actions : objectives;
    if (!map.has(id.toLowerCase())) map.set(id.toLowerCase(), rel);
  }
  for (const m of text.matchAll(reTracker)) {
    const arg = m[1];
    let id = null;
    if (arg.startsWith('"')) id = arg.slice(1, -1);
    else {
      const cls = arg.split(".")[0];
      id = typeIds.get(cls);
    }
    if (id && !trackers.has(id.toLowerCase())) trackers.set(id.toLowerCase(), rel);
  }
}

const sorted = (m) => [...m.keys()].sort();

// Named action-objective args (ActionObjectiveArgs.Signatures): ["id"] = new[] { "a", "b?" }
const signatures = {};
const sigFile = join(srcDir, "Quests", "Core", "ActionObjectiveArgs.cs");
if (existsSync(sigFile)) {
  for (const m of readFileSync(sigFile, "utf8").matchAll(/\["(\w+)"\]\s*=\s*new\[\]\s*\{([^}]*)\}/g)) {
    signatures[m[1].toLowerCase()] = [...m[2].matchAll(/"([^"]*)"/g)].map((x) => x[1]);
  }
}

// Named positional args per quest action (QuestActionArgs.Signatures), same notation; new string[0] = no args.
const actionSignatures = {};
const actionSigFile = join(srcDir, "Quests", "Core", "QuestActionArgs.cs");
if (existsSync(actionSigFile)) {
  for (const m of readFileSync(actionSigFile, "utf8").matchAll(/\["(\w+)"\]\s*=\s*new(?:\[\]\s*\{([^}]*)\}|\s+string\[0\])/g)) {
    actionSignatures[m[1].toLowerCase()] = m[2] ? [...m[2].matchAll(/"([^"]*)"/g)].map((x) => x[1]) : [];
  }
}

// Fewest args per action id (IQuestAction.RequiredArgs: `MinArgs => N` in PlayerActionBase/EntityActionBase
// subclasses, or a direct `RequiredArgs => N`). Classes inherit it from their base; ids not listed need none.
const classInfo = new Map(); // class -> { base, min }
const registrations = []; // [id, class]
for (const file of walk(srcDir)) {
  const text = readCode(file);
  for (const m of text.matchAll(/class\s+(\w+)\s*(?::\s*([\w.]+))?[^{]*\{/g)) {
    const body = text.slice(m.index + m[0].length);
    const next = body.search(/\bclass\s+\w+/);
    const own = next >= 0 ? body.slice(0, next) : body;
    const min = own.match(/(?:int\s+MinArgs|int\s+RequiredArgs)\s*=>\s*(\d+)/);
    classInfo.set(m[1], { base: m[2]?.split(".").pop(), min: min ? Number(min[1]) : undefined });
  }
  for (const m of text.matchAll(/RegisterAction\(\s*"([a-zA-Z0-9_:-]+)"\s*,\s*new\s+(\w+)/g)) registrations.push([m[1].toLowerCase(), m[2]]);
}
const minOf = (cls, depth = 0) => {
  const info = classInfo.get(cls);
  if (!info || depth > 8) return 0;
  return info.min ?? minOf(info.base, depth + 1);
};
const minArgs = {};
for (const [id, cls] of registrations.sort((a, b) => a[0].localeCompare(b[0]))) {
  const n = minOf(cls);
  if (n > 0) minArgs[id] = n;
}

// Old action ids kept as aliases (QuestPackValidator.DeprecatedActionAliases): ["old"] = "new"
const aliases = {};
const validatorFile = join(srcDir, "Quests", "Validation", "QuestPackValidator.cs");
const validatorText = existsSync(validatorFile) ? readFileSync(validatorFile, "utf8") : "";
const aliasBlock = validatorText.match(/DeprecatedActionAliases[^{]*\{([\s\S]*?)\};/);
if (aliasBlock) for (const m of aliasBlock[1].matchAll(/\["(\w+)"\]\s*=\s*"(\w+)"/g)) aliases[m[1].toLowerCase()] = m[2];

// JSON keys of the quest model classes (src/Quests/Core/Quest.cs, QuestJsonKeys.KnownKeys): public settable
// properties/fields or [JsonProperty("name")], minus [JsonIgnore]; a subclass adds its base's keys.
const questKeys = {};
const questFile = join(srcDir, "Quests", "Core", "Quest.cs");
if (existsSync(questFile)) {
  const text = readFileSync(questFile, "utf8");
  const bases = {};
  for (const m of text.matchAll(/public\s+class\s+(\w+)\s*(?::\s*(\w+))?\s*\{/g)) {
    const body = text.slice(m.index + m[0].length);
    const next = body.search(/public\s+class\s+\w+/);
    const own = next >= 0 ? body.slice(0, next) : body;
    const keys = [];
    let attrs = "";
    for (const line of own.split("\n")) {
      const tr = line.trim();
      if (tr.startsWith("[")) { attrs += tr; continue; }
      if (!tr || tr.startsWith("//") || tr.startsWith("///")) continue;
      const named = attrs.match(/JsonProperty\("(\w+)"\)/);
      const ignored = /JsonIgnore|JsonExtensionData/.test(attrs);
      const prop = tr.match(/^(public|private|protected|internal)\s+(?:override\s+)?[\w<>,.?\[\] ]+?\s+(\w+)\s*(\{[^}]*\}|=|;|$)/);
      if (prop && !ignored) {
        const settable = prop[3].startsWith("{") ? /\bset\b/.test(prop[3]) : prop[3] !== "=>";
        if (named) keys.push(named[1]);
        else if (prop[1] === "public" && settable && !/=>/.test(tr.split(prop[2])[1] ?? "")) keys.push(prop[2]);
      }
      attrs = "";
    }
    if (m[1] === "QuestConfig") continue;
    questKeys[m[1]] = keys;
    bases[m[1]] = m[2];
  }
  for (const cls of Object.keys(questKeys)) {
    let base = bases[cls];
    while (base && questKeys[base]) { questKeys[cls] = [...new Set([...questKeys[base], ...questKeys[cls]])]; base = bases[base]; }
  }
}

const header = `// AUTO-GENERATED by tools/gen-framework-catalog.mjs — do not edit by hand.
// Source: ${srcDir}
// Regenerate: npm run sync-framework
`;

const emit = (name, ids, fileMap) =>
  `export const ${name} = [\n${ids
    .map((id) => `  /** ${fileMap.get(id)} */\n  "${id}",`)
    .join("\n")}\n] as const;\n`;

writeFileSync(
  outFile,
  header +
    "\n" +
    emit("FRAMEWORK_ACTION_IDS", sorted(actions), actions) +
    "\n" +
    emit("FRAMEWORK_OBJECTIVE_IDS", sorted(objectives), objectives) +
    "\n" +
    emit("FRAMEWORK_TRACKER_TYPES", sorted(trackers), trackers) +
    "\n/** Named args per action objective (src/Quests/Core/ActionObjectiveArgs.cs): name? optional, name=x default, name~ droppable, ...name rest. */\n" +
    `export const ACTION_OBJECTIVE_SIGNATURES: Record<string, string[]> = ${JSON.stringify(signatures, null, 2)};\n` +
    "\n/** Named positional args per quest action (src/Quests/Core/QuestActionArgs.cs), same notation; ...name? = any number. */\n" +
    `export const ACTION_ARG_SIGNATURES: Record<string, string[]> = ${JSON.stringify(actionSignatures, null, 2)};\n` +
    "\n/** Fewest args per action id (IQuestAction.RequiredArgs); ids not listed take any number. */\n" +
    `export const ACTION_MIN_ARGS: Record<string, number> = ${JSON.stringify(minArgs, null, 2)};\n` +
    "\n/** Old action ids that still work (QuestPackValidator.DeprecatedActionAliases): old → canonical. */\n" +
    `export const DEPRECATED_ACTION_ALIASES: Record<string, string> = ${JSON.stringify(aliases, null, 2)};\n` +
    "\n/** JSON keys the framework reads per quest model class (src/Quests/Core/Quest.cs); others are ignored (Q007). */\n" +
    `export const QUEST_JSON_KEYS: Record<string, string[]> = ${JSON.stringify(questKeys, null, 2)};\n`,
  "utf8"
);

console.log(
  `frameworkCatalog.ts: ${actions.size} actions, ${objectives.size} objectives, ${trackers.size} tracker types -> ${relative(repoRoot, outFile)}`
);
