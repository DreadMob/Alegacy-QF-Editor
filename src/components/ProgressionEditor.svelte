<script lang="ts">
  import { RefreshCw, Save, Plus, X, AlertCircle, Trash2, TrendingUp } from "@lucide/svelte";
  import { saveJsonFile, api } from "../lib/fileService";
  import { recordChange, seedSnapshot, markSaved, snapshotFor, onEditorHistory } from "../lib/dirtyStore";
  import { t, type Lang } from "../lib/i18n";
  import LangKeySelect from "./LangKeySelect.svelte";
  import BoolToggle from "./BoolToggle.svelte";
  import TitlePreview from "./TitlePreview.svelte";
  import ProgressionPreview from "./ProgressionPreview.svelte";
  import AutocompleteInput from "./AutocompleteInput.svelte";
  import { loadPackIds } from "../lib/packIds";

  interface Props { modPath: string; lang: Lang; }
  interface TitleData {
    titleKey?: string; category?: string; icon?: string;
    sortOrder?: number; unlockSource?: string; colorHex?: string;
  }
  let { modPath, lang }: Props = $props();

  let tab = $state<"ranks" | "progression" | "modifiers" | "titles" | "challenges">("ranks");
  let loading = $state(false);
  let error = $state("");
  let unsaved = $state(false);
  let saveStatus = $state("");
  let localizationData = $state<Record<string, Record<string, string>>>({});
  let reputationIds = $state<string[]>([]);
  $effect(() => { const p = modPath; loadPackIds(p).then((r) => { if (p === modPath) reputationIds = r.reputation; }); });

  let ranks = $state<{ path: string; data: any }[]>([]);
  let progressions = $state<{ path: string; data: any }[]>([]);
  let modifiers = $state<{ path: string; data: any }[]>([]);
  let titles = $state<{ path: string; data: Record<string, TitleData> }[]>([]);
  let titleEntries = $derived(Object.entries(titles[0]?.data ?? {}) as [string, TitleData][]);
  let challenges = $state<{ path: string; data: any }[]>([]);

  async function load() {
    if (!modPath) return;
    loading = true; error = "";
    try {
      const [r, p, m, t, c, loc] = await Promise.all([
        api.loadRanks(modPath),
        api.loadProgression(modPath),
        api.loadModifiers(modPath),
        api.loadTitles(modPath),
        api.loadChallenges(modPath),
        api.loadLocalization(modPath),
      ]);
      ranks = r.map((x: any) => ({ path: x.path, data: x.data }));
      progressions = p.map((x: any) => ({ path: x.path, data: x.data }));
      modifiers = m.map((x: any) => ({ path: x.path, data: x.data }));
      titles = t.map((x: any) => ({ path: x.path, data: x.data }));
      challenges = c.map((x: any) => ({ path: x.path, data: x.data }));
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

  const scopeKey = () => `${modPath}::progression`;
  const snapshot = () => ({ ranks, progressions, modifiers, titles, challenges });
  function markChanged() { unsaved = true; recordChange(scopeKey(), "config", "progression", snapshot()); }
  function applySnapshot(d: any) { ranks = d.ranks; progressions = d.progressions; modifiers = d.modifiers; titles = d.titles; challenges = d.challenges; unsaved = true; }

  function resolveLangKey(key: string): string {
    if (!key) return "";
    const bareKey = key.includes(":") ? key.substring(key.indexOf(":") + 1) : key;
    const locale = lang;
    const locMap = localizationData[locale];
    if (locMap) {
      if (locMap[key]) return locMap[key];
      if (locMap[bareKey]) return locMap[bareKey];
    }
    for (const loc of Object.values(localizationData)) {
      if (loc[key]) return loc[key];
      if (loc[bareKey]) return loc[bareKey];
    }
    return "";
  }

  async function save() {
    saveStatus = "...";
    try {
      for (const f of ranks) await saveJsonFile(f.path, f.data, false);
      for (const f of progressions) await saveJsonFile(f.path, f.data, false);
      for (const f of modifiers) await saveJsonFile(f.path, f.data, false);
      for (const f of titles) await saveJsonFile(f.path, f.data, false);
      for (const f of challenges) await saveJsonFile(f.path, f.data, false);
      markSaved(scopeKey(), snapshot());
      unsaved = false; saveStatus = t("common.saved", lang);
      setTimeout(() => saveStatus = "", 3000);
    } catch (e: any) { saveStatus = `Error: ${e?.message || e}`; }
  }

  function currentFiles() {
    switch (tab) {
      case "ranks": return ranks;
      case "progression": return progressions;
      case "modifiers": return modifiers;
      case "titles": return titles;
      case "challenges": return challenges;
    }
  }

  function addRank() {
    if (ranks.length === 0) ranks.push({ path: "", data: { reputationKey: "", ranks: [] } });
    ranks[0].data.ranks.push({ nameKey: "", requiredReputation: 0 });
    markChanged(); ranks = [...ranks];
  }
  function removeRank(idx: number) { ranks[0].data.ranks.splice(idx, 1); markChanged(); ranks = [...ranks]; }

  function addProgressionDef() {
    if (progressions.length === 0) progressions.push({ path: "", data: { definitions: [] } });
    progressions[0].data.definitions.push({ definitionId: "domain:new", stepSize: 1, maxSteps: 10, formula: "linear", bonusesPerStep: {} });
    markChanged(); progressions = [...progressions];
  }
  function removeProgressionDef(idx: number) { progressions[0].data.definitions.splice(idx, 1); markChanged(); progressions = [...progressions]; }
  function addBonus(defIdx: number) {
    const key = prompt("Bonus key?");
    if (!key) return;
    progressions[0].data.definitions[defIdx].bonusesPerStep[key] = 1.0;
    markChanged(); progressions = [...progressions];
  }
  function removeBonus(defIdx: number, key: string) {
    delete progressions[0].data.definitions[defIdx].bonusesPerStep[key];
    markChanged(); progressions = [...progressions];
  }

  function addModifier() {
    if (modifiers.length === 0) modifiers.push({ path: "", data: { modifiers: [] } });
    modifiers[0].data.modifiers.push({ key: "new-modifier", nameKey: "", weight: 1, multipliers: {} });
    markChanged(); modifiers = [...modifiers];
  }
  function removeModifier(idx: number) { modifiers[0].data.modifiers.splice(idx, 1); markChanged(); modifiers = [...modifiers]; }
  function addModMult(mIdx: number) {
    const key = prompt("Multiplier key?");
    if (!key) return;
    modifiers[0].data.modifiers[mIdx].multipliers[key] = 1.0;
    markChanged(); modifiers = [...modifiers];
  }
  function removeModMult(mIdx: number, key: string) {
    delete modifiers[0].data.modifiers[mIdx].multipliers[key];
    markChanged(); modifiers = [...modifiers];
  }
  function addModFlag(mIdx: number) {
    const key = prompt("Flag key?");
    if (!key) return;
    if (!modifiers[0].data.modifiers[mIdx].flags) modifiers[0].data.modifiers[mIdx].flags = {};
    modifiers[0].data.modifiers[mIdx].flags[key] = true;
    markChanged(); modifiers = [...modifiers];
  }
  function removeModFlag(mIdx: number, key: string) {
    if (modifiers[0].data.modifiers[mIdx].flags) delete modifiers[0].data.modifiers[mIdx].flags[key];
    markChanged(); modifiers = [...modifiers];
  }

  function addTitle() {
    if (titles.length === 0) titles.push({ path: "", data: {} });
    const id = prompt("Title ID (domain:key)?");
    if (!id) return;
    titles[0].data[id] = { titleKey: id, category: "general", icon: "⭐", sortOrder: 1, unlockSource: "quest", colorHex: "#ffffff" };
    markChanged(); titles = [...titles];
  }
  function removeTitle(key: string) { delete titles[0].data[key]; markChanged(); titles = [...titles]; }

  function addChallenge() {
    if (challenges.length === 0) challenges.push({ path: "", data: { challenges: [] } });
    challenges[0].data.challenges.push({ key: "new-challenge", nameKey: "", descriptionKey: "", rewardShards: 0 });
    markChanged(); challenges = [...challenges];
  }
  function removeChallenge(idx: number) { challenges[0].data.challenges.splice(idx, 1); markChanged(); challenges = [...challenges]; }

  $effect(() => { if (modPath) load(); });
  $effect(() => onEditorHistory((entry, dir) => {
    const data = snapshotFor(entry, dir, scopeKey());
    if (data == null) return;
    applySnapshot(data);
  }));
</script>

<div class="h-full flex flex-col">
  <div class="flex items-center gap-3 px-6 py-3 border-b border-zinc-800 bg-zinc-950">
    <h2 class="text-sm font-semibold text-zinc-100 flex items-center gap-2"><TrendingUp size={16} class="text-emerald-400" />{t("progression.progression", lang)}</h2>
    <div class="flex items-center gap-0.5 bg-zinc-900 border border-zinc-800 rounded-md p-0.5 ml-3">
      <button onclick={() => tab = "ranks"} class="px-2.5 py-1 rounded text-xs font-medium transition-colors {tab === 'ranks' ? 'bg-zinc-700 text-zinc-100' : 'text-zinc-500 hover:text-zinc-300'}">{t("progression.ranks", lang)}</button>
      <button onclick={() => tab = "progression"} class="px-2.5 py-1 rounded text-xs font-medium transition-colors {tab === 'progression' ? 'bg-zinc-700 text-zinc-100' : 'text-zinc-500 hover:text-zinc-300'}">{t("achievementcardpreview.progress", lang)}</button>
      <button onclick={() => tab = "modifiers"} class="px-2.5 py-1 rounded text-xs font-medium transition-colors {tab === 'modifiers' ? 'bg-zinc-700 text-zinc-100' : 'text-zinc-500 hover:text-zinc-300'}">{t("progression.modifiers", lang)}</button>
      <button onclick={() => tab = "titles"} class="px-2.5 py-1 rounded text-xs font-medium transition-colors {tab === 'titles' ? 'bg-zinc-700 text-zinc-100' : 'text-zinc-500 hover:text-zinc-300'}">{t("achievements.titles", lang)}</button>
      <button onclick={() => tab = "challenges"} class="px-2.5 py-1 rounded text-xs font-medium transition-colors {tab === 'challenges' ? 'bg-zinc-700 text-zinc-100' : 'text-zinc-500 hover:text-zinc-300'}">{t("progression.challenges", lang)}</button>
    </div>
    <div class="flex items-center gap-2 ml-auto">
      <button onclick={load} disabled={loading} class="flex items-center gap-1.5 bg-zinc-900 hover:bg-zinc-800 border border-zinc-800 text-zinc-300 px-3 py-1.5 rounded-md text-xs font-medium transition-colors disabled:opacity-50"><RefreshCw size={13} class={loading ? "animate-spin" : ""} /></button>
      {#if unsaved}<button onclick={save} class="flex items-center gap-1.5 bg-amber-500/10 hover:bg-amber-500/20 border border-amber-500/30 text-amber-400 px-3 py-1.5 rounded-md text-xs font-medium transition-colors"><Save size={13} />{t("common.save", lang)}</button>{/if}
    </div>
  </div>
  {#if saveStatus}<div class="px-6 py-1.5 text-xs text-emerald-400 bg-emerald-500/5 border-b border-emerald-500/20">{saveStatus}</div>{/if}
  {#if error}<div class="mx-6 mt-3 flex items-start gap-2 bg-red-500/10 border border-red-500/30 rounded-md p-3 text-sm text-red-400"><AlertCircle size={16} class="shrink-0 mt-0.5" /><span>{error}</span></div>{/if}

  <div class="flex-1 overflow-y-auto p-6">
    {#if tab === "ranks"}
      {#if ranks.length > 0}
        <div class="max-w-3xl space-y-3">
          <div class="flex items-center justify-between"><h3 class="text-base font-semibold text-zinc-100">{t("progression.ranks", lang)}</h3><button onclick={addRank} class="flex items-center gap-1 bg-emerald-500/10 hover:bg-emerald-500/20 border border-emerald-500/30 text-emerald-400 px-2.5 py-1 rounded text-xs"><Plus size={12} /> {t("common.add", lang)}</button></div>
          <div><span class="text-[10px] text-zinc-500 uppercase block mb-1">Reputation Key</span><AutocompleteInput value={ranks[0].data.reputationKey || ""} suggestions={reputationIds} placeholder="npc / faction id" className="w-full text-xs font-mono" onchange={(v) => { ranks[0].data.reputationKey = v; markChanged(); }} /></div>
          {#each ranks[0].data.ranks || [] as rank, idx}
            <div class="flex items-center gap-2 bg-zinc-900 border border-zinc-800 rounded-md px-3 py-2">
              <div class="flex-1"><LangKeySelect value={rank.nameKey || ""} {lang} {localizationData} onchange={(v) => { rank.nameKey = v; markChanged(); }} oncreatekey={(k) => { api.addLocalizationKey(modPath, k, "").then(() => load()); }} /></div>
              <input type="number" value={rank.requiredReputation || 0} onchange={(e) => { rank.requiredReputation = parseInt((e.target as HTMLInputElement).value) || 0; markChanged(); }} class="w-24 text-xs" placeholder="required rep" />
              <button onclick={() => removeRank(idx)} class="text-zinc-600 hover:text-red-400"><X size={12} /></button>
            </div>
          {/each}
        </div>
      {:else}
        <div class="text-sm text-zinc-500 italic">{t("npc.noRankFilesFound", lang)}</div>
      {/if}

    {:else if tab === "progression"}
      {#if progressions.length > 0}
        <div class="max-w-4xl space-y-3">
          <div class="flex items-center justify-between"><h3 class="text-base font-semibold text-zinc-100">{t("progression.progressionDefinitions", lang)}</h3><button onclick={addProgressionDef} class="flex items-center gap-1 bg-emerald-500/10 hover:bg-emerald-500/20 border border-emerald-500/30 text-emerald-400 px-2.5 py-1 rounded text-xs"><Plus size={12} /> {t("common.add", lang)}</button></div>
          {#each progressions[0].data.definitions || [] as def, idx}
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
              <!-- Progression Preview -->
              <ProgressionPreview definitionId={def.definitionId} stepSize={def.stepSize || 1} maxSteps={def.maxSteps || 1} formula={def.formula || "linear"} bonusesPerStep={def.bonusesPerStep || {}} currentStep={Math.min(3, def.maxSteps || 1)} {lang} />
              <div>
                <div class="flex items-center justify-between mb-1"><span class="text-[10px] text-zinc-500 uppercase">Bonuses Per Step</span><button onclick={() => addBonus(idx)} class="text-[10px] text-emerald-400 hover:text-emerald-300">+ add</button></div>
                <div class="flex flex-wrap gap-1.5">
                  {#each Object.entries(def.bonusesPerStep || {}) as [key, val]}
                    <div class="flex items-center gap-1 bg-zinc-900 border border-zinc-800 rounded px-2 py-1">
                      <span class="text-[10px] text-zinc-400">{key}:</span>
                      <input type="number" step="0.1" value={val as number} onchange={(e) => { def.bonusesPerStep[key] = parseFloat((e.target as HTMLInputElement).value) || 0; markChanged(); progressions = [...progressions]; }} class="w-12 text-xs text-center bg-transparent border-none p-0" />
                      <button onclick={() => removeBonus(idx, key)} class="text-zinc-600 hover:text-red-400"><X size={10} /></button>
                    </div>
                  {/each}
                </div>
              </div>
            </div>
          {/each}
        </div>
      {:else}
        <div class="text-sm text-zinc-500 italic">{t("miscconfigs.noProgressionFilesFound", lang)}</div>
      {/if}

    {:else if tab === "modifiers"}
      {#if modifiers.length > 0}
        <div class="max-w-4xl space-y-3">
          <div class="flex items-center justify-between"><h3 class="text-base font-semibold text-zinc-100">{t("progression.modifiers", lang)}</h3><button onclick={addModifier} class="flex items-center gap-1 bg-emerald-500/10 hover:bg-emerald-500/20 border border-emerald-500/30 text-emerald-400 px-2.5 py-1 rounded text-xs"><Plus size={12} /> {t("common.add", lang)}</button></div>
          {#each modifiers[0].data.modifiers || [] as mod, idx}
            <div class="border border-zinc-800 rounded-lg p-4 space-y-3">
              <div class="flex items-center justify-between">
                <span class="font-mono text-sm text-purple-400 font-semibold">{mod.key}</span>
                <button onclick={() => removeModifier(idx)} class="text-zinc-500 hover:text-red-400"><Trash2 size={13} /></button>
              </div>
              <div class="grid grid-cols-2 lg:grid-cols-4 gap-3">
                <div><span class="text-[10px] text-zinc-500 uppercase block mb-0.5">Key</span><input type="text" value={mod.key} onchange={(e) => { mod.key = (e.target as HTMLInputElement).value; markChanged(); }} class="w-full text-xs font-mono" /></div>
                <div class="flex flex-col gap-0.5"><span class="text-[10px] text-zinc-500 uppercase font-semibold">Name Key</span><span class="text-[9px] text-zinc-600 mb-0.5">{t("progression.localizationKeyForName", lang)}</span><LangKeySelect value={mod.nameKey || ""} {lang} {localizationData} onchange={(v) => { mod.nameKey = v; markChanged(); }} oncreatekey={(k) => { api.addLocalizationKey(modPath, k, "").then(() => load()); }} /></div>
                <div><span class="text-[10px] text-zinc-500 uppercase block mb-0.5">Weight</span><input type="number" value={mod.weight || 1} onchange={(e) => { mod.weight = parseInt((e.target as HTMLInputElement).value) || 1; markChanged(); }} class="w-full text-xs" /></div>
              </div>
              <div>
                <div class="flex items-center justify-between mb-1"><span class="text-[10px] text-zinc-500 uppercase">Multipliers</span><button onclick={() => addModMult(idx)} class="text-[10px] text-emerald-400 hover:text-emerald-300">+ add</button></div>
                <div class="flex flex-wrap gap-1.5">
                  {#each Object.entries(mod.multipliers || {}) as [key, val]}
                    <div class="flex items-center gap-1 bg-zinc-900 border border-zinc-800 rounded px-2 py-1">
                      <span class="text-[10px] text-zinc-400">{key}:</span>
                      <input type="number" step="0.1" value={val as number} onchange={(e) => { mod.multipliers[key] = parseFloat((e.target as HTMLInputElement).value) || 0; markChanged(); modifiers = [...modifiers]; }} class="w-12 text-xs text-center bg-transparent border-none p-0" />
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
                      <BoolToggle value={val as boolean} onchange={(v) => { mod.flags[key] = v; markChanged(); modifiers = [...modifiers]; }} />
                      <button onclick={() => removeModFlag(idx, key)} class="text-zinc-600 hover:text-red-400"><X size={10} /></button>
                    </div>
                  {/each}
                </div>
              </div>
            </div>
          {/each}
        </div>
      {:else}
        <div class="text-sm text-zinc-500 italic">{t("modifiers.noModifierFilesFound", lang)}</div>
      {/if}

    {:else if tab === "titles"}
      {#if titles.length > 0}
        <div class="max-w-3xl space-y-3">
          <div class="flex items-center justify-between"><h3 class="text-base font-semibold text-zinc-100">{t("achievements.titles", lang)}</h3><button onclick={addTitle} class="flex items-center gap-1 bg-emerald-500/10 hover:bg-emerald-500/20 border border-emerald-500/30 text-emerald-400 px-2.5 py-1 rounded text-xs"><Plus size={12} /> {t("common.add", lang)}</button></div>
          {#each titleEntries as [key, title]}
            <div class="border border-zinc-800 rounded-lg p-4 space-y-3">
              <div class="flex items-center justify-between">
                <span class="font-mono text-sm text-amber-400 font-semibold">{key}</span>
                <button onclick={() => removeTitle(key)} class="text-zinc-500 hover:text-red-400"><Trash2 size={13} /></button>
              </div>
              <div class="grid grid-cols-2 lg:grid-cols-4 gap-3">
                <div class="flex flex-col gap-0.5"><span class="text-[10px] text-zinc-500 uppercase font-semibold">Title Key</span><span class="text-[9px] text-zinc-600 mb-0.5">{t("progression.localizationKeyForTitle", lang)}</span><LangKeySelect value={title.titleKey || ""} {lang} {localizationData} onchange={(v) => { title.titleKey = v; markChanged(); }} oncreatekey={(k) => { api.addLocalizationKey(modPath, k, "").then(() => load()); }} /></div>
                <div><span class="text-[10px] text-zinc-500 uppercase block mb-0.5">Category</span><select value={title.category || ""} onchange={(e) => { title.category = (e.target as HTMLSelectElement).value || undefined; markChanged(); }} class="w-full text-xs bg-zinc-900 border border-zinc-800 rounded px-2 py-1 text-zinc-300"><option value="">—</option><option value="general">general</option><option value="achievement">achievement</option><option value="event">event</option><option value="shop">shop</option><option value="seasonal">seasonal</option><option value="pvp">pvp</option><option value="trial">trial</option><option value="boss">boss</option></select></div>
                <div><span class="text-[10px] text-zinc-500 uppercase block mb-0.5">Icon</span><input type="text" value={title.icon || ""} onchange={(e) => { title.icon = (e.target as HTMLInputElement).value; markChanged(); }} class="w-full text-xs" /></div>
                <div><span class="text-[10px] text-zinc-500 uppercase block mb-0.5">Sort Order</span><input type="number" value={title.sortOrder || 0} onchange={(e) => { title.sortOrder = parseInt((e.target as HTMLInputElement).value) || 0; markChanged(); }} class="w-full text-xs" /></div>
                <div><span class="text-[10px] text-zinc-500 uppercase block mb-0.5">Unlock Source</span><select value={title.unlockSource || ""} onchange={(e) => { title.unlockSource = (e.target as HTMLSelectElement).value || undefined; markChanged(); }} class="w-full text-xs bg-zinc-900 border border-zinc-800 rounded px-2 py-1 text-zinc-300"><option value="">—</option><option value="quest">quest</option><option value="achievement">achievement</option><option value="event">event</option><option value="shop">shop</option><option value="seasonal">seasonal</option><option value="pvp">pvp</option><option value="trial">trial</option><option value="boss">boss</option><option value="progression">progression</option></select></div>
                <div><span class="text-[10px] text-zinc-500 uppercase block mb-0.5">Color Hex</span><input type="text" value={title.colorHex || ""} onchange={(e) => { title.colorHex = (e.target as HTMLInputElement).value; markChanged(); }} class="w-full text-xs font-mono" /></div>
              </div>
              <!-- Title Preview -->
              <div class="bg-zinc-950 border border-zinc-800 rounded-lg p-2">
                <div class="text-[10px] text-zinc-500 uppercase font-semibold mb-1">{t("progression.preview", lang)}</div>
                <TitlePreview icon={title.icon || ""} colorHex={title.colorHex || ""} titleKey={title.titleKey || ""} resolvedName={resolveLangKey(title.titleKey ?? "")} category={title.category || ""} />
              </div>
            </div>
          {/each}
        </div>
      {:else}
        <div class="text-sm text-zinc-500 italic">{t("achievements.noTitleFilesFound", lang)}</div>
      {/if}

    {:else if tab === "challenges"}
      {#if challenges.length > 0}
        <div class="max-w-3xl space-y-3">
          <div class="flex items-center justify-between"><h3 class="text-base font-semibold text-zinc-100">{t("progression.challenges", lang)}</h3><button onclick={addChallenge} class="flex items-center gap-1 bg-emerald-500/10 hover:bg-emerald-500/20 border border-emerald-500/30 text-emerald-400 px-2.5 py-1 rounded text-xs"><Plus size={12} /> {t("common.add", lang)}</button></div>
          {#each challenges[0].data.challenges || [] as ch, idx}
            <div class="border border-zinc-800 rounded-lg p-4 space-y-2">
              <div class="flex items-center justify-between">
                <span class="font-mono text-sm text-amber-400 font-semibold">{ch.key}</span>
                <button onclick={() => removeChallenge(idx)} class="text-zinc-500 hover:text-red-400"><Trash2 size={13} /></button>
              </div>
              <div class="grid grid-cols-2 lg:grid-cols-4 gap-3">
                <div><span class="text-[10px] text-zinc-500 uppercase block mb-0.5">Key</span><input type="text" value={ch.key} onchange={(e) => { ch.key = (e.target as HTMLInputElement).value; markChanged(); }} class="w-full text-xs font-mono" /></div>
                <div class="flex flex-col gap-0.5"><span class="text-[10px] text-zinc-500 uppercase font-semibold">Name Key</span><span class="text-[9px] text-zinc-600 mb-0.5">{t("progression.localizationKeyForName", lang)}</span><LangKeySelect value={ch.nameKey || ""} {lang} {localizationData} onchange={(v) => { ch.nameKey = v; markChanged(); }} oncreatekey={(k) => { api.addLocalizationKey(modPath, k, "").then(() => load()); }} /></div>
                <div class="flex flex-col gap-0.5"><span class="text-[10px] text-zinc-500 uppercase font-semibold">Desc Key</span><span class="text-[9px] text-zinc-600 mb-0.5">{t("common.localizationKeyForDescription", lang)}</span><LangKeySelect value={ch.descriptionKey || ""} {lang} {localizationData} onchange={(v) => { ch.descriptionKey = v; markChanged(); }} oncreatekey={(k) => { api.addLocalizationKey(modPath, k, "").then(() => load()); }} /></div>
                <div><span class="text-[10px] text-zinc-500 uppercase block mb-0.5">Reward Shards</span><input type="number" value={ch.rewardShards || 0} onchange={(e) => { ch.rewardShards = parseInt((e.target as HTMLInputElement).value) || 0; markChanged(); }} class="w-full text-xs" /></div>
              </div>
            </div>
          {/each}
        </div>
      {:else}
        <div class="text-sm text-zinc-500 italic">{t("progression.noChallengeFilesFound", lang)}</div>
      {/if}
    {/if}
  </div>
</div>
