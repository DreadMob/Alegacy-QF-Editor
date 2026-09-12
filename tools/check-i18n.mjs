// Lint: forbid inline locale ternaries in src/ (enforces i18n.ts keys).
// Fails on `lang === "ru" ? "…" : "…"` string literals — use t("key", lang).
// Allowed: dynamic field-selects (sw.ru / cf.label) and lang-value assignments.
import { readFileSync, readdirSync, statSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join, resolve } from "node:path";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..", "src");
// matches  lang === "ru" ? "..." : "..."  with quoted string on at least one branch
const re = /lang\s*===\s*"ru"\s*\?\s*"[^"]*"\s*:\s*"[^"]*"/;
// allowed: assignments between the two locale codes themselves (e.g. the lang toggle)
const langValueRe = /lang\s*===\s*"ru"\s*\?\s*"(ru|en)"\s*:\s*"(ru|en)"/;

let files = [];
(function walk(dir) {
  for (const e of readdirSync(dir)) {
    const p = join(dir, e);
    if (statSync(p).isDirectory()) walk(p);
    else if (/\.(svelte|ts)$/.test(e)) files.push(p);
  }
})(root);

let bad = 0;
for (const f of files) {
  const lines = readFileSync(f, "utf8").split("\n");
  lines.forEach((line, i) => {
    if (re.test(line) && !langValueRe.test(line)) {
      console.log(`${f}:${i + 1}: inline locale ternary — move to i18n key\n    ${line.trim().slice(0, 120)}`);
      bad++;
    }
  });
}
if (bad) { console.log(`\n✗ ${bad} inline locale ternaries found`); process.exit(1); }
console.log(`✓ no inline locale ternaries in ${files.length} files`);
