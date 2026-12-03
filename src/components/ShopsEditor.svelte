<script lang="ts">
  import { untrack } from "svelte";
  import { RefreshCw, Save, Plus, X, AlertCircle, Trash2, Store, ChevronDown, ChevronRight, Package, Boxes, Shuffle, Ticket, HelpCircle, Gift } from "@lucide/svelte";
  import { saveJsonFile, api } from "../lib/fileService";
  import { recordChange, seedSnapshot, markSaved, snapshotFor, onEditorHistory } from "../lib/dirtyStore";
  import { t, type Lang } from "../lib/i18n";
  import { resolveDisplayName } from "../lib/displayNames";
  import { onEditorSave } from "../lib/useSaveShortcut";
  import { retainDrafts } from "../lib/editorDrafts";
  import LangKeySelect from "./LangKeySelect.svelte";
  import ItemPicker from "./ItemPicker.svelte";
  import BoolToggle from "./BoolToggle.svelte";
  import AutocompleteInput from "./AutocompleteInput.svelte";
  import { loadPackIds } from "../lib/packIds";

  interface Props { modPath: string; lang: Lang; forceTab?: "shops" | "private" | "reroll" | "promo" | "quiz"; }
  let { modPath, lang, forceTab }: Props = $props();

  let shopFiles = $state<{ path: string; data: any }[]>([]);
  let privateFiles = $state<{ path: string; data: any }[]>([]);
  let localizationData = $state<Record<string, Record<string, string>>>({});
  let questIds = $state<string[]>([]);
  let reputationKeys = $state<string[]>([]);
  let quizIds = $state<string[]>([]);
  $effect(() => { const p = modPath; loadPackIds(p).then((r) => { if (p === modPath) quizIds = r.quizzes; }); });
  let loading = $state(false);
  let error = $state("");
  let unsaved = $state(false);
  let writing = false;
  let saveStatus = $state("");
  let tab = $state<"shops" | "private" | "reroll" | "promo" | "quiz">(untrack(() => forceTab ?? "shops"));
  let selectedShop = $state(0);
  let expandedShops = $state<Set<number>>(new Set([0]));
  let expandedItems = $state<Set<string>>(new Set());
  let selectedPromo = $state<number>(-1);

  let rerollConfig = $state<any>(null);
  let rerollPath = $state("");
  let promoConfig = $state<any>(null);
  let promoPath = $state("");
  let quizConfigs = $state<{ path: string; data: any }[]>([]);
  type ShopFile = { path: string; data: any };
  let savedFiles = new Map<string, string>();

  function singleFile(path: string, data: any): ShopFile[] {
    return path && data ? [{ path, data }] : [];
  }

  function configFiles() {
    return [...shopFiles, ...privateFiles, ...quizConfigs, ...singleFile(rerollPath, rerollConfig), ...singleFile(promoPath, promoConfig)];
  }

  function changedFiles() {
    return configFiles().filter(({ path, data }) => JSON.stringify(data) !== savedFiles.get(path));
  }

  function toggleShop(idx: number) {
    const s = new Set(expandedShops);
    if (s.has(idx)) s.delete(idx); else s.add(idx);
    expandedShops = s;
  }
  function toggleItem(key: string) {
    const s = new Set(expandedItems);
    if (s.has(key)) s.delete(key); else s.add(key);
    expandedItems = s;
  }

  function getTranslation(key: string): string {
    if (!key) return "";
    const bareKey = key.includes(":") ? key.substring(key.indexOf(":") + 1) : key;
    const data = localizationData[lang];
    if (data && bareKey in data) return data[bareKey];
    const ru = localizationData["ru"];
    if (ru && bareKey in ru) return ru[bareKey];
    const en = localizationData["en"];
    if (en && bareKey in en) return en[bareKey];
    return "";
  }

  async function load() {
    if (!modPath) return;
    loading = true; error = "";
    try {
      const [s, p, loc, misc, quests, npcs] = await Promise.all([api.loadShops(modPath), api.loadPrivateShops(modPath), api.loadLocalization(modPath), api.loadMiscConfigs(modPath).catch(() => null), api.loadQuests(modPath).catch(() => []), api.loadNpcs(modPath).catch(() => [])]);
      const dirty = new Set(changedFiles().map(file => file.path));
      const loadedQuiz = (misc?.quizzes ?? []).map(([path, data]) => ({ path, data }));
      const loadedReroll = misc?.reroll ? singleFile(...misc.reroll) : [];
      const loadedPromo = misc?.promo ? singleFile(...misc.promo) : [];
      const [reroll] = retainDrafts(loadedReroll, singleFile(rerollPath, rerollConfig), dirty);
      const [promo] = retainDrafts(loadedPromo, singleFile(promoPath, promoConfig), dirty);
      shopFiles = retainDrafts(s, shopFiles, dirty);
      privateFiles = retainDrafts(p, privateFiles, dirty);
      quizConfigs = retainDrafts(loadedQuiz, quizConfigs, dirty);
      rerollPath = reroll?.path ?? "";
      rerollConfig = reroll?.data ?? null;
      promoPath = promo?.path ?? "";
      promoConfig = promo?.data ?? null;
      for (const { path, data } of [...s, ...p, ...loadedQuiz, ...loadedReroll, ...loadedPromo]) {
        if (!dirty.has(path)) savedFiles.set(path, JSON.stringify(data));
      }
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
      questIds = quests.map((q: any) => q.data?.id).filter((id: any): id is string => typeof id === "string" && id.length > 0).sort();
      reputationKeys = npcs.map((n: any) => n.data?.code).filter((c: any): c is string => typeof c === "string" && c.length > 0).sort();
      seedSnapshot(scopeKey(), snapshot());
    } catch (e: any) { error = e?.message || e; }
    loading = false;
  }

  const scopeKey = () => `${modPath}::shops`;
  const snapshot = () => ({ shopFiles, privateFiles, quizConfigs, rerollConfig, promoConfig });
  function markChanged() { unsaved = true; recordChange(scopeKey(), "config", "shops", snapshot()); }
  function applySnapshot(d: any) { shopFiles = d.shopFiles; privateFiles = d.privateFiles; quizConfigs = d.quizConfigs; rerollConfig = d.rerollConfig; promoConfig = d.promoConfig; unsaved = true; }

  async function save() {
    if (writing || !unsaved) return;
    writing = true;
    saveStatus = "...";
    try {
      for (const { path, data } of changedFiles()) {
        const content = JSON.stringify(data);
        await saveJsonFile(path, JSON.parse(content));
        savedFiles.set(path, content);
      }
      unsaved = changedFiles().length > 0;
      if (!unsaved) markSaved(scopeKey(), snapshot());
      saveStatus = t("common.saved", lang);
      setTimeout(() => saveStatus = "", 3000);
    } catch (e: any) { saveStatus = `Error: ${e?.message || e}`; }
    finally { writing = false; }
  }

  function currentShops() {
    if (tab === "private") return privateFiles;
    return shopFiles;
  }

  function currentFile() { return currentShops()[selectedShop]; }

  function addShop() {
    const f = currentFile();
    if (!f) return;
    if (!f.data.shops) f.data.shops = [];
    f.data.shops.push({ shopId: "new-shop", nameKey: "", currency: "game:gear-rusty", items: [] });
    markChanged(); shopFiles = [...shopFiles]; privateFiles = [...privateFiles];
  }

  function removeShop(idx: number) {
    const f = currentFile();
    if (!f) return;
    f.data.shops.splice(idx, 1);
    markChanged(); shopFiles = [...shopFiles]; privateFiles = [...privateFiles];
  }

  function addShopItem(sIdx: number) {
    const f = currentFile();
    if (!f) return;
    f.data.shops[sIdx].items.push({ itemCode: "game:item", nameKey: "", cost: 1, requiredReputation: 0, maxPurchases: -1 });
    markChanged(); shopFiles = [...shopFiles]; privateFiles = [...privateFiles];
    const key = `${sIdx}.${f.data.shops[sIdx].items.length - 1}`;
    const s = new Set(expandedItems); s.add(key); expandedItems = s;
  }

  function toggleCasePool(sIdx: number, iIdx: number) {
    const f = currentFile();
    if (!f) return;
    const item = f.data.shops[sIdx].items[iIdx];
    if (item.casePool) delete item.casePool;
    else item.casePool = [];
    markChanged(); shopFiles = [...shopFiles]; privateFiles = [...privateFiles];
  }

  function toggleCases(sIdx: number) {
    const f = currentFile();
    if (!f) return;
    if (f.data.shops[sIdx].cases) delete f.data.shops[sIdx].cases;
    else f.data.shops[sIdx].cases = { pity: { radiantOpens: 15, abyssalOpens: 50 }, qualityWeights: { "1": [60, 30, 8, 2] } };
    markChanged(); shopFiles = [...shopFiles]; privateFiles = [...privateFiles];
  }

  function toggleProgression(sIdx: number) {
    const f = currentFile();
    if (!f) return;
    const c = f.data.shops[sIdx].cases;
    if (!c) return;
    if (c.progression) delete c.progression;
    else c.progression = { "1": { shimmeringPerOpen: 0.5, shimmeringCap: 15, radiantPerOpen: 0.3, radiantCap: 10, abyssalPerOpen: 0.1, abyssalCap: 5 } };
    markChanged(); shopFiles = [...shopFiles]; privateFiles = [...privateFiles];
  }
  function addProgressionTier(sIdx: number) {
    const f = currentFile();
    if (!f) return;
    const c = f.data.shops[sIdx].cases;
    if (!c) return;
    if (!c.progression) c.progression = {};
    const tier = prompt(t("shops.tierNumber", lang));
    if (!tier) return;
    c.progression[tier] = { shimmeringPerOpen: 0, shimmeringCap: 0, radiantPerOpen: 0, radiantCap: 0, abyssalPerOpen: 0, abyssalCap: 0 };
    markChanged(); shopFiles = [...shopFiles]; privateFiles = [...privateFiles];
  }
  function removeProgressionTier(sIdx: number, tier: string) {
    const f = currentFile();
    if (!f) return;
    delete f.data.shops[sIdx].cases.progression[tier];
    markChanged(); shopFiles = [...shopFiles]; privateFiles = [...privateFiles];
  }
  function updateProgressionField(sIdx: number, tier: string, field: string, value: string) {
    const f = currentFile();
    if (!f) return;
    f.data.shops[sIdx].cases.progression[tier][field] = parseFloat(value) || 0;
    markChanged(); shopFiles = [...shopFiles]; privateFiles = [...privateFiles];
  }

  function removeShopItem(sIdx: number, iIdx: number) {
    const f = currentFile();
    if (!f) return;
    f.data.shops[sIdx].items.splice(iIdx, 1);
    markChanged(); shopFiles = [...shopFiles]; privateFiles = [...privateFiles];
  }

  function addCasePoolItem(sIdx: number, iIdx: number) {
    const f = currentFile();
    if (!f) return;
    const item = f.data.shops[sIdx].items[iIdx];
    if (!item.casePool) item.casePool = [];
    item.casePool.push("game:item");
    markChanged(); shopFiles = [...shopFiles]; privateFiles = [...privateFiles];
  }

  function removeCasePoolItem(sIdx: number, iIdx: number, cIdx: number) {
    const f = currentFile();
    if (!f) return;
    f.data.shops[sIdx].items[iIdx].casePool.splice(cIdx, 1);
    markChanged(); shopFiles = [...shopFiles]; privateFiles = [...privateFiles];
  }

  // Reroll helpers
  function addRerollGroup() { if (!rerollConfig) return; rerollConfig.rerollGroups.push({ id: "new-group", name: "New", itemsRequired: 2, rewardItems: [] }); markChanged(); rerollConfig = { ...rerollConfig }; }
  function removeRerollGroup(idx: number) { if (!rerollConfig) return; rerollConfig.rerollGroups.splice(idx, 1); markChanged(); rerollConfig = { ...rerollConfig }; }
  function addRerollReward(groupIdx: number) { rerollConfig.rerollGroups[groupIdx].rewardItems.push("game:item-code"); markChanged(); rerollConfig = { ...rerollConfig }; }
  function removeRerollReward(groupIdx: number, rewardIdx: number) { rerollConfig.rerollGroups[groupIdx].rewardItems.splice(rewardIdx, 1); markChanged(); rerollConfig = { ...rerollConfig }; }

  // Promo helpers
  function addPromoCode() { if (!promoConfig) return; promoConfig.codes.push({ code: "NEW_CODE", type: "personal", rewards: [], message: "", enabled: true }); markChanged(); promoConfig = { ...promoConfig }; selectedPromo = promoConfig.codes.length - 1; }
  function removePromoCode(idx: number) { if (!promoConfig) return; promoConfig.codes.splice(idx, 1); markChanged(); promoConfig = { ...promoConfig }; if (selectedPromo >= promoConfig.codes.length) selectedPromo = promoConfig.codes.length - 1; }
  function addPromoReward(codeIdx: number) { promoConfig.codes[codeIdx].rewards.push({ type: "item", itemCode: "game:item", amount: 1 }); markChanged(); promoConfig = { ...promoConfig }; }
  function removePromoReward(codeIdx: number, rewardIdx: number) { promoConfig.codes[codeIdx].rewards.splice(rewardIdx, 1); markChanged(); promoConfig = { ...promoConfig }; }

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
    <h2 class="text-sm font-semibold text-zinc-100 flex items-center gap-2"><Store size={16} class="text-emerald-400" />{tab === "shops" ? t("shops.shops", lang) : tab === "private" ? t("shops.private", lang) : tab === "reroll" ? t("sidebar.reroll", lang) : tab === "promo" ? t("sidebar.promo", lang) : t("sidebar.quiz", lang)}</h2>
    {#if !forceTab}
      <div class="flex items-center gap-0.5 bg-zinc-900 border border-zinc-800 rounded-md p-0.5 ml-3">
        <button onclick={() => { tab = "shops"; selectedShop = 0; }} class="px-2.5 py-1 rounded text-xs font-medium transition-colors {tab === 'shops' ? 'bg-zinc-700 text-zinc-100' : 'text-zinc-500 hover:text-zinc-300'}">{t("shops.shops", lang)}</button>
        <button onclick={() => { tab = "private"; selectedShop = 0; }} class="px-2.5 py-1 rounded text-xs font-medium transition-colors {tab === 'private' ? 'bg-zinc-700 text-zinc-100' : 'text-zinc-500 hover:text-zinc-300'}">{t("shops.private", lang)}</button>
        <button onclick={() => { tab = "reroll"; }} class="flex items-center gap-1 px-2.5 py-1 rounded text-xs font-medium transition-colors {tab === 'reroll' ? 'bg-zinc-700 text-zinc-100' : 'text-zinc-500 hover:text-zinc-300'}"><Shuffle size={12} />Reroll</button>
        <button onclick={() => { tab = "promo"; }} class="flex items-center gap-1 px-2.5 py-1 rounded text-xs font-medium transition-colors {tab === 'promo' ? 'bg-zinc-700 text-zinc-100' : 'text-zinc-500 hover:text-zinc-300'}"><Ticket size={12} />Promo</button>
        <button onclick={() => { tab = "quiz"; }} class="flex items-center gap-1 px-2.5 py-1 rounded text-xs font-medium transition-colors {tab === 'quiz' ? 'bg-zinc-700 text-zinc-100' : 'text-zinc-500 hover:text-zinc-300'}"><HelpCircle size={12} />Quiz</button>
      </div>
    {/if}
    {#if (tab === "shops" || tab === "private") && currentShops().length > 1}
      <div class="flex gap-1 ml-2">
        {#each currentShops() as f, i}
          <button onclick={() => selectedShop = i} class="px-2 py-1 rounded text-xs font-medium transition-colors {selectedShop === i ? 'bg-zinc-700 text-zinc-100' : 'text-zinc-500 hover:text-zinc-300'}">{f.path.split(/[\\/]/).pop()}</button>
        {/each}
      </div>
    {/if}
    <div class="flex items-center gap-2 ml-auto">
      <button onclick={load} disabled={loading} class="flex items-center gap-1.5 bg-zinc-900 hover:bg-zinc-800 border border-zinc-800 text-zinc-300 px-3 py-1.5 rounded-md text-xs font-medium transition-colors disabled:opacity-50"><RefreshCw size={13} class={loading ? "animate-spin" : ""} /></button>
      {#if unsaved}<button onclick={save} class="flex items-center gap-1.5 bg-amber-500/10 hover:bg-amber-500/20 border border-amber-500/30 text-amber-400 px-3 py-1.5 rounded-md text-xs font-medium transition-colors"><Save size={13} />{t("common.save", lang)}</button>{/if}
    </div>
  </div>
  {#if saveStatus}<div class="px-6 py-1.5 text-xs text-emerald-400 bg-emerald-500/5 border-b border-emerald-500/20">{saveStatus}</div>{/if}
  {#if error}<div class="mx-6 mt-3 flex items-start gap-2 bg-red-500/10 border border-red-500/30 rounded-md p-3 text-sm text-red-400"><AlertCircle size={16} class="shrink-0 mt-0.5" /><span>{error}</span></div>{/if}

  {#if (tab === "shops" || tab === "private") && currentShops().length > 0}
    {@const f = currentFile()}
    {#if f}
      <div class="flex-1 overflow-y-auto p-6">
        <div class="max-w-4xl space-y-4">
          {#if tab === "shops"}
            {#each f.data.shops || [] as shop, sIdx}
              <div class="border border-zinc-800 rounded-lg overflow-hidden">
                <!-- Shop header (collapsible) -->
                <!-- svelte-ignore a11y_no_static_element_interactions -->
                <!-- svelte-ignore a11y_click_events_have_key_events -->
                <div onclick={() => toggleShop(sIdx)} class="flex items-center gap-2 px-4 py-3 bg-zinc-900/50 hover:bg-zinc-900 cursor-pointer transition-colors">
                  {#if expandedShops.has(sIdx)}<ChevronDown size={14} class="text-zinc-500" />{:else}<ChevronRight size={14} class="text-zinc-500" />{/if}
                  <Store size={14} class="text-emerald-400" />
                  <span class="font-mono text-sm text-emerald-400 font-semibold">{shop.shopId}</span>
                  {#if getTranslation(shop.nameKey || "")}
                    <span class="text-xs text-zinc-400 truncate">— {getTranslation(shop.nameKey || "")}</span>
                  {/if}
                  <span class="text-[10px] text-zinc-600 ml-auto">{(shop.items || []).length} {t("shops.items", lang)}</span>
                  <button onclick={(e) => { e.stopPropagation(); removeShop(sIdx); }} class="text-zinc-500 hover:text-red-400 p-1"><Trash2 size={12} /></button>
                </div>

                {#if expandedShops.has(sIdx)}
                  <div class="p-4 space-y-4">
                    <!-- Shop properties -->
                    <div class="grid grid-cols-2 lg:grid-cols-3 gap-3">
                      <div class="flex flex-col gap-0.5">
                        <span class="text-[10px] text-zinc-500 uppercase font-semibold">Shop ID</span>
                        <input type="text" value={shop.shopId} onchange={(e) => { shop.shopId = (e.target as HTMLInputElement).value; markChanged(); }} class="w-full text-xs font-mono" />
                      </div>
                      <div class="flex flex-col gap-0.5">
                        <span class="text-[10px] text-zinc-500 uppercase font-semibold">{t("shops.name", lang)}</span>
                        <LangKeySelect value={shop.nameKey || ""} {lang} {localizationData} onchange={(v) => { shop.nameKey = v; markChanged(); }} oncreatekey={(k) => { api.addLocalizationKey(modPath, k, "").then(() => load()); }} />
                      </div>
                      <div class="flex flex-col gap-0.5">
                        <span class="text-[10px] text-zinc-500 uppercase font-semibold">Currency</span>
                        <select value={shop.currency || ""} onchange={(e) => { shop.currency = (e.target as HTMLSelectElement).value; markChanged(); }} class="w-full text-xs font-mono bg-zinc-900 border border-zinc-800 rounded px-2 py-1.5 text-zinc-200">
                          <option value="gold">gold</option>
                          <option value="reputation">reputation</option>
                          <option value="tokens">tokens</option>
                          <option value="shards">shards</option>
                          <option value="essence">essence</option>
                          <option value="custom">custom</option>
                          {#if shop.currency && !["gold", "reputation", "tokens", "shards", "essence", "custom"].includes(shop.currency)}<option value={shop.currency}>{shop.currency}</option>{/if}
                        </select>
                      </div>
                      <div class="flex flex-col gap-0.5">
                        <span class="text-[10px] text-zinc-500 uppercase font-semibold">Reputation Key</span>
                        <AutocompleteInput value={shop.reputationKey || ""} suggestions={reputationKeys} placeholder="npc-id" className="w-full text-xs font-mono" onchange={(v) => { shop.reputationKey = v; markChanged(); }} />
                      </div>
                      <div class="flex flex-col gap-0.5">
                        <span class="text-[10px] text-zinc-500 uppercase font-semibold">Required Quest</span>
                        <AutocompleteInput value={shop.requiredQuestId || ""} suggestions={questIds} placeholder="quest-id" className="w-full text-xs font-mono" onchange={(v) => { shop.requiredQuestId = v; markChanged(); }} />
                      </div>
                      <div class="flex flex-col gap-0.5">
                        <span class="text-[10px] text-zinc-500 uppercase font-semibold">Purchase Sound</span>
                        <input type="text" value={shop.purchaseSound || ""} onchange={(e) => { shop.purchaseSound = (e.target as HTMLInputElement).value; markChanged(); }} class="w-full text-xs font-mono" placeholder="albase:trial-acceptance" />
                      </div>
                    </div>

                    <!-- Items -->
                    <div>
                      <div class="flex items-center justify-between mb-2">
                        <span class="text-sm font-semibold text-zinc-200 flex items-center gap-1.5"><Boxes size={13} class="text-zinc-500" /> {t("shops.items2", lang)} ({(shop.items || []).length})</span>
                        <button onclick={() => addShopItem(sIdx)} class="flex items-center gap-1 text-[10px] text-emerald-400 hover:text-emerald-300"><Plus size={11} /> {t("common.add", lang)}</button>
                      </div>
                      <div class="space-y-1.5">
                        {#each shop.items || [] as item, iIdx}
                          {@const itemKey = `${sIdx}.${iIdx}`}
                          <div class="bg-zinc-900 border border-zinc-800 rounded-md overflow-hidden">
                            <!-- Item header (collapsible) -->
                            <!-- svelte-ignore a11y_no_static_element_interactions -->
                            <!-- svelte-ignore a11y_click_events_have_key_events -->
                            <div onclick={() => toggleItem(itemKey)} class="flex items-center gap-2 px-3 py-2 hover:bg-zinc-800/50 cursor-pointer transition-colors">
                              {#if expandedItems.has(itemKey)}<ChevronDown size={12} class="text-zinc-500" />{:else}<ChevronRight size={12} class="text-zinc-500" />{/if}
                              <Package size={12} class="text-zinc-500" />
                              <span class="text-xs text-zinc-200 truncate flex-1">{resolveDisplayName("item", item.itemCode, localizationData, lang) || item.itemCode}</span>
                              {#if getTranslation(item.nameKey || "")}
                                <span class="text-[10px] text-zinc-500 truncate hidden sm:inline">{getTranslation(item.nameKey || "")}</span>
                              {/if}
                              <span class="text-[9px] font-mono text-zinc-600 truncate max-w-24">{item.itemCode}</span>
                              <span class="text-[10px] text-emerald-400 font-mono shrink-0">{item.cost || 0}</span>
                              {#if item.caseTier}
                                <span class="text-[9px] bg-amber-500/10 text-amber-400 px-1.5 py-0.5 rounded border border-amber-500/20 font-mono shrink-0">T{item.caseTier}</span>
                              {/if}
                              <button onclick={(e) => { e.stopPropagation(); removeShopItem(sIdx, iIdx); }} class="text-zinc-600 hover:text-red-400 p-0.5"><X size={11} /></button>
                            </div>
                            {#if expandedItems.has(itemKey)}
                              <div class="px-3 py-3 border-t border-zinc-800 space-y-3">
                                <div class="grid grid-cols-2 lg:grid-cols-4 gap-2">
                                  <div class="flex flex-col gap-0.5">
                                    <span class="text-[9px] text-zinc-500 uppercase font-semibold">Item Code</span>
                                    <ItemPicker value={item.itemCode} {modPath} {lang} onchange={(v) => { item.itemCode = v; markChanged(); }} className="w-full text-xs font-mono" />
                                  </div>
                                  <div class="flex flex-col gap-0.5">
                                    <span class="text-[9px] text-zinc-500 uppercase font-semibold">{t("shops.name", lang)}</span>
                                    <LangKeySelect value={item.nameKey || ""} {lang} {localizationData} onchange={(v) => { item.nameKey = v; markChanged(); }} oncreatekey={(k) => { api.addLocalizationKey(modPath, k, "").then(() => load()); }} />
                                  </div>
                                  <div class="flex flex-col gap-0.5">
                                    <span class="text-[9px] text-zinc-500 uppercase font-semibold">Cost</span>
                                    <input type="number" value={item.cost || 0} onchange={(e) => { item.cost = parseInt((e.target as HTMLInputElement).value) || 0; markChanged(); }} class="w-full text-xs" />
                                  </div>
                                  <div class="flex flex-col gap-0.5">
                                    <span class="text-[9px] text-zinc-500 uppercase font-semibold">Req. Reputation</span>
                                    <input type="number" value={item.requiredReputation || 0} onchange={(e) => { item.requiredReputation = parseInt((e.target as HTMLInputElement).value) || 0; markChanged(); }} class="w-full text-xs" />
                                  </div>
                                  <div class="flex flex-col gap-0.5">
                                    <span class="text-[9px] text-zinc-500 uppercase font-semibold">Max Purchases</span>
                                    <input type="number" value={item.maxPurchases ?? -1} onchange={(e) => { item.maxPurchases = parseInt((e.target as HTMLInputElement).value); if (isNaN(item.maxPurchases)) item.maxPurchases = -1; markChanged(); }} class="w-full text-xs" />
                                  </div>
                                  <div class="flex flex-col gap-0.5">
                                    <span class="text-[9px] text-zinc-500 uppercase font-semibold">Case Tier</span>
                                    <input type="number" value={item.caseTier || 0} onchange={(e) => { item.caseTier = parseInt((e.target as HTMLInputElement).value) || 0; markChanged(); }} class="w-full text-xs" />
                                  </div>
                                  <div class="flex flex-col gap-0.5">
                                    <span class="text-[9px] text-zinc-500 uppercase font-semibold">Fixed Quality</span>
                                    <select value={item.fixedQuality ?? ""} onchange={(e) => { const v = (e.target as HTMLSelectElement).value; if (v) item.fixedQuality = parseInt(v); else delete item.fixedQuality; markChanged(); }} class="w-full text-xs bg-zinc-900 border border-zinc-800 rounded px-2 py-1 text-zinc-200">
                                      <option value="">—</option>
                                      <option value="1">tier 1</option>
                                      <option value="2">tier 2</option>
                                      <option value="3">tier 3</option>
                                      <option value="4">tier 4</option>
                                      <option value="5">tier 5</option>
                                    </select>
                                  </div>
                                  <div class="flex flex-col gap-0.5">
                                    <span class="text-[9px] text-zinc-500 uppercase font-semibold">Stack Size</span>
                                    <input type="number" value={item.stackSize ?? 1} onchange={(e) => { item.stackSize = parseInt((e.target as HTMLInputElement).value) || 1; markChanged(); }} class="w-full text-xs" />
                                  </div>
                                  <div class="flex flex-col gap-0.5">
                                    <span class="text-[9px] text-zinc-500 uppercase font-semibold">Display Name</span>
                                    <LangKeySelect value={item.displayName || ""} {lang} {localizationData} onchange={(v) => { item.displayName = v; markChanged(); }} oncreatekey={(k) => { api.addLocalizationKey(modPath, k, "").then(() => load()); }} />
                                  </div>
                                  <div class="flex flex-col gap-0.5">
                                    <span class="text-[9px] text-zinc-500 uppercase font-semibold">Case Open Sound</span>
                                    <input type="text" value={item.caseOpenSound || ""} onchange={(e) => { item.caseOpenSound = (e.target as HTMLInputElement).value; markChanged(); }} class="w-full text-xs font-mono" placeholder="albase:trial-case-open-t12" />
                                  </div>
                                </div>

                                <!-- Case Pool toggle -->
                                <div class="flex items-center gap-2">
                                  <button onclick={() => toggleCasePool(sIdx, iIdx)} class="text-[10px] {item.casePool ? 'text-amber-400 hover:text-amber-300' : 'text-zinc-500 hover:text-zinc-300'} flex items-center gap-1">
                                    {#if item.casePool}<X size={10} /> {t("shops.removeCasePool", lang)}{:else}<Plus size={10} /> {t("shops.addCasePool", lang)}{/if}
                                  </button>
                                </div>
                                {#if item.casePool}
                                  <div class="flex flex-wrap gap-1">
                                    {#each item.casePool as cp, cIdx}
                                      <div class="flex items-center gap-1 bg-zinc-950 border border-zinc-800 rounded px-2 py-0.5">
                                        <ItemPicker value={cp} {modPath} {lang} onchange={(v) => { item.casePool[cIdx] = v; markChanged(); }} className="w-36 text-[10px] font-mono bg-transparent border-none p-0" />
                                        <button onclick={() => removeCasePoolItem(sIdx, iIdx, cIdx)} class="text-zinc-600 hover:text-red-400"><X size={10} /></button>
                                      </div>
                                    {/each}
                                    <button onclick={() => addCasePoolItem(sIdx, iIdx)} class="text-[10px] text-emerald-400 border border-dashed border-emerald-500/30 rounded px-2 py-0.5 hover:bg-emerald-500/10">+ item</button>
                                  </div>
                                {/if}
                              </div>
                            {/if}
                          </div>
                        {/each}
                        {#if (shop.items || []).length === 0}
                          <div class="text-xs text-zinc-600 italic py-2 text-center">{t("shops.noItems", lang)}</div>
                        {/if}
                      </div>
                    </div>

                    <!-- Case Settings toggle -->
                    <div class="border-t border-zinc-800 pt-3">
                      <button onclick={() => toggleCases(sIdx)} class="text-[10px] {shop.cases ? 'text-amber-400 hover:text-amber-300' : 'text-zinc-500 hover:text-zinc-300'} flex items-center gap-1">
                        {#if shop.cases}<X size={10} /> {t("shops.removeCaseSettings", lang)}{:else}<Plus size={10} /> {t("shops.addCaseSettings", lang)}{/if}
                      </button>
                      {#if shop.cases}
                        <div class="grid grid-cols-2 gap-3 text-xs text-zinc-300 mt-2">
                          {#if shop.cases.pity}
                            <div class="bg-zinc-900 border border-zinc-800 rounded-md p-2">
                              <span class="text-zinc-500 text-[10px] uppercase">Pity</span>
                              <div class="flex gap-2 mt-1">
                                <span>Radiant: <input type="number" value={shop.cases.pity.radiantOpens ?? 15} onchange={(e) => { const n = parseInt((e.target as HTMLInputElement).value); shop.cases.pity.radiantOpens = isNaN(n) ? 15 : n; markChanged(); }} class="w-12 text-xs bg-zinc-950 border border-zinc-800 rounded px-1" /></span>
                                <span>Abyssal: <input type="number" value={shop.cases.pity.abyssalOpens ?? 50} onchange={(e) => { const n = parseInt((e.target as HTMLInputElement).value); shop.cases.pity.abyssalOpens = isNaN(n) ? 50 : n; markChanged(); }} class="w-12 text-xs bg-zinc-950 border border-zinc-800 rounded px-1" /></span>
                              </div>
                              <div class="mt-1">
                                <span class="text-zinc-500 text-[9px] uppercase">Pity Def Prefix</span>
                                <input type="text" value={shop.cases.pity.pityDefinitionPrefix || ""} onchange={(e) => { shop.cases.pity.pityDefinitionPrefix = (e.target as HTMLInputElement).value; markChanged(); }} class="w-full text-[10px] font-mono bg-zinc-950 border border-zinc-800 rounded px-1 mt-0.5" placeholder="albase:trial-case-tier" />
                              </div>
                            </div>
                          {/if}
                          {#if shop.cases.qualityWeights}
                            <div class="bg-zinc-900 border border-zinc-800 rounded-md p-2">
                              <span class="text-zinc-500 text-[10px] uppercase">Quality Weights</span>
                              {#each Object.entries(shop.cases.qualityWeights as Record<string, number[]>) as [tier, weights]}
                                <div class="flex gap-1 mt-1">
                                  <span class="text-zinc-500">T{tier}:</span>
                                  {#each weights as w, wi}
                                    <input type="number" value={w} onchange={(e) => { shop.cases.qualityWeights[tier][wi] = parseInt((e.target as HTMLInputElement).value) || 0; markChanged(); }} class="w-8 text-xs bg-zinc-950 border border-zinc-800 rounded px-1 text-center" />
                                  {/each}
                                </div>
                              {/each}
                            </div>
                          {/if}
                        </div>
                        {#if shop.cases.qualityNameKeys}
                          <div class="mt-2">
                            <span class="text-zinc-500 text-[10px] uppercase">Quality Name Keys</span>
                            <div class="flex gap-1 mt-1">
                              {#each shop.cases.qualityNameKeys as qnk, qnIdx}
                                <input type="text" value={qnk} onchange={(e) => { shop.cases.qualityNameKeys[qnIdx] = (e.target as HTMLInputElement).value; markChanged(); }} class="flex-1 text-[10px] font-mono bg-zinc-950 border border-zinc-800 rounded px-1" placeholder={"quality " + (qnIdx + 1)} />
                              {/each}
                            </div>
                          </div>
                        {/if}
                        {#if shop.cases.progression}
                          <div class="mt-2">
                            <div class="flex items-center justify-between">
                              <span class="text-zinc-500 text-[10px] uppercase">Progression</span>
                              <button onclick={() => addProgressionTier(sIdx)} class="text-[10px] text-emerald-400 hover:text-emerald-300">+ tier</button>
                            </div>
                            <div class="space-y-1.5 mt-1">
                              {#each Object.entries(shop.cases.progression) as [tier, pc]} {@const pcd = pc as any}
                                <div class="bg-zinc-950 border border-zinc-800 rounded p-2">
                                  <div class="flex items-center justify-between mb-1">
                                    <span class="text-[10px] text-zinc-400 font-semibold">Tier {tier}</span>
                                    <button onclick={() => removeProgressionTier(sIdx, tier)} class="text-zinc-600 hover:text-red-400"><X size={10} /></button>
                                  </div>
                                  <div class="grid grid-cols-3 gap-1.5">
                                    <div class="flex flex-col gap-0.5"><span class="text-[8px] text-zinc-600 uppercase">Shim/Open</span><input type="number" step="0.1" value={pcd.shimmeringPerOpen ?? 0} onchange={(e) => updateProgressionField(sIdx, tier, "shimmeringPerOpen", (e.target as HTMLInputElement).value)} class="w-full text-[10px] bg-zinc-900 border border-zinc-800 rounded px-1" /></div>
                                    <div class="flex flex-col gap-0.5"><span class="text-[8px] text-zinc-600 uppercase">Shim Cap</span><input type="number" step="0.1" value={pcd.shimmeringCap ?? 0} onchange={(e) => updateProgressionField(sIdx, tier, "shimmeringCap", (e.target as HTMLInputElement).value)} class="w-full text-[10px] bg-zinc-900 border border-zinc-800 rounded px-1" /></div>
                                    <div class="w-full"></div>
                                    <div class="flex flex-col gap-0.5"><span class="text-[8px] text-zinc-600 uppercase">Rad/Open</span><input type="number" step="0.1" value={pcd.radiantPerOpen ?? 0} onchange={(e) => updateProgressionField(sIdx, tier, "radiantPerOpen", (e.target as HTMLInputElement).value)} class="w-full text-[10px] bg-zinc-900 border border-zinc-800 rounded px-1" /></div>
                                    <div class="flex flex-col gap-0.5"><span class="text-[8px] text-zinc-600 uppercase">Rad Cap</span><input type="number" step="0.1" value={pcd.radiantCap ?? 0} onchange={(e) => updateProgressionField(sIdx, tier, "radiantCap", (e.target as HTMLInputElement).value)} class="w-full text-[10px] bg-zinc-900 border border-zinc-800 rounded px-1" /></div>
                                    <div class="w-full"></div>
                                    <div class="flex flex-col gap-0.5"><span class="text-[8px] text-zinc-600 uppercase">Aby/Open</span><input type="number" step="0.1" value={pcd.abyssalPerOpen ?? 0} onchange={(e) => updateProgressionField(sIdx, tier, "abyssalPerOpen", (e.target as HTMLInputElement).value)} class="w-full text-[10px] bg-zinc-900 border border-zinc-800 rounded px-1" /></div>
                                    <div class="flex flex-col gap-0.5"><span class="text-[8px] text-zinc-600 uppercase">Aby Cap</span><input type="number" step="0.1" value={pcd.abyssalCap ?? 0} onchange={(e) => updateProgressionField(sIdx, tier, "abyssalCap", (e.target as HTMLInputElement).value)} class="w-full text-[10px] bg-zinc-900 border border-zinc-800 rounded px-1" /></div>
                                  </div>
                                </div>
                              {/each}
                            </div>
                            <button onclick={() => toggleProgression(sIdx)} class="text-[10px] text-amber-400 hover:text-amber-300 mt-1">− Remove Progression</button>
                          </div>
                        {:else}
                          <button onclick={() => toggleProgression(sIdx)} class="text-[10px] text-zinc-500 hover:text-zinc-300 mt-2">+ Add Progression</button>
                        {/if}
                      {/if}
                    </div>
                  </div>
                {/if}
              </div>
            {/each}
            <button onclick={addShop} class="flex items-center gap-1 bg-emerald-500/10 hover:bg-emerald-500/20 border border-emerald-500/30 text-emerald-400 px-2.5 py-1 rounded text-xs"><Plus size={12} /> {t("shops.addShop", lang)}</button>
          {:else}
            {#each privateFiles as pf}
              <div class="border border-zinc-800 rounded-lg p-4 space-y-4">
                <div class="flex items-center gap-2">
                  <Store size={14} class="text-emerald-400" />
                  <span class="font-mono text-sm text-emerald-400 font-semibold">{pf.data.id}</span>
                  {#if getTranslation(pf.data.titleLangKey || "")}
                    <span class="text-xs text-zinc-400 truncate">— {getTranslation(pf.data.titleLangKey || "")}</span>
                  {/if}
                </div>
                <div class="grid grid-cols-2 lg:grid-cols-3 gap-3">
                  <div class="flex flex-col gap-0.5">
                    <span class="text-[10px] text-zinc-500 uppercase font-semibold">ID</span>
                    <input type="text" value={pf.data.id} onchange={(e) => { pf.data.id = (e.target as HTMLInputElement).value; markChanged(); }} class="w-full text-xs font-mono" />
                  </div>
                  <div class="flex flex-col gap-0.5">
                    <span class="text-[10px] text-zinc-500 uppercase font-semibold">{t("shops.title", lang)}</span>
                    <LangKeySelect value={pf.data.titleLangKey || ""} {lang} {localizationData} onchange={(v) => { pf.data.titleLangKey = v; markChanged(); }} oncreatekey={(k) => { api.addLocalizationKey(modPath, k, "").then(() => load()); }} />
                  </div>
                  <div class="flex flex-col gap-0.5">
                    <span class="text-[10px] text-zinc-500 uppercase font-semibold">Currency</span>
                    <ItemPicker value={pf.data.currencyItemCode || ""} {modPath} {lang} onchange={(v) => { pf.data.currencyItemCode = v; markChanged(); }} className="w-full text-xs font-mono" />
                  </div>
                  <div class="flex flex-col gap-0.5">
                    <span class="text-[10px] text-zinc-500 uppercase font-semibold">Survey Attribute</span>
                    <input type="text" value={pf.data.surveyAttribute || ""} onchange={(e) => { pf.data.surveyAttribute = (e.target as HTMLInputElement).value; markChanged(); }} class="w-full text-xs font-mono" />
                  </div>
                  <div class="flex flex-col gap-0.5">
                    <span class="text-[10px] text-zinc-500 uppercase font-semibold">Survey Quiz ID</span>
                    <AutocompleteInput value={pf.data.surveyQuizId || ""} suggestions={quizIds} placeholder="quiz-id" className="w-full text-xs font-mono" onchange={(v) => { pf.data.surveyQuizId = v; markChanged(); }} />
                  </div>
                  <div class="flex flex-col gap-0.5">
                    <span class="text-[10px] text-zinc-500 uppercase font-semibold">Survey Threshold</span>
                    <input type="number" value={pf.data.surveyPassedThreshold || 0} onchange={(e) => { pf.data.surveyPassedThreshold = parseInt((e.target as HTMLInputElement).value) || 0; markChanged(); }} class="w-full text-xs" />
                  </div>
                  <div class="flex flex-col gap-0.5">
                    <span class="text-[10px] text-zinc-500 uppercase font-semibold">Survey Bonus</span>
                    <input type="number" value={pf.data.surveyAllowanceBonus || 0} onchange={(e) => { pf.data.surveyAllowanceBonus = parseInt((e.target as HTMLInputElement).value) || 0; markChanged(); }} class="w-full text-xs" />
                  </div>
                  <div class="flex flex-col gap-0.5">
                    <span class="text-[10px] text-zinc-500 uppercase font-semibold">Survey Notify Key</span>
                    <LangKeySelect value={pf.data.surveyRewardNotifyKey || ""} {lang} {localizationData} onchange={(v) => { pf.data.surveyRewardNotifyKey = v; markChanged(); }} oncreatekey={(k) => { api.addLocalizationKey(modPath, k, "").then(() => load()); }} />
                  </div>
                  <div class="flex flex-col gap-0.5">
                    <span class="text-[10px] text-zinc-500 uppercase font-semibold">Discount Attribute</span>
                    <input type="text" value={pf.data.discountAttribute || ""} onchange={(e) => { pf.data.discountAttribute = (e.target as HTMLInputElement).value; markChanged(); }} class="w-full text-xs font-mono" placeholder="albase:vip-discount" />
                  </div>
                </div>
                {#if pf.data.customAllowance}
                  <div class="bg-zinc-900 border border-zinc-800 rounded-md p-3 space-y-2">
                    <span class="text-xs font-semibold text-zinc-300">{t("shops.customAllowance", lang)}</span>
                    <div class="grid grid-cols-2 lg:grid-cols-3 gap-2">
                      <div class="flex flex-col gap-0.5">
                        <span class="text-[9px] text-zinc-500 uppercase font-semibold">ID</span>
                        <input type="text" value={pf.data.customAllowance.id || ""} onchange={(e) => { pf.data.customAllowance.id = (e.target as HTMLInputElement).value; markChanged(); }} class="w-full text-xs font-mono" />
                      </div>
                      <div class="flex flex-col gap-0.5">
                        <span class="text-[9px] text-zinc-500 uppercase font-semibold">{t("shops.title", lang)}</span>
                        <LangKeySelect value={pf.data.customAllowance.titleLangKey || ""} {lang} {localizationData} onchange={(v) => { pf.data.customAllowance.titleLangKey = v; markChanged(); }} oncreatekey={(k) => { api.addLocalizationKey(modPath, k, "").then(() => load()); }} />
                      </div>
                      <div class="flex flex-col gap-0.5">
                        <span class="text-[9px] text-zinc-500 uppercase font-semibold">Unit Size</span>
                        <input type="number" value={pf.data.customAllowance.unitSize || 1} onchange={(e) => { pf.data.customAllowance.unitSize = parseInt((e.target as HTMLInputElement).value) || 1; markChanged(); }} class="w-full text-xs" />
                      </div>
                      <div class="flex flex-col gap-0.5">
                        <span class="text-[9px] text-zinc-500 uppercase font-semibold">Cost Per Unit</span>
                        <input type="number" value={pf.data.customAllowance.costPerUnit ?? 0} onchange={(e) => { pf.data.customAllowance.costPerUnit = Math.max(0, parseInt((e.target as HTMLInputElement).value) || 0); markChanged(); }} class="w-full text-xs" />
                      </div>
                      <div class="flex flex-col gap-0.5">
                        <span class="text-[9px] text-zinc-500 uppercase font-semibold">Default Qty</span>
                        <input type="number" value={pf.data.customAllowance.defaultQuantity || 1} onchange={(e) => { pf.data.customAllowance.defaultQuantity = parseInt((e.target as HTMLInputElement).value) || 1; markChanged(); }} class="w-full text-xs" />
                      </div>
                      <div class="flex flex-col gap-0.5">
                        <span class="text-[9px] text-zinc-500 uppercase font-semibold">Max Qty</span>
                        <input type="number" value={pf.data.customAllowance.maxQuantity ?? 0} onchange={(e) => { pf.data.customAllowance.maxQuantity = Math.max(0, parseInt((e.target as HTMLInputElement).value) || 0); markChanged(); }} class="w-full text-xs" />
                      </div>
                      <div class="flex flex-col gap-0.5">
                        <span class="text-[9px] text-zinc-500 uppercase font-semibold">Min Qty</span>
                        <input type="number" value={pf.data.customAllowance.minQuantity || 1} onchange={(e) => { pf.data.customAllowance.minQuantity = parseInt((e.target as HTMLInputElement).value) || 1; markChanged(); }} class="w-full text-xs" />
                      </div>
                      <div class="flex flex-col gap-0.5">
                        <span class="text-[9px] text-zinc-500 uppercase font-semibold">Hint Lang Key</span>
                        <LangKeySelect value={pf.data.customAllowance.hintLangKey || ""} {lang} {localizationData} onchange={(v) => { pf.data.customAllowance.hintLangKey = v; markChanged(); }} oncreatekey={(k) => { api.addLocalizationKey(modPath, k, "").then(() => load()); }} />
                      </div>
                      <div class="flex flex-col gap-0.5">
                        <span class="text-[9px] text-zinc-500 uppercase font-semibold">Sound Asset</span>
                        <input type="text" value={pf.data.customAllowance.soundAsset || ""} onchange={(e) => { pf.data.customAllowance.soundAsset = (e.target as HTMLInputElement).value; markChanged(); }} class="w-full text-xs font-mono" placeholder="game:sounds/effect/coin" />
                      </div>
                      <div class="flex flex-col gap-0.5">
                        <span class="text-[9px] text-zinc-500 uppercase font-semibold">Notify Lang Key</span>
                        <LangKeySelect value={pf.data.customAllowance.notifyLangKey || ""} {lang} {localizationData} onchange={(v) => { pf.data.customAllowance.notifyLangKey = v; markChanged(); }} oncreatekey={(k) => { api.addLocalizationKey(modPath, k, "").then(() => load()); }} />
                      </div>
                    </div>
                  </div>
                {/if}
                {#if pf.data.customMaxAreas}
                  <div class="bg-zinc-900 border border-zinc-800 rounded-md p-3 space-y-2">
                    <span class="text-xs font-semibold text-zinc-300">{t("shops.customMaxAreas", lang)}</span>
                    <div class="grid grid-cols-2 lg:grid-cols-3 gap-2">
                      <div class="flex flex-col gap-0.5">
                        <span class="text-[9px] text-zinc-500 uppercase font-semibold">ID</span>
                        <input type="text" value={pf.data.customMaxAreas.id || ""} onchange={(e) => { pf.data.customMaxAreas.id = (e.target as HTMLInputElement).value; markChanged(); }} class="w-full text-xs font-mono" />
                      </div>
                      <div class="flex flex-col gap-0.5">
                        <span class="text-[9px] text-zinc-500 uppercase font-semibold">{t("shops.title", lang)}</span>
                        <LangKeySelect value={pf.data.customMaxAreas.titleLangKey || ""} {lang} {localizationData} onchange={(v) => { pf.data.customMaxAreas.titleLangKey = v; markChanged(); }} oncreatekey={(k) => { api.addLocalizationKey(modPath, k, "").then(() => load()); }} />
                      </div>
                      <div class="flex flex-col gap-0.5">
                        <span class="text-[9px] text-zinc-500 uppercase font-semibold">Unit Size</span>
                        <input type="number" value={pf.data.customMaxAreas.unitSize || 1} onchange={(e) => { pf.data.customMaxAreas.unitSize = parseInt((e.target as HTMLInputElement).value) || 1; markChanged(); }} class="w-full text-xs" />
                      </div>
                      <div class="flex flex-col gap-0.5">
                        <span class="text-[9px] text-zinc-500 uppercase font-semibold">Cost Per Unit</span>
                        <input type="number" value={pf.data.customMaxAreas.costPerUnit ?? 0} onchange={(e) => { pf.data.customMaxAreas.costPerUnit = Math.max(0, parseInt((e.target as HTMLInputElement).value) || 0); markChanged(); }} class="w-full text-xs" />
                      </div>
                      <div class="flex flex-col gap-0.5">
                        <span class="text-[9px] text-zinc-500 uppercase font-semibold">Default Qty</span>
                        <input type="number" value={pf.data.customMaxAreas.defaultQuantity || 1} onchange={(e) => { pf.data.customMaxAreas.defaultQuantity = parseInt((e.target as HTMLInputElement).value) || 1; markChanged(); }} class="w-full text-xs" />
                      </div>
                      <div class="flex flex-col gap-0.5">
                        <span class="text-[9px] text-zinc-500 uppercase font-semibold">Max Qty</span>
                        <input type="number" value={pf.data.customMaxAreas.maxQuantity ?? 0} onchange={(e) => { pf.data.customMaxAreas.maxQuantity = Math.max(0, parseInt((e.target as HTMLInputElement).value) || 0); markChanged(); }} class="w-full text-xs" />
                      </div>
                      <div class="flex flex-col gap-0.5">
                        <span class="text-[9px] text-zinc-500 uppercase font-semibold">Min Qty</span>
                        <input type="number" value={pf.data.customMaxAreas.minQuantity || 1} onchange={(e) => { pf.data.customMaxAreas.minQuantity = parseInt((e.target as HTMLInputElement).value) || 1; markChanged(); }} class="w-full text-xs" />
                      </div>
                      <div class="flex flex-col gap-0.5">
                        <span class="text-[9px] text-zinc-500 uppercase font-semibold">Hint Lang Key</span>
                        <LangKeySelect value={pf.data.customMaxAreas.hintLangKey || ""} {lang} {localizationData} onchange={(v) => { pf.data.customMaxAreas.hintLangKey = v; markChanged(); }} oncreatekey={(k) => { api.addLocalizationKey(modPath, k, "").then(() => load()); }} />
                      </div>
                      <div class="flex flex-col gap-0.5">
                        <span class="text-[9px] text-zinc-500 uppercase font-semibold">Sound Asset</span>
                        <input type="text" value={pf.data.customMaxAreas.soundAsset || ""} onchange={(e) => { pf.data.customMaxAreas.soundAsset = (e.target as HTMLInputElement).value; markChanged(); }} class="w-full text-xs font-mono" placeholder="game:sounds/effect/coin" />
                      </div>
                      <div class="flex flex-col gap-0.5">
                        <span class="text-[9px] text-zinc-500 uppercase font-semibold">Notify Lang Key</span>
                        <LangKeySelect value={pf.data.customMaxAreas.notifyLangKey || ""} {lang} {localizationData} onchange={(v) => { pf.data.customMaxAreas.notifyLangKey = v; markChanged(); }} oncreatekey={(k) => { api.addLocalizationKey(modPath, k, "").then(() => load()); }} />
                      </div>
                    </div>
                  </div>
                {/if}
                <!-- Categories -->
                <div class="border border-zinc-800 rounded-md p-3 space-y-2">
                  <div class="flex items-center gap-2">
                    <span class="text-xs font-semibold text-zinc-300">{t("shops.categories", lang)}</span>
                    <button onclick={() => { if (!pf.data.categories) pf.data.categories = []; pf.data.categories.push({ id: "cat-" + Date.now(), titleLangKey: "" }); markChanged(); privateFiles = [...privateFiles]; }} class="text-emerald-400 hover:text-emerald-300"><Plus size={12} /></button>
                  </div>
                  {#each pf.data.categories || [] as cat, cIdx}
                    <div class="flex items-center gap-2 bg-zinc-950 border border-zinc-800 rounded px-2 py-1.5">
                      <input type="text" value={cat.id || ""} onchange={(e) => { cat.id = (e.target as HTMLInputElement).value; markChanged(); }} class="w-32 text-xs font-mono bg-zinc-900 border border-zinc-700 rounded px-2 py-1" placeholder="cat-id" />
                      <LangKeySelect value={cat.titleLangKey || ""} {lang} {localizationData} onchange={(v) => { cat.titleLangKey = v; markChanged(); }} oncreatekey={(k) => { api.addLocalizationKey(modPath, k, "").then(() => load()); }} />
                      <button onclick={() => { pf.data.categories.splice(cIdx, 1); markChanged(); privateFiles = [...privateFiles]; }} class="p-0.5 text-zinc-500 hover:text-red-400"><X size={12} /></button>
                    </div>
                  {/each}
                </div>
                <!-- Items -->
                <div class="border border-zinc-800 rounded-md p-3 space-y-2">
                  <div class="flex items-center gap-2">
                    <span class="text-xs font-semibold text-zinc-300">{t("shops.items2", lang)} ({(pf.data.items || []).length})</span>
                    <button onclick={() => { if (!pf.data.items) pf.data.items = []; pf.data.items.push({ id: "item-" + Date.now(), titleLangKey: "", cost: 1, maxPurchases: 0, restockHours: 0, cooldownHours: 0, confirmBeforeBuy: false }); markChanged(); privateFiles = [...privateFiles]; }} class="text-emerald-400 hover:text-emerald-300"><Plus size={12} /></button>
                  </div>
                  {#each pf.data.items || [] as item, iIdx}
                    <div class="bg-zinc-950 border border-zinc-800 rounded p-3 space-y-2">
                      <div class="flex items-center gap-2">
                        <input type="text" value={item.id || ""} onchange={(e) => { item.id = (e.target as HTMLInputElement).value; markChanged(); }} class="flex-1 text-xs font-mono bg-zinc-900 border border-zinc-700 rounded px-2 py-1 text-amber-400" placeholder="item-id" />
                        <input type="number" value={item.cost || 0} onchange={(e) => { item.cost = parseInt((e.target as HTMLInputElement).value) || 0; markChanged(); }} class="w-20 text-xs bg-zinc-900 border border-zinc-700 rounded px-2 py-1 text-amber-400" placeholder="cost" />
                        <button onclick={() => { pf.data.items.splice(iIdx, 1); markChanged(); privateFiles = [...privateFiles]; }} class="p-0.5 text-zinc-500 hover:text-red-400"><X size={12} /></button>
                      </div>
                      <div class="grid grid-cols-2 lg:grid-cols-3 gap-2">
                        <div class="flex flex-col gap-0.5">
                          <span class="text-[9px] text-zinc-500 uppercase font-semibold">Title Lang Key</span>
                          <LangKeySelect value={item.titleLangKey || ""} {lang} {localizationData} onchange={(v) => { item.titleLangKey = v; markChanged(); }} oncreatekey={(k) => { api.addLocalizationKey(modPath, k, "").then(() => load()); }} />
                        </div>
                        <div class="flex flex-col gap-0.5">
                          <span class="text-[9px] text-zinc-500 uppercase font-semibold">Subtitle Lang Key</span>
                          <LangKeySelect value={item.subtitleLangKey || ""} {lang} {localizationData} onchange={(v) => { item.subtitleLangKey = v; markChanged(); }} oncreatekey={(k) => { api.addLocalizationKey(modPath, k, "").then(() => load()); }} />
                        </div>
                        <div class="flex flex-col gap-0.5">
                          <span class="text-[9px] text-zinc-500 uppercase font-semibold">Category</span>
                          <input type="text" value={item.category || ""} onchange={(e) => { item.category = (e.target as HTMLInputElement).value; markChanged(); }} class="w-full text-xs font-mono bg-zinc-900 border border-zinc-700 rounded px-2 py-1" placeholder="cat-id" />
                        </div>
                        <div class="flex flex-col gap-0.5">
                          <span class="text-[9px] text-zinc-500 uppercase font-semibold">Icon Item Code</span>
                          <ItemPicker value={item.iconItemCode || ""} {modPath} {lang} onchange={(v) => { item.iconItemCode = v; markChanged(); }} className="w-full text-xs font-mono" />
                        </div>
                        <div class="flex flex-col gap-0.5">
                          <span class="text-[9px] text-zinc-500 uppercase font-semibold">Icon Ucontents</span>
                          <input type="text" value={item.iconUcontents || ""} onchange={(e) => { item.iconUcontents = (e.target as HTMLInputElement).value; markChanged(); }} class="w-full text-xs font-mono bg-zinc-900 border border-zinc-700 rounded px-2 py-1" placeholder="ciderportion-rye" />
                        </div>
                        <div class="flex flex-col gap-0.5">
                          <span class="text-[9px] text-zinc-500 uppercase font-semibold">Quantity (null=auto)</span>
                          <input type="number" value={item.quantity ?? ""} onchange={(e) => { const v = (e.target as HTMLInputElement).value; item.quantity = v === "" ? null : parseInt(v); markChanged(); }} class="w-full text-xs bg-zinc-900 border border-zinc-700 rounded px-2 py-1" placeholder="auto" />
                        </div>
                      </div>
                      <div class="grid grid-cols-2 lg:grid-cols-4 gap-2">
                        <div class="flex flex-col gap-0.5">
                          <span class="text-[9px] text-zinc-500 uppercase font-semibold">Max Purchases</span>
                          <input type="number" value={item.maxPurchases || 0} onchange={(e) => { item.maxPurchases = parseInt((e.target as HTMLInputElement).value) || 0; markChanged(); }} class="w-full text-xs" placeholder="0=unlimited" />
                        </div>
                        <div class="flex flex-col gap-0.5">
                          <span class="text-[9px] text-zinc-500 uppercase font-semibold">Restock Hours</span>
                          <input type="number" step="0.1" value={item.restockHours || 0} onchange={(e) => { item.restockHours = parseFloat((e.target as HTMLInputElement).value) || 0; markChanged(); }} class="w-full text-xs" />
                        </div>
                        <div class="flex flex-col gap-0.5">
                          <span class="text-[9px] text-zinc-500 uppercase font-semibold">Cooldown Hours</span>
                          <input type="number" step="0.1" value={item.cooldownHours || 0} onchange={(e) => { item.cooldownHours = parseFloat((e.target as HTMLInputElement).value) || 0; markChanged(); }} class="w-full text-xs" />
                        </div>
                        <div class="flex flex-col gap-0.5">
                          <span class="text-[9px] text-zinc-500 uppercase font-semibold">Add Allowance</span>
                          <input type="number" value={item.addAllowance || 0} onchange={(e) => { item.addAllowance = parseInt((e.target as HTMLInputElement).value) || 0; markChanged(); }} class="w-full text-xs" />
                        </div>
                        <div class="flex flex-col gap-0.5">
                          <span class="text-[9px] text-zinc-500 uppercase font-semibold">Add Max Areas</span>
                          <input type="number" value={item.addMaxAreas || 0} onchange={(e) => { item.addMaxAreas = parseInt((e.target as HTMLInputElement).value) || 0; markChanged(); }} class="w-full text-xs" />
                        </div>
                        <div class="flex flex-col gap-0.5">
                          <span class="text-[9px] text-zinc-500 uppercase font-semibold">Required Quest</span>
                          <AutocompleteInput value={item.requiredQuest || ""} suggestions={questIds} placeholder="quest id" className="w-full text-xs font-mono bg-zinc-900 border border-zinc-700 rounded px-2 py-1" onchange={(v) => { item.requiredQuest = v; markChanged(); }} />
                        </div>
                        <div class="flex flex-col gap-0.5">
                          <span class="text-[9px] text-zinc-500 uppercase font-semibold">Sound Asset</span>
                          <input type="text" value={item.soundAsset || ""} onchange={(e) => { item.soundAsset = (e.target as HTMLInputElement).value; markChanged(); }} class="w-full text-xs font-mono bg-zinc-900 border border-zinc-700 rounded px-2 py-1" />
                        </div>
                        <div class="flex flex-col gap-0.5">
                          <span class="text-[9px] text-zinc-500 uppercase font-semibold">Notify Lang Key</span>
                          <LangKeySelect value={item.notifyLangKey || ""} {lang} {localizationData} onchange={(v) => { item.notifyLangKey = v; markChanged(); }} oncreatekey={(k) => { api.addLocalizationKey(modPath, k, "").then(() => load()); }} />
                        </div>
                      </div>
                      <div class="grid grid-cols-2 gap-2">
                        <div class="flex flex-col gap-0.5">
                          <span class="text-[9px] text-zinc-500 uppercase font-semibold">Tooltip Lang Key</span>
                          <LangKeySelect value={item.tooltipLangKey || ""} {lang} {localizationData} onchange={(v) => { item.tooltipLangKey = v; markChanged(); }} oncreatekey={(k) => { api.addLocalizationKey(modPath, k, "").then(() => load()); }} />
                        </div>
                        <div class="flex items-end gap-3 pb-1">
                          <BoolToggle value={item.confirmBeforeBuy || false} onchange={(v) => { item.confirmBeforeBuy = v; markChanged(); }} label="Confirm Before Buy" description="" />
                        </div>
                      </div>
                      <!-- Required Reputation -->
                      <div class="border-t border-zinc-800 pt-2">
                        <div class="flex items-center gap-2 mb-1">
                          <span class="text-[9px] text-zinc-500 uppercase font-semibold">Required Reputation</span>
                          <button onclick={() => { item.requiredReputation = item.requiredReputation || { id: "", scope: "npc", min: 0 }; markChanged(); privateFiles = [...privateFiles]; }} class="text-emerald-400 hover:text-emerald-300"><Plus size={10} /></button>
                          {#if item.requiredReputation}
                            <button onclick={() => { delete item.requiredReputation; markChanged(); privateFiles = [...privateFiles]; }} class="text-zinc-500 hover:text-red-400"><X size={10} /></button>
                          {/if}
                        </div>
                        {#if item.requiredReputation}
                          <div class="grid grid-cols-3 gap-2">
                            <input type="text" value={item.requiredReputation.id || ""} onchange={(e) => { item.requiredReputation.id = (e.target as HTMLInputElement).value; markChanged(); }} class="text-xs font-mono bg-zinc-900 border border-zinc-700 rounded px-2 py-1" placeholder="rep id" />
                            <select value={item.requiredReputation.scope || "npc"} onchange={(e) => { item.requiredReputation.scope = (e.target as HTMLSelectElement).value; markChanged(); }} class="text-xs bg-zinc-900 border border-zinc-700 rounded px-2 py-1">
                              <option value="npc">npc</option>
                              <option value="faction">faction</option>
                            </select>
                            <input type="number" value={item.requiredReputation.min || 0} onchange={(e) => { item.requiredReputation.min = parseInt((e.target as HTMLInputElement).value) || 0; markChanged(); }} class="text-xs bg-zinc-900 border border-zinc-700 rounded px-2 py-1" placeholder="min" />
                          </div>
                        {/if}
                      </div>
                      <!-- Required Item -->
                      <div class="border-t border-zinc-800 pt-2">
                        <div class="flex items-center gap-2 mb-1">
                          <span class="text-[9px] text-zinc-500 uppercase font-semibold">Required Item (not consumed)</span>
                          <button onclick={() => { item.requiredItem = item.requiredItem || { code: "", amount: 1 }; markChanged(); privateFiles = [...privateFiles]; }} class="text-emerald-400 hover:text-emerald-300"><Plus size={10} /></button>
                          {#if item.requiredItem}
                            <button onclick={() => { delete item.requiredItem; markChanged(); privateFiles = [...privateFiles]; }} class="text-zinc-500 hover:text-red-400"><X size={10} /></button>
                          {/if}
                        </div>
                        {#if item.requiredItem}
                          <div class="flex items-center gap-2">
                            <ItemPicker value={item.requiredItem.code || ""} {modPath} {lang} onchange={(v) => { item.requiredItem.code = v; markChanged(); }} className="flex-1 text-xs font-mono" />
                            <input type="number" value={item.requiredItem.amount || 1} onchange={(e) => { item.requiredItem.amount = parseInt((e.target as HTMLInputElement).value) || 1; markChanged(); }} class="w-20 text-xs bg-zinc-900 border border-zinc-700 rounded px-2 py-1" />
                          </div>
                        {/if}
                      </div>
                      <!-- Discount Item -->
                      <div class="border-t border-zinc-800 pt-2">
                        <div class="flex items-center gap-2 mb-1">
                          <span class="text-[9px] text-zinc-500 uppercase font-semibold">Discount Item</span>
                          <button onclick={() => { item.discountItem = item.discountItem || { code: "", amount: 1, discountedCost: 0, consume: true }; markChanged(); privateFiles = [...privateFiles]; }} class="text-emerald-400 hover:text-emerald-300"><Plus size={10} /></button>
                          {#if item.discountItem}
                            <button onclick={() => { delete item.discountItem; markChanged(); privateFiles = [...privateFiles]; }} class="text-zinc-500 hover:text-red-400"><X size={10} /></button>
                          {/if}
                        </div>
                        {#if item.discountItem}
                          <div class="grid grid-cols-2 lg:grid-cols-4 gap-2">
                            <ItemPicker value={item.discountItem.code || ""} {modPath} {lang} onchange={(v) => { item.discountItem.code = v; markChanged(); }} className="text-xs font-mono" />
                            <input type="number" value={item.discountItem.amount || 1} onchange={(e) => { item.discountItem.amount = parseInt((e.target as HTMLInputElement).value) || 1; markChanged(); }} class="text-xs bg-zinc-900 border border-zinc-700 rounded px-2 py-1" placeholder="amount" />
                            <input type="number" value={item.discountItem.discountedCost || 0} onchange={(e) => { item.discountItem.discountedCost = parseInt((e.target as HTMLInputElement).value) || 0; markChanged(); }} class="text-xs bg-zinc-900 border border-zinc-700 rounded px-2 py-1" placeholder="disc cost" />
                            <div class="flex items-center gap-2">
                              <BoolToggle value={item.discountItem.consume ?? true} onchange={(v) => { item.discountItem.consume = v; markChanged(); }} label="Consume" description="" />
                              <BoolToggle value={item.discountItem.requireEmpty || false} onchange={(v) => { item.discountItem.requireEmpty = v; markChanged(); }} label="Req Empty" description="" />
                            </div>
                          </div>
                        {/if}
                      </div>
                      <!-- Rewards -->
                      <div class="border-t border-zinc-800 pt-2">
                        <div class="flex items-center gap-2 mb-1">
                          <span class="text-[9px] text-zinc-500 uppercase font-semibold">Rewards (action format)</span>
                          <button onclick={() => { if (!item.rewards) item.rewards = []; item.rewards.push({ action: "giveitem", args: ["game:item", "1"] }); markChanged(); privateFiles = [...privateFiles]; }} class="text-emerald-400 hover:text-emerald-300"><Plus size={10} /></button>
                        </div>
                        {#each item.rewards || [] as reward, rIdx}
                          <div class="flex items-center gap-2 mb-1">
                            <input type="text" value={reward.action || ""} onchange={(e) => { reward.action = (e.target as HTMLInputElement).value; markChanged(); }} class="w-32 text-[10px] font-mono bg-zinc-900 border border-zinc-700 rounded px-2 py-1 text-amber-400" placeholder="giveitem" />
                            <input type="text" value={(reward.args || []).join(",") } onchange={(e) => { reward.args = (e.target as HTMLInputElement).value.split(",").map((s: string) => s.trim()); markChanged(); }} class="flex-1 text-[10px] font-mono bg-zinc-900 border border-zinc-700 rounded px-2 py-1" placeholder="arg1,arg2" />
                            <button onclick={() => { item.rewards.splice(rIdx, 1); markChanged(); privateFiles = [...privateFiles]; }} class="p-0.5 text-zinc-500 hover:text-red-400"><X size={10} /></button>
                          </div>
                        {/each}
                      </div>
                    </div>
                  {/each}
                </div>
              </div>
            {/each}
          {/if}
        </div>
      </div>
    {/if}
  {:else if tab === "reroll" && rerollConfig}
    <div class="flex-1 overflow-y-auto p-6">
      <div class="max-w-3xl space-y-4">
        <div class="flex items-center justify-between">
          <h3 class="text-base font-semibold text-zinc-100 flex items-center gap-2"><Shuffle size={18} class="text-amber-400" />Reroll Groups ({rerollConfig.rerollGroups.length})</h3>
          <button onclick={addRerollGroup} class="flex items-center gap-1 bg-emerald-500/10 hover:bg-emerald-500/20 border border-emerald-500/30 text-emerald-400 px-2.5 py-1 rounded text-xs"><Plus size={12} /> Add</button>
        </div>
        {#each rerollConfig.rerollGroups as group, gIdx}
          <div class="border border-zinc-800 rounded-lg p-4 space-y-3">
            <div class="flex items-center justify-between">
              <span class="font-mono text-sm text-zinc-200">{group.id}</span>
              <button onclick={() => removeRerollGroup(gIdx)} class="text-zinc-500 hover:text-red-400"><Trash2 size={13} /></button>
            </div>
            <div class="grid grid-cols-3 gap-3">
              <div><span class="text-[10px] text-zinc-500 uppercase block mb-0.5">ID</span><input type="text" value={group.id} onchange={(e) => { group.id = (e.target as HTMLInputElement).value; markChanged(); }} class="w-full text-xs font-mono" /></div>
              <div><span class="text-[10px] text-zinc-500 uppercase block mb-0.5">Name</span><input type="text" value={group.name} onchange={(e) => { group.name = (e.target as HTMLInputElement).value; markChanged(); }} class="w-full text-xs" /></div>
              <div><span class="text-[10px] text-zinc-500 uppercase block mb-0.5">Items Required</span><input type="number" value={group.itemsRequired} onchange={(e) => { group.itemsRequired = parseInt((e.target as HTMLInputElement).value) || 2; markChanged(); }} class="w-full text-xs" /></div>
            </div>
            <div>
              <div class="flex items-center justify-between mb-1.5">
                <span class="text-[10px] text-zinc-500 uppercase">Reward Items ({(group.rewardItems||[]).length})</span>
                <button onclick={() => addRerollReward(gIdx)} class="text-[10px] text-emerald-400 hover:text-emerald-300">+ add</button>
              </div>
              <div class="space-y-1">
                {#each group.rewardItems || [] as item, rIdx}
                  <div class="flex items-center gap-2">
                    <ItemPicker value={item} {modPath} {lang} onchange={(v) => { group.rewardItems[rIdx] = v; markChanged(); }} className="flex-1 text-xs font-mono" />
                    <button onclick={() => removeRerollReward(gIdx, rIdx)} class="text-zinc-600 hover:text-red-400"><X size={12} /></button>
                  </div>
                {/each}
              </div>
            </div>
          </div>
        {/each}
      </div>
    </div>
  {:else if tab === "promo" && promoConfig}
    <div class="flex-1 overflow-y-auto p-6">
      <div class="max-w-4xl">
        <div class="flex items-center justify-between mb-4">
          <h3 class="text-base font-semibold text-zinc-100 flex items-center gap-2"><Ticket size={18} class="text-purple-400" />Promo Codes ({promoConfig.codes.length})</h3>
          <button onclick={addPromoCode} class="flex items-center gap-1 bg-emerald-500/10 hover:bg-emerald-500/20 border border-emerald-500/30 text-emerald-400 px-2.5 py-1 rounded text-xs"><Plus size={12} /> Add</button>
        </div>
        {#if promoConfig.settings}
          <div class="grid grid-cols-2 lg:grid-cols-4 gap-3 mb-4 bg-zinc-900/50 border border-zinc-800 rounded-lg p-3">
            <div><span class="text-[10px] text-zinc-500 uppercase block mb-0.5">Max Attempts/Min</span><input type="number" value={promoConfig.settings.maxAttemptsPerMinute || 5} onchange={(e) => { promoConfig.settings.maxAttemptsPerMinute = parseInt((e.target as HTMLInputElement).value) || 5; markChanged(); }} class="w-full text-xs" /></div>
            <div><span class="text-[10px] text-zinc-500 uppercase block mb-0.5">Lockout Minutes</span><input type="number" value={promoConfig.settings.lockoutMinutes || 10} onchange={(e) => { promoConfig.settings.lockoutMinutes = parseInt((e.target as HTMLInputElement).value) || 10; markChanged(); }} class="w-full text-xs" /></div>
            <div><span class="text-[10px] text-zinc-500 uppercase block mb-0.5">Lockout Threshold</span><input type="number" value={promoConfig.settings.lockoutThreshold || 15} onchange={(e) => { promoConfig.settings.lockoutThreshold = parseInt((e.target as HTMLInputElement).value) || 15; markChanged(); }} class="w-full text-xs" /></div>
            <div><span class="text-[10px] text-zinc-500 uppercase block mb-0.5">Case Insensitive</span><select value={promoConfig.settings.caseInsensitive ? "true" : "false"} onchange={(e) => { promoConfig.settings.caseInsensitive = (e.target as HTMLSelectElement).value === "true"; markChanged(); }} class="w-full text-xs bg-zinc-900 border border-zinc-800 rounded px-2 py-1 text-zinc-300"><option value="true">Yes</option><option value="false">No</option></select></div>
          </div>
        {/if}
        <div class="flex gap-4">
          <div class="w-56 space-y-1 shrink-0">
            {#each promoConfig.codes as code, idx}
              <button onclick={() => selectedPromo = idx} class="w-full text-left px-3 py-2 rounded-md text-xs transition-colors {selectedPromo === idx ? 'bg-purple-500/10 text-purple-400 border border-purple-500/30' : 'text-zinc-400 hover:bg-zinc-900 border border-transparent'} {!code.enabled ? 'opacity-40' : ''}">
                <div class="font-mono font-semibold truncate">{code.code}</div>
                <div class="text-[10px] text-zinc-600 mt-0.5">{code.type} · {(code.rewards||[]).length} rewards</div>
              </button>
            {/each}
          </div>
          {#if selectedPromo >= 0 && selectedPromo < promoConfig.codes.length}
            {@const code = promoConfig.codes[selectedPromo]}
            <div class="flex-1 border border-zinc-800 rounded-lg p-4 space-y-4">
              <div class="flex items-center justify-between">
                <span class="font-mono text-lg text-purple-400 font-bold">{code.code}</span>
                <button onclick={() => removePromoCode(selectedPromo)} class="text-zinc-500 hover:text-red-400 text-xs flex items-center gap-1"><Trash2 size={12} /> Delete</button>
              </div>
              <div class="grid grid-cols-2 gap-3">
                <div><span class="text-[10px] text-zinc-500 uppercase block mb-0.5">Code</span><input type="text" value={code.code} onchange={(e) => { code.code = (e.target as HTMLInputElement).value; markChanged(); promoConfig = {...promoConfig}; }} class="w-full text-xs font-mono" /></div>
                <div><span class="text-[10px] text-zinc-500 uppercase block mb-0.5">Type</span><select value={code.type} onchange={(e) => { code.type = (e.target as HTMLSelectElement).value; markChanged(); }} class="w-full text-xs bg-zinc-900 border border-zinc-800 rounded px-2 py-1 text-zinc-300"><option value="personal">personal</option><option value="single">single</option><option value="multi">multi</option><option value="unlimited">unlimited</option></select></div>
                <div><span class="text-[10px] text-zinc-500 uppercase block mb-0.5">Message</span><input type="text" value={code.message || ""} onchange={(e) => { code.message = (e.target as HTMLInputElement).value; markChanged(); }} class="w-full text-xs" placeholder="Message shown to player" /></div>
                <div><span class="text-[10px] text-zinc-500 uppercase block mb-0.5">Enabled</span><select value={code.enabled ? "true" : "false"} onchange={(e) => { code.enabled = (e.target as HTMLSelectElement).value === "true"; markChanged(); promoConfig = {...promoConfig}; }} class="w-full text-xs bg-zinc-900 border border-zinc-800 rounded px-2 py-1 text-zinc-300"><option value="true">Yes</option><option value="false">No</option></select></div>
                <div><span class="text-[10px] text-zinc-500 uppercase block mb-0.5">Max Uses (multi type)</span><input type="number" value={code.maxUses || 0} onchange={(e) => { code.maxUses = parseInt((e.target as HTMLInputElement).value) || 0; markChanged(); }} class="w-full text-xs" placeholder="0=unlimited" /></div>
              </div>
              <!-- Conditions -->
              <div class="border border-zinc-800 rounded-md p-3 space-y-2">
                <span class="text-xs font-semibold text-zinc-300">{t("shops.conditions", lang)}</span>
                <div class="grid grid-cols-2 gap-2">
                  <div><span class="text-[9px] text-zinc-500 uppercase block mb-0.5">Valid From (UTC)</span><input type="text" value={code.conditions?.validFrom || ""} onchange={(e) => { if (!code.conditions) code.conditions = {}; code.conditions.validFrom = (e.target as HTMLInputElement).value || undefined; markChanged(); }} class="w-full text-xs font-mono" placeholder="2025-01-01T00:00:00Z" /></div>
                  <div><span class="text-[9px] text-zinc-500 uppercase block mb-0.5">Valid Until (UTC)</span><input type="text" value={code.conditions?.validUntil || ""} onchange={(e) => { if (!code.conditions) code.conditions = {}; code.conditions.validUntil = (e.target as HTMLInputElement).value || undefined; markChanged(); }} class="w-full text-xs font-mono" placeholder="2025-12-31T23:59:59Z" /></div>
                </div>
                <div>
                  <div class="flex items-center gap-2 mb-1">
                    <span class="text-[9px] text-zinc-500 uppercase font-semibold">Required Quests</span>
                    <button onclick={() => { if (!code.conditions) code.conditions = {}; if (!code.conditions.requiredQuests) code.conditions.requiredQuests = []; code.conditions.requiredQuests.push(""); markChanged(); promoConfig = {...promoConfig}; }} class="text-emerald-400 hover:text-emerald-300"><Plus size={10} /></button>
                  </div>
                  {#each code.conditions?.requiredQuests || [] as rq, rqIdx}
                    <div class="flex items-center gap-2 mb-1">
                      <AutocompleteInput value={rq} suggestions={questIds} placeholder="quest-id" className="flex-1 text-xs font-mono bg-zinc-900 border border-zinc-700 rounded px-2 py-1" onchange={(v) => { code.conditions.requiredQuests[rqIdx] = v; markChanged(); }} />
                      <button onclick={() => { code.conditions.requiredQuests.splice(rqIdx, 1); markChanged(); promoConfig = {...promoConfig}; }} class="p-0.5 text-zinc-500 hover:text-red-400"><X size={10} /></button>
                    </div>
                  {/each}
                </div>
              </div>
              <div>
                <div class="flex items-center justify-between mb-2">
                  <span class="text-sm font-semibold text-zinc-200 flex items-center gap-2"><Gift size={14} class="text-emerald-400" /> Rewards ({(code.rewards||[]).length})</span>
                  <button onclick={() => addPromoReward(selectedPromo)} class="text-[10px] text-emerald-400 hover:text-emerald-300 flex items-center gap-1"><Plus size={11} /> Add reward</button>
                </div>
                <div class="space-y-2">
                  {#each code.rewards || [] as reward, rIdx}
                    <div class="flex items-center gap-2 bg-zinc-900 border border-zinc-800 rounded-md px-3 py-2">
                      <select value={reward.type || "item"} onchange={(e) => { reward.type = (e.target as HTMLSelectElement).value; markChanged(); }} class="text-xs bg-zinc-800 border border-zinc-700 rounded px-1.5 py-0.5 text-zinc-300 w-24">
                        <option value="item">Item</option>
                        <option value="actionItem">Action Item</option>
                        <option value="quest">Quest</option>
                        <option value="reputation">Reputation</option>
                      </select>
                      {#if reward.type === "actionItem"}
                        <ItemPicker value={reward.itemId || ""} {modPath} {lang} onchange={(v) => { reward.itemId = v; markChanged(); }} className="flex-1 text-xs font-mono" placeholder="action item id" />
                        <input type="number" value={reward.amount || 1} onchange={(e) => { reward.amount = parseInt((e.target as HTMLInputElement).value) || 1; markChanged(); }} class="w-14 text-xs text-center" />
                        <select value={reward.applyQuality ? "true" : "false"} onchange={(e) => { reward.applyQuality = (e.target as HTMLSelectElement).value === "true"; markChanged(); }} class="text-[10px] bg-zinc-800 border border-zinc-700 rounded px-1 py-0.5 text-zinc-300"><option value="false">no q-roll</option><option value="true">q-roll</option></select>
                        <select value={reward.forceQuality || ""} onchange={(e) => { reward.forceQuality = (e.target as HTMLSelectElement).value || undefined; markChanged(); }} class="w-20 text-[10px] bg-zinc-800 border border-zinc-700 rounded px-1 py-0.5 text-zinc-300"><option value="">auto</option><option value="1">tier 1</option><option value="2">tier 2</option><option value="3">tier 3</option><option value="4">tier 4</option><option value="5">tier 5</option></select>
                      {:else if reward.type === "quest"}
                        <AutocompleteInput value={reward.questId || ""} suggestions={questIds} placeholder="quest id" className="flex-1 text-xs font-mono" onchange={(v) => { reward.questId = v; markChanged(); }} />
                      {:else if reward.type === "reputation"}
                        <select value={reward.reputationType || "npc"} onchange={(e) => { reward.reputationType = (e.target as HTMLSelectElement).value; markChanged(); }} class="text-[10px] bg-zinc-800 border border-zinc-700 rounded px-1 py-0.5 text-zinc-300"><option value="npc">npc</option><option value="faction">faction</option></select>
                        <input type="text" value={reward.reputationId || ""} onchange={(e) => { reward.reputationId = (e.target as HTMLInputElement).value; markChanged(); }} class="flex-1 text-xs font-mono" placeholder="reputation id" />
                        <input type="number" value={reward.reputationAmount || 0} onchange={(e) => { reward.reputationAmount = parseInt((e.target as HTMLInputElement).value) || 0; markChanged(); }} class="w-14 text-xs text-center" />
                      {:else}
                        <ItemPicker value={reward.itemCode || reward.itemId || ""} {modPath} {lang} onchange={(v) => { reward.itemCode = v; markChanged(); }} className="flex-1 text-xs font-mono" />
                        <span class="text-[10px] text-zinc-600">x</span>
                        <input type="number" value={reward.amount || 1} onchange={(e) => { reward.amount = parseInt((e.target as HTMLInputElement).value) || 1; markChanged(); }} class="w-14 text-xs text-center" />
                      {/if}
                      <button onclick={() => removePromoReward(selectedPromo, rIdx)} class="text-zinc-600 hover:text-red-400"><X size={12} /></button>
                    </div>
                  {/each}
                  {#if (code.rewards||[]).length === 0}
                    <div class="text-xs text-zinc-600 italic py-2">{t("shops.noRewardsClickToAdd", lang)}</div>
                  {/if}
                </div>
              </div>
            </div>
          {:else}
            <div class="flex-1 flex items-center justify-center text-zinc-600 text-sm">{t("shops.selectAPromoCode", lang)}</div>
          {/if}
        </div>
      </div>
    </div>
  {:else if tab === "quiz" && quizConfigs.length > 0}
    <div class="flex-1 overflow-y-auto p-6">
      <div class="max-w-3xl space-y-4">
        <h3 class="text-base font-semibold text-zinc-100 flex items-center gap-2"><HelpCircle size={18} class="text-amber-400" />Quizzes ({quizConfigs.length})</h3>
        {#each quizConfigs as quiz, qIdx}
          <div class="border border-zinc-800 rounded-lg p-4 space-y-4">
            <div class="flex items-center justify-between">
              <span class="font-mono text-sm text-amber-400 font-semibold">{quiz.data.id}</span>
              <span class="text-[10px] text-zinc-600">{quiz.path.split(/[\\/]/).pop()}</span>
            </div>
            <div class="grid grid-cols-2 lg:grid-cols-4 gap-3">
              <div><span class="text-[10px] text-zinc-500 uppercase block mb-0.5">ID</span><input type="text" value={quiz.data.id} onchange={(e) => { quiz.data.id = (e.target as HTMLInputElement).value; markChanged(); }} class="w-full text-xs font-mono" /></div>
              <div><span class="text-[10px] text-zinc-500 uppercase block mb-0.5">Questions</span><input type="number" value={quiz.data.questionCount} onchange={(e) => { quiz.data.questionCount = parseInt((e.target as HTMLInputElement).value) || 1; markChanged(); }} class="w-full text-xs" /></div>
              <div><span class="text-[10px] text-zinc-500 uppercase block mb-0.5">Needed Correct</span><input type="number" value={quiz.data.neededCorrect} onchange={(e) => { quiz.data.neededCorrect = parseInt((e.target as HTMLInputElement).value) || 1; markChanged(); }} class="w-full text-xs" /></div>
              <div><span class="text-[10px] text-zinc-500 uppercase block mb-0.5">Score Attribute</span><input type="text" value={quiz.data.scoreAttributeKey || ""} onchange={(e) => { quiz.data.scoreAttributeKey = (e.target as HTMLInputElement).value; markChanged(); }} class="w-full text-xs font-mono" placeholder="domain:key" /></div>
            </div>
            <div>
              <span class="text-[10px] text-zinc-500 uppercase block mb-1.5">{t("shops.correctAnswersPerQuestion", lang)}</span>
              <div class="flex flex-wrap gap-1.5">
                {#each quiz.data.correctOptions || [] as opt, oIdx}
                  <div class="flex items-center gap-1 bg-amber-500/10 border border-amber-500/30 rounded px-2 py-1">
                    <span class="text-[10px] text-zinc-500">Q{oIdx + 1}:</span>
                    <input type="number" value={opt} onchange={(e) => { quiz.data.correctOptions[oIdx] = parseInt((e.target as HTMLInputElement).value) || 0; markChanged(); }} class="w-8 text-xs text-center bg-transparent border-none p-0 text-amber-400 font-semibold focus:ring-0" />
                    <button onclick={() => { quiz.data.correctOptions.splice(oIdx, 1); markChanged(); quizConfigs = [...quizConfigs]; }} class="text-zinc-600 hover:text-red-400"><X size={10} /></button>
                  </div>
                {/each}
                <button onclick={() => { if (!quiz.data.correctOptions) quiz.data.correctOptions = []; quiz.data.correctOptions.push(1); markChanged(); quizConfigs = [...quizConfigs]; }} class="text-[10px] text-emerald-400 border border-dashed border-emerald-500/30 rounded px-2 py-1 hover:bg-emerald-500/10">+ Q{(quiz.data.correctOptions||[]).length + 1}</button>
              </div>
            </div>
            <div>
              <span class="text-[10px] text-zinc-500 uppercase block mb-1.5">{t("shops.resultThresholdsScore", lang)}</span>
              <div class="flex flex-wrap gap-1.5">
                {#each quiz.data.resultBodyScoreThresholds || [] as thr, tIdx}
                  <div class="flex items-center gap-1 bg-amber-500/10 border border-amber-500/30 rounded px-2 py-1">
                    <span class="text-[10px] text-zinc-500">{t("shops.lv", lang)}{tIdx + 1}:</span>
                    <input type="number" value={thr} onchange={(e) => { quiz.data.resultBodyScoreThresholds[tIdx] = parseInt((e.target as HTMLInputElement).value) || 0; markChanged(); }} class="w-10 text-xs text-center bg-transparent border-none p-0 text-amber-400 font-semibold focus:ring-0" />
                    <button onclick={() => { quiz.data.resultBodyScoreThresholds.splice(tIdx, 1); markChanged(); quizConfigs = [...quizConfigs]; }} class="text-zinc-600 hover:text-red-400"><X size={10} /></button>
                  </div>
                {/each}
                <button onclick={() => { if (!quiz.data.resultBodyScoreThresholds) quiz.data.resultBodyScoreThresholds = []; const last = quiz.data.resultBodyScoreThresholds[quiz.data.resultBodyScoreThresholds.length - 1] || 0; quiz.data.resultBodyScoreThresholds.push(last + 3); markChanged(); quizConfigs = [...quizConfigs]; }} class="text-[10px] text-emerald-400 border border-dashed border-emerald-500/30 rounded px-2 py-1 hover:bg-emerald-500/10">+ threshold</button>
              </div>
              <div class="text-[10px] text-zinc-600 mt-1">{t("shops.playerGetsResultLevelIf", lang)}</div>
            </div>
          </div>
        {/each}
      </div>
    </div>
  {:else if tab === "reroll" || tab === "promo" || tab === "quiz"}
    <div class="flex-1 flex items-center justify-center text-sm text-zinc-500 italic">{t("miscconfigs.configNotFound", lang)}</div>
  {:else}
    <div class="flex-1 flex items-center justify-center text-sm text-zinc-500 italic">{t("shops.noShopFilesFound", lang)}</div>
  {/if}
</div>
