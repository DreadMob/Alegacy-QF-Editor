<script lang="ts">
  // [EXPERIMENTAL] framework module: config/worldevents/*.json, one event per file
  // (WorldEventDefinition, src/WorldEvents/System/WorldEventSystem.Types.cs).
  import { RefreshCw, Save, Plus, X, AlertCircle, Trash2, Globe, Info } from "@lucide/svelte";
  import { invoke } from "@tauri-apps/api/core";
  import { saveJsonFile, api } from "../lib/fileService";
  import { recordChange, seedSnapshot, markSaved, snapshotFor, onEditorHistory } from "../lib/dirtyStore";
  import { t, type Lang } from "../lib/i18n";
  import { onEditorSave } from "../lib/useSaveShortcut";
  import LangKeySelect from "./LangKeySelect.svelte";
  import BoolToggle from "./BoolToggle.svelte";
  import AutocompleteInput from "./AutocompleteInput.svelte";
  import ItemPicker from "./ItemPicker.svelte";
  import ConfirmDialog from "./ConfirmDialog.svelte";

  interface Props { modPath: string; lang: Lang; }
  let { modPath, lang }: Props = $props();

  interface ConfigSet { files: { path: string; data: any }[]; new_file_dir: string | null }

  // Vocabulary the framework actually evaluates (anything else is ignored or warned about at load).
  /** WorldEventSystem.Conditions.cs EvaluateCondition (unknown types pass). */
  const CONDITION_TYPES = ["world_state", "world_flag", "time_of_day", "season", "player_count", "event_history", "consequence_active", "tag_active", "cascade_depth"];
  /** placeholders for key / value per condition type */
  const CONDITION_HINTS: Record<string, [string, string]> = {
    world_state: ["flag", "value"], world_flag: ["flag", "value"],
    time_of_day: ["hour", "0-24"], season: ["season", "spring|summer|fall|winter"],
    player_count: ["count", "N"], event_history: ["eventId", "true|false|N"],
    consequence_active: ["id part", "true|false"], tag_active: ["tag", "true"], cascade_depth: ["—", "N"],
  };
  /** CompareValues / CompareNumeric; an unknown op silently behaves like eq. */
  const CONDITION_OPS = ["eq", "neq", "gt", "lt", "gte", "lte", "contains", "not_contains"];
  /** WorldEventRules.KnownModifiers */
  const MODIFIER_TYPES = ["mob_damage", "mob_aggro_range", "mob_spawn_rate", "player_speed", "hunger_rate"];
  const MODIFIER_OPS = ["multiply", "add", "set"];
  /** WorldEventRules.KnownConsequences + the parameters each one reads */
  const CONSEQUENCE_TYPES = ["set_flag", "kill_npc", "spawn_permanent_mobs"];
  const CONSEQUENCE_PARAMS: Record<string, string[]> = { set_flag: ["value"], kill_npc: [], spawn_permanent_mobs: ["entity", "x", "y", "z", "count"] };
  /** Schedule.cs LunarPhaseNameToIndex */
  const LUNAR_PHASES = ["new", "waxing_crescent", "first_quarter", "waxing_gibbous", "full", "waning_gibbous", "last_quarter", "waning_crescent"];
  /** the game's season names (EnumSeason, lowercased): there is no "autumn" */
  const SEASONS = ["spring", "summer", "fall", "winter"];
  const SCHEDULE_SEASONS = [...SEASONS, "season_start", "season_end"];
  const SCHEDULE_TYPES = ["recurring", "fixed_date", "lunar_phase", "seasonal"];
  /** PlayerTrigger.type is informational: only /worldevent trigger <eventId> starts a triggerable event. */
  const TRIGGER_TYPES = ["command", "ritual", "interact"];

  let files = $state<{ path: string; data: any }[]>([]);
  let newFileDir = $state<string | null>(null);
  let newEventId = $state("");
  let pendingDelete = $state<number | null>(null);
  let localizationData = $state<Record<string, Record<string, string>>>({});
  let questIds = $state<string[]>([]);
  let eventIds = $derived<string[]>(files.map((f: any) => f.data?.eventId).filter((id: string) => id));
  let loading = $state(false);
  let error = $state("");
  let unsaved = $state(false);
  let saveStatus = $state("");

  /** Number input value; empty or invalid gives the framework default, 0 stays 0. */
  function num(e: Event, fallback: number, int = false): number {
    const raw = (e.target as HTMLInputElement).value.trim();
    if (raw === "") return fallback;
    const n = Number(raw);
    if (!Number.isFinite(n)) return fallback;
    return int ? Math.trunc(n) : n;
  }
  /** Options of a select, plus the current value when the framework does not know it (shown with a mark). */
  function withCurrent(list: string[], cur: string | undefined | null): string[] {
    return cur && !list.includes(cur) ? [...list, cur] : list;
  }
  const optLabel = (list: string[], v: string) => list.includes(v) ? v : `${v} ⚠ ${t("worldevents.unknownValue", lang)}`;

  async function load() {
    if (!modPath) return;
    loading = true; error = "";
    try {
      // Same files the framework reads: ModAssetLoader.LoadAll("config/worldevents") per asset domain.
      const [set, loc, quests] = await Promise.all([
        invoke<ConfigSet>("load_config_set", { modPath, name: "worldevents" }),
        api.loadLocalization(modPath),
        api.loadQuests(modPath).catch(() => []),
      ]);
      files = set.files.map((r: any) => ({ path: r.path, data: r.data }));
      newFileDir = set.new_file_dir;
      questIds = quests.map((q: any) => q.data?.id || q.id).filter((id: string) => id);
      const locMap: Record<string, Record<string, string>> = {};
      for (const l of loc) {
        if (!locMap[l.locale]) locMap[l.locale] = {};
        if (l.data && typeof l.data === "object") {
          for (const [k, v] of Object.entries(l.data)) {
            if (typeof v === "string") locMap[l.locale][k] = v;
          }
        }
      }
      localizationData = locMap;
      unsaved = false;
      seedSnapshot(scopeKey(), snapshot());
    } catch (e: any) { error = e?.message || e; }
    loading = false;
  }

  const scopeKey = () => `${modPath}::worldevents`;
  const snapshot = () => ({ files });
  function markChanged() { unsaved = true; files = [...files]; recordChange(scopeKey(), "config", "worldevents", snapshot()); }

  function applySnapshot(d: any) { files = d.files; unsaved = true; }

  async function save() {
    saveStatus = "...";
    try {
      for (const f of files) await saveJsonFile(f.path, $state.snapshot(f.data), false);
      markSaved(scopeKey(), snapshot());
      unsaved = false; saveStatus = t("common.saved", lang);
      setTimeout(() => saveStatus = "", 3000);
    } catch (e: any) { saveStatus = `Error: ${e?.message || e}`; }
  }

  const newEventValid = $derived(/^[\w.-]+$/.test(newEventId.trim()) && !eventIds.includes(newEventId.trim()));

  /** Writes config/worldevents/<id>.json right away (like other "new file" actions). */
  async function addEvent() {
    const id = newEventId.trim();
    if (!newFileDir || !newEventValid) return;
    const path = `${newFileDir}/${id}.json`;
    if (files.some((f) => f.path === path)) { error = t("worldevents.fileExists", lang, [path]); return; }
    const data = {
      eventId: id,
      nameKey: `worldevent-${id}`,
      descKey: `worldevent-${id}-desc`,
      durationMinutes: 30,
      cooldownMinutes: 360,
      weight: 1.0,
      severity: "minor",
      cascadeOnly: false,
      tags: [],
      effects: [],
      conditions: [],
      cascades: [],
      consequences: [],
      preventableByQuests: [],
      modifiers: [],
    };
    try {
      await saveJsonFile(path, data, false);
      files = [...files, { path, data }];
      seedSnapshot(scopeKey(), snapshot());
      newEventId = "";
    } catch (e: any) { error = e?.message || String(e); }
  }

  /** Deletes the event's file on disk (with a backup), like the boss / quest / NPC screens. */
  async function removeEvent(idx: number) {
    const f = files[idx];
    pendingDelete = null;
    if (!f) return;
    try {
      await api.deleteJsonFile(f.path);
      files = files.filter((_, i) => i !== idx);
      seedSnapshot(scopeKey(), snapshot());
    } catch (e: any) { error = e?.message || String(e); }
  }

  function addPreventableQuest(fIdx: number) {
    if (!files[fIdx].data.preventableByQuests) files[fIdx].data.preventableByQuests = [];
    files[fIdx].data.preventableByQuests.push("");
    markChanged();
  }
  function removePreventableQuest(fIdx: number, qIdx: number) {
    files[fIdx].data.preventableByQuests.splice(qIdx, 1);
    markChanged();
  }

  function addModifier(fIdx: number) {
    if (!files[fIdx].data.modifiers) files[fIdx].data.modifiers = [];
    files[fIdx].data.modifiers.push({ type: "mob_damage", op: "multiply", value: 1.5 });
    markChanged();
  }
  function removeModifier(fIdx: number, mIdx: number) {
    files[fIdx].data.modifiers.splice(mIdx, 1);
    markChanged();
  }

  function addPhase(fIdx: number) {
    if (!files[fIdx].data.phases) files[fIdx].data.phases = [];
    files[fIdx].data.phases.push({ id: `phase-${files[fIdx].data.phases.length + 1}`, durationMinutes: 10, effects: [], announceStyle: "warning" });
    markChanged();
  }
  function removePhase(fIdx: number, pIdx: number) {
    files[fIdx].data.phases.splice(pIdx, 1);
    markChanged();
  }

  function addPhaseModifier(fIdx: number, pIdx: number) {
    if (!files[fIdx].data.phases[pIdx].modifiers) files[fIdx].data.phases[pIdx].modifiers = [];
    files[fIdx].data.phases[pIdx].modifiers.push({ type: "mob_damage", op: "multiply", value: 1.5 });
    markChanged();
  }
  function removePhaseModifier(fIdx: number, pIdx: number, mIdx: number) {
    files[fIdx].data.phases[pIdx].modifiers.splice(mIdx, 1);
    markChanged();
  }

  function toggleSchedule(fIdx: number) {
    if (files[fIdx].data.schedule) delete files[fIdx].data.schedule;
    else files[fIdx].data.schedule = { type: "recurring", intervalDays: 7 };
    markChanged();
  }

  function toggleZone(fIdx: number) {
    if (files[fIdx].data.zone) delete files[fIdx].data.zone;
    else files[fIdx].data.zone = { anchorType: "coords", target: "", radius: 128, strictBounds: false };
    markChanged();
  }

  function toggleTrigger(fIdx: number) {
    if (files[fIdx].data.trigger) delete files[fIdx].data.trigger;
    else files[fIdx].data.trigger = { type: "command", minPlayers: 1, announceTrigger: true };
    markChanged();
  }

  function toggleQuestHooks(fIdx: number) {
    if (files[fIdx].data.questHooks) delete files[fIdx].data.questHooks;
    else files[fIdx].data.questHooks = { broadcastOnStart: true, broadcastOnEnd: false };
    markChanged();
  }

  function addTag(fIdx: number) {
    if (!files[fIdx].data.tags) files[fIdx].data.tags = [];
    files[fIdx].data.tags.push("tag");
    markChanged();
  }

  function removeTag(fIdx: number, tIdx: number) {
    files[fIdx].data.tags.splice(tIdx, 1);
    markChanged();
  }

  function addEffect(fIdx: number) {
    if (!files[fIdx].data.effects) files[fIdx].data.effects = [];
    files[fIdx].data.effects.push("weather:clearsky");
    markChanged();
  }

  function removeEffect(fIdx: number, eIdx: number) {
    files[fIdx].data.effects.splice(eIdx, 1);
    markChanged();
  }

  function addCondition(fIdx: number) {
    if (!files[fIdx].data.conditions) files[fIdx].data.conditions = [];
    files[fIdx].data.conditions.push({ type: "season", key: "season", op: "eq", value: "summer" });
    markChanged();
  }

  function removeCondition(fIdx: number, cIdx: number) {
    files[fIdx].data.conditions.splice(cIdx, 1);
    markChanged();
  }

  function addCascade(fIdx: number) {
    if (!files[fIdx].data.cascades) files[fIdx].data.cascades = [];
    files[fIdx].data.cascades.push({ targetEventId: "", delayHours: 1, chance: 1.0, requiresUnprevented: true, minPlayersOnline: 0 });
    markChanged();
  }

  function toggleCascadeEmergency(fIdx: number, cIdx: number) {
    const cas = files[fIdx].data.cascades[cIdx];
    if (cas.emergencyQuest) delete cas.emergencyQuest;
    else cas.emergencyQuest = { questId: "", deadlineHours: -1, requiredCompletions: -1, exclusive: false };
    markChanged();
  }

  function removeCascade(fIdx: number, cIdx: number) {
    files[fIdx].data.cascades.splice(cIdx, 1);
    markChanged();
  }

  function addConsequence(fIdx: number) {
    if (!files[fIdx].data.consequences) files[fIdx].data.consequences = [];
    files[fIdx].data.consequences.push({ type: "set_flag", target: "", parameters: { value: "true" }, descriptionKey: "", reversible: false });
    markChanged();
  }

  function removeConsequence(fIdx: number, cIdx: number) {
    files[fIdx].data.consequences.splice(cIdx, 1);
    markChanged();
  }

  // consequence.parameters is a string → string map (Dictionary<string, string>)
  function setParam(cons: any, key: string, value: string) {
    if (!cons.parameters || typeof cons.parameters !== "object") cons.parameters = {};
    cons.parameters[key] = value;
    markChanged();
  }
  function renameParam(cons: any, oldKey: string, newKey: string) {
    newKey = newKey.trim();
    if (!newKey || newKey === oldKey || (cons.parameters && newKey in cons.parameters)) { files = [...files]; return; }
    const next: Record<string, string> = {};
    for (const [k, v] of Object.entries(cons.parameters || {})) next[k === oldKey ? newKey : k] = v as string;
    cons.parameters = next;
    markChanged();
  }
  function removeParam(cons: any, key: string) {
    if (!cons.parameters) return;
    delete cons.parameters[key];
    markChanged();
  }
  function addParam(cons: any) {
    if (!cons.parameters || typeof cons.parameters !== "object") cons.parameters = {};
    let i = 1; while (`key${i}` in cons.parameters) i++;
    cons.parameters[`key${i}`] = "";
    markChanged();
  }

  $effect(() => { if (modPath) load(); });
  $effect(() => onEditorSave(save, unsaved));
  $effect(() => onEditorHistory((entry, dir) => {
    const data = snapshotFor(entry, dir, scopeKey());
    if (data == null) return;
    applySnapshot(data);
  }));
