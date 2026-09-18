<script lang="ts">
  import { RefreshCw, Save, Plus, X, AlertCircle, Trash2, Zap, ChevronDown, ChevronRight } from "@lucide/svelte";
  import { saveJsonFile, api } from "../lib/fileService";
  import { recordChange, seedSnapshot, markSaved, snapshotFor, onEditorHistory } from "../lib/dirtyStore";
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

  // Real files are camelCase; older editor builds wrote PascalCase. Read both, write camelCase.
  function field(m: any, name: string): any {
    if (m == null) return undefined;
    return m[name] ?? m[name[0].toUpperCase() + name.slice(1)];
  }
  function setField(m: any, name: string, v: any) {
    if (m == null) return;
    delete m[name[0].toUpperCase() + name.slice(1)];
    m[name] = v;
  }
  function dictField(m: any, name: string): Record<string, any> {
    return (m?.[name] ?? m?.[name[0].toUpperCase() + name.slice(1)] ?? {}) as Record<string, any>;
  }

  const KNOWN_MULTIPLIERS: { key: string; hint: Record<Lang, string> }[] = [
    { key: "hpMult", hint: { ru: "Множитель HP босса", en: "Boss HP multiplier" } },
    { key: "damageMult", hint: { ru: "Множитель урона босса", en: "Boss damage multiplier" } },
    { key: "speedMult", hint: { ru: "Скорость босса", en: "Boss move speed" } },
    { key: "shardMult", hint: { ru: "Осколки с энкаунтера", en: "Encounter shard reward" } },
    { key: "reputationMult", hint: { ru: "Репутация с энкаунтера", en: "Encounter reputation reward" } },
    { key: "enrageTimerMult", hint: { ru: "Таймер энрейджа (<1 = быстрее)", en: "Enrage timer (<1 = faster)" } },
    { key: "vulnDurationMult", hint: { ru: "Длительность вулна", en: "Vulnerability window duration" } },
    { key: "vulnDamageMult", hint: { ru: "Урон по боссу во время вулна", en: "Damage dealt during vuln" } },
    { key: "abilityCooldownMult", hint: { ru: "КД способностей босса (<1 = чаще)", en: "Boss ability cooldowns (<1 = faster)" } },
    { key: "bossRegenMult", hint: { ru: "Регенерация босса", en: "Boss regeneration" } },
    { key: "playerHealingMult", hint: { ru: "Лечение игроков (<1 = дебафф)", en: "Player healing (<1 = debuff)" } },
  ];

  function toggleSection(key: string) {
    if (expandedSection.has(key)) expandedSection.delete(key);
    else expandedSection.add(key);
    expandedSection = new Set(expandedSection);
  }

  const scopeKey = () => `${modPath}::modifiers`;
  const snapshot = () => ({ modFiles });

  function markChanged() {
    unsaved = true;
    modFiles = [...modFiles];
    recordChange(scopeKey(), "config", "modifiers", snapshot());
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
      if (modFiles.length === 0) error = t("modifiers.noModifierFilesFoundConfig", lang);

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

  function applySnapshot(d: any) { modFiles = d.modFiles; unsaved = true; }

  async function save() {
    saveStatus = "...";
    try {
      for (const f of modFiles) await saveJsonFile(f.path, f.data, false);
      markSaved(scopeKey(), snapshot());
      unsaved = false; saveStatus = t("common.saved", lang);
      setTimeout(() => saveStatus = "", 3000);
    } catch (e: any) { saveStatus = `Error: ${e?.message || e}`; }
  }

  function addModifier() {
    if (!currentFile) return;
    if (!currentFile.data.modifiers) currentFile.data.modifiers = [];
    currentFile.data.modifiers.push({
      key: "new-modifier",
      nameKey: "",
      weight: 1,
      multipliers: {},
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

  function updateField(f: string, value: any) {
    if (!currentMod) return;
    setField(currentMod, f, value);
    markChanged();
  }

  // ── Multipliers helpers ─────────────────────────────────────────────────
  function addMultiplier() {
    if (!currentMod) return;
    const dict = dictField(currentMod, "multipliers");
    const unused = KNOWN_MULTIPLIERS.map(k => k.key).filter(k => !(k in dict));
    dict[unused[0] ?? `mult${Object.keys(dict).length + 1}`] = 1.0;
    setField(currentMod, "multipliers", dict);
    markChanged();
  }
  function removeMultiplier(key: string) {
    if (!currentMod) return;
    const dict = dictField(currentMod, "multipliers");
    delete dict[key];
    setField(currentMod, "multipliers", dict);
    markChanged();
  }
  function updateMultiplierKey(oldKey: string, newKey: string) {
    if (!currentMod || !newKey) return;
    const dict = dictField(currentMod, "multipliers");
    const val = dict[oldKey];
    delete dict[oldKey];
    dict[newKey] = val;
    setField(currentMod, "multipliers", dict);
    markChanged();
  }
  function updateMultiplierValue(key: string, value: any) {
    if (!currentMod) return;
    const dict = dictField(currentMod, "multipliers");
    dict[key] = parseFloat(value);
    setField(currentMod, "multipliers", dict);
    markChanged();
  }

  // ── Flags helpers ───────────────────────────────────────────────────────
  function addFlag() {
    if (!currentMod) return;
    const dict = dictField(currentMod, "flags");
    dict[`flag${Object.keys(dict).length + 1}`] = false;
    setField(currentMod, "flags", dict);
    markChanged();
  }
  function removeFlag(key: string) {
    if (!currentMod) return;
    const dict = dictField(currentMod, "flags");
    delete dict[key];
    setField(currentMod, "flags", dict);
    markChanged();
  }
  function updateFlagKey(oldKey: string, newKey: string) {
    if (!currentMod || !newKey) return;
    const dict = dictField(currentMod, "flags");
    const val = dict[oldKey];
    delete dict[oldKey];
    dict[newKey] = val;
    setField(currentMod, "flags", dict);
    markChanged();
  }
  function updateFlagValue(key: string, value: boolean) {
    if (!currentMod) return;
    const dict = dictField(currentMod, "flags");
    dict[key] = value;
    setField(currentMod, "flags", dict);
    markChanged();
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
    <h2 class="text-sm font-semibold text-zinc-100 flex items-center gap-2"><Zap size={16} class="text-yellow-400" />{t("modifiers.modifiersEditor", lang)}</h2>
    {#if modFiles.length > 1}
      <div class="flex gap-1 ml-3">
        {#each modFiles as f, i}
          <button onclick={() => selectedFile = i} class="px-2.5 py-1 rounded text-xs font-medium transition-colors {selectedFile === i ? 'bg-zinc-700 text-zinc-100' : 'text-zinc-500 hover:text-zinc-300'}">{f.path.split(/[\\/]/).pop()}</button>
        {/each}
      </div>
    {/if}
    <div class="ml-auto flex items-center gap-2">
      <button onclick={load} disabled={loading} class="flex items-center gap-1.5 bg-zinc-900 hover:bg-zinc-800 border border-zinc-800 text-zinc-300 px-3 py-1.5 rounded-md text-xs font-medium transition-colors disabled:opacity-50"><RefreshCw size={13} class={loading ? "animate-spin" : ""} /></button>
      {#if unsaved}<button onclick={save} class="flex items-center gap-1.5 bg-amber-500/10 hover:bg-amber-500/20 border border-amber-500/30 text-amber-400 px-3 py-1.5 rounded-md text-xs font-medium transition-colors"><Save size={13} />{t("common.save", lang)}</button>{/if}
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
              <span class="font-mono truncate flex-1">{field(mod, "key")}</span>
            </div>
            <div class="text-[9px] text-zinc-600 mt-0.5">w:{field(mod, "weight") ?? 1} · {Object.keys(dictField(mod, "multipliers")).length}m · {Object.keys(dictField(mod, "flags")).length}f</div>
          </button>
        {/each}
        <button onclick={addModifier} class="w-full flex items-center gap-1.5 px-3 py-2 rounded-md text-xs text-emerald-400 hover:bg-emerald-500/10 transition-colors mt-1"><Plus size={12} /> {t("modifiers.addModifier", lang)}</button>
      </div>

      <!-- Main: modifier editor -->
      <div class="flex-1 overflow-y-auto p-6">
        {#if currentMod}
          <div class="max-w-3xl space-y-4">
            <!-- Header -->
            <div class="flex items-center gap-3">
              <Zap size={20} class="text-yellow-400" />
              <h3 class="text-lg font-semibold text-zinc-100 font-mono">{field(currentMod, "key")}</h3>
              <button onclick={() => removeModifier(selectedMod)} class="ml-auto p-1.5 text-zinc-500 hover:text-red-400 hover:bg-red-500/10 rounded"><Trash2 size={14} /></button>
            </div>

            <!-- Basic fields -->
            <div class="grid grid-cols-2 lg:grid-cols-3 gap-3">
              <div class="flex flex-col gap-0.5">
                <span class="text-[10px] text-zinc-500 uppercase font-semibold">Key</span>
                <input type="text" value={field(currentMod, "key") || ""} onchange={(e) => updateField("key", (e.target as HTMLInputElement).value)} class="w-full text-sm font-mono bg-zinc-950 border border-zinc-800 rounded px-3 py-2 text-zinc-300 focus:outline-none focus:border-zinc-700" placeholder="bosshpup" />
              </div>
              <div class="flex flex-col gap-0.5">
                <span class="text-[10px] text-zinc-500 uppercase font-semibold">Weight</span>
                <input type="number" value={field(currentMod, "weight") ?? 1} onchange={(e) => updateField("weight", parseInt((e.target as HTMLInputElement).value) || 1)} class="w-full text-sm bg-zinc-950 border border-zinc-800 rounded px-3 py-2 text-zinc-300 focus:outline-none focus:border-zinc-700" />
              </div>
              <div class="flex flex-col gap-0.5">
                <span class="text-[10px] text-zinc-500 uppercase font-semibold">Name Lang Key</span>
                <LangKeySelect value={field(currentMod, "nameKey") || ""} {lang} {localizationData} onchange={(v) => updateField("nameKey", v)} oncreatekey={(k) => { api.addLocalizationKey(modPath, k, "").then(() => load()); }} />
              </div>
            </div>

            <!-- Multipliers section -->
            <div class="border border-zinc-800 rounded-lg overflow-hidden">
              <!-- svelte-ignore a11y_no_static_element_interactions -->
              <!-- svelte-ignore a11y_click_events_have_key_events -->
              <div onclick={() => toggleSection("multipliers")} class="w-full flex items-center gap-2 px-4 py-2.5 bg-zinc-900/50 hover:bg-zinc-900 transition-colors cursor-pointer">
                {#if expandedSection.has("multipliers")}<ChevronDown size={14} class="text-zinc-500" />{:else}<ChevronRight size={14} class="text-zinc-500" />{/if}
                <span class="text-sm font-semibold text-zinc-200">{t("modifiers.multipliers", lang)}</span>
                <span class="text-[10px] text-zinc-500 ml-auto">({Object.keys(dictField(currentMod, "multipliers")).length})</span>
                <button onclick={(e) => { e.stopPropagation(); addMultiplier(); }} class="ml-2 flex items-center gap-0.5 text-emerald-400 hover:text-emerald-300 text-xs"><Plus size={12} /></button>
              </div>
              {#if expandedSection.has("multipliers")}
                <div class="p-3 space-y-1">
                  {#each Object.entries(dictField(currentMod, "multipliers")) as [mk, mv]}
                    <div class="flex items-center gap-2 bg-zinc-900 border border-zinc-800 rounded px-3 py-1.5">
                      <input type="text" list="modifier-mult-keys" value={mk} onchange={(e) => updateMultiplierKey(mk, (e.target as HTMLInputElement).value)} class="flex-1 text-xs font-mono bg-zinc-800 border border-zinc-700 rounded px-2 py-1 text-amber-400" placeholder="hpMult" />
                      {#if KNOWN_MULTIPLIERS.find(k => k.key === mk)}
                        <span class="text-[10px] text-zinc-500 w-40 truncate" title={KNOWN_MULTIPLIERS.find(k => k.key === mk)!.hint[lang]}>{KNOWN_MULTIPLIERS.find(k => k.key === mk)!.hint[lang]}</span>
                      {/if}
                      <input type="number" step="0.1" value={mv as number} onchange={(e) => updateMultiplierValue(mk, (e.target as HTMLInputElement).value)} class="w-24 text-xs font-mono bg-zinc-800 border border-zinc-700 rounded px-2 py-1 text-amber-400" />
                      <button onclick={() => removeMultiplier(mk)} class="p-0.5 text-zinc-500 hover:text-red-400"><X size={12} /></button>
                    </div>
                  {/each}
                  {#if Object.keys(dictField(currentMod, "multipliers")).length === 0}
                    <div class="text-xs text-zinc-600 italic py-2 text-center">{t("modifiers.noMultipliers", lang)}</div>
                  {/if}
                </div>
              {/if}
            </div>

            <!-- Flags section -->
            <div class="border border-zinc-800 rounded-lg overflow-hidden">
              <!-- svelte-ignore a11y_no_static_element_interactions -->
              <!-- svelte-ignore a11y_click_events_have_key_events -->
              <div onclick={() => toggleSection("flags")} class="w-full flex items-center gap-2 px-4 py-2.5 bg-zinc-900/50 hover:bg-zinc-900 transition-colors cursor-pointer">
                {#if expandedSection.has("flags")}<ChevronDown size={14} class="text-zinc-500" />{:else}<ChevronRight size={14} class="text-zinc-500" />{/if}
                <span class="text-sm font-semibold text-zinc-200">{t("common.flags", lang)}</span>
                <span class="text-[10px] text-zinc-500 ml-auto">({Object.keys(dictField(currentMod, "flags")).length})</span>
                <button onclick={(e) => { e.stopPropagation(); addFlag(); }} class="ml-2 flex items-center gap-0.5 text-emerald-400 hover:text-emerald-300 text-xs"><Plus size={12} /></button>
              </div>
              {#if expandedSection.has("flags")}
                <div class="p-3 space-y-1">
                  {#each Object.entries(dictField(currentMod, "flags")) as [fk, fv]}
                    <div class="flex items-center gap-2 bg-zinc-900 border border-zinc-800 rounded px-3 py-1.5">
                      <input type="text" value={fk} onchange={(e) => updateFlagKey(fk, (e.target as HTMLInputElement).value)} class="flex-1 text-xs font-mono bg-zinc-800 border border-zinc-700 rounded px-2 py-1 text-amber-400" placeholder="bossRegen" />
                      <BoolToggle value={fv as boolean} onchange={(v) => updateFlagValue(fk, v)} label="" description="" />
                      <button onclick={() => removeFlag(fk)} class="p-0.5 text-zinc-500 hover:text-red-400"><X size={12} /></button>
                    </div>
                  {/each}
                  {#if Object.keys(dictField(currentMod, "flags")).length === 0}
                    <div class="text-xs text-zinc-600 italic py-2 text-center">{t("modifiers.noFlags", lang)}</div>
                  {/if}
                </div>
              {/if}
            </div>

            <div class="text-[10px] text-zinc-600 font-mono border-t border-zinc-800 pt-3 mt-6">{currentFile.path}</div>
          </div>
        {:else}
          <div class="flex-1 flex items-center justify-center text-sm text-zinc-500 italic">{t("modifiers.selectAModifierOrCreate", lang)}</div>
        {/if}
      </div>
    </div>
  {:else}
    <div class="flex-1 flex flex-col items-center justify-center gap-4 text-sm text-zinc-500">
      <Zap size={32} class="text-zinc-700" />
      <div class="text-center">
        <div class="text-zinc-400 font-medium mb-1">{t("modifiers.noModifierFilesFound", lang)}</div>
        <div class="text-xs text-zinc-600">{t("modifiers.createConfigModifiersJsonTo", lang)}</div>
      </div>
    </div>
  {/if}
<datalist id="modifier-mult-keys">
    {#each KNOWN_MULTIPLIERS as km}<option value={km.key}>{km.hint[lang]}</option>{/each}
  </datalist>
</div>
