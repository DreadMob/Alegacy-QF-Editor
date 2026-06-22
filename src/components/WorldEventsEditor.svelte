<script lang="ts">
  import { RefreshCw, Save, Plus, X, AlertCircle, Trash2, Globe } from "@lucide/svelte";
  import { saveJsonFile, api } from "../lib/fileService";
  import { t, type Lang } from "../lib/i18n";
  import LangKeySelect from "./LangKeySelect.svelte";
  import BoolToggle from "./BoolToggle.svelte";

  interface Props { modPath: string; lang: Lang; }
  let { modPath, lang }: Props = $props();

  let files = $state<{ path: string; data: any }[]>([]);
  let localizationData = $state<Record<string, Record<string, string>>>({});
  let loading = $state(false);
  let error = $state("");
  let unsaved = $state(false);
  let saveStatus = $state("");

  async function load() {
    if (!modPath) return;
    loading = true; error = "";
    try {
      const [result, loc] = await Promise.all([api.loadWorldEvents(modPath), api.loadLocalization(modPath)]);
      files = result.map((r: any) => ({ path: r.path, data: r.data }));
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
    } catch (e: any) { error = e?.message || e; }
    loading = false;
  }

  function markChanged() { unsaved = true; }

  async function save() {
    saveStatus = "...";
    try {
      for (const f of files) await saveJsonFile(f.path, f.data, false);
      unsaved = false; saveStatus = lang === "ru" ? "Сохранено" : "Saved";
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
        tags: [],
        effects: [],
        conditions: [],
        cascades: [],
        consequences: []
      }
    }];
    markChanged();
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
    files[fIdx].data.cascades.push({ targetEventId: "", delayHours: 1, chance: 0.5, requiresUnprevented: true });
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
</script>