</script>

<div class="h-full flex flex-col">
  <div class="flex items-center gap-3 px-6 py-3 border-b border-zinc-800 bg-zinc-950">
    <h2 class="text-sm font-semibold text-zinc-100 flex items-center gap-2"><Globe size={16} class="text-amber-400" />{t("sidebar.worldEvents", lang)}</h2>
    <span class="text-[10px] font-semibold text-amber-400 bg-amber-500/10 border border-amber-500/30 rounded px-1.5 py-0.5">EXPERIMENTAL</span>
    <div class="flex items-center gap-2 ml-auto">
      <button onclick={load} disabled={loading} class="flex items-center gap-1.5 bg-zinc-900 hover:bg-zinc-800 border border-zinc-800 text-zinc-300 px-3 py-1.5 rounded-md text-xs font-medium transition-colors disabled:opacity-50"><RefreshCw size={13} class={loading ? "animate-spin" : ""} /></button>
      {#if unsaved}<button onclick={save} class="flex items-center gap-1.5 bg-amber-500/10 hover:bg-amber-500/20 border border-amber-500/30 text-amber-400 px-3 py-1.5 rounded-md text-xs font-medium transition-colors"><Save size={13} />{t("common.save", lang)}</button>{/if}
    </div>
  </div>
  {#if saveStatus}<div class="px-6 py-1.5 text-xs text-emerald-400 bg-emerald-500/5 border-b border-emerald-500/20">{saveStatus}</div>{/if}
  {#if error}<div class="mx-6 mt-3 flex items-start gap-2 bg-red-500/10 border border-red-500/30 rounded-md p-3 text-sm text-red-400"><AlertCircle size={16} class="shrink-0 mt-0.5" /><span>{error}</span></div>{/if}

  <div class="flex-1 overflow-y-auto p-6">
    <div class="max-w-4xl space-y-4">
      <!-- How to switch the module on (no editor for the core WorldEvents section) -->
      <div class="flex items-start gap-2 bg-amber-500/5 border border-amber-500/20 rounded-lg p-3 text-[11px] text-zinc-400 leading-relaxed">
        <Info size={14} class="shrink-0 mt-0.5 text-amber-400" />
        <div class="space-y-1">
          <div>{t("worldevents.enableHint", lang)}</div>
          <div class="font-mono text-[10px] text-zinc-500">Enabled (false) · MinCooldownBetweenEventsMinutes (60) · EventChancePerCheck (0.02) · CascadesEnabled (true) · ConsequencesEnabled (true) · MaxCascadeDepth (5) · MaxTimelineRecords (200) · PreventionThreshold (3)</div>
          <div>{t("worldevents.filesHint", lang)}</div>
        </div>
      </div>

      {#each files as file, fIdx (file.path)}
        <div class="border border-zinc-800 rounded-lg p-4 space-y-4">
          <div class="flex items-center justify-between">
            <span class="font-mono text-sm text-amber-400 font-semibold">{file.data.eventId}</span>
            <div class="flex items-center gap-2">
              <span class="text-[10px] text-zinc-600" title={file.path}>{file.path.split(/[\\/]/).pop()}</span>
              <button onclick={() => pendingDelete = fIdx} class="text-zinc-500 hover:text-red-400" title={t("worldevents.deleteEvent", lang)}><Trash2 size={13} /></button>
            </div>
          </div>
          <div class="grid grid-cols-2 lg:grid-cols-4 gap-3">
            <div class="flex flex-col gap-0.5"><span class="text-[10px] text-zinc-500 uppercase font-semibold">Event ID</span><span class="text-[9px] text-zinc-600 mb-0.5">{t("worldevents.uniqueEventId", lang)}</span><input type="text" value={file.data.eventId} onchange={(e) => { file.data.eventId = (e.target as HTMLInputElement).value; markChanged(); }} class="w-full text-xs font-mono" /></div>
            <div class="flex flex-col gap-0.5"><span class="text-[10px] text-zinc-500 uppercase font-semibold">Name Key</span><span class="text-[9px] text-zinc-600 mb-0.5">{t("progression.localizationKeyForName", lang)}</span><LangKeySelect value={file.data.nameKey || ""} {lang} {localizationData} onchange={(v) => { file.data.nameKey = v; markChanged(); }} oncreatekey={(k) => { api.addLocalizationKey(modPath, k, "").then(() => load()); }} /></div>
            <div class="flex flex-col gap-0.5"><span class="text-[10px] text-zinc-500 uppercase font-semibold">Desc Key</span><span class="text-[9px] text-zinc-600 mb-0.5">{t("common.localizationKeyForDescription", lang)}</span><LangKeySelect value={file.data.descKey || ""} {lang} {localizationData} onchange={(v) => { file.data.descKey = v; markChanged(); }} oncreatekey={(k) => { api.addLocalizationKey(modPath, k, "").then(() => load()); }} /></div>
            <div><span class="text-[10px] text-zinc-500 uppercase block mb-0.5">Severity</span><select value={file.data.severity || "minor"} onchange={(e) => { file.data.severity = (e.target as HTMLSelectElement).value; markChanged(); }} class="w-full text-xs bg-zinc-900 border border-zinc-800 rounded px-2 py-1 text-zinc-300"><option value="minor">minor</option><option value="moderate">moderate</option><option value="major">major</option><option value="catastrophic">catastrophic</option></select></div>
            <div><span class="text-[10px] text-zinc-500 uppercase block mb-0.5">Duration (min)</span><input type="number" value={file.data.durationMinutes ?? 0} onchange={(e) => { file.data.durationMinutes = num(e, 0); markChanged(); }} class="w-full text-xs" /></div>
            <div><span class="text-[10px] text-zinc-500 uppercase block mb-0.5">Cooldown (min)</span><input type="number" value={file.data.cooldownMinutes ?? 0} onchange={(e) => { file.data.cooldownMinutes = num(e, 0); markChanged(); }} class="w-full text-xs" /></div>
            <div><span class="text-[10px] text-zinc-500 uppercase block mb-0.5">Weight</span><input type="number" step="0.1" value={file.data.weight ?? 1} onchange={(e) => { file.data.weight = num(e, 1); markChanged(); }} class="w-full text-xs" /><span class="text-[9px] text-zinc-600">{t("worldevents.weightHint", lang)}</span></div>
            <div class="flex items-end"><BoolToggle value={file.data.cascadeOnly ?? false} onchange={(v) => { file.data.cascadeOnly = v; markChanged(); }} label="Cascade Only" description={t("worldevents.onlyViaCascadeNeverRandom", lang)} /></div>
          </div>
          <div class="space-y-3">
            <div>
              <div class="flex items-center justify-between mb-1"><span class="text-[10px] text-zinc-500 uppercase">Tags</span><button onclick={() => addTag(fIdx)} class="text-[10px] text-emerald-400 hover:text-emerald-300">+ add</button></div>
              <div class="flex flex-wrap gap-1.5">
                {#each file.data.tags || [] as tag, tIdx}
                  <div class="flex items-center gap-1 bg-zinc-900 border border-zinc-800 rounded px-2 py-0.5"><input type="text" value={tag} onchange={(e) => { file.data.tags[tIdx] = (e.target as HTMLInputElement).value; markChanged(); }} class="w-20 text-[10px] font-mono bg-transparent border-none p-0 focus:ring-0" /><button onclick={() => removeTag(fIdx, tIdx)} class="text-zinc-600 hover:text-red-400"><X size={10} /></button></div>
                {/each}
              </div>
            </div>
            <div>
              <div class="flex items-center justify-between mb-1"><span class="text-[10px] text-zinc-500 uppercase">Effects</span><button onclick={() => addEffect(fIdx)} class="text-[10px] text-emerald-400 hover:text-emerald-300">+ add</button></div>
              <div class="text-[9px] text-zinc-600 font-mono mb-1">spawnmobs:code:min:max · intoxication:N · lightning:random:min:max · mobdamage:N · mobaggro:N · weather:pattern · particles:kind · nightonly:true</div>
              <div class="flex flex-wrap gap-1.5">
                {#each file.data.effects || [] as eff, eIdx}
                  <div class="flex items-center gap-1 bg-zinc-900 border border-zinc-800 rounded px-2 py-0.5"><input type="text" value={eff} onchange={(e) => { file.data.effects[eIdx] = (e.target as HTMLInputElement).value; markChanged(); }} class="w-32 text-[10px] font-mono bg-transparent border-none p-0 focus:ring-0" /><button onclick={() => removeEffect(fIdx, eIdx)} class="text-zinc-600 hover:text-red-400"><X size={10} /></button></div>
                {/each}
              </div>
            </div>
            <div>
              <div class="flex items-center justify-between mb-1"><span class="text-[10px] text-zinc-500 uppercase">Modifiers</span><button onclick={() => addModifier(fIdx)} class="text-[10px] text-emerald-400 hover:text-emerald-300">+ add</button></div>
              <div class="space-y-1">
                {#each file.data.modifiers || [] as mod, mIdx}
                  <div class="flex items-center gap-2 bg-zinc-900 border border-zinc-800 rounded px-2.5 py-1.5">
                    <select value={mod.type || ""} onchange={(e) => { mod.type = (e.target as HTMLSelectElement).value; markChanged(); }} class="text-xs bg-zinc-950 border border-zinc-800 rounded px-1">{#each withCurrent(MODIFIER_TYPES, mod.type) as mt}<option value={mt}>{optLabel(MODIFIER_TYPES, mt)}</option>{/each}</select>
                    <select value={mod.op || "multiply"} onchange={(e) => { mod.op = (e.target as HTMLSelectElement).value; markChanged(); }} class="text-xs bg-zinc-950 border border-zinc-800 rounded px-1">{#each withCurrent(MODIFIER_OPS, mod.op) as mo}<option value={mo}>{optLabel(MODIFIER_OPS, mo)}</option>{/each}</select>
                    <input type="number" step="0.1" value={mod.value ?? 1} onchange={(e) => { mod.value = num(e, 1); markChanged(); }} class="w-16 text-xs bg-zinc-950 border border-zinc-800 rounded px-1" placeholder="value" />
                    {#if mod.stringValue}<input type="text" value={mod.stringValue} onchange={(e) => { mod.stringValue = (e.target as HTMLInputElement).value; markChanged(); }} class="flex-1 text-xs bg-zinc-950 border border-zinc-800 rounded px-1" placeholder="string value" title="stringValue" />{/if}
                    <button onclick={() => removeModifier(fIdx, mIdx)} class="text-zinc-600 hover:text-red-400"><X size={12} /></button>
                  </div>
                {/each}
              </div>
            </div>
            <div>
              <div class="flex items-center justify-between mb-1"><span class="text-[10px] text-zinc-500 uppercase">Preventable By Quests</span><button onclick={() => addPreventableQuest(fIdx)} class="text-[10px] text-emerald-400 hover:text-emerald-300">+ add</button></div>
              <div class="flex flex-wrap gap-1.5">
                {#each file.data.preventableByQuests || [] as pq, qIdx}
                  <div class="flex items-center gap-1 bg-zinc-900 border border-zinc-800 rounded px-2 py-0.5"><AutocompleteInput value={pq} suggestions={questIds} placeholder="quest-id" className="w-32 text-[10px] font-mono bg-transparent border-none p-0 focus:ring-0" onchange={(v) => { file.data.preventableByQuests[qIdx] = v; markChanged(); }} /><button onclick={() => removePreventableQuest(fIdx, qIdx)} class="text-zinc-600 hover:text-red-400"><X size={10} /></button></div>
                {/each}
              </div>
            </div>
            <div>
              <div class="flex items-center justify-between mb-1"><span class="text-[10px] text-zinc-500 uppercase">Conditions</span><button onclick={() => addCondition(fIdx)} class="text-[10px] text-emerald-400 hover:text-emerald-300">+ add</button></div>
              <div class="space-y-1">
                {#each file.data.conditions || [] as cond, cIdx}
                  {@const hint = CONDITION_HINTS[cond.type] ?? ["key", "value"]}
                  <div class="flex items-center gap-2 bg-zinc-900 border border-zinc-800 rounded px-2.5 py-1.5">
                    <select value={cond.type || ""} onchange={(e) => { cond.type = (e.target as HTMLSelectElement).value; markChanged(); }} class="w-36 text-xs bg-zinc-950 border border-zinc-800 rounded px-1"><option value="">— type —</option>{#each withCurrent(CONDITION_TYPES, cond.type) as ct}<option value={ct}>{optLabel(CONDITION_TYPES, ct)}</option>{/each}</select>
                    <input type="text" value={cond.key || ""} onchange={(e) => { cond.key = (e.target as HTMLInputElement).value; markChanged(); }} class="w-24 text-xs bg-zinc-950 border border-zinc-800 rounded px-1" placeholder={hint[0]} />
                    <select value={cond.op || "eq"} onchange={(e) => { cond.op = (e.target as HTMLSelectElement).value; markChanged(); }} class="text-xs bg-zinc-950 border border-zinc-800 rounded px-1">{#each withCurrent(CONDITION_OPS, cond.op) as co}<option value={co}>{optLabel(CONDITION_OPS, co)}</option>{/each}</select>
                    <input type="text" value={cond.value != null ? String(cond.value) : ""} onchange={(e) => { cond.value = (e.target as HTMLInputElement).value; markChanged(); }} class="flex-1 text-xs bg-zinc-950 border border-zinc-800 rounded px-1" placeholder={hint[1]} />
                    <button onclick={() => removeCondition(fIdx, cIdx)} class="text-zinc-600 hover:text-red-400"><X size={12} /></button>
                  </div>
                {/each}
                {#if (file.data.conditions || []).length}<div class="text-[9px] text-zinc-600">{t("worldevents.conditionsHint", lang)}</div>{/if}
              </div>
            </div>
            <div>
              <div class="flex items-center justify-between mb-1"><span class="text-[10px] text-zinc-500 uppercase">Cascades</span><button onclick={() => addCascade(fIdx)} class="text-[10px] text-emerald-400 hover:text-emerald-300">+ add</button></div>
              <div class="space-y-1">
                {#each file.data.cascades || [] as cas, cIdx}
                  <div class="flex items-center gap-2 bg-zinc-900 border border-zinc-800 rounded px-2.5 py-1.5">
                    <AutocompleteInput value={cas.targetEventId || ""} suggestions={eventIds} placeholder="target event" className="w-32 text-xs font-mono bg-zinc-950 border border-zinc-800 rounded px-1" onchange={(v) => { cas.targetEventId = v; markChanged(); }} />
                    <input type="number" step="0.1" value={cas.delayHours ?? 1} onchange={(e) => { cas.delayHours = num(e, 1); markChanged(); }} class="w-20 text-xs bg-zinc-950 border border-zinc-800 rounded px-1" placeholder="delay h" title="delayHours" />
                    <input type="number" step="0.1" value={cas.chance ?? 1} onchange={(e) => { cas.chance = num(e, 1); markChanged(); }} class="w-20 text-xs bg-zinc-950 border border-zinc-800 rounded px-1" placeholder="chance" title="chance (0-1)" />
                    <input type="number" value={cas.minPlayersOnline ?? 0} onchange={(e) => { cas.minPlayersOnline = num(e, 0, true); markChanged(); }} class="w-16 text-xs bg-zinc-950 border border-zinc-800 rounded px-1" placeholder="min players" title="minPlayersOnline" />
                    <select value={(cas.requiresUnprevented ?? true) ? "true" : "false"} onchange={(e) => { cas.requiresUnprevented = (e.target as HTMLSelectElement).value === "true"; markChanged(); }} class="text-xs bg-zinc-950 border border-zinc-800 rounded px-1" title="requiresUnprevented"><option value="true">{t("worldevents.onlyIfUnprevented", lang)}</option><option value="false">{t("worldevents.evenIfPrevented", lang)}</option></select>
                    <button onclick={() => removeCascade(fIdx, cIdx)} class="text-zinc-600 hover:text-red-400"><X size={12} /></button>
                  </div>
                  <div class="pl-4">
                    <button onclick={() => toggleCascadeEmergency(fIdx, cIdx)} class="text-[10px] text-amber-400 hover:text-amber-300">{cas.emergencyQuest ? "− Remove Emergency Quest" : "+ Emergency Quest"}</button>
                    {#if cas.emergencyQuest}
                      <div class="mt-1 bg-zinc-950 border border-zinc-800 rounded p-2 space-y-1.5">
                        <div class="grid grid-cols-2 lg:grid-cols-4 gap-2">
                          <div class="flex flex-col gap-0.5"><span class="text-[9px] text-zinc-500 uppercase">Quest ID</span><AutocompleteInput value={cas.emergencyQuest.questId || ""} suggestions={questIds} placeholder="quest-id" className="w-full text-[10px] font-mono bg-zinc-900 border border-zinc-800 rounded px-1" onchange={(v) => { cas.emergencyQuest.questId = v; markChanged(); }} /></div>
                          <div class="flex flex-col gap-0.5"><span class="text-[9px] text-zinc-500 uppercase">Deadline (h)</span><input type="number" step="0.5" value={cas.emergencyQuest.deadlineHours ?? -1} onchange={(e) => { cas.emergencyQuest.deadlineHours = num(e, -1); markChanged(); }} class="w-full text-[10px]" /><span class="text-[9px] text-zinc-600">-1 = {t("worldevents.cascadeDelay", lang)}</span></div>
                          <div class="flex flex-col gap-0.5"><span class="text-[9px] text-zinc-500 uppercase">Req. Completions</span><input type="number" value={cas.emergencyQuest.requiredCompletions ?? -1} onchange={(e) => { cas.emergencyQuest.requiredCompletions = num(e, -1, true); markChanged(); }} class="w-full text-[10px]" /><span class="text-[9px] text-zinc-600">-1 = PreventionThreshold</span></div>
                          <div class="flex items-end"><BoolToggle value={cas.emergencyQuest.exclusive ?? false} onchange={(v) => { cas.emergencyQuest.exclusive = v; markChanged(); }} label="Exclusive" description={t("worldevents.reservedNotEvaluated", lang)} /></div>
                        </div>
                        <div class="grid grid-cols-2 gap-2">
                          <div class="flex flex-col gap-0.5"><span class="text-[9px] text-zinc-500 uppercase">Failure Event</span><AutocompleteInput value={cas.emergencyQuest.failureEventId || ""} suggestions={eventIds} placeholder="event-id" className="w-full text-[10px] font-mono bg-zinc-900 border border-zinc-800 rounded px-1" onchange={(v) => { cas.emergencyQuest.failureEventId = v; markChanged(); }} /></div>
                          <div class="flex flex-col gap-0.5"><span class="text-[9px] text-zinc-500 uppercase">Success Event</span><AutocompleteInput value={cas.emergencyQuest.successEventId || ""} suggestions={eventIds} placeholder="event-id" className="w-full text-[10px] font-mono bg-zinc-900 border border-zinc-800 rounded px-1" onchange={(v) => { cas.emergencyQuest.successEventId = v; markChanged(); }} /></div>
                        </div>
                      </div>
                    {/if}
                  </div>
                {/each}
              </div>
            </div>
            <div>
              <div class="flex items-center justify-between mb-1"><span class="text-[10px] text-zinc-500 uppercase">Consequences</span><button onclick={() => addConsequence(fIdx)} class="text-[10px] text-emerald-400 hover:text-emerald-300">+ add</button></div>
              <div class="space-y-1">
                {#each file.data.consequences || [] as cons, cIdx}
                  {@const params = cons.parameters && typeof cons.parameters === "object" ? cons.parameters : {}}
                  {@const missing = (CONSEQUENCE_PARAMS[cons.type] ?? []).filter((k) => !(k in params))}
                  <div class="bg-zinc-900 border border-zinc-800 rounded px-2.5 py-1.5 space-y-1.5">
                    <div class="flex items-center gap-2">
                      <select value={cons.type || ""} onchange={(e) => { cons.type = (e.target as HTMLSelectElement).value; markChanged(); }} class="w-40 text-xs bg-zinc-950 border border-zinc-800 rounded px-1"><option value="">— type —</option>{#each withCurrent(CONSEQUENCE_TYPES, cons.type) as cst}<option value={cst}>{optLabel(CONSEQUENCE_TYPES, cst)}</option>{/each}</select>
                      <input type="text" value={cons.target || ""} onchange={(e) => { cons.target = (e.target as HTMLInputElement).value; markChanged(); }} class="w-32 text-xs bg-zinc-950 border border-zinc-800 rounded px-1" placeholder="target" title="target" />
                      <LangKeySelect value={cons.descriptionKey || ""} {lang} {localizationData} onchange={(v) => { cons.descriptionKey = v; markChanged(); }} oncreatekey={(k) => { api.addLocalizationKey(modPath, k, "").then(() => load()); }} />
                      <select value={cons.reversible ? "true" : "false"} onchange={(e) => { cons.reversible = (e.target as HTMLSelectElement).value === "true"; markChanged(); }} class="text-xs bg-zinc-950 border border-zinc-800 rounded px-1"><option value="true">reversible</option><option value="false">permanent</option></select>
                      <button onclick={() => removeConsequence(fIdx, cIdx)} class="text-zinc-600 hover:text-red-400"><X size={12} /></button>
                    </div>
                    <div class="text-[9px] text-zinc-600">{t(`worldevents.consequence.${cons.type}`, lang) === `worldevents.consequence.${cons.type}` ? t("worldevents.consequenceUnknown", lang) : t(`worldevents.consequence.${cons.type}`, lang)}</div>
                    <div class="flex flex-wrap items-center gap-1.5">
                      <span class="text-[9px] text-zinc-500 uppercase">parameters</span>
                      {#each Object.entries(params) as [pk, pv] (pk)}
                        <div class="flex items-center gap-1 bg-zinc-950 border border-zinc-800 rounded px-1.5 py-0.5">
                          <input type="text" value={pk} onchange={(e) => renameParam(cons, pk, (e.target as HTMLInputElement).value)} class="w-16 text-[10px] font-mono bg-transparent border-none p-0 focus:ring-0" />
                          <span class="text-zinc-600 text-[10px]">=</span>
                          <input type="text" value={String(pv ?? "")} onchange={(e) => setParam(cons, pk, (e.target as HTMLInputElement).value)} class="w-24 text-[10px] font-mono bg-transparent border-none p-0 focus:ring-0" />
                          <button onclick={() => removeParam(cons, pk)} class="text-zinc-600 hover:text-red-400"><X size={10} /></button>
                        </div>
                      {/each}
                      {#each missing as mk}<button onclick={() => setParam(cons, mk, "")} class="text-[10px] font-mono text-amber-400 hover:text-amber-300">+ {mk}</button>{/each}
                      <button onclick={() => addParam(cons)} class="text-[10px] text-emerald-400 hover:text-emerald-300">+ add</button>
                    </div>
                  </div>
                {/each}
              </div>
            </div>
          </div>

          <!-- Schedule -->
          <div class="border-t border-zinc-800 pt-3">
            <button onclick={() => toggleSchedule(fIdx)} class="text-[10px] text-emerald-400 hover:text-emerald-300">{file.data.schedule ? "− Remove Schedule" : "+ Add Schedule"}</button>
            {#if file.data.schedule}
              {@const sc = file.data.schedule}
              {@const st = (sc.type || "recurring").toLowerCase()}
              <div class="mt-2 bg-zinc-950 border border-zinc-800 rounded p-3 space-y-2">
                <div class="grid grid-cols-2 lg:grid-cols-4 gap-2">
                  <div class="flex flex-col gap-0.5"><span class="text-[9px] text-zinc-500 uppercase font-semibold">Type</span><select value={sc.type || "recurring"} onchange={(e) => { sc.type = (e.target as HTMLSelectElement).value; markChanged(); }} class="w-full text-xs bg-zinc-900 border border-zinc-800 rounded px-1">{#each withCurrent(SCHEDULE_TYPES, sc.type) as sct}<option value={sct}>{optLabel(SCHEDULE_TYPES, sct)}</option>{/each}</select></div>
                  {#if st === "recurring"}
                    <div class="flex flex-col gap-0.5"><span class="text-[9px] text-zinc-500 uppercase font-semibold">Interval (days)</span><input type="number" step="0.5" value={sc.intervalDays ?? 0} onchange={(e) => { sc.intervalDays = num(e, 0); markChanged(); }} class="w-full text-xs" /></div>
                    <div class="flex flex-col gap-0.5"><span class="text-[9px] text-zinc-500 uppercase font-semibold">Start Offset (days)</span><input type="number" step="0.5" value={sc.startOffsetDays ?? 0} onchange={(e) => { sc.startOffsetDays = num(e, 0); markChanged(); }} class="w-full text-xs" /></div>
                  {:else if st === "fixed_date"}
                    <div class="flex flex-col gap-0.5"><span class="text-[9px] text-zinc-500 uppercase font-semibold">Day of Year</span><input type="number" min="1" value={sc.dayOfYear ?? 0} onchange={(e) => { sc.dayOfYear = num(e, 0, true); markChanged(); }} class="w-full text-xs" /><span class="text-[9px] text-zinc-600">{t("worldevents.dayOfYearHint", lang)}</span></div>
                  {:else if st === "lunar_phase"}
                    <div class="flex flex-col gap-0.5"><span class="text-[9px] text-zinc-500 uppercase font-semibold">Lunar Phase</span><select value={sc.lunarPhase || ""} onchange={(e) => { sc.lunarPhase = (e.target as HTMLSelectElement).value || undefined; markChanged(); }} class="w-full text-xs bg-zinc-900 border border-zinc-800 rounded px-1"><option value="">—</option>{#each withCurrent(LUNAR_PHASES, sc.lunarPhase) as lp}<option value={lp}>{optLabel(LUNAR_PHASES, lp)}</option>{/each}</select></div>
                  {:else if st === "seasonal"}
                    <div class="flex flex-col gap-0.5"><span class="text-[9px] text-zinc-500 uppercase font-semibold">Season</span><select value={sc.season || ""} onchange={(e) => { sc.season = (e.target as HTMLSelectElement).value || undefined; markChanged(); }} class="w-full text-xs bg-zinc-900 border border-zinc-800 rounded px-1"><option value="">—</option>{#each withCurrent(SCHEDULE_SEASONS, sc.season) as ss}<option value={ss}>{optLabel(SCHEDULE_SEASONS, ss)}</option>{/each}</select></div>
                    {#if sc.season === "season_start" || sc.season === "season_end" || sc.seasonName}
                      <div class="flex flex-col gap-0.5"><span class="text-[9px] text-zinc-500 uppercase font-semibold">Season Name</span><select value={sc.seasonName || ""} onchange={(e) => { sc.seasonName = (e.target as HTMLSelectElement).value || undefined; markChanged(); }} class="w-full text-xs bg-zinc-900 border border-zinc-800 rounded px-1"><option value="">—</option>{#each withCurrent(SEASONS, sc.seasonName) as sn}<option value={sn}>{optLabel(SEASONS, sn)}</option>{/each}</select><span class="text-[9px] text-zinc-600">{t("worldevents.seasonNameHint", lang)}</span></div>
                    {/if}
                  {/if}
                  <div class="flex flex-col gap-0.5"><span class="text-[9px] text-zinc-500 uppercase font-semibold">At Hour</span><input type="number" step="0.5" value={sc.atHour ?? ""} onchange={(e) => { const v = (e.target as HTMLInputElement).value.trim(); const n = Number(v); sc.atHour = v !== "" && Number.isFinite(n) ? n : null; markChanged(); }} class="w-full text-xs" placeholder="—" /></div>
                  <div class="flex flex-col gap-0.5"><span class="text-[9px] text-zinc-500 uppercase font-semibold">Cooldown (h)</span><input type="number" step="0.5" value={sc.cooldownHours ?? 0} onchange={(e) => { sc.cooldownHours = num(e, 0); markChanged(); }} class="w-full text-xs" /><span class="text-[9px] text-zinc-600">0 = cooldownMinutes</span></div>
                </div>
              </div>
            {/if}
          </div>

          <!-- Quest Hooks -->
          <div class="border-t border-zinc-800 pt-3">
            <button onclick={() => toggleQuestHooks(fIdx)} class="text-[10px] text-emerald-400 hover:text-emerald-300">{file.data.questHooks ? "− Remove Quest Hooks" : "+ Add Quest Hooks"}</button>
            {#if file.data.questHooks}
              {@const qh = file.data.questHooks}
              <div class="mt-2 bg-zinc-950 border border-zinc-800 rounded p-3 space-y-2">
                <div class="grid grid-cols-2 lg:grid-cols-4 gap-2">
                  <div class="flex flex-col gap-0.5"><span class="text-[9px] text-zinc-500 uppercase font-semibold">On Start Quest</span><AutocompleteInput value={qh.onStartQuest || ""} suggestions={questIds} placeholder="quest-id" className="w-full text-xs font-mono" onchange={(v) => { qh.onStartQuest = v; markChanged(); }} /></div>
                  <div class="flex flex-col gap-0.5"><span class="text-[9px] text-zinc-500 uppercase font-semibold">On End Quest</span><AutocompleteInput value={qh.onEndQuest || ""} suggestions={questIds} placeholder="quest-id" className="w-full text-xs font-mono" onchange={(v) => { qh.onEndQuest = v; markChanged(); }} /></div>
                  <div class="flex flex-col gap-0.5"><span class="text-[9px] text-zinc-500 uppercase font-semibold">On Prevent Quest</span><AutocompleteInput value={qh.onPreventQuest || ""} suggestions={questIds} placeholder="quest-id" className="w-full text-xs font-mono" onchange={(v) => { qh.onPreventQuest = v; markChanged(); }} /></div>
                  <div class="flex flex-col gap-0.5"><span class="text-[9px] text-zinc-500 uppercase font-semibold">On Fail Quest</span><AutocompleteInput value={qh.onFailQuest || ""} suggestions={questIds} placeholder="quest-id" className="w-full text-xs font-mono" onchange={(v) => { qh.onFailQuest = v; markChanged(); }} /></div>
                </div>
                <div class="flex gap-4">
                  <BoolToggle value={qh.broadcastOnStart ?? true} onchange={(v) => { qh.broadcastOnStart = v; markChanged(); }} label="Broadcast Start" />
                  <BoolToggle value={qh.broadcastOnEnd ?? false} onchange={(v) => { qh.broadcastOnEnd = v; markChanged(); }} label="Broadcast End" />
                </div>
              </div>
            {/if}
          </div>

          <!-- Phases (run in order, each for its duration; a phase's onStartQuest completed by anyone advances early) -->
          <div class="border-t border-zinc-800 pt-3">
            <div class="flex items-center justify-between mb-1"><span class="text-[10px] text-zinc-500 uppercase">Phases</span><button onclick={() => addPhase(fIdx)} class="text-[10px] text-emerald-400 hover:text-emerald-300">+ add</button></div>
            {#if (file.data.phases || []).length}<div class="text-[9px] text-zinc-600 mb-1">{t("worldevents.phasesHint", lang)}</div>{/if}
            {#if file.data.phaseTransitions?.length}<div class="text-[9px] text-amber-400/80 mb-1">{t("worldevents.phaseTransitionsIgnored", lang)}</div>{/if}
            <div class="space-y-1">
              {#each file.data.phases || [] as phase, pIdx}
                <div class="bg-zinc-900 border border-zinc-800 rounded p-2 space-y-1.5">
                  <div class="flex items-center gap-2">
                    <input type="text" value={phase.id || ""} onchange={(e) => { phase.id = (e.target as HTMLInputElement).value; markChanged(); }} class="w-24 text-xs font-mono bg-zinc-950 border border-zinc-800 rounded px-1" placeholder="phase id" />
                    <input type="number" value={phase.durationMinutes ?? 0} onchange={(e) => { phase.durationMinutes = num(e, 0); markChanged(); }} class="w-20 text-xs bg-zinc-950 border border-zinc-800 rounded px-1" placeholder="min" title="durationMinutes" />
                    <select value={phase.announceStyle || "warning"} onchange={(e) => { phase.announceStyle = (e.target as HTMLSelectElement).value; markChanged(); }} class="text-xs bg-zinc-950 border border-zinc-800 rounded px-1"><option value="warning">warning</option><option value="danger">danger</option><option value="relief">relief</option><option value="none">none</option></select>
                    <AutocompleteInput value={phase.onStartQuest || ""} suggestions={questIds} placeholder="on start quest" className="flex-1 text-xs font-mono bg-zinc-950 border border-zinc-800 rounded px-1" onchange={(v) => { phase.onStartQuest = v; markChanged(); }} />
                    <button onclick={() => removePhase(fIdx, pIdx)} class="text-zinc-600 hover:text-red-400"><X size={12} /></button>
                  </div>
                  <div class="flex items-center gap-2">
                    <LangKeySelect value={phase.announceKey || ""} {lang} {localizationData} onchange={(v) => { phase.announceKey = v; markChanged(); }} oncreatekey={(k) => { api.addLocalizationKey(modPath, k, "").then(() => load()); }} />
                  </div>
                  <div class="flex flex-wrap gap-1">
                    {#each phase.effects || [] as peff}<span class="text-[10px] font-mono bg-zinc-950 border border-zinc-800 rounded px-1.5 py-0.5 text-zinc-400">{peff}</span>{/each}
                  </div>
                  <!-- Phase Modifiers -->
                  <div>
                    <div class="flex items-center justify-between mb-0.5"><span class="text-[9px] text-zinc-500 uppercase">Phase Modifiers</span><button onclick={() => addPhaseModifier(fIdx, pIdx)} class="text-[10px] text-emerald-400 hover:text-emerald-300">+ add</button></div>
                    <div class="space-y-1">
                      {#each phase.modifiers || [] as pmod, pmIdx}
                        <div class="flex items-center gap-1.5 bg-zinc-950 border border-zinc-800 rounded px-2 py-1">
                          <select value={pmod.type || ""} onchange={(e) => { pmod.type = (e.target as HTMLSelectElement).value; markChanged(); }} class="text-[10px] bg-zinc-900 border border-zinc-800 rounded px-1">{#each withCurrent(MODIFIER_TYPES, pmod.type) as mt}<option value={mt}>{optLabel(MODIFIER_TYPES, mt)}</option>{/each}</select>
                          <select value={pmod.op || "multiply"} onchange={(e) => { pmod.op = (e.target as HTMLSelectElement).value; markChanged(); }} class="text-[10px] bg-zinc-900 border border-zinc-800 rounded px-1">{#each withCurrent(MODIFIER_OPS, pmod.op) as mo}<option value={mo}>{optLabel(MODIFIER_OPS, mo)}</option>{/each}</select>
                          <input type="number" step="0.1" value={pmod.value ?? 1} onchange={(e) => { pmod.value = num(e, 1); markChanged(); }} class="w-14 text-[10px] bg-zinc-900 border border-zinc-800 rounded px-1" placeholder="value" />
                          {#if pmod.stringValue}<input type="text" value={pmod.stringValue} onchange={(e) => { pmod.stringValue = (e.target as HTMLInputElement).value; markChanged(); }} class="flex-1 text-[10px] bg-zinc-900 border border-zinc-800 rounded px-1" placeholder="string value" title="stringValue" />{/if}
                          <button onclick={() => removePhaseModifier(fIdx, pIdx, pmIdx)} class="text-zinc-600 hover:text-red-400"><X size={10} /></button>
                        </div>
                      {/each}
                    </div>
                  </div>
                </div>
              {/each}
            </div>
          </div>

          <!-- Zone -->
          <div class="border-t border-zinc-800 pt-3">
            <button onclick={() => toggleZone(fIdx)} class="text-[10px] text-emerald-400 hover:text-emerald-300">{file.data.zone ? "− Remove Zone" : "+ Add Zone"}</button>
            {#if file.data.zone}
              {@const z = file.data.zone}
              <div class="mt-2 bg-zinc-950 border border-zinc-800 rounded p-3 space-y-2">
                <div class="grid grid-cols-2 lg:grid-cols-4 gap-2">
                  <div class="flex flex-col gap-0.5"><span class="text-[9px] text-zinc-500 uppercase font-semibold">Anchor Type</span><select value={z.anchorType || "coords"} onchange={(e) => { z.anchorType = (e.target as HTMLSelectElement).value; markChanged(); }} class="w-full text-xs bg-zinc-900 border border-zinc-800 rounded px-1"><option value="coords">coords</option><option value="poi">poi</option><option value="block">block</option></select></div>
                  <div class="flex flex-col gap-0.5"><span class="text-[9px] text-zinc-500 uppercase font-semibold">Target</span><input type="text" value={z.target || ""} onchange={(e) => { z.target = (e.target as HTMLInputElement).value; markChanged(); }} class="w-full text-xs font-mono" placeholder={(z.anchorType || "coords") === "coords" ? "x,y,z" : (z.anchorType === "block" ? "game:blockcode" : "poi name")} /></div>
                  <div class="flex flex-col gap-0.5"><span class="text-[9px] text-zinc-500 uppercase font-semibold">Radius</span><input type="number" value={z.radius ?? 128} onchange={(e) => { z.radius = num(e, 128); markChanged(); }} class="w-full text-xs" /></div>
                  <div class="flex items-end"><BoolToggle value={z.strictBounds ?? false} onchange={(v) => { z.strictBounds = v; markChanged(); }} label="Strict Bounds" description={t("worldevents.reservedNotEvaluated", lang)} /></div>
                </div>
                <div class="text-[9px] text-zinc-600">{t("worldevents.zoneHint", lang)}</div>
              </div>
            {/if}
          </div>

          <!-- Player Trigger: only /worldevent trigger <eventId> is wired -->
          <div class="border-t border-zinc-800 pt-3">
            <button onclick={() => toggleTrigger(fIdx)} class="text-[10px] text-emerald-400 hover:text-emerald-300">{file.data.trigger ? "− Remove Player Trigger" : "+ Add Player Trigger"}</button>
            {#if file.data.trigger}
              {@const tr = file.data.trigger}
              <div class="mt-2 bg-zinc-950 border border-zinc-800 rounded p-3 space-y-2">
                <div class="text-[10px] text-zinc-500">{t("worldevents.triggerHint", lang, [file.data.eventId])}</div>
                <div class="grid grid-cols-2 lg:grid-cols-4 gap-2">
                  <div class="flex flex-col gap-0.5"><span class="text-[9px] text-zinc-500 uppercase font-semibold">Min Players</span><input type="number" value={tr.minPlayers ?? 1} onchange={(e) => { tr.minPlayers = num(e, 1, true); markChanged(); }} class="w-full text-xs" /></div>
                  <div class="flex flex-col gap-0.5"><span class="text-[9px] text-zinc-500 uppercase font-semibold">Cooldown (h)</span><input type="number" step="0.5" value={tr.cooldownHours ?? 0} onchange={(e) => { tr.cooldownHours = num(e, 0); markChanged(); }} class="w-full text-xs" /><span class="text-[9px] text-zinc-600">0 = cooldownMinutes</span></div>
                  <div class="flex items-end"><BoolToggle value={tr.announceTrigger ?? true} onchange={(v) => { tr.announceTrigger = v; markChanged(); }} label="Announce Trigger" /></div>
                </div>
                <div class="grid grid-cols-2 lg:grid-cols-4 gap-2 opacity-60">
                  <div class="flex flex-col gap-0.5"><span class="text-[9px] text-zinc-500 uppercase font-semibold">Type</span><select value={tr.type || ""} onchange={(e) => { tr.type = (e.target as HTMLSelectElement).value || undefined; markChanged(); }} class="w-full text-xs bg-zinc-900 border border-zinc-800 rounded px-1"><option value="">—</option>{#each withCurrent(TRIGGER_TYPES, tr.type) as tt}<option value={tt}>{optLabel(TRIGGER_TYPES, tt)}</option>{/each}</select></div>
                  <div class="flex flex-col gap-0.5"><span class="text-[9px] text-zinc-500 uppercase font-semibold">Ritual Item</span><ItemPicker value={tr.ritualItem || ""} {modPath} {lang} onchange={(v) => { tr.ritualItem = v; markChanged(); }} className="w-full text-xs font-mono" /></div>
                  <div class="flex flex-col gap-0.5"><span class="text-[9px] text-zinc-500 uppercase font-semibold">Block Pattern</span><input type="text" value={tr.blockPattern || ""} onchange={(e) => { tr.blockPattern = (e.target as HTMLInputElement).value; markChanged(); }} class="w-full text-xs font-mono" placeholder="circle:N:blockCode" /></div>
                </div>
                <div class="text-[9px] text-zinc-600">{t("worldevents.triggerReservedHint", lang)}</div>
              </div>
            {/if}
          </div>
        </div>
      {/each}

      <div class="flex items-center gap-2">
        <input type="text" bind:value={newEventId} onkeydown={(e) => { if (e.key === "Enter") addEvent(); }} placeholder="event-id" class="w-48 text-xs font-mono" disabled={!newFileDir} />
        <button onclick={addEvent} disabled={!newFileDir || !newEventValid} class="flex items-center gap-1 bg-emerald-500/10 hover:bg-emerald-500/20 border border-emerald-500/30 text-emerald-400 px-2.5 py-1 rounded text-xs disabled:opacity-40"><Plus size={12} /> {t("worldevents.addEvent", lang)}</button>
        {#if newFileDir}
          <span class="text-[10px] text-zinc-600 font-mono truncate">config/worldevents/{newEventId.trim() || "<id>"}.json</span>
        {:else}
          <span class="text-[10px] text-zinc-600">{t("worldevents.noAssetDir", lang)}</span>
        {/if}
      </div>
    </div>
  </div>
</div>

<ConfirmDialog
  open={pendingDelete !== null}
  title={t("worldevents.deleteEvent", lang)}
  message={t("worldevents.deleteEventConfirm", lang, [pendingDelete !== null ? files[pendingDelete]?.path : ""])}
  {lang}
  onconfirm={() => { if (pendingDelete !== null) removeEvent(pendingDelete); }}
  oncancel={() => pendingDelete = null}
/>
