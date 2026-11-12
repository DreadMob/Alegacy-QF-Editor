#!/usr/bin/env node
// Runs tests/*.test.ts with node:test: each file is bundled by esbuild (TypeScript, imports from src/)
// into a temp folder first. Run: npm test
import { build } from "esbuild";
import { readdirSync, mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { spawnSync } from "node:child_process";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const testsDir = join(root, "tests");
const files = readdirSync(testsDir).filter((f) => f.endsWith(".test.ts"));
const out = mkdtempSync(join(tmpdir(), "aqe-tests-"));
try {
  await build({
    entryPoints: files.map((f) => join(testsDir, f)),
    bundle: true,
    platform: "node",
    format: "esm",
    outdir: out,
    outExtension: { ".js": ".mjs" },
    external: ["@tauri-apps/*"],
    logLevel: "error",
  });
  const run = spawnSync(process.execPath, ["--test", ...files.map((f) => join(out, f.replace(/\.ts$/, ".mjs")))], {
    stdio: "inherit",
    env: { ...process.env, AQE_ROOT: root },
  });
  process.exitCode = run.status ?? 1;
} finally {
  rmSync(out, { recursive: true, force: true });
}