<div class="h-full flex flex-col">
  <div class="flex items-center gap-3 px-6 py-3 border-b border-zinc-800 bg-zinc-950">
    <h2 class="text-sm font-semibold text-zinc-100 flex items-center gap-2"><Globe size={16} class="text-blue-400" />{lang === "ru" ? "События мира" : "World Events"}</h2>
    <div class="flex items-center gap-2 ml-auto">
      <button onclick={load} disabled={loading} class="flex items-center gap-1.5 bg-zinc-900 hover:bg-zinc-800 border border-zinc-800 text-zinc-300 px-3 py-1.5 rounded-md text-xs font-medium transition-colors disabled:opacity-50"><RefreshCw size={13} class={loading ? "animate-spin" : ""} /></button>
      {#if unsaved}<button onclick={save} class="flex items-center gap-1.5 bg-blue-500/10 hover:bg-blue-500/20 border border-blue-500/30 text-blue-400 px-3 py-1.5 rounded-md text-xs font-medium transition-colors"><Save size={13} />{lang === "ru" ? "Сохранить" : "Save"}</button>{/if}
    </div>
  </div>
  {#if saveStatus}<div class="px-6 py-1.5 text-xs text-emerald-400 bg-emerald-500/5 border-b border-emerald-500/20">{saveStatus}</div>{/if}
  {#if error}<div class="mx-6 mt-3 flex items-start gap-2 bg-red-500/10 border border-red-500/30 rounded-md p-3 text-sm text-red-400"><AlertCircle size={16} class="shrink-0 mt-0.5" /><span>{error}</span></div>{/if}

  <div class="flex-1 overflow-y-auto p-6">
    <div class="max-w-4xl space-y-4">
      {#each files as file, fIdx}
        <div class="border border-zinc-800 rounded-lg p-4 space-y-4">
          <div class="flex items-center justify-between">
            <span class="font-mono text-sm text-blue-400 font-semibold">{file.data.eventId}</span>
            <div class="flex items-center gap-2">
              <span class="text-[10px] text-zinc-600">{file.path.split(/[\\/]/).pop()}</span>
              <button onclick={() => removeEvent(fIdx)} class="text-zinc-500 hover:text-red-400"><Trash2 size={13} /></button>
            </div>
          </div>
          <div class="grid grid-cols-2 lg:grid-cols-4 gap-3">
            <div class="flex flex-col gap-0.5"><span class="text-[10px] text-zinc-500 uppercase font-semibold">Event ID</span><span class="text-[9px] text-zinc-600 mb-0.5">{lang === "ru" ? "Уникальный ID события" : "Unique event ID"}</span><input type="text" value={file.data.eventId} onchange={(e) => { file.data.eventId = (e.target as HTMLInputElement).value; markChanged(); }} class="w-full text-xs font-mono" /></div>
            <div class="flex flex-col gap-0.5"><span class="text-[10px] text-zinc-500 uppercase font-semibold">Name Key</span><span class="text-[9px] text-zinc-600 mb-0.5">{lang === "ru" ? "Ключ локализации названия" : "Localization key for name"}</span><LangKeySelect value={file.data.nameKey || ""} {lang} {localizationData} onchange={(v) => { file.data.nameKey = v; markChanged(); }} oncreatekey={(k) => { api.addLocalizationKey(modPath, k, "").then(() => load()); }} /></div>
            <div class="flex flex-col gap-0.5"><span class="text-[10px] text-zinc-500 uppercase font-semibold">Desc Key</span><span class="text-[9px] text-zinc-600 mb-0.5">{lang === "ru" ? "Ключ локализации описания" : "Localization key for description"}</span><LangKeySelect value={file.data.descKey || ""} {lang} {localizationData} onchange={(v) => { file.data.descKey = v; markChanged(); }} oncreatekey={(k) => { api.addLocalizationKey(modPath, k, "").then(() => load()); }} /></div>
            <div><span class="text-[10px] text-zinc-500 uppercase block mb-0.5">Severity</span><select value={file.data.severity || "minor"} onchange={(e) => { file.data.severity = (e.target as HTMLSelectElement).value; markChanged(); }} class="w-full text-xs bg-zinc-900 border border-zinc-800 rounded px-2 py-1 text-zinc-300"><option value="minor">minor</option><option value="moderate">moderate</option><option value="major">major</option><option value="catastrophic">catastrophic</option></select></div>
            <div><span class="text-[10px] text-zinc-500 uppercase block mb-0.5">Duration (min)</span><input type="number" value={file.data.durationMinutes || 0} onchange={(e) => { file.data.durationMinutes = parseInt((e.target as HTMLInputElement).value) || 0; markChanged(); }} class="w-full text-xs" /></div>
            <div><span class="text-[10px] text-zinc-500 uppercase block mb-0.5">Cooldown (min)</span><input type="number" value={file.data.cooldownMinutes || 0} onchange={(e) => { file.data.cooldownMinutes = parseInt((e.target as HTMLInputElement).value) || 0; markChanged(); }} class="w-full text-xs" /></div>
            <div><span class="text-[10px] text-zinc-500 uppercase block mb-0.5">Weight</span><input type="number" step="0.1" value={file.data.weight || 1} onchange={(e) => { file.data.weight = parseFloat((e.target as HTMLInputElement).value) || 1; markChanged(); }} class="w-full text-xs" /></div>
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
              <div class="flex items-center justify-between mb-1"><span class="text-[10px] text-zinc-500 uppercase">Conditions</span><button onclick={() => addCondition(fIdx)} class="text-[10px] text-emerald-400 hover:text-emerald-300">+ add</button></div>
              <div class="space-y-1">
                {#each file.data.conditions || [] as cond, cIdx}
                  <div class="flex items-center gap-2 bg-zinc-900 border border-zinc-800 rounded px-2.5 py-1.5">
                    <input type="text" value={cond.type || ""} onchange={(e) => { cond.type = (e.target as HTMLInputElement).value; markChanged(); }} class="w-20 text-xs bg-zinc-950 border border-zinc-800 rounded px-1" placeholder="type" />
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
                    <select value={cas.requiresUnprevented ? "true" : "false"} onchange={(e) => { cas.requiresUnprevented = (e.target as HTMLSelectElement).value === "true"; markChanged(); }} class="text-xs bg-zinc-950 border border-zinc-800 rounded px-1"><option value="true">required</option><option value="false">optional</option></select>
                    <button onclick={() => removeCascade(fIdx, cIdx)} class="text-zinc-600 hover:text-red-400"><X size={12} /></button>
                  </div>
                {/each}
              </div>
            </div>
            <div>
              <div class="flex items-center justify-between mb-1"><span class="text-[10px] text-zinc-500 uppercase">Consequences</span><button onclick={() => addConsequence(fIdx)} class="text-[10px] text-emerald-400 hover:text-emerald-300">+ add</button></div>
              <div class="space-y-1">
                {#each file.data.consequences || [] as cons, cIdx}
                  <div class="flex items-center gap-2 bg-zinc-900 border border-zinc-800 rounded px-2.5 py-1.5">
                    <input type="text" value={cons.type || ""} onchange={(e) => { cons.type = (e.target as HTMLInputElement).value; markChanged(); }} class="w-24 text-xs bg-zinc-950 border border-zinc-800 rounded px-1" placeholder="type" />
                    <input type="text" value={cons.target || ""} onchange={(e) => { cons.target = (e.target as HTMLInputElement).value; markChanged(); }} class="w-32 text-xs bg-zinc-950 border border-zinc-800 rounded px-1" placeholder="target" />
                    <input type="text" value={cons.descriptionKey || ""} onchange={(e) => { cons.descriptionKey = (e.target as HTMLInputElement).value; markChanged(); }} class="flex-1 text-xs bg-zinc-950 border border-zinc-800 rounded px-1" placeholder="desc key" />
                    <select value={cons.reversible ? "true" : "false"} onchange={(e) => { cons.reversible = (e.target as HTMLSelectElement).value === "true"; markChanged(); }} class="text-xs bg-zinc-950 border border-zinc-800 rounded px-1"><option value="true">reversible</option><option value="false">permanent</option></select>
                    <button onclick={() => removeConsequence(fIdx, cIdx)} class="text-zinc-600 hover:text-red-400"><X size={12} /></button>
                  </div>
                {/each}
              </div>
            </div>
          </div>
        </div>
      {/each}
      <button onclick={addEvent} class="flex items-center gap-1 bg-emerald-500/10 hover:bg-emerald-500/20 border border-emerald-500/30 text-emerald-400 px-2.5 py-1 rounded text-xs"><Plus size={12} /> {lang === "ru" ? "Добавить событие" : "Add Event"}</button>
    </div>
  </div>
</div>
