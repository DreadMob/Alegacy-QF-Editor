<script lang="ts">
  import { RefreshCw, Save, Plus, X, AlertCircle, Trash2, Globe } from "@lucide/svelte";
  import { saveJsonFile, api } from "../lib/fileService";
  import { recordChange, seedSnapshot, markSaved, snapshotFor, onEditorHistory } from "../lib/dirtyStore";
  import { t, type Lang } from "../lib/i18n";
  import { onEditorSave } from "../lib/useSaveShortcut";
  import LangKeySelect from "./LangKeySelect.svelte";
  import BoolToggle from "./BoolToggle.svelte";
  import AutocompleteInput from "./AutocompleteInput.svelte";
  import ItemPicker from "./ItemPicker.svelte";

  interface Props { modPath: string; lang: Lang; }
  let { modPath, lang }: Props = $props();

  let files = $state<{ path: string; data: any }[]>([]);
  let localizationData = $state<Record<string, Record<string, string>>>({});
  let questIds = $state<string[]>([]);
  let eventIds = $derived<string[]>(files.map((f: any) => f.data?.eventId).filter((id: string) => id));
  let loading = $state(false);
  let error = $state("");
  let unsaved = $state(false);
  let saveStatus = $state("");

  async function load() {
    if (!modPath) return;
    loading = true; error = "";
    try {
      const [result, loc, quests] = await Promise.all([api.loadWorldEvents(modPath), api.loadLocalization(modPath), api.loadQuests(modPath).catch(() => [])]);
      files = result.map((r: any) => ({ path: r.path, data: r.data }));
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
      for (const f of files) await saveJsonFile(f.path, f.data, false);
      markSaved(scopeKey(), snapshot());
      unsaved = false; saveStatus = t("common.saved", lang);
      setTimeout(() => saveStatus = "", 3000);
    } catch (e: any) { saveStatus = `Error: ${e?.message || e}`; }
  }

  function addEvent() {
    files = [...files, {
      path: "",
      data: {
        eventId: "new-event",
        nameKey: "worldevent-new",
        descKey: "worldevent-new-desc",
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
      }
    }];
    markChanged();
  }

  function addPreventableQuest(fIdx: number) {
    if (!files[fIdx].data.preventableByQuests) files[fIdx].data.preventableByQuests = [];
    files[fIdx].data.preventableByQuests.push("");
    markChanged(); files = [...files];
  }
  function removePreventableQuest(fIdx: number, qIdx: number) {
    files[fIdx].data.preventableByQuests.splice(qIdx, 1);
    markChanged(); files = [...files];
  }

  function addModifier(fIdx: number) {
    if (!files[fIdx].data.modifiers) files[fIdx].data.modifiers = [];
    files[fIdx].data.modifiers.push({ type: "mob_damage", op: "multiply", value: 1.5 });
    markChanged(); files = [...files];
  }
  function removeModifier(fIdx: number, mIdx: number) {
    files[fIdx].data.modifiers.splice(mIdx, 1);
    markChanged(); files = [...files];
  }

  function addPhase(fIdx: number) {
    if (!files[fIdx].data.phases) files[fIdx].data.phases = [];
    files[fIdx].data.phases.push({ id: "phase-1", durationMinutes: 10, effects: [], announceStyle: "warning" });
    markChanged(); files = [...files];
  }
  function removePhase(fIdx: number, pIdx: number) {
    files[fIdx].data.phases.splice(pIdx, 1);
    markChanged(); files = [...files];
  }

  function addPhaseModifier(fIdx: number, pIdx: number) {
    if (!files[fIdx].data.phases[pIdx].modifiers) files[fIdx].data.phases[pIdx].modifiers = [];
    files[fIdx].data.phases[pIdx].modifiers.push({ type: "mob_damage", op: "multiply", value: 1.5 });
    markChanged(); files = [...files];
  }
  function removePhaseModifier(fIdx: number, pIdx: number, mIdx: number) {
    files[fIdx].data.phases[pIdx].modifiers.splice(mIdx, 1);
    markChanged(); files = [...files];
  }

  function addPhaseTransition(fIdx: number) {
    if (!files[fIdx].data.phaseTransitions) files[fIdx].data.phaseTransitions = [];
    const phases = files[fIdx].data.phases || [];
    files[fIdx].data.phaseTransitions.push({ from: phases[0]?.id || "", to: phases[1]?.id || "", triggerQuest: "", skipOnQuestComplete: false });
    markChanged(); files = [...files];
  }
  function removePhaseTransition(fIdx: number, tIdx: number) {
    files[fIdx].data.phaseTransitions.splice(tIdx, 1);
    markChanged(); files = [...files];
  }

  function toggleSchedule(fIdx: number) {
    if (files[fIdx].data.schedule) delete files[fIdx].data.schedule;
    else files[fIdx].data.schedule = { type: "recurring", intervalDays: 7 };
    markChanged(); files = [...files];
  }

  function toggleZone(fIdx: number) {
    if (files[fIdx].data.zone) delete files[fIdx].data.zone;
    else files[fIdx].data.zone = { anchorType: "poi", target: "", radius: 128, strictBounds: false };
    markChanged(); files = [...files];
  }

  function toggleTrigger(fIdx: number) {
    if (files[fIdx].data.trigger) delete files[fIdx].data.trigger;
    else files[fIdx].data.trigger = { type: "ritual", minPlayers: 1, announceTrigger: true };
    markChanged(); files = [...files];
  }

  function toggleQuestHooks(fIdx: number) {
    if (files[fIdx].data.questHooks) delete files[fIdx].data.questHooks;
    else files[fIdx].data.questHooks = { broadcastOnStart: true, broadcastOnEnd: false };
    markChanged(); files = [...files];
  }

  function removeEvent(idx: number) {
    files.splice(idx, 1);
    files = [...files];
    markChanged();
  }

  function addTag(fIdx: number) {
    if (!files[fIdx].data.tags) files[fIdx].data.tags = [];
    files[fIdx].data.tags.push("tag");
    markChanged(); files = [...files];
  }

  function removeTag(fIdx: number, tIdx: number) {
    files[fIdx].data.tags.splice(tIdx, 1);
    markChanged(); files = [...files];
  }

  function addEffect(fIdx: number) {
    if (!files[fIdx].data.effects) files[fIdx].data.effects = [];
    files[fIdx].data.effects.push("weather:clear");
    markChanged(); files = [...files];
  }

  function removeEffect(fIdx: number, eIdx: number) {
    files[fIdx].data.effects.splice(eIdx, 1);
    markChanged(); files = [...files];
  }

  function addCondition(fIdx: number) {
    if (!files[fIdx].data.conditions) files[fIdx].data.conditions = [];
    files[fIdx].data.conditions.push({ type: "season", key: "season", op: "eq", value: "summer" });
    markChanged(); files = [...files];
  }

  function removeCondition(fIdx: number, cIdx: number) {
    files[fIdx].data.conditions.splice(cIdx, 1);
    markChanged(); files = [...files];
  }

  function addCascade(fIdx: number) {
    if (!files[fIdx].data.cascades) files[fIdx].data.cascades = [];
    files[fIdx].data.cascades.push({ targetEventId: "", delayHours: 1, chance: 1.0, requiresUnprevented: true, minPlayersOnline: 0 });
    markChanged(); files = [...files];
  }

  function toggleCascadeEmergency(fIdx: number, cIdx: number) {
    const cas = files[fIdx].data.cascades[cIdx];
    if (cas.emergencyQuest) delete cas.emergencyQuest;
    else cas.emergencyQuest = { questId: "", deadlineHours: -1, requiredCompletions: -1, exclusive: false };
    markChanged(); files = [...files];
  }

  function removeCascade(fIdx: number, cIdx: number) {
    files[fIdx].data.cascades.splice(cIdx, 1);
    markChanged(); files = [...files];
  }

  function addConsequence(fIdx: number) {
    if (!files[fIdx].data.consequences) files[fIdx].data.consequences = [];
    files[fIdx].data.consequences.push({ type: "set_flag", target: "", parameters: {}, descriptionKey: "", reversible: true });
    markChanged(); files = [...files];
  }

  function removeConsequence(fIdx: number, cIdx: number) {
    files[fIdx].data.consequences.splice(cIdx, 1);
    markChanged(); files = [...files];
  }

  $effect(() => { if (modPath) load(); });
  $effect(() => onEditorSave(save));
  $effect(() => onEditorHistory((entry, dir) => {
    const data = snapshotFor(entry, dir, scopeKey());
    if (data == null) return;
    applySnapshot(data);
  }));
