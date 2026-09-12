// Splits src/lib/i18n.ts translations dict into src/lib/i18n/<group>.ts modules.
// Groups by key prefix ("ns.key"). Re-runnable: reads current i18n.ts or existing modules.
import { readFileSync, writeFileSync, readdirSync, existsSync, mkdirSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join, resolve } from "node:path";

const here = dirname(fileURLToPath(import.meta.url));
const root = resolve(here, "..");
const srcFile = join(root, "src", "lib", "i18n.ts");
const outDir = join(root, "src", "lib", "i18n");

const GROUPS = {
  core: ["app", "nav", "sidebar", "common", "form", "welcome", "packs", "create", "createpackdialog", "delete", "key", "value", "customicons", "infogui", "mobdisplaynames"],
  quest: ["quests", "quest", "questgraph", "tpl", "validation", "validationpanel", "langkeyselect", "langkeyinput", "journal", "localization", "commandpalette"],
  content: ["bosses", "boss", "npc", "item", "items", "itempicker", "itempreview", "qualityconfig", "reward", "achievements", "achievementcardpreview", "dialogueflowchart"],
  systems: ["chaosarena", "shops", "runes", "seasonpass", "progression", "progressionpreview", "modifiers", "worldevents", "reputation", "display", "patchnotes", "miscconfigs", "frameworkconfig", "settings", "hud", "hudpreview", "encounter", "encounterhudpreview"],
};

// Collect all entries: "key": { ru: "…", en: "…" },
const entryRe = /^\s*"([^"]+)":\s*\{\s*ru:\s*"((?:[^"\\]|\\.)*)",\s*en:\s*"((?:[^"\\]|\\.)*)"\s*\},?\s*$/;

const entries = new Map(); // key -> {ru, en}
function ingest(text) {
  for (const line of text.split("\n")) {
    const m = line.match(entryRe);
    if (m) entries.set(m[1], { ru: m[2], en: m[3] });
  }
}

if (existsSync(srcFile)) ingest(readFileSync(srcFile, "utf8"));
if (existsSync(outDir)) {
  for (const f of readdirSync(outDir).filter(f => f.endsWith(".ts"))) {
    ingest(readFileSync(join(outDir, f), "utf8"));
  }
}

const prefixGroup = new Map();
for (const [g, prefixes] of Object.entries(GROUPS))
  for (const p of prefixes) prefixGroup.set(p, g);

const byGroup = new Map(Object.keys(GROUPS).map(g => [g, new Map()]));
const misc = new Map();
for (const [key, v] of entries) {
  const g = prefixGroup.get(key.split(".")[0]);
  (g ? byGroup.get(g) : misc).set(key, v);
}
if (misc.size) { byGroup.set("misc", misc); console.log("ungrouped prefixes:", [...new Set([...misc.keys()].map(k => k.split(".")[0]))]); }

mkdirSync(outDir, { recursive: true });
for (const [g, map] of byGroup) {
  const sorted = [...map.entries()].sort((a, b) => a[0].localeCompare(b[0]));
  let out = `// AUTO-ORGANIZED by tools/split-i18n.mjs — edit freely, re-run to regroup.\nimport type { Lang } from "../i18n";\n\nexport const ${g}: Record<string, Record<Lang, string>> = {\n`;
  for (const [k, v] of sorted) out += `  "${k}": { ru: "${v.ru}", en: "${v.en}" },\n`;
  out += "};\n";
  writeFileSync(join(outDir, `${g}.ts`), out, "utf8");
  console.log(`✓ i18n/${g}.ts — ${sorted.length} keys`);
}

// Rewrite i18n.ts: keep the head (types/t()), replace the dict with spreads
const src = readFileSync(srcFile, "utf8");
const head = src.slice(0, src.indexOf("const translations"));
const tail = src.slice(src.indexOf("};", src.indexOf("const translations")));
const imports = [...byGroup.keys()].map(g => `import { ${g} } from "./i18n/${g}";`).join("\n");
const spread = [...byGroup.keys()].map(g => `  ...${g},`).join("\n");
const dict = `const translations: Record<string, Record<Lang, string>> = {\n${spread}\n`;
writeFileSync(srcFile, head + "\n" + imports + "\n\n" + dict + tail, "utf8");
console.log("✓ i18n.ts rewritten with module spreads");
