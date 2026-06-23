<script lang="ts">
  import { RefreshCw, Save, Plus, X, AlertCircle, Map, Trash2, FolderOpen, Search, Sliders, TrendingUp } from "@lucide/svelte";
  import { saveJsonFile, api, openFolderDialog } from "../lib/fileService";
  import { t, type Lang } from "../lib/i18n";
  import { onEditorSave } from "../lib/useSaveShortcut";
  import ItemPicker from "./ItemPicker.svelte";
  import LangKeySelect from "./LangKeySelect.svelte";
  import BoolToggle from "./BoolToggle.svelte";

  interface Props { modPath: string; lang: Lang; }
  let { modPath, lang }: Props = $props();

  let tab = $state<"questland" | "modifiers" | "progression">("questland");
  let loading = $state(false);
  let error = $state("");
  let unsaved = $state(false);
  let saveStatus = $state("");
  let questlandConfigs = $state<{ path: string; data: any }[]>([]);
  let selectedQuestland = $state<number>(0);
  let modifierFiles = $state<{ path: string; data: any }[]>([]);
  let progressionFiles = $state<{ path: string; data: any }[]>([]);
  let localizationData = $state<Record<string, Record<string, string>>>({});

  async function load() {
    if (!modPath) return; loading = true; error = "";
    try {
      const { api } = await import("../lib/fileService");
      const result = await api.loadMiscConfigs(modPath);
      questlandConfigs = result.questlands.map(([path, data]: [string, any]) => ({ path, data }));
      // Load modifiers + progression + localization
      const [mods, pros, loc] = await Promise.all([
        api.loadModifiers(modPath).catch(() => []),
        api.loadProgression(modPath).catch(() => []),
        api.loadLocalization(modPath).catch(() => []),
      ]);
      modifierFiles = mods.map((r: any) => ({ path: r.path, data: r.data }));
      progressionFiles = pros.map((r: any) => ({ path: r.path, data: r.data }));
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
      for (const ql of questlandConfigs) await saveJsonFile(ql.path, ql.data, false);
      for (const mf of modifierFiles) await saveJsonFile(mf.path, mf.data, false);
      for (const pf of progressionFiles) await saveJsonFile(pf.path, pf.data, false);
      unsaved = false; saveStatus = lang === "ru" ? "Сохранено" : "Saved";
      setTimeout(() => saveStatus = "", 3000);
    } catch (e: any) { saveStatus = `Error: ${e?.message || e}`; }
  }

  // QuestLand
  function addQuestlandMessage(qlIdx: number, key: string) {
    const ql = questlandConfigs[qlIdx];
    if (!ql) return;
    if (!ql.data.enterMessages) ql.data.enterMessages = {};
    ql.data.enterMessages[key || "new-zone"] = "";
    markChanged(); questlandConfigs = [...questlandConfigs];
  }
  function removeQuestlandMessage(qlIdx: number, key: string) {
    const ql = questlandConfigs[qlIdx];
    if (!ql) return;
    delete ql.data.enterMessages[key];
    markChanged(); questlandConfigs = [...questlandConfigs];
  }

  // Action string parser: "discover '{message}'; playsound sounds/x 0.5" -> [{type, args}]
  function parseActions(str: string): { type: string; args: string }[] {
    if (!str.trim()) return [];
    return str.split(";").map(s => s.trim()).filter(s => s).map(s => {
      const spaceIdx = s.indexOf(" ");
      if (spaceIdx < 0) return { type: s, args: "" };
      const type = s.slice(0, spaceIdx);
      const args = s.slice(spaceIdx + 1);
      const knownTypes = ["discover", "playsound", "addplayerattribute", "removeplayerattribute", "setplayerattribute", "startquest", "completequest"];
      return { type: knownTypes.includes(type) ? type : "custom", args: knownTypes.includes(type) ? args : s };
    });
  }

  function serializeActions(actions: { type: string; args: string }[]): string {
    return actions.map(a => a.type === "custom" ? a.args : `${a.type} ${a.args}`).join("; ");
  }

  function getActionPlaceholder(type: string): string {
    switch (type) {
      case "discover": return "'{message}' or langkey";
      case "playsound": return "sounds/effect/name 0.5";
      case "addplayerattribute": return "domain:attribute-key";
      case "removeplayerattribute": return "domain:attribute-key";
      case "setplayerattribute": return "domain:key value";
      case "startquest": return "domain:quest-id";
      case "completequest": return "domain:quest-id";
      default: return "raw action string";
    }
  }

  // QuestLand creation
  async function createNewQuestland() {
    const newQl = { allowedQuestPrefixes: [], enterAction: "", exitAction: "", defaultExitMessage: "", enterMessages: {} };
    try {
      const path = await api.createQuestlandFile(modPath, questlandConfigs.length > 0 ? questlandConfigs.length + 1 : 0, newQl);
      questlandConfigs = [...questlandConfigs, { path, data: newQl }];
      selectedQuestland = questlandConfigs.length - 1;
    } catch (e: any) {
      error = e?.message || String(e);
    }
  }

  function deleteQuestland(idx: number) {
    questlandConfigs.splice(idx, 1);
    questlandConfigs = [...questlandConfigs];
    if (selectedQuestland >= questlandConfigs.length) selectedQuestland = Math.max(0, questlandConfigs.length - 1);
    markChanged();
  }

  // Modifiers
  function addModifier() {
    if (modifierFiles.length === 0) modifierFiles.push({ path: "", data: { modifiers: [] } });
    modifierFiles[0].data.modifiers.push({ key: "new-modifier", nameKey: "", weight: 1, multipliers: {} });
    markChanged(); modifierFiles = [...modifierFiles];
  }
  function removeModifier(idx: number) { if (modifierFiles.length === 0) return; modifierFiles[0].data.modifiers.splice(idx, 1); markChanged(); modifierFiles = [...modifierFiles]; }
  function addModMult(mIdx: number) {
    const key = prompt("Multiplier key?");
    if (!key) return;
    modifierFiles[0].data.modifiers[mIdx].multipliers[key] = 1.0;
    markChanged(); modifierFiles = [...modifierFiles];
  }
  function removeModMult(mIdx: number, key: string) {
    delete modifierFiles[0].data.modifiers[mIdx].multipliers[key];
    markChanged(); modifierFiles = [...modifierFiles];
  }
  function addModFlag(mIdx: number) {
    const key = prompt("Flag key?");
    if (!key) return;
    if (!modifierFiles[0].data.modifiers[mIdx].flags) modifierFiles[0].data.modifiers[mIdx].flags = {};
    modifierFiles[0].data.modifiers[mIdx].flags[key] = true;
    markChanged(); modifierFiles = [...modifierFiles];
  }
  function removeModFlag(mIdx: number, key: string) {
    if (modifierFiles[0].data.modifiers[mIdx].flags) delete modifierFiles[0].data.modifiers[mIdx].flags[key];
    markChanged(); modifierFiles = [...modifierFiles];
  }

  // Progression
  function addProgressionDef() {
    if (progressionFiles.length === 0) progressionFiles.push({ path: "", data: { definitions: [] } });
    progressionFiles[0].data.definitions.push({ definitionId: "domain:new", stepSize: 1, maxSteps: 10, formula: "linear", bonusesPerStep: {} });
    markChanged(); progressionFiles = [...progressionFiles];
  }
  function removeProgressionDef(idx: number) { if (progressionFiles.length === 0) return; progressionFiles[0].data.definitions.splice(idx, 1); markChanged(); progressionFiles = [...progressionFiles]; }
  function addBonus(defIdx: number) {
    const key = prompt("Bonus key?");
    if (!key) return;
    progressionFiles[0].data.definitions[defIdx].bonusesPerStep[key] = 1.0;
    markChanged(); progressionFiles = [...progressionFiles];
  }
  function removeBonus(defIdx: number, key: string) {
    delete progressionFiles[0].data.definitions[defIdx].bonusesPerStep[key];
    markChanged(); progressionFiles = [...progressionFiles];
  }

  $effect(() => { if (modPath) load(); });
  $effect(() => onEditorSave(save));