</script>

<div class="h-full flex flex-col">
  <div class="flex items-center gap-3 px-6 py-3 border-b border-zinc-800 bg-zinc-950">
    <h2 class="text-sm font-semibold text-zinc-100 flex items-center gap-2"><Globe size={16} class="text-amber-400" />{t("sidebar.worldEvents", lang)}</h2>
    <div class="flex items-center gap-2 ml-auto">
      <button onclick={load} disabled={loading} class="flex items-center gap-1.5 bg-zinc-900 hover:bg-zinc-800 border border-zinc-800 text-zinc-300 px-3 py-1.5 rounded-md text-xs font-medium transition-colors disabled:opacity-50"><RefreshCw size={13} class={loading ? "animate-spin" : ""} /></button>
      {#if unsaved}<button onclick={save} class="flex items-center gap-1.5 bg-amber-500/10 hover:bg-amber-500/20 border border-amber-500/30 text-amber-400 px-3 py-1.5 rounded-md text-xs font-medium transition-colors"><Save size={13} />{t("common.save", lang)}</button>{/if}
    </div>
  </div>
  {#if saveStatus}<div class="px-6 py-1.5 text-xs text-emerald-400 bg-emerald-500/5 border-b border-emerald-500/20">{saveStatus}</div>{/if}
  {#if error}<div class="mx-6 mt-3 flex items-start gap-2 bg-red-500/10 border border-red-500/30 rounded-md p-3 text-sm text-red-400"><AlertCircle size={16} class="shrink-0 mt-0.5" /><span>{error}</span></div>{/if}

  <div class="flex-1 overflow-y-auto p-6">
    <div class="max-w-4xl space-y-4">
      {#each files as file, fIdx}
        <div class="border border-zinc-800 rounded-lg p-4 space-y-4">
          <div class="flex items-center justify-between">
            <span class="font-mono text-sm text-amber-400 font-semibold">{file.data.eventId}</span>
            <div class="flex items-center gap-2">
              <span class="text-[10px] text-zinc-600">{file.path.split(/[\\/]/).pop()}</span>
              <button onclick={() => removeEvent(fIdx)} class="text-zinc-500 hover:text-red-400"><Trash2 size={13} /></button>
            </div>
          </div>
          <div class="grid grid-cols-2 lg:grid-cols-4 gap-3">
            <div class="flex flex-col gap-0.5"><span class="text-[10px] text-zinc-500 uppercase font-semibold">Event ID</span><span class="text-[9px] text-zinc-600 mb-0.5">{t("worldevents.uniqueEventId", lang)}</span><input type="text" value={file.data.eventId} onchange={(e) => { file.data.eventId = (e.target as HTMLInputElement).value; markChanged(); }} class="w-full text-xs font-mono" /></div>
            <div class="flex flex-col gap-0.5"><span class="text-[10px] text-zinc-500 uppercase font-semibold">Name Key</span><span class="text-[9px] text-zinc-600 mb-0.5">{t("progression.localizationKeyForName", lang)}</span><LangKeySelect value={file.data.nameKey || ""} {lang} {localizationData} onchange={(v) => { file.data.nameKey = v; markChanged(); }} oncreatekey={(k) => { api.addLocalizationKey(modPath, k, "").then(() => load()); }} /></div>
            <div class="flex flex-col gap-0.5"><span class="text-[10px] text-zinc-500 uppercase font-semibold">Desc Key</span><span class="text-[9px] text-zinc-600 mb-0.5">{t("common.localizationKeyForDescription", lang)}</span><LangKeySelect value={file.data.descKey || ""} {lang} {localizationData} onchange={(v) => { file.data.descKey = v; markChanged(); }} oncreatekey={(k) => { api.addLocalizationKey(modPath, k, "").then(() => load()); }} /></div>
            <div><span class="text-[10px] text-zinc-500 uppercase block mb-0.5">Severity</span><select value={file.data.severity || "minor"} onchange={(e) => { file.data.severity = (e.target as HTMLSelectElement).value; markChanged(); }} class="w-full text-xs bg-zinc-900 border border-zinc-800 rounded px-2 py-1 text-zinc-300"><option value="minor">minor</option><option value="moderate">moderate</option><option value="major">major</option><option value="catastrophic">catastrophic</option></select></div>
            <div><span class="text-[10px] text-zinc-500 uppercase block mb-0.5">Duration (min)</span><input type="number" value={file.data.durationMinutes || 0} onchange={(e) => { file.data.durationMinutes = parseFloat((e.target as HTMLInputElement).value) || 0; markChanged(); }} class="w-full text-xs" /></div>
            <div><span class="text-[10px] text-zinc-500 uppercase block mb-0.5">Cooldown (min)</span><input type="number" value={file.data.cooldownMinutes || 0} onchange={(e) => { file.data.cooldownMinutes = parseFloat((e.target as HTMLInputElement).value) || 0; markChanged(); }} class="w-full text-xs" /></div>
            <div><span class="text-[10px] text-zinc-500 uppercase block mb-0.5">Weight</span><input type="number" step="0.1" value={file.data.weight || 1} onchange={(e) => { file.data.weight = parseFloat((e.target as HTMLInputElement).value) || 1; markChanged(); }} class="w-full text-xs" /></div>
            <div class="flex items-end"><BoolToggle value={file.data.cascadeOnly ?? false} onchange={(v) => { file.data.cascadeOnly = v; markChanged(); files = [...files]; }} label="Cascade Only" description={t("worldevents.onlyViaCascadeNeverRandom", lang)} /></div>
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
                    <select value={mod.type || ""} onchange={(e) => { mod.type = (e.target as HTMLSelectElement).value; markChanged(); }} class="text-xs bg-zinc-950 border border-zinc-800 rounded px-1"><option value="mob_damage">mob_damage</option><option value="mob_spawn_rate">mob_spawn_rate</option><option value="mob_aggro_range">mob_aggro_range</option><option value="xp_gain">xp_gain</option><option value="weather">weather</option><option value="time_lock">time_lock</option><option value="player_speed">player_speed</option><option value="hunger_rate">hunger_rate</option><option value="temperature">temperature</option><option value="spawn_rate_multiplier">spawn_rate_multiplier</option><option value="loot_multiplier">loot_multiplier</option></select>
                    <select value={mod.op || "multiply"} onchange={(e) => { mod.op = (e.target as HTMLSelectElement).value; markChanged(); }} class="text-xs bg-zinc-950 border border-zinc-800 rounded px-1"><option value="multiply">multiply</option><option value="add">add</option><option value="set">set</option></select>
                    <input type="number" step="0.1" value={mod.value ?? 1} onchange={(e) => { mod.value = parseFloat((e.target as HTMLInputElement).value) || 1; markChanged(); }} class="w-16 text-xs bg-zinc-950 border border-zinc-800 rounded px-1" placeholder="value" />
                    {#if mod.op === "set"}<input type="text" value={mod.stringValue || ""} onchange={(e) => { mod.stringValue = (e.target as HTMLInputElement).value; markChanged(); }} class="flex-1 text-xs bg-zinc-950 border border-zinc-800 rounded px-1" placeholder="string value" />{/if}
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
                  <div class="flex items-center gap-2 bg-zinc-900 border border-zinc-800 rounded px-2.5 py-1.5">
                    <select value={cond.type || ""} onchange={(e) => { cond.type = (e.target as HTMLSelectElement).value; markChanged(); }} class="w-20 text-xs bg-zinc-950 border border-zinc-800 rounded px-1"><option value="">— type —</option><option value="questCompleted">questCompleted</option><option value="questActive">questActive</option><option value="questFailed">questFailed</option><option value="playerCount">playerCount</option><option value="timeOfDay">timeOfDay</option><option value="worldAge">worldAge</option><option value="season">season</option><option value="weather">weather</option></select>
                    <input type="text" value={cond.key || ""} onchange={(e) => { cond.key = (e.target as HTMLInputElement).value; markChanged(); }} class="w-20 text-xs bg-zinc-950 border border-zinc-800 rounded px-1" placeholder="key" />
                    <select value={cond.op || "eq"} onchange={(e) => { cond.op = (e.target as HTMLSelectElement).value; markChanged(); }} class="text-xs bg-zinc-950 border border-zinc-800 rounded px-1"><option value="eq">eq</option><option value="ne">ne</option><option value="gt">gt</option><option value="lt">lt</option><option value="gte">gte</option><option value="lte">lte</option></select>
                    <input type="text" value={cond.value != null ? String(cond.value) : ""} onchange={(e) => { cond.value = (e.target as HTMLInputElement).value; markChanged(); }} class="flex-1 text-xs bg-zinc-950 border border-zinc-800 rounded px-1" placeholder="value" />
                    <button onclick={() => removeCondition(fIdx, cIdx)} class="text-zinc-600 hover:text-red-400"><X size={12} /></button>
                  </div>
                {/each}
              </div>
            </div>
            <div>
              <div class="flex items-center justify-between mb-1"><span class="text-[10px] text-zinc-500 uppercase">Cascades</span><button onclick={() => addCascade(fIdx)} class="text-[10px] text-emerald-400 hover:text-emerald-300">+ add</button></div>
              <div class="space-y-1">
                {#each file.data.cascades || [] as cas, cIdx}
                  <div class="flex items-center gap-2 bg-zinc-900 border border-zinc-800 rounded px-2.5 py-1.5">
                    <input type="text" value={cas.targetEventId || ""} onchange={(e) => { cas.targetEventId = (e.target as HTMLInputElement).value; markChanged(); }} class="w-32 text-xs bg-zinc-950 border border-zinc-800 rounded px-1" placeholder="target event" />
                    <input type="number" step="0.1" value={cas.delayHours || 0} onchange={(e) => { cas.delayHours = parseFloat((e.target as HTMLInputElement).value) || 0; markChanged(); }} class="w-20 text-xs bg-zinc-950 border border-zinc-800 rounded px-1" placeholder="delay h" />
                    <input type="number" step="0.1" value={cas.chance || 0} onchange={(e) => { cas.chance = parseFloat((e.target as HTMLInputElement).value) || 0; markChanged(); }} class="w-20 text-xs bg-zinc-950 border border-zinc-800 rounded px-1" placeholder="chance" />
                    <input type="number" value={cas.minPlayersOnline || 0} onchange={(e) => { cas.minPlayersOnline = parseInt((e.target as HTMLInputElement).value) || 0; markChanged(); }} class="w-16 text-xs bg-zinc-950 border border-zinc-800 rounded px-1" placeholder="min players" />
                    <select value={cas.requiresUnprevented ? "true" : "false"} onchange={(e) => { cas.requiresUnprevented = (e.target as HTMLSelectElement).value === "true"; markChanged(); }} class="text-xs bg-zinc-950 border border-zinc-800 rounded px-1"><option value="true">required</option><option value="false">optional</option></select>
                    <button onclick={() => removeCascade(fIdx, cIdx)} class="text-zinc-600 hover:text-red-400"><X size={12} /></button>
                  </div>
                  <div class="pl-4">
                    <button onclick={() => toggleCascadeEmergency(fIdx, cIdx)} class="text-[10px] text-amber-400 hover:text-amber-300">{cas.emergencyQuest ? "− Remove Emergency Quest" : "+ Emergency Quest"}</button>
                    {#if cas.emergencyQuest}
                      <div class="mt-1 bg-zinc-950 border border-zinc-800 rounded p-2 space-y-1.5">
                        <div class="grid grid-cols-2 lg:grid-cols-4 gap-2">
                          <div class="flex flex-col gap-0.5"><span class="text-[9px] text-zinc-500 uppercase">Quest ID</span><AutocompleteInput value={cas.emergencyQuest.questId || ""} suggestions={questIds} placeholder="quest-id" className="w-full text-[10px] font-mono bg-zinc-900 border border-zinc-800 rounded px-1" onchange={(v) => { cas.emergencyQuest.questId = v; markChanged(); }} /></div>
                          <div class="flex flex-col gap-0.5"><span class="text-[9px] text-zinc-500 uppercase">Deadline (h)</span><input type="number" step="0.5" value={cas.emergencyQuest.deadlineHours ?? -1} onchange={(e) => { cas.emergencyQuest.deadlineHours = parseFloat((e.target as HTMLInputElement).value); markChanged(); }} class="w-full text-[10px]" /></div>
                          <div class="flex flex-col gap-0.5"><span class="text-[9px] text-zinc-500 uppercase">Req. Completions</span><input type="number" value={cas.emergencyQuest.requiredCompletions ?? -1} onchange={(e) => { cas.emergencyQuest.requiredCompletions = parseInt((e.target as HTMLInputElement).value); markChanged(); }} class="w-full text-[10px]" /></div>
                          <div class="flex items-end"><BoolToggle value={cas.emergencyQuest.exclusive ?? false} onchange={(v) => { cas.emergencyQuest.exclusive = v; markChanged(); files = [...files]; }} label="Exclusive" /></div>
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
                  <div class="flex items-center gap-2 bg-zinc-900 border border-zinc-800 rounded px-2.5 py-1.5">
                    <select value={cons.type || ""} onchange={(e) => { cons.type = (e.target as HTMLSelectElement).value; markChanged(); }} class="w-24 text-xs bg-zinc-950 border border-zinc-800 rounded px-1"><option value="">— type —</option><option value="spawnMob">spawnMob</option><option value="spawnBoss">spawnBoss</option><option value="changeWeather">changeWeather</option><option value="giveItem">giveItem</option><option value="startQuest">startQuest</option><option value="completeQuest">completeQuest</option><option value="failQuest">failQuest</option><option value="teleportPlayers">teleportPlayers</option><option value="applyEffect">applyEffect</option><option value="modifyWorld">modifyWorld</option><option value="broadcast">broadcast</option></select>
                    <input type="text" value={cons.target || ""} onchange={(e) => { cons.target = (e.target as HTMLInputElement).value; markChanged(); }} class="w-32 text-xs bg-zinc-950 border border-zinc-800 rounded px-1" placeholder="target" />
                    <LangKeySelect value={cons.descriptionKey || ""} {lang} {localizationData} onchange={(v) => { cons.descriptionKey = v; markChanged(); }} oncreatekey={(k) => { api.addLocalizationKey(modPath, k, "").then(() => load()); }} />
                    <select value={cons.reversible ? "true" : "false"} onchange={(e) => { cons.reversible = (e.target as HTMLSelectElement).value === "true"; markChanged(); }} class="text-xs bg-zinc-950 border border-zinc-800 rounded px-1"><option value="true">reversible</option><option value="false">permanent</option></select>
                    <button onclick={() => removeConsequence(fIdx, cIdx)} class="text-zinc-600 hover:text-red-400"><X size={12} /></button>
                  </div>
                {/each}
              </div>
            </div>
          </div>

          <!-- Schedule -->
          <div class="border-t border-zinc-800 pt-3">
            <button onclick={() => toggleSchedule(fIdx)} class="text-[10px] text-emerald-400 hover:text-emerald-300">{file.data.schedule ? "− Remove Schedule" : "+ Add Schedule"}</button>
            {#if file.data.schedule}
              <div class="mt-2 bg-zinc-950 border border-zinc-800 rounded p-3 space-y-2">
                <div class="grid grid-cols-2 lg:grid-cols-4 gap-2">
                  <div class="flex flex-col gap-0.5"><span class="text-[9px] text-zinc-500 uppercase font-semibold">Type</span><select value={file.data.schedule.type || "recurring"} onchange={(e) => { file.data.schedule.type = (e.target as HTMLSelectElement).value; markChanged(); }} class="w-full text-xs bg-zinc-900 border border-zinc-800 rounded px-1"><option value="recurring">recurring</option><option value="fixed_date">fixed_date</option><option value="lunar_phase">lunar_phase</option><option value="seasonal">seasonal</option></select></div>
                  <div class="flex flex-col gap-0.5"><span class="text-[9px] text-zinc-500 uppercase font-semibold">Interval (days)</span><input type="number" step="0.5" value={file.data.schedule.intervalDays || 0} onchange={(e) => { file.data.schedule.intervalDays = parseFloat((e.target as HTMLInputElement).value) || 0; markChanged(); }} class="w-full text-xs" /></div>
                  <div class="flex flex-col gap-0.5"><span class="text-[9px] text-zinc-500 uppercase font-semibold">Start Offset (days)</span><input type="number" step="0.5" value={file.data.schedule.startOffsetDays || 0} onchange={(e) => { file.data.schedule.startOffsetDays = parseFloat((e.target as HTMLInputElement).value) || 0; markChanged(); }} class="w-full text-xs" /></div>
                  <div class="flex flex-col gap-0.5"><span class="text-[9px] text-zinc-500 uppercase font-semibold">Day of Year</span><input type="number" value={file.data.schedule.dayOfYear || 0} onchange={(e) => { file.data.schedule.dayOfYear = parseInt((e.target as HTMLInputElement).value) || 0; markChanged(); }} class="w-full text-xs" /></div>
                  <div class="flex flex-col gap-0.5"><span class="text-[9px] text-zinc-500 uppercase font-semibold">Lunar Phase</span><select value={file.data.schedule.lunarPhase || ""} onchange={(e) => { file.data.schedule.lunarPhase = (e.target as HTMLSelectElement).value || undefined; markChanged(); }} class="w-full text-xs bg-zinc-900 border border-zinc-800 rounded px-1"><option value="">—</option><option value="full">full</option><option value="new">new</option><option value="firstquarter">firstquarter</option><option value="lastquarter">lastquarter</option><option value="waxinggibbous">waxinggibbous</option><option value="waninggibbous">waninggibbous</option><option value="waxingcrescent">waxingcrescent</option><option value="waningcrescent">waningcrescent</option></select></div>
                  <div class="flex flex-col gap-0.5"><span class="text-[9px] text-zinc-500 uppercase font-semibold">Season</span><select value={file.data.schedule.season || ""} onchange={(e) => { file.data.schedule.season = (e.target as HTMLSelectElement).value || undefined; markChanged(); }} class="w-full text-xs bg-zinc-900 border border-zinc-800 rounded px-1"><option value="">—</option><option value="spring">spring</option><option value="summer">summer</option><option value="autumn">autumn</option><option value="winter">winter</option></select></div>
                  <div class="flex flex-col gap-0.5"><span class="text-[9px] text-zinc-500 uppercase font-semibold">Season Name</span><input type="text" value={file.data.schedule.seasonName || ""} onchange={(e) => { file.data.schedule.seasonName = (e.target as HTMLInputElement).value; markChanged(); }} class="w-full text-xs font-mono" /></div>
                  <div class="flex flex-col gap-0.5"><span class="text-[9px] text-zinc-500 uppercase font-semibold">At Hour</span><input type="number" step="0.5" value={file.data.schedule.atHour ?? ""} onchange={(e) => { const v = (e.target as HTMLInputElement).value; file.data.schedule.atHour = v ? parseFloat(v) : null; markChanged(); }} class="w-full text-xs" placeholder="—" /></div>
                  <div class="flex flex-col gap-0.5"><span class="text-[9px] text-zinc-500 uppercase font-semibold">Cooldown (h)</span><input type="number" step="0.5" value={file.data.schedule.cooldownHours || 0} onchange={(e) => { file.data.schedule.cooldownHours = parseFloat((e.target as HTMLInputElement).value) || 0; markChanged(); }} class="w-full text-xs" /></div>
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
                  <BoolToggle value={qh.broadcastOnStart ?? true} onchange={(v) => { qh.broadcastOnStart = v; markChanged(); files = [...files]; }} label="Broadcast Start" />
                  <BoolToggle value={qh.broadcastOnEnd ?? false} onchange={(v) => { qh.broadcastOnEnd = v; markChanged(); files = [...files]; }} label="Broadcast End" />
                </div>
              </div>
            {/if}
          </div>

          <!-- Phases -->
          <div class="border-t border-zinc-800 pt-3">
            <div class="flex items-center justify-between mb-1"><span class="text-[10px] text-zinc-500 uppercase">Phases</span><button onclick={() => addPhase(fIdx)} class="text-[10px] text-emerald-400 hover:text-emerald-300">+ add</button></div>
            <div class="space-y-1">
              {#each file.data.phases || [] as phase, pIdx}
                <div class="bg-zinc-900 border border-zinc-800 rounded p-2 space-y-1.5">
                  <div class="flex items-center gap-2">
                    <input type="text" value={phase.id || ""} onchange={(e) => { phase.id = (e.target as HTMLInputElement).value; markChanged(); }} class="w-24 text-xs font-mono bg-zinc-950 border border-zinc-800 rounded px-1" placeholder="phase id" />
                    <input type="number" value={phase.durationMinutes || 0} onchange={(e) => { phase.durationMinutes = parseFloat((e.target as HTMLInputElement).value) || 0; markChanged(); }} class="w-20 text-xs bg-zinc-950 border border-zinc-800 rounded px-1" placeholder="min" />
                    <select value={phase.announceStyle || "warning"} onchange={(e) => { phase.announceStyle = (e.target as HTMLSelectElement).value; markChanged(); }} class="text-xs bg-zinc-950 border border-zinc-800 rounded px-1"><option value="warning">warning</option><option value="danger">danger</option><option value="relief">relief</option><option value="none">none</option></select>
                    <AutocompleteInput value={phase.onStartQuest || ""} suggestions={questIds} placeholder="on start quest" className="flex-1 text-xs font-mono bg-zinc-950 border border-zinc-800 rounded px-1" onchange={(v) => { phase.onStartQuest = v; markChanged(); }} />
                    <button onclick={() => removePhase(fIdx, pIdx)} class="text-zinc-600 hover:text-red-400"><X size={12} /></button>
                  </div>
                  <div class="flex items-center gap-2">
                    <LangKeySelect value={phase.announceKey || ""} {lang} {localizationData} onchange={(v) => { phase.announceKey = v; markChanged(); }} oncreatekey={(k) => { api.addLocalizationKey(modPath, k, "").then(() => load()); }} />
                  </div>
                  <div class="flex flex-wrap gap-1">
                    {#each phase.effects || [] as peff, peIdx}<span class="text-[10px] font-mono bg-zinc-950 border border-zinc-800 rounded px-1.5 py-0.5 text-zinc-400">{peff}</span>{/each}
                  </div>
                  <!-- Phase Modifiers -->
                  <div>
                    <div class="flex items-center justify-between mb-0.5"><span class="text-[9px] text-zinc-500 uppercase">Phase Modifiers</span><button onclick={() => addPhaseModifier(fIdx, pIdx)} class="text-[10px] text-emerald-400 hover:text-emerald-300">+ add</button></div>
                    <div class="space-y-1">
                      {#each phase.modifiers || [] as pmod, pmIdx}
                        <div class="flex items-center gap-1.5 bg-zinc-950 border border-zinc-800 rounded px-2 py-1">
                          <select value={pmod.type || ""} onchange={(e) => { pmod.type = (e.target as HTMLSelectElement).value; markChanged(); }} class="text-[10px] bg-zinc-900 border border-zinc-800 rounded px-1"><option value="mob_damage">mob_damage</option><option value="mob_spawn_rate">mob_spawn_rate</option><option value="mob_aggro_range">mob_aggro_range</option><option value="xp_gain">xp_gain</option><option value="weather">weather</option><option value="time_lock">time_lock</option><option value="player_speed">player_speed</option><option value="hunger_rate">hunger_rate</option><option value="temperature">temperature</option><option value="spawn_rate_multiplier">spawn_rate_multiplier</option><option value="loot_multiplier">loot_multiplier</option></select>
                          <select value={pmod.op || "multiply"} onchange={(e) => { pmod.op = (e.target as HTMLSelectElement).value; markChanged(); }} class="text-[10px] bg-zinc-900 border border-zinc-800 rounded px-1"><option value="multiply">multiply</option><option value="add">add</option><option value="set">set</option></select>
                          <input type="number" step="0.1" value={pmod.value ?? 1} onchange={(e) => { pmod.value = parseFloat((e.target as HTMLInputElement).value) || 1; markChanged(); }} class="w-14 text-[10px] bg-zinc-900 border border-zinc-800 rounded px-1" placeholder="value" />
                          {#if pmod.op === "set"}<input type="text" value={pmod.stringValue || ""} onchange={(e) => { pmod.stringValue = (e.target as HTMLInputElement).value; markChanged(); }} class="flex-1 text-[10px] bg-zinc-900 border border-zinc-800 rounded px-1" placeholder="string value" />{/if}
                          <button onclick={() => removePhaseModifier(fIdx, pIdx, pmIdx)} class="text-zinc-600 hover:text-red-400"><X size={10} /></button>
                        </div>
                      {/each}
                    </div>
                  </div>
                </div>
              {/each}
            </div>
          </div>

          <!-- Phase Transitions -->
          <div class="border-t border-zinc-800 pt-3">
            <div class="flex items-center justify-between mb-1"><span class="text-[10px] text-zinc-500 uppercase">Phase Transitions</span><button onclick={() => addPhaseTransition(fIdx)} class="text-[10px] text-emerald-400 hover:text-emerald-300">+ add</button></div>
            <div class="space-y-1">
              {#each file.data.phaseTransitions || [] as trans, tIdx}
                <div class="flex items-center gap-2 bg-zinc-900 border border-zinc-800 rounded px-2.5 py-1.5">
                  <select value={trans.from || ""} onchange={(e) => { trans.from = (e.target as HTMLSelectElement).value; markChanged(); }} class="text-xs bg-zinc-950 border border-zinc-800 rounded px-1"><option value="">— from —</option>{#each file.data.phases || [] as p}<option value={p.id}>{p.id}</option>{/each}</select>
                  <span class="text-zinc-600 text-xs">→</span>
                  <select value={trans.to || ""} onchange={(e) => { trans.to = (e.target as HTMLSelectElement).value; markChanged(); }} class="text-xs bg-zinc-950 border border-zinc-800 rounded px-1"><option value="">— to —</option>{#each file.data.phases || [] as p}<option value={p.id}>{p.id}</option>{/each}</select>
                  <AutocompleteInput value={trans.triggerQuest || ""} suggestions={questIds} placeholder="trigger quest (empty = auto)" className="flex-1 text-xs font-mono bg-zinc-950 border border-zinc-800 rounded px-1" onchange={(v) => { trans.triggerQuest = v; markChanged(); }} />
                  <BoolToggle value={trans.skipOnQuestComplete || false} onchange={(v) => { trans.skipOnQuestComplete = v; markChanged(); files = [...files]; }} label="Skip" />
                  <button onclick={() => removePhaseTransition(fIdx, tIdx)} class="text-zinc-600 hover:text-red-400"><X size={12} /></button>
                </div>
              {/each}
              {#if !file.data.phaseTransitions || file.data.phaseTransitions.length === 0}
                <div class="text-[10px] text-zinc-600 italic py-1 text-center">No transitions (auto-advance by timer)</div>
              {/if}
            </div>
          </div>

          <!-- Zone -->
          <div class="border-t border-zinc-800 pt-3">
            <button onclick={() => toggleZone(fIdx)} class="text-[10px] text-emerald-400 hover:text-emerald-300">{file.data.zone ? "− Remove Zone" : "+ Add Zone"}</button>
            {#if file.data.zone}
              {@const z = file.data.zone}
              <div class="mt-2 bg-zinc-950 border border-zinc-800 rounded p-3 space-y-2">
                <div class="grid grid-cols-2 lg:grid-cols-4 gap-2">
                  <div class="flex flex-col gap-0.5"><span class="text-[9px] text-zinc-500 uppercase font-semibold">Anchor Type</span><select value={z.anchorType || "poi"} onchange={(e) => { z.anchorType = (e.target as HTMLSelectElement).value; markChanged(); }} class="w-full text-xs bg-zinc-900 border border-zinc-800 rounded px-1"><option value="poi">poi</option><option value="coords">coords</option><option value="block">block</option></select></div>
                  <div class="flex flex-col gap-0.5"><span class="text-[9px] text-zinc-500 uppercase font-semibold">Target</span><input type="text" value={z.target || ""} onchange={(e) => { z.target = (e.target as HTMLInputElement).value; markChanged(); }} class="w-full text-xs font-mono" /></div>
                  <div class="flex flex-col gap-0.5"><span class="text-[9px] text-zinc-500 uppercase font-semibold">Radius</span><input type="number" value={z.radius ?? 128} onchange={(e) => { z.radius = parseFloat((e.target as HTMLInputElement).value) || 128; markChanged(); }} class="w-full text-xs" /></div>
                  <div class="flex items-end"><BoolToggle value={z.strictBounds ?? false} onchange={(v) => { z.strictBounds = v; markChanged(); files = [...files]; }} label="Strict Bounds" /></div>
                </div>
              </div>
            {/if}
          </div>

          <!-- Player Trigger -->
          <div class="border-t border-zinc-800 pt-3">
            <button onclick={() => toggleTrigger(fIdx)} class="text-[10px] text-emerald-400 hover:text-emerald-300">{file.data.trigger ? "− Remove Player Trigger" : "+ Add Player Trigger"}</button>
            {#if file.data.trigger}
              {@const tr = file.data.trigger}
              <div class="mt-2 bg-zinc-950 border border-zinc-800 rounded p-3 space-y-2">
                <div class="grid grid-cols-2 lg:grid-cols-4 gap-2">
                  <div class="flex flex-col gap-0.5"><span class="text-[9px] text-zinc-500 uppercase font-semibold">Type</span><select value={tr.type || "ritual"} onchange={(e) => { tr.type = (e.target as HTMLSelectElement).value; markChanged(); }} class="w-full text-xs bg-zinc-900 border border-zinc-800 rounded px-1"><option value="ritual">ritual</option><option value="command">command</option><option value="interact">interact</option></select></div>
                  <div class="flex flex-col gap-0.5"><span class="text-[9px] text-zinc-500 uppercase font-semibold">Ritual Item</span><ItemPicker value={tr.ritualItem || ""} {modPath} {lang} onchange={(v) => { tr.ritualItem = v; markChanged(); }} className="w-full text-xs font-mono" /></div>
                  <div class="flex flex-col gap-0.5"><span class="text-[9px] text-zinc-500 uppercase font-semibold">Block Pattern</span><input type="text" value={tr.blockPattern || ""} onchange={(e) => { tr.blockPattern = (e.target as HTMLInputElement).value; markChanged(); }} class="w-full text-xs font-mono" placeholder="circle:N:blockCode" /></div>
                  <div class="flex flex-col gap-0.5"><span class="text-[9px] text-zinc-500 uppercase font-semibold">Min Players</span><input type="number" value={tr.minPlayers ?? 1} onchange={(e) => { tr.minPlayers = parseInt((e.target as HTMLInputElement).value) || 1; markChanged(); }} class="w-full text-xs" /></div>
                  <div class="flex flex-col gap-0.5"><span class="text-[9px] text-zinc-500 uppercase font-semibold">Cooldown (h)</span><input type="number" step="0.5" value={tr.cooldownHours || 0} onchange={(e) => { tr.cooldownHours = parseFloat((e.target as HTMLInputElement).value) || 0; markChanged(); }} class="w-full text-xs" /></div>
                  <div class="flex items-end"><BoolToggle value={tr.announceTrigger ?? true} onchange={(v) => { tr.announceTrigger = v; markChanged(); files = [...files]; }} label="Announce Trigger" /></div>
                </div>
              </div>
            {/if}
          </div>
        </div>
      {/each}
      <button onclick={addEvent} class="flex items-center gap-1 bg-emerald-500/10 hover:bg-emerald-500/20 border border-emerald-500/30 text-emerald-400 px-2.5 py-1 rounded text-xs"><Plus size={12} /> {t("worldevents.addEvent", lang)}</button>
    </div>
  </div>
</div>
