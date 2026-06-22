<script lang="ts">
  import { RefreshCw, Save, Plus, X, AlertCircle, Trash2, Store, ChevronDown, ChevronRight, Package, Boxes } from "@lucide/svelte";
  import { saveJsonFile, api } from "../lib/fileService";
  import { t, type Lang } from "../lib/i18n";
  import LangKeySelect from "./LangKeySelect.svelte";

  interface Props { modPath: string; lang: Lang; }
  let { modPath, lang }: Props = $props();

  let shopFiles = $state<{ path: string; data: any }[]>([]);
  let privateFiles = $state<{ path: string; data: any }[]>([]);
  let localizationData = $state<Record<string, Record<string, string>>>({});
  let loading = $state(false);
  let error = $state("");
  let unsaved = $state(false);
  let saveStatus = $state("");
  let tab = $state<"shops" | "private">("shops");
  let selectedShop = $state(0);
  let expandedShops = $state<Set<number>>(new Set([0]));
  let expandedItems = $state<Set<string>>(new Set());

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
      const [s, p, loc] = await Promise.all([api.loadShops(modPath), api.loadPrivateShops(modPath), api.loadLocalization(modPath)]);
      shopFiles = s.map((r: any) => ({ path: r.path, data: r.data }));
      privateFiles = p.map((r: any) => ({ path: r.path, data: r.data }));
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
      for (const f of shopFiles) await saveJsonFile(f.path, f.data, false);
      for (const f of privateFiles) await saveJsonFile(f.path, f.data, false);
      unsaved = false; saveStatus = lang === "ru" ? "Сохранено" : "Saved";
      setTimeout(() => saveStatus = "", 3000);
    } catch (e: any) { saveStatus = `Error: ${e?.message || e}`; }
  }

  function currentShops() {
    if (tab === "shops") return shopFiles;
    return privateFiles;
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
    else f.data.shops[sIdx].cases = { pity: { radiantOpens: 0, abyssalOpens: 0 }, qualityWeights: { "1": [60, 30, 8, 2] } };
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

  $effect(() => { if (modPath) load(); });
</script>

<div class="h-full flex flex-col">
  <div class="flex items-center gap-3 px-6 py-3 border-b border-zinc-800 bg-zinc-950">
    <h2 class="text-sm font-semibold text-zinc-100 flex items-center gap-2"><Store size={16} class="text-emerald-400" />{lang === "ru" ? "Магазины" : "Shops"}</h2>
    <div class="flex items-center gap-0.5 bg-zinc-900 border border-zinc-800 rounded-md p-0.5 ml-3">
      <button onclick={() => { tab = "shops"; selectedShop = 0; }} class="px-2.5 py-1 rounded text-xs font-medium transition-colors {tab === 'shops' ? 'bg-zinc-700 text-zinc-100' : 'text-zinc-500 hover:text-zinc-300'}">{lang === "ru" ? "Магазины" : "Shops"}</button>
      <button onclick={() => { tab = "private"; selectedShop = 0; }} class="px-2.5 py-1 rounded text-xs font-medium transition-colors {tab === 'private' ? 'bg-zinc-700 text-zinc-100' : 'text-zinc-500 hover:text-zinc-300'}">{lang === "ru" ? "Приватные" : "Private"}</button>
    </div>
    {#if currentShops().length > 1}
      <div class="flex gap-1 ml-2">
        {#each currentShops() as f, i}
          <button onclick={() => selectedShop = i} class="px-2 py-1 rounded text-xs font-medium transition-colors {selectedShop === i ? 'bg-zinc-700 text-zinc-100' : 'text-zinc-500 hover:text-zinc-300'}">{f.path.split(/[\\/]/).pop()}</button>
        {/each}
      </div>
    {/if}
    <div class="flex items-center gap-2 ml-auto">
      <button onclick={load} disabled={loading} class="flex items-center gap-1.5 bg-zinc-900 hover:bg-zinc-800 border border-zinc-800 text-zinc-300 px-3 py-1.5 rounded-md text-xs font-medium transition-colors disabled:opacity-50"><RefreshCw size={13} class={loading ? "animate-spin" : ""} /></button>
      {#if unsaved}<button onclick={save} class="flex items-center gap-1.5 bg-blue-500/10 hover:bg-blue-500/20 border border-blue-500/30 text-blue-400 px-3 py-1.5 rounded-md text-xs font-medium transition-colors"><Save size={13} />{lang === "ru" ? "Сохранить" : "Save"}</button>{/if}
    </div>
  </div>
  {#if saveStatus}<div class="px-6 py-1.5 text-xs text-emerald-400 bg-emerald-500/5 border-b border-emerald-500/20">{saveStatus}</div>{/if}
  {#if error}<div class="mx-6 mt-3 flex items-start gap-2 bg-red-500/10 border border-red-500/30 rounded-md p-3 text-sm text-red-400"><AlertCircle size={16} class="shrink-0 mt-0.5" /><span>{error}</span></div>{/if}

  {#if currentShops().length > 0}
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
                  <span class="text-[10px] text-zinc-600 ml-auto">{(shop.items || []).length} {lang === "ru" ? "товаров" : "items"}</span>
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
                        <span class="text-[10px] text-zinc-500 uppercase font-semibold">{lang === "ru" ? "Название" : "Name"}</span>
                        <LangKeySelect value={shop.nameKey || ""} {lang} {localizationData} onchange={(v) => { shop.nameKey = v; markChanged(); }} oncreatekey={(k) => { api.addLocalizationKey(modPath, k, "").then(() => load()); }} />
                      </div>
                      <div class="flex flex-col gap-0.5">
                        <span class="text-[10px] text-zinc-500 uppercase font-semibold">Currency</span>
                        <input type="text" value={shop.currency} onchange={(e) => { shop.currency = (e.target as HTMLInputElement).value; markChanged(); }} class="w-full text-xs font-mono" />
                      </div>
                      <div class="flex flex-col gap-0.5">
                        <span class="text-[10px] text-zinc-500 uppercase font-semibold">Reputation Key</span>
                        <input type="text" value={shop.reputationKey || ""} onchange={(e) => { shop.reputationKey = (e.target as HTMLInputElement).value; markChanged(); }} class="w-full text-xs font-mono" />
                      </div>
                      <div class="flex flex-col gap-0.5">
                        <span class="text-[10px] text-zinc-500 uppercase font-semibold">Required Quest</span>
                        <input type="text" value={shop.requiredQuestId || ""} onchange={(e) => { shop.requiredQuestId = (e.target as HTMLInputElement).value; markChanged(); }} class="w-full text-xs font-mono" />
                      </div>
                      <div class="flex flex-col gap-0.5">
                        <span class="text-[10px] text-zinc-500 uppercase font-semibold">Required Reputation</span>
                        <input type="number" value={shop.requiredReputation || 0} onchange={(e) => { shop.requiredReputation = parseInt((e.target as HTMLInputElement).value) || 0; markChanged(); }} class="w-full text-xs" />
                      </div>
                    </div>

                    <!-- Items -->
                    <div>
                      <div class="flex items-center justify-between mb-2">
                        <span class="text-sm font-semibold text-zinc-200 flex items-center gap-1.5"><Boxes size={13} class="text-zinc-500" /> {lang === "ru" ? "Товары" : "Items"} ({(shop.items || []).length})</span>
                        <button onclick={() => addShopItem(sIdx)} class="flex items-center gap-1 text-[10px] text-emerald-400 hover:text-emerald-300"><Plus size={11} /> {lang === "ru" ? "Добавить" : "Add"}</button>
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
                              <span class="font-mono text-xs text-zinc-300 truncate flex-1">{item.itemCode}</span>
                              {#if getTranslation(item.nameKey || "")}
                                <span class="text-[10px] text-zinc-500 truncate hidden sm:inline">{getTranslation(item.nameKey || "")}</span>
                              {/if}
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
                                    <input type="text" value={item.itemCode} onchange={(e) => { item.itemCode = (e.target as HTMLInputElement).value; markChanged(); }} class="w-full text-xs font-mono" />
                                  </div>
                                  <div class="flex flex-col gap-0.5">
                                    <span class="text-[9px] text-zinc-500 uppercase font-semibold">{lang === "ru" ? "Название" : "Name"}</span>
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
                                    <input type="number" value={item.fixedQuality ?? ""} onchange={(e) => { const v = (e.target as HTMLInputElement).value; if (v) item.fixedQuality = parseInt(v); else delete item.fixedQuality; markChanged(); }} class="w-full text-xs" placeholder="—" />
                                  </div>
                                </div>

                                <!-- Case Pool toggle -->
                                <div class="flex items-center gap-2">
                                  <button onclick={() => toggleCasePool(sIdx, iIdx)} class="text-[10px] {item.casePool ? 'text-amber-400 hover:text-amber-300' : 'text-zinc-500 hover:text-zinc-300'} flex items-center gap-1">
                                    {#if item.casePool}<X size={10} /> {lang === "ru" ? "Убрать Case Pool" : "Remove Case Pool"}{:else}<Plus size={10} /> {lang === "ru" ? "Добавить Case Pool" : "Add Case Pool"}{/if}
                                  </button>
                                </div>
                                {#if item.casePool}
                                  <div class="flex flex-wrap gap-1">
                                    {#each item.casePool as cp, cIdx}
                                      <div class="flex items-center gap-1 bg-zinc-950 border border-zinc-800 rounded px-2 py-0.5">
                                        <input type="text" value={cp} onchange={(e) => { item.casePool[cIdx] = (e.target as HTMLInputElement).value; markChanged(); }} class="w-36 text-[10px] font-mono bg-transparent border-none p-0" />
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
                          <div class="text-xs text-zinc-600 italic py-2 text-center">{lang === "ru" ? "Нет товаров" : "No items"}</div>
                        {/if}
                      </div>
                    </div>

                    <!-- Case Settings toggle -->
                    <div class="border-t border-zinc-800 pt-3">
                      <button onclick={() => toggleCases(sIdx)} class="text-[10px] {shop.cases ? 'text-amber-400 hover:text-amber-300' : 'text-zinc-500 hover:text-zinc-300'} flex items-center gap-1">
                        {#if shop.cases}<X size={10} /> {lang === "ru" ? "Убрать настройки кейсов" : "Remove Case Settings"}{:else}<Plus size={10} /> {lang === "ru" ? "Добавить настройки кейсов" : "Add Case Settings"}{/if}
                      </button>
                      {#if shop.cases}
                        <div class="grid grid-cols-2 gap-3 text-xs text-zinc-300 mt-2">
                          {#if shop.cases.pity}
                            <div class="bg-zinc-900 border border-zinc-800 rounded-md p-2">
                              <span class="text-zinc-500 text-[10px] uppercase">Pity</span>
                              <div class="flex gap-2 mt-1">
                                <span>Radiant: <input type="number" value={shop.cases.pity.radiantOpens || 0} onchange={(e) => { shop.cases.pity.radiantOpens = parseInt((e.target as HTMLInputElement).value) || 0; markChanged(); }} class="w-12 text-xs bg-zinc-950 border border-zinc-800 rounded px-1" /></span>
                                <span>Abyssal: <input type="number" value={shop.cases.pity.abyssalOpens || 0} onchange={(e) => { shop.cases.pity.abyssalOpens = parseInt((e.target as HTMLInputElement).value) || 0; markChanged(); }} class="w-12 text-xs bg-zinc-950 border border-zinc-800 rounded px-1" /></span>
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
                      {/if}
                    </div>
                  </div>
                {/if}
              </div>
            {/each}
            <button onclick={addShop} class="flex items-center gap-1 bg-emerald-500/10 hover:bg-emerald-500/20 border border-emerald-500/30 text-emerald-400 px-2.5 py-1 rounded text-xs"><Plus size={12} /> {lang === "ru" ? "Добавить магазин" : "Add Shop"}</button>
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
                    <span class="text-[10px] text-zinc-500 uppercase font-semibold">{lang === "ru" ? "Заголовок" : "Title"}</span>
                    <LangKeySelect value={pf.data.titleLangKey || ""} {lang} {localizationData} onchange={(v) => { pf.data.titleLangKey = v; markChanged(); }} oncreatekey={(k) => { api.addLocalizationKey(modPath, k, "").then(() => load()); }} />
                  </div>
                  <div class="flex flex-col gap-0.5">
                    <span class="text-[10px] text-zinc-500 uppercase font-semibold">Currency</span>
                    <input type="text" value={pf.data.currencyItemCode || ""} onchange={(e) => { pf.data.currencyItemCode = (e.target as HTMLInputElement).value; markChanged(); }} class="w-full text-xs font-mono" />
                  </div>
                  <div class="flex flex-col gap-0.5">
                    <span class="text-[10px] text-zinc-500 uppercase font-semibold">Survey Attribute</span>
                    <input type="text" value={pf.data.surveyAttribute || ""} onchange={(e) => { pf.data.surveyAttribute = (e.target as HTMLInputElement).value; markChanged(); }} class="w-full text-xs font-mono" />
                  </div>
                  <div class="flex flex-col gap-0.5">
                    <span class="text-[10px] text-zinc-500 uppercase font-semibold">Survey Quiz ID</span>
                    <input type="text" value={pf.data.surveyQuizId || ""} onchange={(e) => { pf.data.surveyQuizId = (e.target as HTMLInputElement).value; markChanged(); }} class="w-full text-xs font-mono" />
                  </div>
                  <div class="flex flex-col gap-0.5">
                    <span class="text-[10px] text-zinc-500 uppercase font-semibold">Survey Threshold</span>
                    <input type="number" value={pf.data.surveyPassedThreshold || 0} onchange={(e) => { pf.data.surveyPassedThreshold = parseInt((e.target as HTMLInputElement).value) || 0; markChanged(); }} class="w-full text-xs" />
                  </div>
                  <div class="flex flex-col gap-0.5">
                    <span class="text-[10px] text-zinc-500 uppercase font-semibold">Survey Bonus</span>
                    <input type="number" value={pf.data.surveyAllowanceBonus || 0} onchange={(e) => { pf.data.surveyAllowanceBonus = parseInt((e.target as HTMLInputElement).value) || 0; markChanged(); }} class="w-full text-xs" />
                  </div>
                </div>
                {#if pf.data.customAllowance}
                  <div class="bg-zinc-900 border border-zinc-800 rounded-md p-3 space-y-2">
                    <span class="text-xs font-semibold text-zinc-300">{lang === "ru" ? "Кастомный Allowance" : "Custom Allowance"}</span>
                    <div class="grid grid-cols-2 lg:grid-cols-3 gap-2">
                      <div class="flex flex-col gap-0.5">
                        <span class="text-[9px] text-zinc-500 uppercase font-semibold">ID</span>
                        <input type="text" value={pf.data.customAllowance.id || ""} onchange={(e) => { pf.data.customAllowance.id = (e.target as HTMLInputElement).value; markChanged(); }} class="w-full text-xs font-mono" />
                      </div>
                      <div class="flex flex-col gap-0.5">
                        <span class="text-[9px] text-zinc-500 uppercase font-semibold">{lang === "ru" ? "Заголовок" : "Title"}</span>
                        <LangKeySelect value={pf.data.customAllowance.titleLangKey || ""} {lang} {localizationData} onchange={(v) => { pf.data.customAllowance.titleLangKey = v; markChanged(); }} oncreatekey={(k) => { api.addLocalizationKey(modPath, k, "").then(() => load()); }} />
                      </div>
                      <div class="flex flex-col gap-0.5">
                        <span class="text-[9px] text-zinc-500 uppercase font-semibold">Unit Size</span>
                        <input type="number" value={pf.data.customAllowance.unitSize || 1} onchange={(e) => { pf.data.customAllowance.unitSize = parseInt((e.target as HTMLInputElement).value) || 1; markChanged(); }} class="w-full text-xs" />
                      </div>
                      <div class="flex flex-col gap-0.5">
                        <span class="text-[9px] text-zinc-500 uppercase font-semibold">Cost Per Unit</span>
                        <input type="number" value={pf.data.customAllowance.costPerUnit || 1} onchange={(e) => { pf.data.customAllowance.costPerUnit = parseInt((e.target as HTMLInputElement).value) || 1; markChanged(); }} class="w-full text-xs" />
                      </div>
                      <div class="flex flex-col gap-0.5">
                        <span class="text-[9px] text-zinc-500 uppercase font-semibold">Default Qty</span>
                        <input type="number" value={pf.data.customAllowance.defaultQuantity || 1} onchange={(e) => { pf.data.customAllowance.defaultQuantity = parseInt((e.target as HTMLInputElement).value) || 1; markChanged(); }} class="w-full text-xs" />
                      </div>
                      <div class="flex flex-col gap-0.5">
                        <span class="text-[9px] text-zinc-500 uppercase font-semibold">Max Qty</span>
                        <input type="number" value={pf.data.customAllowance.maxQuantity || 100} onchange={(e) => { pf.data.customAllowance.maxQuantity = parseInt((e.target as HTMLInputElement).value) || 100; markChanged(); }} class="w-full text-xs" />
                      </div>
                    </div>
                  </div>
                {/if}
                {#if pf.data.customMaxAreas}
                  <div class="bg-zinc-900 border border-zinc-800 rounded-md p-3 space-y-2">
                    <span class="text-xs font-semibold text-zinc-300">{lang === "ru" ? "Кастомные Max Areas" : "Custom Max Areas"}</span>
                    <div class="grid grid-cols-2 lg:grid-cols-3 gap-2">
                      <div class="flex flex-col gap-0.5">
                        <span class="text-[9px] text-zinc-500 uppercase font-semibold">ID</span>
                        <input type="text" value={pf.data.customMaxAreas.id || ""} onchange={(e) => { pf.data.customMaxAreas.id = (e.target as HTMLInputElement).value; markChanged(); }} class="w-full text-xs font-mono" />
                      </div>
                      <div class="flex flex-col gap-0.5">
                        <span class="text-[9px] text-zinc-500 uppercase font-semibold">{lang === "ru" ? "Заголовок" : "Title"}</span>
                        <LangKeySelect value={pf.data.customMaxAreas.titleLangKey || ""} {lang} {localizationData} onchange={(v) => { pf.data.customMaxAreas.titleLangKey = v; markChanged(); }} oncreatekey={(k) => { api.addLocalizationKey(modPath, k, "").then(() => load()); }} />
                      </div>
                      <div class="flex flex-col gap-0.5">
                        <span class="text-[9px] text-zinc-500 uppercase font-semibold">Unit Size</span>
                        <input type="number" value={pf.data.customMaxAreas.unitSize || 1} onchange={(e) => { pf.data.customMaxAreas.unitSize = parseInt((e.target as HTMLInputElement).value) || 1; markChanged(); }} class="w-full text-xs" />
                      </div>
                      <div class="flex flex-col gap-0.5">
                        <span class="text-[9px] text-zinc-500 uppercase font-semibold">Cost Per Unit</span>
                        <input type="number" value={pf.data.customMaxAreas.costPerUnit || 1} onchange={(e) => { pf.data.customMaxAreas.costPerUnit = parseInt((e.target as HTMLInputElement).value) || 1; markChanged(); }} class="w-full text-xs" />
                      </div>
                      <div class="flex flex-col gap-0.5">
                        <span class="text-[9px] text-zinc-500 uppercase font-semibold">Default Qty</span>
                        <input type="number" value={pf.data.customMaxAreas.defaultQuantity || 1} onchange={(e) => { pf.data.customMaxAreas.defaultQuantity = parseInt((e.target as HTMLInputElement).value) || 1; markChanged(); }} class="w-full text-xs" />
                      </div>
                      <div class="flex flex-col gap-0.5">
                        <span class="text-[9px] text-zinc-500 uppercase font-semibold">Max Qty</span>
                        <input type="number" value={pf.data.customMaxAreas.maxQuantity || 50} onchange={(e) => { pf.data.customMaxAreas.maxQuantity = parseInt((e.target as HTMLInputElement).value) || 50; markChanged(); }} class="w-full text-xs" />
                      </div>
                    </div>
                  </div>
                {/if}
              </div>
            {/each}
          {/if}
        </div>
      </div>
    {/if}
  {:else}
    <div class="flex-1 flex items-center justify-center text-sm text-zinc-500 italic">{lang === "ru" ? "Файлы магазинов не найдены" : "No shop files found"}</div>
  {/if}
</div>
