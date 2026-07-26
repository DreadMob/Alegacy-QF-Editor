<script lang="ts">
  import { RefreshCw, Save, Plus, X, AlertCircle, Trash2, Zap, ChevronDown, ChevronRight } from "@lucide/svelte";
  import { saveJsonFile, api } from "../lib/fileService";
  import { t, type Lang } from "../lib/i18n";
  import { onEditorSave } from "../lib/useSaveShortcut";
  import LangKeySelect from "./LangKeySelect.svelte";
  import BoolToggle from "./BoolToggle.svelte";

  interface Props { modPath: string; lang: Lang; }
  let { modPath, lang }: Props = $props();

  let modFiles = $state<{ path: string; data: any }[]>([]);
  let selectedFile = $state(0);
  let selectedMod = $state(0);
  let loading = $state(false);
  let error = $state("");
  let unsaved = $state(false);
  let saveStatus = $state("");
  let localizationData = $state<Record<string, Record<string, string>>>({});
  let expandedSection = $state<Set<string>>(new Set(["multipliers"]));

  let currentFile = $derived(modFiles[selectedFile]);
  let currentModifiers = $derived(currentFile?.data?.modifiers || []);
  let currentMod = $derived(currentModifiers[selectedMod] || null);

  function toggleSection(key: string) {
    if (expandedSection.has(key)) expandedSection.delete(key);
    else expandedSection.add(key);
    expandedSection = new Set(expandedSection);
  }

  function markChanged() {
    unsaved = true;
    modFiles = [...modFiles];
  }

  async function load() {
    if (!modPath) return;
    loading = true; error = "";
    try {
      const [mods, loc] = await Promise.all([
        api.loadModifiers(modPath),
        api.loadLocalization(modPath).catch(() => []),
      ]);
      modFiles = mods.map((r: any) => ({ path: r.path, data: r.data }));
      if (modFiles.length > 0 && selectedFile >= modFiles.length) selectedFile = 0;
      if (modFiles.length === 0) error = lang === "ru" ? "Файлы модификаторов не найдены (config/modifiers/*.json)" : "No modifier files found (config/modifiers/*.json)";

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

  async function save() {
    saveStatus = "...";
    try {
      for (const f of modFiles) await saveJsonFile(f.path, f.data, false);
      unsaved = false; saveStatus = lang === "ru" ? "Сохранено" : "Saved";
      setTimeout(() => saveStatus = "", 3000);
    } catch (e: any) { saveStatus = `Error: ${e?.message || e}`; }
  }

  function addModifier() {
    if (!currentFile) return;
    if (!currentFile.data.modifiers) currentFile.data.modifiers = [];
    currentFile.data.modifiers.push({
      Key: "new-modifier",
      NameKey: "",
      Weight: 1,
      Multipliers: {},
      Flags: {},
    });
    selectedMod = currentFile.data.modifiers.length - 1;
    markChanged();
  }

  function removeModifier(idx: number) {
    if (!currentFile) return;
    currentFile.data.modifiers.splice(idx, 1);
    if (selectedMod >= currentFile.data.modifiers.length) selectedMod = Math.max(0, currentFile.data.modifiers.length - 1);
    markChanged();
  }

  function updateField(field: string, value: any) {
    if (!currentMod) return;
    currentMod[field] = value;
    markChanged();
  }

  // ── Multipliers helpers ─────────────────────────────────────────────────
  function addMultiplier() {
    if (!currentMod) return;
    if (!currentMod.Multipliers) currentMod.Multipliers = {};
    const k = `mult${Object.keys(currentMod.Multipliers).length + 1}`;
    currentMod.Multipliers[k] = 1.0;
    markChanged();
  }
  function removeMultiplier(key: string) {
    if (!currentMod?.Multipliers) return;
    delete currentMod.Multipliers[key];
    markChanged();
  }
  function updateMultiplierKey(oldKey: string, newKey: string) {
    if (!currentMod?.Multipliers) return;
    const val = currentMod.Multipliers[oldKey];
    delete currentMod.Multipliers[oldKey];
    currentMod.Multipliers[newKey] = val;
    markChanged();
  }
  function updateMultiplierValue(key: string, value: any) {
    if (!currentMod?.Multipliers) return;
    currentMod.Multipliers[key] = parseFloat(value);
    markChanged();
  }

  // ── Flags helpers ───────────────────────────────────────────────────────
  function addFlag() {
    if (!currentMod) return;
    if (!currentMod.Flags) currentMod.Flags = {};
    const k = `flag${Object.keys(currentMod.Flags).length + 1}`;
    currentMod.Flags[k] = false;
    markChanged();
  }
  function removeFlag(key: string) {
    if (!currentMod?.Flags) return;
    delete currentMod.Flags[key];
    markChanged();
  }
  function updateFlagKey(oldKey: string, newKey: string) {
    if (!currentMod?.Flags) return;
    const val = currentMod.Flags[oldKey];
    delete currentMod.Flags[oldKey];
    currentMod.Flags[newKey] = val;
    markChanged();
  }
  function updateFlagValue(key: string, value: boolean) {
    if (!currentMod?.Flags) return;
    currentMod.Flags[key] = value;
    markChanged();
  }

  $effect(() => { if (modPath) load(); });
  $effect(() => onEditorSave(save));
</script>

<div class="h-full flex flex-col">
  <div class="flex items-center gap-3 px-6 py-3 border-b border-zinc-800 bg-zinc-950">
    <h2 class="text-sm font-semibold text-zinc-100 flex items-center gap-2"><Zap size={16} class="text-yellow-400" />{lang === "ru" ? "Редактор Модификаторов" : "Modifiers Editor"}</h2>
    {#if modFiles.length > 1}
      <div class="flex gap-1 ml-3">
        {#each modFiles as f, i}
          <button onclick={() => selectedFile = i} class="px-2.5 py-1 rounded text-xs font-medium transition-colors {selectedFile === i ? 'bg-zinc-700 text-zinc-100' : 'text-zinc-500 hover:text-zinc-300'}">{f.path.split(/[\\/]/).pop()}</button>
        {/each}
      </div>
    {/if}
    <div class="ml-auto flex items-center gap-2">
      <button onclick={load} disabled={loading} class="flex items-center gap-1.5 bg-zinc-900 hover:bg-zinc-800 border border-zinc-800 text-zinc-300 px-3 py-1.5 rounded-md text-xs font-medium transition-colors disabled:opacity-50"><RefreshCw size={13} class={loading ? "animate-spin" : ""} /></button>
      {#if unsaved}<button onclick={save} class="flex items-center gap-1.5 bg-blue-500/10 hover:bg-blue-500/20 border border-blue-500/30 text-blue-400 px-3 py-1.5 rounded-md text-xs font-medium transition-colors"><Save size={13} />{lang === "ru" ? "Сохранить" : "Save"}</button>{/if}
    </div>
  </div>
  {#if saveStatus}<div class="px-6 py-1.5 text-xs text-emerald-400 bg-emerald-500/5 border-b border-emerald-500/20">{saveStatus}</div>{/if}
  {#if error}<div class="mx-6 mt-3 flex items-start gap-2 bg-red-500/10 border border-red-500/30 rounded-md p-3 text-sm text-red-400"><AlertCircle size={16} class="shrink-0 mt-0.5" /><span>{error}</span></div>{/if}

  {#if loading}
    <div class="flex-1 flex items-center justify-center text-zinc-500 text-sm"><RefreshCw size={16} class="animate-spin mr-2" /></div>
  {:else if currentFile}
    <div class="flex-1 flex overflow-hidden">
      <!-- Sidebar: modifier list -->
      <div class="w-56 border-r border-zinc-800 bg-zinc-950 flex flex-col overflow-y-auto p-2 space-y-0.5">
        {#each currentModifiers as mod, idx}
          <button onclick={() => selectedMod = idx} class="w-full text-left px-3 py-2 rounded-md text-xs transition-colors {selectedMod === idx ? 'bg-yellow-500/10 text-yellow-400 border border-yellow-500/30' : 'text-zinc-400 hover:bg-zinc-900 hover:text-zinc-200 border border-transparent'}">
            <div class="flex items-center gap-1.5">
              <Zap size={12} class="shrink-0 text-yellow-500" />
              <span class="font-mono truncate flex-1">{mod.Key}</span>
            </div>
            <div class="text-[9px] text-zinc-600 mt-0.5">w:{mod.Weight ?? 1} · {Object.keys(mod.Multipliers || {}).length}m · {Object.keys(mod.Flags || {}).length}f</div>
          </button>
        {/each}
        <button onclick={addModifier} class="w-full flex items-center gap-1.5 px-3 py-2 rounded-md text-xs text-emerald-400 hover:bg-emerald-500/10 transition-colors mt-1"><Plus size={12} /> {lang === "ru" ? "Добавить модификатор" : "Add Modifier"}</button>
      </div>

      <!-- Main: modifier editor -->
      <div class="flex-1 overflow-y-auto p-6">
        {#if currentMod}
          <div class="max-w-3xl space-y-4">
            <!-- Header -->
            <div class="flex items-center gap-3">
              <Zap size={20} class="text-yellow-400" />
              <h3 class="text-lg font-semibold text-zinc-100 font-mono">{currentMod.Key}</h3>
              <button onclick={() => removeModifier(selectedMod)} class="ml-auto p-1.5 text-zinc-500 hover:text-red-400 hover:bg-red-500/10 rounded"><Trash2 size={14} /></button>
            </div>

            <!-- Basic fields -->
            <div class="grid grid-cols-2 lg:grid-cols-3 gap-3">
              <div class="flex flex-col gap-0.5">
                <span class="text-[10px] text-zinc-500 uppercase font-semibold">Key</span>
                <input type="text" value={currentMod.Key || ""} onchange={(e) => updateField("Key", (e.target as HTMLInputElement).value)} class="w-full text-sm font-mono bg-zinc-950 border border-zinc-800 rounded px-3 py-2 text-zinc-300 focus:outline-none focus:border-zinc-700" placeholder="bosshpup" />
              </div>
              <div class="flex flex-col gap-0.5">
                <span class="text-[10px] text-zinc-500 uppercase font-semibold">Weight</span>
                <input type="number" value={currentMod.Weight ?? 1} onchange={(e) => updateField("Weight", parseInt((e.target as HTMLInputElement).value) || 1)} class="w-full text-sm bg-zinc-950 border border-zinc-800 rounded px-3 py-2 text-zinc-300 focus:outline-none focus:border-zinc-700" />
              </div>
              <div class="flex flex-col gap-0.5">
                <span class="text-[10px] text-zinc-500 uppercase font-semibold">Name Lang Key</span>
                <LangKeySelect value={currentMod.NameKey || ""} {lang} {localizationData} onchange={(v) => updateField("NameKey", v)} oncreatekey={(k) => { api.addLocalizationKey(modPath, k, "").then(() => load()); }} />
              </div>
            </div>

            <!-- Multipliers section -->
            <div class="border border-zinc-800 rounded-lg overflow-hidden">
              <div onclick={() => toggleSection("multipliers")} class="w-full flex items-center gap-2 px-4 py-2.5 bg-zinc-900/50 hover:bg-zinc-900 transition-colors cursor-pointer">
                {#if expandedSection.has("multipliers")}<ChevronDown size={14} class="text-zinc-500" />{:else}<ChevronRight size={14} class="text-zinc-500" />{/if}
                <span class="text-sm font-semibold text-zinc-200">{lang === "ru" ? "Множители" : "Multipliers"}</span>
                <span class="text-[10px] text-zinc-500 ml-auto">({Object.keys(currentMod.Multipliers || {}).length})</span>
                <button onclick={(e) => { e.stopPropagation(); addMultiplier(); }} class="ml-2 flex items-center gap-0.5 text-emerald-400 hover:text-emerald-300 text-xs"><Plus size={12} /></button>
              </div>
              {#if expandedSection.has("multipliers")}
                <div class="p-3 space-y-1">
                  {#each Object.entries(currentMod.Multipliers || {}) as [mk, mv]}
                    <div class="flex items-center gap-2 bg-zinc-900 border border-zinc-800 rounded px-3 py-1.5">
                      <input type="text" value={mk} onchange={(e) => updateMultiplierKey(mk, (e.target as HTMLInputElement).value)} class="flex-1 text-xs font-mono bg-zinc-800 border border-zinc-700 rounded px-2 py-1 text-blue-400" placeholder="hpMult" />
                      <input type="number" step="0.1" value={mv as number} onchange={(e) => updateMultiplierValue(mk, (e.target as HTMLInputElement).value)} class="w-24 text-xs font-mono bg-zinc-800 border border-zinc-700 rounded px-2 py-1 text-amber-400" />
                      <button onclick={() => removeMultiplier(mk)} class="p-0.5 text-zinc-500 hover:text-red-400"><X size={12} /></button>
                    </div>
                  {/each}
                  {#if Object.keys(currentMod.Multipliers || {}).length === 0}
                    <div class="text-xs text-zinc-600 italic py-2 text-center">{lang === "ru" ? "Нет множителей" : "No multipliers"}</div>
                  {/if}
                </div>
              {/if}
            </div>

            <!-- Flags section -->
            <div class="border border-zinc-800 rounded-lg overflow-hidden">
              <div onclick={() => toggleSection("flags")} class="w-full flex items-center gap-2 px-4 py-2.5 bg-zinc-900/50 hover:bg-zinc-900 transition-colors cursor-pointer">
                {#if expandedSection.has("flags")}<ChevronDown size={14} class="text-zinc-500" />{:else}<ChevronRight size={14} class="text-zinc-500" />{/if}
                <span class="text-sm font-semibold text-zinc-200">{lang === "ru" ? "Флаги" : "Flags"}</span>
                <span class="text-[10px] text-zinc-500 ml-auto">({Object.keys(currentMod.Flags || {}).length})</span>
                <button onclick={(e) => { e.stopPropagation(); addFlag(); }} class="ml-2 flex items-center gap-0.5 text-emerald-400 hover:text-emerald-300 text-xs"><Plus size={12} /></button>
              </div>
              {#if expandedSection.has("flags")}
                <div class="p-3 space-y-1">
                  {#each Object.entries(currentMod.Flags || {}) as [fk, fv]}
                    <div class="flex items-center gap-2 bg-zinc-900 border border-zinc-800 rounded px-3 py-1.5">
                      <input type="text" value={fk} onchange={(e) => updateFlagKey(fk, (e.target as HTMLInputElement).value)} class="flex-1 text-xs font-mono bg-zinc-800 border border-zinc-700 rounded px-2 py-1 text-blue-400" placeholder="bossRegen" />
                      <BoolToggle value={fv as boolean} onchange={(v) => updateFlagValue(fk, v)} label="" description="" />
                      <button onclick={() => removeFlag(fk)} class="p-0.5 text-zinc-500 hover:text-red-400"><X size={12} /></button>
                    </div>
                  {/each}
                  {#if Object.keys(currentMod.Flags || {}).length === 0}
                    <div class="text-xs text-zinc-600 italic py-2 text-center">{lang === "ru" ? "Нет флагов" : "No flags"}</div>
                  {/if}
                </div>
              {/if}
            </div>

            <div class="text-[10px] text-zinc-600 font-mono border-t border-zinc-800 pt-3 mt-6">{currentFile.path}</div>
          </div>
        {:else}
          <div class="flex-1 flex items-center justify-center text-sm text-zinc-500 italic">{lang === "ru" ? "Выберите модификатор или создайте новый" : "Select a modifier or create a new one"}</div>
        {/if}
      </div>
    </div>
  {:else}
    <div class="flex-1 flex flex-col items-center justify-center gap-4 text-sm text-zinc-500">
      <Zap size={32} class="text-zinc-700" />
      <div class="text-center">
        <div class="text-zinc-400 font-medium mb-1">{lang === "ru" ? "Файлы модификаторов не найдены" : "No modifier files found"}</div>
        <div class="text-xs text-zinc-600">{lang === "ru" ? "Создайте config/modifiers/*.json чтобы начать" : "Create config/modifiers/*.json to get started"}</div>
      </div>
    </div>
  {/if}
</div>
