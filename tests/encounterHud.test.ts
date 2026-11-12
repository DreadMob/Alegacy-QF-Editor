import { test } from "node:test";
import assert from "node:assert/strict";
import {
  resolveHudTheme, ignoredThemeKeys, HudText, makeLangLookup, netFormat, evaluateShowIf, sampleSnapshot, Status,
  type HudSnapshot,
} from "../src/lib/encounterHud";

const snap = (over: Partial<HudSnapshot> = {}): HudSnapshot => ({
  encounterId: "albase:ossuary", status: Status.Active, currentWave: 0, totalWaves: 3, difficultyId: "normal",
  elapsedMs: 154000, timeLimitMs: 0, speedkillLimitMs: 0, cooldownRemainingMs: 0,
  aliveMobCount: 5, totalMobCount: 12, killedMobCount: 7, bossWave: false, bossHealthPercent: 0,
  aliveParticipants: 2, totalParticipants: 3, ...over,
});

test("themes resolve like HudThemeResolver: pack over built-in over default, unknown → default", () => {
  // albase's "void" still writes colors.bossName; the game reads colors.title, so the built-in void title stays.
  const pack = { void: { colors: { bossName: "#123456", accent: "#00FF00" } }, "void-trials": { frame: "glass", colors: { accent: "#111111" } } };
  const v = resolveHudTheme({ theme: "void" }, pack);
  assert.equal(v.source, "pack");
  assert.equal(v.theme.colors?.accent, "#00FF00");
  assert.equal(v.theme.colors?.title, "#EF4444");
  assert.equal(v.theme.panelWidth, 380);
  const custom = resolveHudTheme({ theme: "void-trials" }, pack);
  assert.equal(custom.theme.colors?.title, "#CD665C"); // not a built-in name: merged over default only
  assert.equal(resolveHudTheme({ theme: "VOID" }, {}).source, "builtin");
  assert.equal(resolveHudTheme({ theme: "nope" }, {}).source, "unknown");
  assert.equal(resolveHudTheme({ style: "bone" }, {}).theme.frame, "bone");
});

test("theme keys the game no longer reads are reported", () => {
  const keys = ignoredThemeKeys({ colors: { bossName: "#fff", challengePassed: "#fff", accent: "#fff" }, fonts: { bossName: 14, title: 14 }, layout: { bossNameGap: 4, titleGap: 4 } });
  assert.deepEqual(keys.sort(), ["colors.bossName", "colors.challengePassed", "fonts.bossName", "layout.bossNameGap"]);
});

test("element texts follow EncounterHudTextResolver per state", () => {
  const L = makeLangLookup({ en: { "ossuary-hud-wave-counter": "Wave {0} of {1}" } }, "en");
  const T = new HudText(L, { encounterId: "albase:ossuary", localizationPrefix: "albase:ossuary" });
  assert.equal(T.element({ type: "wave-counter" }, snap()), "Wave 1 of 3");
  // No pack key and no format: the game prints the raw key (ResolveFormat does not fall back to the framework).
  assert.equal(T.element({ type: "mob-counter" }, snap()), "albase:ossuary-hud-mobs");
  assert.equal(T.element({ type: "mob-counter", format: "{0} left" }, snap()), "5 left");
  assert.equal(T.element({ type: "timer" }, snap()), "2:34");
  assert.equal(T.element({ type: "timer", countdown: true }, snap({ timeLimitMs: 600000 })), "Remaining: 7:26");
  assert.equal(T.element({ type: "timer" }, snap({ status: Status.Preparing, timeLimitMs: 10000, elapsedMs: 4000 })), "Preparing: 0:06");
  assert.equal(T.element({ type: "timer" }, snap({ status: Status.Completed })), "Completed");
  assert.equal(T.element({ type: "timer" }, snap({ status: Status.Cooldown, cooldownRemainingMs: 3 * 3600000 + 5 * 60000 })), "3:05");
  assert.equal(T.element({ type: "fight-timer", showLimit: true }, snap({ speedkillLimitMs: 300000 })), "02:34/05:00");
  assert.equal(T.element({ type: "fight-timer" }, snap({ status: Status.Cooldown })), "The creature retreated");
  assert.equal(T.element({ type: "title" }, snap()), "albase:ossuary");
  assert.equal(T.element({ type: "alive-players" }, snap({ playerEntries: [{ name: "A", kills: 0, deaths: 0, damageDealt: 0, isAlive: true, secondChanceUsed: false }] })), "A");
});

test("showIf: unknown conditions pass, known ones read the snapshot", () => {
  assert.equal(evaluateShowIf("bossWave", snap()), false);
  assert.equal(evaluateShowIf("bossWave, whatever", snap({ bossWave: true })), true);
  assert.equal(evaluateShowIf("hasCooldown", snap({ status: Status.Cooldown })), true);
  assert.equal(evaluateShowIf("passive", snap()), false);
});

test(".NET format subset used by HUD strings", () => {
  assert.equal(netFormat("{0}:{1:00}", 2, 5), "2:05");
  assert.equal(netFormat("{0:D2}", 7), "07");
  assert.equal(netFormat("{0} ({1:0.#}h)", "Boss", 2.25), "Boss (2.3h)");
  assert.throws(() => netFormat("{2}", 1));
});

test("sample snapshot takes waves, boss and limits from the encounter", () => {
  const s = sampleSnapshot({ encounterId: "x", difficulties: { hard: { waves: [{}, { boss: { entityCode: "albase:mummy" } }], timeLimitMinutes: 10 } as never } }, { status: Status.Active, bossWave: true, players: 2, challenges: false, modifier: "" });
  assert.equal(s.totalWaves, 2);
  assert.equal(s.bossName, "mob:albase:mummy");
  assert.equal(s.timeLimitMs, 600000);
  assert.equal(s.difficultyId, "hard");
  assert.equal(s.playerEntries?.length, 2);
});

test("sample snapshot follows the encounter state like the server does", () => {
  const def = { encounterId: "x", bosses: [{ entityCode: "albase:boss" }] } as any;
  const o = { bossWave: true, players: 3, challenges: true, modifier: "" };
  const prep = sampleSnapshot(def, { ...o, status: Status.Preparing });
  const active = sampleSnapshot(def, { ...o, status: Status.Active });
  const done = sampleSnapshot(def, { ...o, status: Status.Completed });
  assert.equal(prep.bossWave, false);
  assert.equal(prep.killedMobCount, 0);
  assert.ok(prep.challenges!.every((c) => c.status === 2));
  assert.equal(active.bossWave, true);
  assert.equal(done.bossWave, false);
  assert.equal(done.aliveMobCount, 0);
  assert.ok(done.challenges!.every((c) => c.status !== 0 && c.status !== 2 || c.key === "deathless"));
});