</script>

<div class="h-full flex flex-col">
  <div class="flex items-center gap-3 px-6 py-3 border-b border-zinc-800 bg-zinc-950">
    <h2 class="text-sm font-semibold text-zinc-100">{lang === "ru" ? "Конфиги" : "Configs"}</h2>
    <div class="flex items-center gap-0.5 bg-zinc-900 border border-zinc-800 rounded-md p-0.5 ml-3">
      <button onclick={() => tab = "questland"} class="flex items-center gap-1.5 px-2.5 py-1 rounded text-xs font-medium transition-colors {tab === 'questland' ? 'bg-zinc-700 text-zinc-100' : 'text-zinc-500 hover:text-zinc-300'}"><Map size={12} />QuestLand</button>
      <button onclick={() => tab = "modifiers"} class="flex items-center gap-1.5 px-2.5 py-1 rounded text-xs font-medium transition-colors {tab === 'modifiers' ? 'bg-zinc-700 text-zinc-100' : 'text-zinc-500 hover:text-zinc-300'}"><Sliders size={12} />{lang === "ru" ? "Модификаторы" : "Modifiers"}</button>
      <button onclick={() => tab = "progression"} class="flex items-center gap-1.5 px-2.5 py-1 rounded text-xs font-medium transition-colors {tab === 'progression' ? 'bg-zinc-700 text-zinc-100' : 'text-zinc-500 hover:text-zinc-300'}"><TrendingUp size={12} />{lang === "ru" ? "Прогрессия" : "Progress"}</button>
    </div>
    <div class="ml-auto flex items-center gap-2">
      <button onclick={load} disabled={loading} class="flex items-center gap-1.5 bg-zinc-900 hover:bg-zinc-800 border border-zinc-800 text-zinc-300 px-3 py-1.5 rounded-md text-xs font-medium transition-colors disabled:opacity-50"><RefreshCw size={13} class={loading ? "animate-spin" : ""} /></button>
      {#if unsaved}<button onclick={save} class="flex items-center gap-1.5 bg-blue-500/10 hover:bg-blue-500/20 border border-blue-500/30 text-blue-400 px-3 py-1.5 rounded-md text-xs font-medium transition-colors"><Save size={13} />{lang === "ru" ? "Сохранить" : "Save"}</button>{/if}
    </div>
  </div>
  {#if saveStatus}<div class="px-6 py-1.5 text-xs text-emerald-400 bg-emerald-500/5 border-b border-emerald-500/20">{saveStatus}</div>{/if}
  {#if error}<div class="mx-6 mt-3 flex items-start gap-2 bg-red-500/10 border border-red-500/30 rounded-md p-3 text-sm text-red-400"><AlertCircle size={16} class="shrink-0 mt-0.5" /><span>{error}</span></div>{/if}

  <div class="flex-1 overflow-y-auto p-6">

    <!-- QUESTLAND -->
    {#if tab === "questland"}
      <div class="max-w-3xl space-y-4">
        <div class="flex items-center justify-between">
          <h3 class="text-base font-semibold text-zinc-100 flex items-center gap-2"><Map size={18} class="text-emerald-400" />Quest Lands ({questlandConfigs.length})</h3>
          <button onclick={createNewQuestland} class="flex items-center gap-1 bg-emerald-500/10 hover:bg-emerald-500/20 border border-emerald-500/30 text-emerald-400 px-2.5 py-1 rounded text-xs"><Plus size={12} /> {lang === "ru" ? "Новый регион" : "New Region"}</button>
        </div>

        {#if questlandConfigs.length > 1}
          <div class="flex gap-1 flex-wrap">
            {#each questlandConfigs as ql, idx}
              <button onclick={() => selectedQuestland = idx} class="px-3 py-1.5 rounded-md text-xs font-medium transition-colors {selectedQuestland === idx ? 'bg-emerald-500/10 text-emerald-400 border border-emerald-500/30' : 'bg-zinc-900 text-zinc-400 border border-zinc-800 hover:text-zinc-200'}">
                {ql.path.split(/[\\/]/).pop()?.replace(".json", "") || `Region ${idx + 1}`}
              </button>
            {/each}
          </div>
        {/if}

        {#if questlandConfigs.length > 0}
          {@const ql = questlandConfigs[selectedQuestland]}
          {#if ql}
            <div class="border border-zinc-800 rounded-lg p-4 space-y-4">
              <div class="flex items-center justify-between">
                <span class="text-xs font-mono text-zinc-500">{ql.path.split(/[\\/]/).pop()}</span>
                <button onclick={() => deleteQuestland(selectedQuestland)} class="text-xs text-zinc-600 hover:text-red-400 flex items-center gap-1"><Trash2 size={12} />{lang === "ru" ? "Удалить" : "Delete"}</button>
              </div>

              <div>
                <span class="text-[10px] text-zinc-500 uppercase block mb-1">Allowed Quest Prefixes</span>
                <div class="flex flex-wrap gap-1.5">
                  {#each ql.data.allowedQuestPrefixes || [] as prefix, idx}
                    <div class="flex items-center gap-1 bg-zinc-900 border border-zinc-800 rounded px-2 py-1">
                      <input type="text" value={prefix} onchange={(e) => { ql.data.allowedQuestPrefixes[idx] = (e.target as HTMLInputElement).value; markChanged(); }} class="w-24 text-xs font-mono bg-transparent border-none p-0 focus:ring-0" />
                      <button onclick={() => { ql.data.allowedQuestPrefixes.splice(idx, 1); markChanged(); questlandConfigs = [...questlandConfigs]; }} class="text-zinc-600 hover:text-red-400"><X size={10} /></button>
                    </div>
                  {/each}
                  <button onclick={() => { if (!ql.data.allowedQuestPrefixes) ql.data.allowedQuestPrefixes = []; ql.data.allowedQuestPrefixes.push("prefix"); markChanged(); questlandConfigs = [...questlandConfigs]; }} class="text-[10px] text-emerald-400 border border-dashed border-emerald-500/30 rounded px-2 py-1 hover:bg-emerald-500/10">+ add</button>
                </div>
              </div>

              <div><span class="text-[10px] text-zinc-500 uppercase block mb-1">Enter Actions</span>
                <div class="space-y-1.5 mb-2">
                  {#each parseActions(ql.data.enterAction || "") as action, aIdx}
                    <div class="flex items-center gap-2 bg-zinc-900 border border-zinc-800 rounded px-2.5 py-1.5">
                      <select value={action.type} onchange={(e) => { const acts = parseActions(ql.data.enterAction || ""); acts[aIdx].type = (e.target as HTMLSelectElement).value; ql.data.enterAction = serializeActions(acts); markChanged(); questlandConfigs = [...questlandConfigs]; }} class="text-xs bg-zinc-800 border border-zinc-700 rounded px-1.5 py-0.5 text-zinc-300 w-36">
                        <option value="discover">discover</option><option value="playsound">playsound</option><option value="addplayerattribute">addplayerattribute</option><option value="removeplayerattribute">removeplayerattribute</option><option value="setplayerattribute">setplayerattribute</option><option value="startquest">startquest</option><option value="completequest">completequest</option><option value="custom">custom</option>
                      </select>
                      <input type="text" value={action.args} onchange={(e) => { const acts = parseActions(ql.data.enterAction || ""); acts[aIdx].args = (e.target as HTMLInputElement).value; ql.data.enterAction = serializeActions(acts); markChanged(); questlandConfigs = [...questlandConfigs]; }} class="flex-1 text-xs font-mono" placeholder={getActionPlaceholder(action.type)} />
                      <button onclick={() => { const acts = parseActions(ql.data.enterAction || ""); acts.splice(aIdx, 1); ql.data.enterAction = serializeActions(acts); markChanged(); questlandConfigs = [...questlandConfigs]; }} class="text-zinc-600 hover:text-red-400"><X size={12} /></button>
                    </div>
                  {/each}
                </div>
                <button onclick={() => { ql.data.enterAction = (ql.data.enterAction || "") + (ql.data.enterAction ? "; " : "") + "discover '{message}'"; markChanged(); questlandConfigs = [...questlandConfigs]; }} class="text-[10px] text-emerald-400 border border-dashed border-emerald-500/30 rounded px-2 py-1 hover:bg-emerald-500/10">+ add action</button>
              </div>

              <div><span class="text-[10px] text-zinc-500 uppercase block mb-1">Exit Actions</span>
                <div class="space-y-1.5 mb-2">
                  {#each parseActions(ql.data.exitAction || "") as action, aIdx}
                    <div class="flex items-center gap-2 bg-zinc-900 border border-zinc-800 rounded px-2.5 py-1.5">
                      <select value={action.type} onchange={(e) => { const acts = parseActions(ql.data.exitAction || ""); acts[aIdx].type = (e.target as HTMLSelectElement).value; ql.data.exitAction = serializeActions(acts); markChanged(); questlandConfigs = [...questlandConfigs]; }} class="text-xs bg-zinc-800 border border-zinc-700 rounded px-1.5 py-0.5 text-zinc-300 w-36">
                        <option value="discover">discover</option><option value="playsound">playsound</option><option value="addplayerattribute">addplayerattribute</option><option value="removeplayerattribute">removeplayerattribute</option><option value="setplayerattribute">setplayerattribute</option><option value="startquest">startquest</option><option value="completequest">completequest</option><option value="custom">custom</option>
                      </select>
                      <input type="text" value={action.args} onchange={(e) => { const acts = parseActions(ql.data.exitAction || ""); acts[aIdx].args = (e.target as HTMLInputElement).value; ql.data.exitAction = serializeActions(acts); markChanged(); questlandConfigs = [...questlandConfigs]; }} class="flex-1 text-xs font-mono" placeholder={getActionPlaceholder(action.type)} />
                      <button onclick={() => { const acts = parseActions(ql.data.exitAction || ""); acts.splice(aIdx, 1); ql.data.exitAction = serializeActions(acts); markChanged(); questlandConfigs = [...questlandConfigs]; }} class="text-zinc-600 hover:text-red-400"><X size={12} /></button>
                    </div>
                  {/each}
                </div>
                <button onclick={() => { ql.data.exitAction = (ql.data.exitAction || "") + (ql.data.exitAction ? "; " : "") + "discover '{message}'"; markChanged(); questlandConfigs = [...questlandConfigs]; }} class="text-[10px] text-emerald-400 border border-dashed border-emerald-500/30 rounded px-2 py-1 hover:bg-emerald-500/10">+ add action</button>
              </div>

              <div><span class="text-[10px] text-zinc-500 uppercase block mb-1">Default Exit Message</span><input type="text" value={ql.data.defaultExitMessage || ""} onchange={(e) => { ql.data.defaultExitMessage = (e.target as HTMLInputElement).value; markChanged(); }} class="w-full text-xs" placeholder="lang:key or text" /></div>

              <div>
                <div class="flex items-center justify-between mb-1.5">
                  <span class="text-[10px] text-zinc-500 uppercase">Enter Messages</span>
                  <button onclick={() => addQuestlandMessage(selectedQuestland, "")} class="text-[10px] text-emerald-400 hover:text-emerald-300">+ add zone</button>
                </div>
                <div class="space-y-1.5">
                  {#each Object.entries(ql.data.enterMessages || {}) as [zone, msg]}
                    <div class="flex items-center gap-2">
                      <input type="text" value={zone} onchange={(e) => { const newKey = (e.target as HTMLInputElement).value; const val = ql.data.enterMessages[zone]; delete ql.data.enterMessages[zone]; ql.data.enterMessages[newKey] = val; markChanged(); questlandConfigs = [...questlandConfigs]; }} class="w-32 text-xs font-mono" placeholder="zone-id" />
                      <span class="text-zinc-600 text-[10px]">=</span>
                      <input type="text" value={msg} onchange={(e) => { ql.data.enterMessages[zone] = (e.target as HTMLInputElement).value; markChanged(); }} class="flex-1 text-xs" placeholder="Enter message key" />
                      <button onclick={() => removeQuestlandMessage(selectedQuestland, zone)} class="text-zinc-600 hover:text-red-400"><X size={12} /></button>
                    </div>
                  {/each}
                </div>
              </div>
            </div>
          {/if}
        {:else}
          <p class="text-sm text-zinc-500">{lang === "ru" ? "Нет конфигов QuestLand. Создайте первый регион." : "No QuestLand configs. Create your first region."}</p>
        {/if}
      </div>

    <!-- MODIFIERS -->
    {:else if tab === "modifiers"}
      {#if modifierFiles.length > 0}
        <div class="max-w-4xl space-y-3">
          <div class="flex items-center justify-between">
            <h3 class="text-base font-semibold text-zinc-100 flex items-center gap-2"><Sliders size={18} class="text-purple-400" />{lang === "ru" ? "Модификаторы" : "Modifiers"}</h3>
            <button onclick={addModifier} class="flex items-center gap-1 bg-emerald-500/10 hover:bg-emerald-500/20 border border-emerald-500/30 text-emerald-400 px-2.5 py-1 rounded text-xs"><Plus size={12} /> {lang === "ru" ? "Добавить" : "Add"}</button>
          </div>
          {#each modifierFiles[0].data.modifiers || [] as mod, idx}
            <div class="border border-zinc-800 rounded-lg p-4 space-y-3">
              <div class="flex items-center justify-between">
                <span class="font-mono text-sm text-purple-400 font-semibold">{mod.key}</span>
                <button onclick={() => removeModifier(idx)} class="text-zinc-500 hover:text-red-400"><Trash2 size={13} /></button>
              </div>
              <div class="grid grid-cols-2 lg:grid-cols-4 gap-3">
                <div><span class="text-[10px] text-zinc-500 uppercase block mb-0.5">Key</span><input type="text" value={mod.key} onchange={(e) => { mod.key = (e.target as HTMLInputElement).value; markChanged(); }} class="w-full text-xs font-mono" /></div>
                <div class="flex flex-col gap-0.5"><span class="text-[10px] text-zinc-500 uppercase font-semibold">Name Key</span><LangKeySelect value={mod.nameKey || ""} {lang} {localizationData} onchange={(v) => { mod.nameKey = v; markChanged(); }} oncreatekey={(k) => { api.addLocalizationKey(modPath, k, "").then(() => load()); }} /></div>
                <div><span class="text-[10px] text-zinc-500 uppercase block mb-0.5">Weight</span><input type="number" value={mod.weight || 1} onchange={(e) => { mod.weight = parseInt((e.target as HTMLInputElement).value) || 1; markChanged(); }} class="w-full text-xs" /></div>
              </div>
              <div>
                <div class="flex items-center justify-between mb-1"><span class="text-[10px] text-zinc-500 uppercase">Multipliers</span><button onclick={() => addModMult(idx)} class="text-[10px] text-emerald-400 hover:text-emerald-300">+ add</button></div>
                <div class="flex flex-wrap gap-1.5">
                  {#each Object.entries(mod.multipliers || {}) as [key, val]}
                    <div class="flex items-center gap-1 bg-zinc-900 border border-zinc-800 rounded px-2 py-1">
                      <span class="text-[10px] text-zinc-400">{key}:</span>
                      <input type="number" step="0.1" value={val as number} onchange={(e) => { mod.multipliers[key] = parseFloat((e.target as HTMLInputElement).value) || 0; markChanged(); modifierFiles = [...modifierFiles]; }} class="w-12 text-xs text-center bg-transparent border-none p-0" />
                      <button onclick={() => removeModMult(idx, key)} class="text-zinc-600 hover:text-red-400"><X size={10} /></button>
                    </div>
                  {/each}
                </div>
              </div>
              <div>
                <div class="flex items-center justify-between mb-1"><span class="text-[10px] text-zinc-500 uppercase">Flags</span><button onclick={() => addModFlag(idx)} class="text-[10px] text-emerald-400 hover:text-emerald-300">+ add</button></div>
                <div class="flex flex-wrap gap-1.5">
                  {#each Object.entries(mod.flags || {}) as [key, val]}
                    <div class="flex items-center gap-1 bg-zinc-900 border border-zinc-800 rounded px-2 py-1">
                      <span class="text-[10px] text-zinc-400">{key}:</span>
                      <BoolToggle value={val as boolean} onchange={(v) => { mod.flags[key] = v; markChanged(); modifierFiles = [...modifierFiles]; }} />
                      <button onclick={() => removeModFlag(idx, key)} class="text-zinc-600 hover:text-red-400"><X size={10} /></button>
                    </div>
                  {/each}
                </div>
              </div>
            </div>
          {/each}
        </div>
      {:else}
        <div class="text-sm text-zinc-500 italic">{lang === "ru" ? "Файлы модификаторов не найдены" : "No modifier files found"}</div>
      {/if}

    <!-- PROGRESSION -->
    {:else if tab === "progression"}
      {#if progressionFiles.length > 0}
        <div class="max-w-4xl space-y-3">
          <div class="flex items-center justify-between">
            <h3 class="text-base font-semibold text-zinc-100 flex items-center gap-2"><TrendingUp size={18} class="text-emerald-400" />{lang === "ru" ? "Определения прогрессии" : "Progression Definitions"}</h3>
            <button onclick={addProgressionDef} class="flex items-center gap-1 bg-emerald-500/10 hover:bg-emerald-500/20 border border-emerald-500/30 text-emerald-400 px-2.5 py-1 rounded text-xs"><Plus size={12} /> {lang === "ru" ? "Добавить" : "Add"}</button>
          </div>
          {#each progressionFiles[0].data.definitions || [] as def, idx}
            <div class="border border-zinc-800 rounded-lg p-4 space-y-3">
              <div class="flex items-center justify-between">
                <span class="font-mono text-sm text-emerald-400 font-semibold">{def.definitionId}</span>
                <button onclick={() => removeProgressionDef(idx)} class="text-zinc-500 hover:text-red-400"><Trash2 size={13} /></button>
              </div>
              <div class="grid grid-cols-2 lg:grid-cols-4 gap-3">
                <div><span class="text-[10px] text-zinc-500 uppercase block mb-0.5">Definition ID</span><input type="text" value={def.definitionId} onchange={(e) => { def.definitionId = (e.target as HTMLInputElement).value; markChanged(); }} class="w-full text-xs font-mono" /></div>
                <div><span class="text-[10px] text-zinc-500 uppercase block mb-0.5">Step Size</span><input type="number" value={def.stepSize || 1} onchange={(e) => { def.stepSize = parseInt((e.target as HTMLInputElement).value) || 1; markChanged(); }} class="w-full text-xs" /></div>
                <div><span class="text-[10px] text-zinc-500 uppercase block mb-0.5">Max Steps</span><input type="number" value={def.maxSteps || 1} onchange={(e) => { def.maxSteps = parseInt((e.target as HTMLInputElement).value) || 1; markChanged(); }} class="w-full text-xs" /></div>
                <div><span class="text-[10px] text-zinc-500 uppercase block mb-0.5">Formula</span><select value={def.formula || "linear"} onchange={(e) => { def.formula = (e.target as HTMLSelectElement).value; markChanged(); }} class="w-full text-xs bg-zinc-900 border border-zinc-800 rounded px-2 py-1 text-zinc-300"><option value="linear">linear</option><option value="exponential">exponential</option></select></div>
              </div>
              <div>
                <div class="flex items-center justify-between mb-1"><span class="text-[10px] text-zinc-500 uppercase">Bonuses Per Step</span><button onclick={() => addBonus(idx)} class="text-[10px] text-emerald-400 hover:text-emerald-300">+ add</button></div>
                <div class="flex flex-wrap gap-1.5">
                  {#each Object.entries(def.bonusesPerStep || {}) as [key, val]}
                    <div class="flex items-center gap-1 bg-zinc-900 border border-zinc-800 rounded px-2 py-1">
                      <span class="text-[10px] text-zinc-400">{key}:</span>
                      <input type="number" step="0.1" value={val as number} onchange={(e) => { def.bonusesPerStep[key] = parseFloat((e.target as HTMLInputElement).value) || 0; markChanged(); progressionFiles = [...progressionFiles]; }} class="w-12 text-xs text-center bg-transparent border-none p-0" />
                      <button onclick={() => removeBonus(idx, key)} class="text-zinc-600 hover:text-red-400"><X size={10} /></button>
                    </div>
                  {/each}
                </div>
              </div>
            </div>
          {/each}
        </div>
      {:else}
        <div class="text-sm text-zinc-500 italic">{lang === "ru" ? "Файлы прогрессии не найдены" : "No progression files found"}</div>
      {/if}

    {:else}
      <div class="text-sm text-zinc-500 italic">{lang === "ru" ? "Конфиг не найден" : "Config not found"}</div>
    {/if}
  </div>
</div>
