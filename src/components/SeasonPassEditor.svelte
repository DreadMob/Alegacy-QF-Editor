<script lang="ts">
  import { RefreshCw, Save, Plus, X, AlertCircle, Trash2, Gift, Trophy, Calendar, ChevronDown, ChevronRight, Sparkles, Crown } from "@lucide/svelte";
  import { saveJsonFile, api } from "../lib/fileService";
  import { recordChange, seedSnapshot, markSaved, snapshotFor, onEditorHistory } from "../lib/dirtyStore";
  import { t, type Lang } from "../lib/i18n";
  import { onEditorSave } from "../lib/useSaveShortcut";
  import LangKeySelect from "./LangKeySelect.svelte";
  import ItemPicker from "./ItemPicker.svelte";
  import AutocompleteInput from "./AutocompleteInput.svelte";

  interface Props { modPath: string; lang: Lang; }
  let { modPath, lang }: Props = $props();

  let seasonFiles = $state<{ path: string; data: any }[]>([]);
  let selectedFile = $state(0);
  let selectedSeason = $state(0);
  let expandedSeason = $state<Set<number>>(new Set([0]));
  let expandedTier = $state<Set<string>>(new Set());
  let loading = $state(false);
  let error = $state("");
  let unsaved = $state(false);
  let saveStatus = $state("");
  let localizationData = $state<Record<string, Record<string, string>>>({});
  let titleIds = $state<string[]>([]);
  let questIds = $state<string[]>([]);
  let bossEntityCodes = $state<string[]>([]);
  let itemCodes = $state<string[]>([]);

  const REWARD_TYPES = ["item", "title", "currency", "custom"];
  const CURRENCY_KEYS = ["gold", "reputation", "tokens", "shards", "essence", "custom"];
  const CHALLENGE_EVENTS = ["questComplete", "bossKill", "trialKill", "itemCollect", "blockBreak", "playerDeath", "custom"];

  let currentFile = $derived(seasonFiles[selectedFile]);
  let currentSeasons = $derived(currentFile?.data?.seasons || []);
  let currentSeason = $derived(currentSeasons[selectedSeason] || null);

  function toggleSeason(idx: number) {
    if (expandedSeason.has(idx)) expandedSeason.delete(idx);
    else expandedSeason.add(idx);
    expandedSeason = new Set(expandedSeason);
  }

  function toggleTier(key: string) {
    if (expandedTier.has(key)) expandedTier.delete(key);
    else expandedTier.add(key);
    expandedTier = new Set(expandedTier);
  }

  const scopeKey = () => `${modPath}::seasonpass`;
  const snapshot = () => ({ seasonFiles });

  function markChanged() {
    unsaved = true;
    seasonFiles = [...seasonFiles];
    recordChange(scopeKey(), "config", "seasonpass", snapshot());
  }

  async function load() {
    if (!modPath) return;
    loading = true; error = "";
    try {
      const [seasons, loc, titles, quests, bosses, items] = await Promise.all([
        api.loadSeasonPass(modPath),
        api.loadLocalization(modPath).catch(() => []),
        api.loadTitles(modPath).catch(() => []),
        api.loadQuests(modPath).catch(() => []),
        api.loadBosses(modPath).catch(() => []),
        api.loadItems(modPath).catch(() => []),
      ]);
      titleIds = titles.map((t: any) => t.data?.titleKey || t.data?.id).filter((id: any): id is string => typeof id === "string" && id.length > 0).sort();
      questIds = quests.map((q: any) => q.data?.id).filter((id: any): id is string => typeof id === "string" && id.length > 0).sort();
      bossEntityCodes = [...new Set(bosses.map((b: any) => b.data?.entityCode).filter((c: any): c is string => typeof c === "string" && c.length > 0))].sort();
      itemCodes = [...new Set(items.map((i: any) => i.item?.itemCode).filter((c: any): c is string => typeof c === "string" && c.length > 0))].sort();
      seasonFiles = seasons.map((r: any) => ({ path: r.path, data: r.data }));
      if (seasonFiles.length > 0 && selectedFile >= seasonFiles.length) selectedFile = 0;
      if (seasonFiles.length === 0) error = t("seasonpass.noSeasonpassFilesFoundConfig", lang);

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

  function applySnapshot(d: any) { seasonFiles = d.seasonFiles; unsaved = true; }

  async function save() {
    saveStatus = "...";
    try {
      for (const f of seasonFiles) await saveJsonFile(f.path, f.data, false);
      markSaved(scopeKey(), snapshot());
      unsaved = false; saveStatus = t("common.saved", lang);
      setTimeout(() => saveStatus = "", 3000);
    } catch (e: any) { saveStatus = `Error: ${e?.message || e}`; }
  }

  async function createSeasonPassFile() {
    if (!modPath) return;
    try {
      const defaultData = { seasons: [] };
      const newPath = await api.createSeasonPassFile(modPath, defaultData);
      seasonFiles = [...seasonFiles, { path: newPath, data: defaultData }];
      selectedFile = seasonFiles.length - 1;
      unsaved = false;
    } catch (e: any) { error = e?.message || e; }
  }

  function resolveLangKey(key: string): string {
    if (!key) return "";
    for (const locale of ["en", "ru"]) {
      const map = localizationData[locale];
      if (map && map[key]) return map[key].replace(/<[^>]+>/g, "").trim();
    }
    return "";
  }

  // ── Season helpers ──────────────────────────────────────────────────────
  function addSeason() {
    if (!currentFile) return;
    if (!currentFile.data.seasons) currentFile.data.seasons = [];
    currentFile.data.seasons.push({
      SeasonId: `season-${Date.now() % 100000}`,
      NameLangKey: "",
      DescriptionLangKey: "",
      StartDate: "",
      EndDate: "",
      CardColorHex: "#8B5CF6",
      CardAccentHex: "#F59E0B",
      IconAsset: "",
      Tiers: [],
      DailyChallenges: [],
      WeeklyChallenges: [],
    });
    selectedSeason = currentFile.data.seasons.length - 1;
    expandedSeason = new Set([...expandedSeason, selectedSeason]);
    markChanged();
  }

  function removeSeason(idx: number) {
    if (!currentFile?.data?.seasons) return;
    currentFile.data.seasons.splice(idx, 1);
    if (selectedSeason >= currentFile.data.seasons.length) selectedSeason = Math.max(0, currentFile.data.seasons.length - 1);
    markChanged();
  }

  function updateSeasonField(field: string, value: any) {
    if (!currentSeason) return;
    currentSeason[field] = value;
    markChanged();
  }

  // ── Tier helpers ────────────────────────────────────────────────────────
  function addTier() {
    if (!currentSeason) return;
    if (!currentSeason.Tiers) currentSeason.Tiers = [];
    const nextLevel = currentSeason.Tiers.length > 0 ? Math.max(...currentSeason.Tiers.map((t: any) => t.Level || 0)) + 1 : 1;
    currentSeason.Tiers.push({
      Level: nextLevel,
      XpRequired: nextLevel * 500,
      FreeReward: null,
      PremiumReward: null,
    });
    markChanged();
  }

  function removeTier(idx: number) {
    if (!currentSeason?.Tiers) return;
    currentSeason.Tiers.splice(idx, 1);
    markChanged();
  }

  function updateTierField(idx: number, field: string, value: any) {
    if (!currentSeason?.Tiers?.[idx]) return;
    currentSeason.Tiers[idx][field] = value;
    markChanged();
  }

  // ── Reward helpers ──────────────────────────────────────────────────────
  function setReward(tierIdx: number, slot: "FreeReward" | "PremiumReward") {
    if (!currentSeason?.Tiers?.[tierIdx]) return;
    if (!currentSeason.Tiers[tierIdx][slot]) {
      currentSeason.Tiers[tierIdx][slot] = { Type: "item", ItemCode: "", Amount: 1 };
      markChanged();
    }
  }

  function clearReward(tierIdx: number, slot: "FreeReward" | "PremiumReward") {
    if (!currentSeason?.Tiers?.[tierIdx]) return;
    currentSeason.Tiers[tierIdx][slot] = null;
    markChanged();
  }

  function updateRewardField(tierIdx: number, slot: "FreeReward" | "PremiumReward", field: string, value: any) {
    if (!currentSeason?.Tiers?.[tierIdx]?.[slot]) return;
    currentSeason.Tiers[tierIdx][slot][field] = value;
    markChanged();
  }

  // ── Challenge helpers ───────────────────────────────────────────────────
  function addChallenge(type: "DailyChallenges" | "WeeklyChallenges") {
    if (!currentSeason) return;
    if (!currentSeason[type]) currentSeason[type] = [];
    currentSeason[type].push({
      Id: `challenge-${Date.now() % 100000}`,
      DescriptionLangKey: "",
      EventType: "questComplete",
      TargetCode: "",
      TargetQuantity: 1,
    });
    markChanged();
  }

  function removeChallenge(type: "DailyChallenges" | "WeeklyChallenges", idx: number) {
    if (!currentSeason?.[type]) return;
    currentSeason[type].splice(idx, 1);
    markChanged();
  }

  function updateChallenge(type: "DailyChallenges" | "WeeklyChallenges", idx: number, field: string, value: any) {
    if (!currentSeason?.[type]?.[idx]) return;
    currentSeason[type][idx][field] = value;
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
    <h2 class="text-sm font-semibold text-zinc-100 flex items-center gap-2"><Crown size={16} class="text-amber-400" />{t("seasonpass.seasonPass", lang)}</h2>
    {#if seasonFiles.length > 1}
      <div class="flex gap-1 ml-3">
        {#each seasonFiles as f, i}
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
      <!-- Sidebar: season list -->
      <div class="w-56 border-r border-zinc-800 bg-zinc-950 flex flex-col overflow-y-auto p-2 space-y-0.5">
        {#each currentSeasons as season, idx}
          <button onclick={() => { selectedSeason = idx; if (!expandedSeason.has(idx)) { expandedSeason = new Set([...expandedSeason, idx]); } }} class="w-full text-left px-3 py-2 rounded-md text-xs transition-colors {selectedSeason === idx ? 'bg-amber-500/10 text-amber-400 border border-amber-500/30' : 'text-zinc-400 hover:bg-zinc-900 hover:text-zinc-200 border border-transparent'}">
            <div class="flex items-center gap-1.5">
              <Crown size={12} class="shrink-0 text-amber-500" />
              <span class="font-mono truncate flex-1">{season.SeasonId}</span>
            </div>
            {#if resolveLangKey(season.NameLangKey)}
              <div class="text-[10px] text-zinc-500 truncate mt-0.5 ml-4">{resolveLangKey(season.NameLangKey)}</div>
            {/if}
          </button>
        {/each}
        <button onclick={addSeason} class="mt-2 flex items-center justify-center gap-1.5 py-2 rounded-md text-xs text-emerald-400 hover:bg-emerald-500/10 border border-dashed border-emerald-500/30 transition-colors">
          <Plus size={12} /> {t("seasonpass.addSeason", lang)}
        </button>
      </div>

      <!-- Main content -->
      <div class="flex-1 overflow-y-auto p-6">
        {#if currentSeason}
          <div class="max-w-4xl space-y-6">
            <!-- Season header -->
            <div class="flex items-center gap-3">
              <div class="w-10 h-10 rounded-lg flex items-center justify-center" style="background: {currentSeason.CardColorHex || '#8B5CF6'}40; border: 1px solid {currentSeason.CardColorHex || '#8B5CF6'}80">
                <Crown size={18} style="color: {currentSeason.CardColorHex || '#8B5CF6'}" />
              </div>
              <div class="flex-1">
                <div class="text-sm font-semibold text-zinc-100">{currentSeason.SeasonId}</div>
                <div class="text-xs text-zinc-500">{resolveLangKey(currentSeason.NameLangKey) || (t("seasonpass.untitled", lang))}</div>
              </div>
              <button onclick={() => removeSeason(selectedSeason)} class="flex items-center gap-1 bg-red-500/10 hover:bg-red-500/20 border border-red-500/30 text-red-400 px-2.5 py-1.5 rounded-md text-xs font-medium transition-colors">
                <Trash2 size={12} /> {t("miscconfigs.delete", lang)}
              </button>
            </div>

            <!-- Season properties -->
            <div class="bg-zinc-900/50 border border-zinc-800 rounded-lg p-4 space-y-4">
              <h3 class="text-xs font-semibold text-zinc-400 uppercase tracking-wider">{t("seasonpass.general", lang)}</h3>
              <div class="grid grid-cols-2 gap-3">
                <div class="flex flex-col gap-0.5">
                  <span class="text-[10px] text-zinc-500 uppercase font-semibold">Season ID</span>
                  <input type="text" value={currentSeason.SeasonId || ""} oninput={(e) => updateSeasonField("SeasonId", (e.target as HTMLInputElement).value)} class="text-xs font-mono bg-zinc-950 border border-zinc-800 rounded px-2 py-1.5 text-zinc-200" />
                </div>
                <div class="flex flex-col gap-0.5">
                  <span class="text-[10px] text-zinc-500 uppercase font-semibold">{t("seasonpass.iconAsset", lang)}</span>
                  <input type="text" value={currentSeason.IconAsset || ""} oninput={(e) => updateSeasonField("IconAsset", (e.target as HTMLInputElement).value)} class="text-xs font-mono bg-zinc-950 border border-zinc-800 rounded px-2 py-1.5 text-zinc-200" placeholder="domain:path" />
                </div>
                <div class="flex flex-col gap-0.5">
                  <span class="text-[10px] text-zinc-500 uppercase font-semibold">{t("seasonpass.nameLangKey", lang)}</span>
                  <LangKeySelect value={currentSeason.NameLangKey || ""} {lang} {localizationData} onchange={(v: string) => updateSeasonField("NameLangKey", v)} />
                </div>
                <div class="flex flex-col gap-0.5">
                  <span class="text-[10px] text-zinc-500 uppercase font-semibold">{t("seasonpass.descriptionLangKey", lang)}</span>
                  <LangKeySelect value={currentSeason.DescriptionLangKey || ""} {lang} {localizationData} onchange={(v: string) => updateSeasonField("DescriptionLangKey", v)} />
                </div>
                <div class="flex flex-col gap-0.5">
                  <span class="text-[10px] text-zinc-500 uppercase font-semibold">{t("seasonpass.startDate", lang)}</span>
                  <input type="date" value={currentSeason.StartDate || ""} oninput={(e) => updateSeasonField("StartDate", (e.target as HTMLInputElement).value)} class="text-xs bg-zinc-950 border border-zinc-800 rounded px-2 py-1.5 text-zinc-200" />
                </div>
                <div class="flex flex-col gap-0.5">
                  <span class="text-[10px] text-zinc-500 uppercase font-semibold">{t("seasonpass.endDate", lang)}</span>
                  <input type="date" value={currentSeason.EndDate || ""} oninput={(e) => updateSeasonField("EndDate", (e.target as HTMLInputElement).value)} class="text-xs bg-zinc-950 border border-zinc-800 rounded px-2 py-1.5 text-zinc-200" />
                </div>
                <div class="flex flex-col gap-0.5">
                  <span class="text-[10px] text-zinc-500 uppercase font-semibold">{t("seasonpass.cardColor", lang)}</span>
                  <div class="flex gap-2">
                    <input type="color" value={currentSeason.CardColorHex || "#8B5CF6"} oninput={(e) => updateSeasonField("CardColorHex", (e.target as HTMLInputElement).value)} class="w-10 h-8 rounded border border-zinc-800 bg-zinc-950 cursor-pointer" />
                    <input type="text" value={currentSeason.CardColorHex || ""} oninput={(e) => updateSeasonField("CardColorHex", (e.target as HTMLInputElement).value)} class="flex-1 text-xs font-mono bg-zinc-950 border border-zinc-800 rounded px-2 py-1.5 text-zinc-200" />
                  </div>
                </div>
                <div class="flex flex-col gap-0.5">
                  <span class="text-[10px] text-zinc-500 uppercase font-semibold">{t("seasonpass.cardAccent", lang)}</span>
                  <div class="flex gap-2">
                    <input type="color" value={currentSeason.CardAccentHex || "#F59E0B"} oninput={(e) => updateSeasonField("CardAccentHex", (e.target as HTMLInputElement).value)} class="w-10 h-8 rounded border border-zinc-800 bg-zinc-950 cursor-pointer" />
                    <input type="text" value={currentSeason.CardAccentHex || ""} oninput={(e) => updateSeasonField("CardAccentHex", (e.target as HTMLInputElement).value)} class="flex-1 text-xs font-mono bg-zinc-950 border border-zinc-800 rounded px-2 py-1.5 text-zinc-200" />
                  </div>
                </div>
              </div>
              <!-- Card Preview -->
              <div class="mt-3 flex justify-center">
                <div class="relative w-48 h-28 rounded-lg overflow-hidden flex flex-col" style="background: linear-gradient(135deg, {currentSeason.CardColorHex || '#8B5CF6'}dd, {currentSeason.CardColorHex || '#8B5CF6'}88); border: 1px solid {currentSeason.CardAccentHex || '#F59E0B'}66;">
                  <div class="absolute top-0 left-0 right-0 h-1" style="background: {currentSeason.CardAccentHex || '#F59E0B'};"></div>
                  <div class="flex-1 flex flex-col items-center justify-center px-3">
                    <div class="w-8 h-8 rounded-full flex items-center justify-center mb-1" style="background: {currentSeason.CardAccentHex || '#F59E0B'}22; border: 1px solid {currentSeason.CardAccentHex || '#F59E0B'}55;">
                      <Crown size={14} style="color: {currentSeason.CardAccentHex || '#F59E0B'};" />
                    </div>
                    <div class="text-[10px] font-bold text-white text-center truncate w-full">{currentSeason.SeasonId || 'season-id'}</div>
                    <div class="text-[8px] text-white/70 mt-0.5">{currentSeason.Tiers?.length || 0} tiers</div>
                  </div>
                  <div class="px-2 py-1 flex justify-between items-center" style="background: rgba(0,0,0,0.3);">
                    <span class="text-[8px] text-white/80">{currentSeason.StartDate || '—'}</span>
                    <span class="text-[8px] text-white/80">{currentSeason.EndDate || '—'}</span>
                  </div>
                </div>
              </div>
            </div>
            <div class="bg-zinc-900/50 border border-zinc-800 rounded-lg p-4 space-y-3">
              <div class="flex items-center gap-2">
                <Trophy size={14} class="text-amber-400" />
                <h3 class="text-xs font-semibold text-zinc-400 uppercase tracking-wider">{t("seasonpass.tiers", lang)}</h3>
                <span class="text-xs text-zinc-600 ml-auto">{currentSeason.Tiers?.length || 0}</span>
                <button onclick={addTier} class="flex items-center gap-1 bg-emerald-500/10 hover:bg-emerald-500/20 border border-emerald-500/30 text-emerald-400 px-2 py-1 rounded text-[10px] font-medium transition-colors">
                  <Plus size={10} /> {t("common.add", lang)}
                </button>
              </div>
              <div class="space-y-2">
                {#each currentSeason.Tiers || [] as tier, tIdx}
                  {@const tierKey = `${selectedSeason}-${tIdx}`}
                  <div class="bg-zinc-950/50 border border-zinc-800 rounded-lg overflow-hidden">
                    <div class="flex items-center gap-3 px-3 py-2 cursor-pointer hover:bg-zinc-900/50" onclick={() => toggleTier(tierKey)} role="button" tabindex="0" onkeydown={(e) => e.key === "Enter" && toggleTier(tierKey)}>
                      {#if expandedTier.has(tierKey)}<ChevronDown size={14} class="text-zinc-500" />{:else}<ChevronRight size={14} class="text-zinc-500" />{/if}
                      <span class="text-xs font-bold text-amber-400">Lv.{tier.Level}</span>
                      <span class="text-[10px] text-zinc-500">{tier.XpRequired} XP</span>
                      <span class="text-[10px] text-zinc-600 ml-auto">{tier.FreeReward ? "🎁" : "—"} / {tier.PremiumReward ? "👑" : "—"}</span>
                      <button onclick={(e) => { e.stopPropagation(); removeTier(tIdx); }} class="text-red-400/50 hover:text-red-400 transition-colors p-0.5"><Trash2 size={11} /></button>
                    </div>
                    {#if expandedTier.has(tierKey)}
                      <div class="px-3 pb-3 pt-1 space-y-3 border-t border-zinc-800">
                        <div class="grid grid-cols-2 gap-3">
                          <div class="flex flex-col gap-0.5">
                            <span class="text-[10px] text-zinc-500 uppercase font-semibold">Level</span>
                            <input type="number" value={tier.Level} onchange={(e) => updateTierField(tIdx, "Level", parseInt((e.target as HTMLInputElement).value) || 0)} class="text-xs bg-zinc-950 border border-zinc-800 rounded px-2 py-1.5 text-zinc-200" />
                          </div>
                          <div class="flex flex-col gap-0.5">
                            <span class="text-[10px] text-zinc-500 uppercase font-semibold">XP Required</span>
                            <input type="number" value={tier.XpRequired} onchange={(e) => updateTierField(tIdx, "XpRequired", parseInt((e.target as HTMLInputElement).value) || 0)} class="text-xs bg-zinc-950 border border-zinc-800 rounded px-2 py-1.5 text-zinc-200" />
                          </div>
                        </div>
                        <!-- Free Reward -->
                        <div class="bg-zinc-900/50 border border-zinc-800 rounded p-2.5 space-y-2">
                          <div class="flex items-center gap-2">
                            <Gift size={12} class="text-amber-400" />
                            <span class="text-[10px] font-semibold text-zinc-400 uppercase">Free Reward</span>
                            {#if tier.FreeReward}
                              <button onclick={() => clearReward(tIdx, "FreeReward")} class="ml-auto text-[10px] text-red-400/50 hover:text-red-400">clear</button>
                            {:else}
                              <button onclick={() => setReward(tIdx, "FreeReward")} class="ml-auto text-[10px] text-emerald-400/70 hover:text-emerald-400">+ add</button>
                            {/if}
                          </div>
                          {#if tier.FreeReward}
                            <div class="grid grid-cols-2 gap-2">
                              <select value={tier.FreeReward.Type || "item"} onchange={(e) => updateRewardField(tIdx, "FreeReward", "Type", (e.target as HTMLSelectElement).value)} class="text-xs bg-zinc-950 border border-zinc-800 rounded px-2 py-1 text-zinc-200">
                                {#each REWARD_TYPES as rt}<option value={rt}>{rt}</option>{/each}
                              </select>
                              <ItemPicker value={tier.FreeReward.ItemCode || ""} {modPath} {lang} placeholder="item code" onchange={(v) => updateRewardField(tIdx, "FreeReward", "ItemCode", v)} className="text-xs font-mono bg-zinc-950 border border-zinc-800 rounded px-2 py-1 text-zinc-200" />
                              <input type="number" value={tier.FreeReward.Amount || 1} onchange={(e) => updateRewardField(tIdx, "FreeReward", "Amount", parseInt((e.target as HTMLInputElement).value) || 1)} class="text-xs bg-zinc-950 border border-zinc-800 rounded px-2 py-1 text-zinc-200" placeholder="amount" />
                              <AutocompleteInput value={tier.FreeReward.TitleId || ""} suggestions={titleIds} placeholder="title id" className="text-xs font-mono bg-zinc-950 border border-zinc-800 rounded px-2 py-1 text-zinc-200" onchange={(v) => updateRewardField(tIdx, "FreeReward", "TitleId", v)} />
                              <select value={tier.FreeReward.CurrencyKey || ""} onchange={(e) => updateRewardField(tIdx, "FreeReward", "CurrencyKey", (e.target as HTMLSelectElement).value)} class="text-xs bg-zinc-950 border border-zinc-800 rounded px-2 py-1 text-zinc-200">
                                <option value="">—</option>
                                {#each CURRENCY_KEYS as ck}<option value={ck}>{ck}</option>{/each}
                              </select>
                              <input type="number" value={tier.FreeReward.CurrencyAmount || 0} onchange={(e) => updateRewardField(tIdx, "FreeReward", "CurrencyAmount", parseInt((e.target as HTMLInputElement).value) || 0)} class="text-xs bg-zinc-950 border border-zinc-800 rounded px-2 py-1 text-zinc-200" placeholder="currency amt" />
                            </div>
                          {/if}
                        </div>
                        <!-- Premium Reward -->
                        <div class="bg-zinc-900/50 border border-amber-500/20 rounded p-2.5 space-y-2">
                          <div class="flex items-center gap-2">
                            <Crown size={12} class="text-amber-400" />
                            <span class="text-[10px] font-semibold text-amber-400/80 uppercase">Premium Reward</span>
                            {#if tier.PremiumReward}
                              <button onclick={() => clearReward(tIdx, "PremiumReward")} class="ml-auto text-[10px] text-red-400/50 hover:text-red-400">clear</button>
                            {:else}
                              <button onclick={() => setReward(tIdx, "PremiumReward")} class="ml-auto text-[10px] text-emerald-400/70 hover:text-emerald-400">+ add</button>
                            {/if}
                          </div>
                          {#if tier.PremiumReward}
                            <div class="grid grid-cols-2 gap-2">
                              <select value={tier.PremiumReward.Type || "item"} onchange={(e) => updateRewardField(tIdx, "PremiumReward", "Type", (e.target as HTMLSelectElement).value)} class="text-xs bg-zinc-950 border border-zinc-800 rounded px-2 py-1 text-zinc-200">
                                {#each REWARD_TYPES as rt}<option value={rt}>{rt}</option>{/each}
                              </select>
                              <ItemPicker value={tier.PremiumReward.ItemCode || ""} {modPath} {lang} placeholder="item code" onchange={(v) => updateRewardField(tIdx, "PremiumReward", "ItemCode", v)} className="text-xs font-mono bg-zinc-950 border border-zinc-800 rounded px-2 py-1 text-zinc-200" />
                              <input type="number" value={tier.PremiumReward.Amount || 1} onchange={(e) => updateRewardField(tIdx, "PremiumReward", "Amount", parseInt((e.target as HTMLInputElement).value) || 1)} class="text-xs bg-zinc-950 border border-zinc-800 rounded px-2 py-1 text-zinc-200" placeholder="amount" />
                              <AutocompleteInput value={tier.PremiumReward.TitleId || ""} suggestions={titleIds} placeholder="title id" className="text-xs font-mono bg-zinc-950 border border-zinc-800 rounded px-2 py-1 text-zinc-200" onchange={(v) => updateRewardField(tIdx, "PremiumReward", "TitleId", v)} />
                              <select value={tier.PremiumReward.CurrencyKey || ""} onchange={(e) => updateRewardField(tIdx, "PremiumReward", "CurrencyKey", (e.target as HTMLSelectElement).value)} class="text-xs bg-zinc-950 border border-zinc-800 rounded px-2 py-1 text-zinc-200">
                                <option value="">—</option>
                                {#each CURRENCY_KEYS as ck}<option value={ck}>{ck}</option>{/each}
                              </select>
                              <input type="number" value={tier.PremiumReward.CurrencyAmount || 0} onchange={(e) => updateRewardField(tIdx, "PremiumReward", "CurrencyAmount", parseInt((e.target as HTMLInputElement).value) || 0)} class="text-xs bg-zinc-950 border border-zinc-800 rounded px-2 py-1 text-zinc-200" placeholder="currency amt" />
                            </div>
                          {/if}
                        </div>
                      </div>
                    {/if}
                  </div>
                {/each}
                {#if !currentSeason.Tiers || currentSeason.Tiers.length === 0}
                  <div class="text-xs text-zinc-600 italic text-center py-2">{t("seasonpass.noTiers", lang)}</div>
                {/if}
              </div>
            </div>

            <!-- Daily Challenges -->
            <div class="bg-zinc-900/50 border border-zinc-800 rounded-lg p-4 space-y-3">
              <div class="flex items-center gap-2">
                <Calendar size={14} class="text-amber-400" />
                <h3 class="text-xs font-semibold text-zinc-400 uppercase tracking-wider">{t("seasonpass.dailyChallenges", lang)}</h3>
                <button onclick={() => addChallenge("DailyChallenges")} class="ml-auto flex items-center gap-1 bg-emerald-500/10 hover:bg-emerald-500/20 border border-emerald-500/30 text-emerald-400 px-2 py-1 rounded text-[10px] font-medium transition-colors">
                  <Plus size={10} /> {t("common.add", lang)}
                </button>
              </div>
              <div class="space-y-2">
                {#each currentSeason.DailyChallenges || [] as ch, cIdx}
                  <div class="bg-zinc-950/50 border border-zinc-800 rounded p-2.5 space-y-2">
                    <div class="flex items-center gap-2">
                      <span class="text-[10px] font-mono text-zinc-500">{ch.Id}</span>
                      <button onclick={() => removeChallenge("DailyChallenges", cIdx)} class="ml-auto text-red-400/50 hover:text-red-400 p-0.5"><Trash2 size={11} /></button>
                    </div>
                    <div class="grid grid-cols-2 gap-2">
                      <input type="text" value={ch.Id || ""} oninput={(e) => updateChallenge("DailyChallenges", cIdx, "Id", (e.target as HTMLInputElement).value)} class="text-xs font-mono bg-zinc-950 border border-zinc-800 rounded px-2 py-1 text-zinc-200" placeholder="challenge id" />
                      <select value={ch.EventType || "questComplete"} onchange={(e) => updateChallenge("DailyChallenges", cIdx, "EventType", (e.target as HTMLSelectElement).value)} class="text-xs bg-zinc-950 border border-zinc-800 rounded px-2 py-1 text-zinc-200">
                        {#each CHALLENGE_EVENTS as ev}<option value={ev}>{ev}</option>{/each}
                      </select>
                      <AutocompleteInput value={ch.TargetCode || ""} suggestions={ch.EventType === "bossKill" ? bossEntityCodes : ch.EventType === "itemCollect" ? itemCodes : questIds} placeholder="target code" className="text-xs font-mono bg-zinc-950 border border-zinc-800 rounded px-2 py-1 text-zinc-200" onchange={(v) => updateChallenge("DailyChallenges", cIdx, "TargetCode", v)} />
                      <input type="number" value={ch.TargetQuantity || 1} onchange={(e) => updateChallenge("DailyChallenges", cIdx, "TargetQuantity", parseInt((e.target as HTMLInputElement).value) || 1)} class="text-xs bg-zinc-950 border border-zinc-800 rounded px-2 py-1 text-zinc-200" placeholder="quantity" />
                    </div>
                    <LangKeySelect value={ch.DescriptionLangKey || ""} {lang} {localizationData} onchange={(v: string) => updateChallenge("DailyChallenges", cIdx, "DescriptionLangKey", v)} />
                  </div>
                {/each}
                {#if !currentSeason.DailyChallenges || currentSeason.DailyChallenges.length === 0}
                  <div class="text-xs text-zinc-600 italic text-center py-2">{t("seasonpass.noChallenges", lang)}</div>
                {/if}
              </div>
            </div>

            <!-- Weekly Challenges -->
            <div class="bg-zinc-900/50 border border-zinc-800 rounded-lg p-4 space-y-3">
              <div class="flex items-center gap-2">
                <Calendar size={14} class="text-purple-400" />
                <h3 class="text-xs font-semibold text-zinc-400 uppercase tracking-wider">{t("seasonpass.weeklyChallenges", lang)}</h3>
                <button onclick={() => addChallenge("WeeklyChallenges")} class="ml-auto flex items-center gap-1 bg-emerald-500/10 hover:bg-emerald-500/20 border border-emerald-500/30 text-emerald-400 px-2 py-1 rounded text-[10px] font-medium transition-colors">
                  <Plus size={10} /> {t("common.add", lang)}
                </button>
              </div>
              <div class="space-y-2">
                {#each currentSeason.WeeklyChallenges || [] as ch, cIdx}
                  <div class="bg-zinc-950/50 border border-zinc-800 rounded p-2.5 space-y-2">
                    <div class="flex items-center gap-2">
                      <span class="text-[10px] font-mono text-zinc-500">{ch.Id}</span>
                      <button onclick={() => removeChallenge("WeeklyChallenges", cIdx)} class="ml-auto text-red-400/50 hover:text-red-400 p-0.5"><Trash2 size={11} /></button>
                    </div>
                    <div class="grid grid-cols-2 gap-2">
                      <input type="text" value={ch.Id || ""} oninput={(e) => updateChallenge("WeeklyChallenges", cIdx, "Id", (e.target as HTMLInputElement).value)} class="text-xs font-mono bg-zinc-950 border border-zinc-800 rounded px-2 py-1 text-zinc-200" placeholder="challenge id" />
                      <select value={ch.EventType || "questComplete"} onchange={(e) => updateChallenge("WeeklyChallenges", cIdx, "EventType", (e.target as HTMLSelectElement).value)} class="text-xs bg-zinc-950 border border-zinc-800 rounded px-2 py-1 text-zinc-200">
                        {#each CHALLENGE_EVENTS as ev}<option value={ev}>{ev}</option>{/each}
                      </select>
                      <AutocompleteInput value={ch.TargetCode || ""} suggestions={ch.EventType === "bossKill" ? bossEntityCodes : ch.EventType === "itemCollect" ? itemCodes : questIds} placeholder="target code" className="text-xs font-mono bg-zinc-950 border border-zinc-800 rounded px-2 py-1 text-zinc-200" onchange={(v) => updateChallenge("WeeklyChallenges", cIdx, "TargetCode", v)} />
                      <input type="number" value={ch.TargetQuantity || 1} onchange={(e) => updateChallenge("WeeklyChallenges", cIdx, "TargetQuantity", parseInt((e.target as HTMLInputElement).value) || 1)} class="text-xs bg-zinc-950 border border-zinc-800 rounded px-2 py-1 text-zinc-200" placeholder="quantity" />
                    </div>
                    <LangKeySelect value={ch.DescriptionLangKey || ""} {lang} {localizationData} onchange={(v: string) => updateChallenge("WeeklyChallenges", cIdx, "DescriptionLangKey", v)} />
                  </div>
                {/each}
                {#if !currentSeason.WeeklyChallenges || currentSeason.WeeklyChallenges.length === 0}
                  <div class="text-xs text-zinc-600 italic text-center py-2">{t("seasonpass.noChallenges", lang)}</div>
                {/if}
              </div>
            </div>

            <div class="text-[10px] text-zinc-600 font-mono border-t border-zinc-800 pt-3 mt-6">{currentFile.path}</div>
          </div>
        {:else}
          <div class="flex-1 flex items-center justify-center text-sm text-zinc-500 italic">{t("seasonpass.selectASeasonOrCreate", lang)}</div>
        {/if}
      </div>
    </div>
  {:else}
    <div class="flex-1 flex flex-col items-center justify-center gap-4 text-sm text-zinc-500">
      <Crown size={32} class="text-zinc-700" />
      <div class="text-center">
        <div class="text-zinc-400 font-medium mb-1">{t("seasonpass.noSeasonPassFilesFound", lang)}</div>
        <div class="text-xs text-zinc-600">{t("seasonpass.createConfigSeasonpassJsonTo", lang)}</div>
      </div>
      <button onclick={createSeasonPassFile} class="flex items-center gap-1.5 bg-emerald-500/10 hover:bg-emerald-500/20 border border-emerald-500/30 text-emerald-400 px-3 py-2 rounded-md text-xs font-medium transition-colors">
        <Plus size={14} /> {t("seasonpass.createSeasonpassJson", lang)}
      </button>
    </div>
  {/if}
</div>
