<script lang="ts">
  import { RefreshCw, Save, Plus, X, AlertCircle, Trash2, Store } from "@lucide/svelte";
  import { saveJsonFile, api } from "../lib/fileService";
  import { t, type Lang } from "../lib/i18n";

  interface Props { modPath: string; lang: Lang; }
  let { modPath, lang }: Props = $props();

  let shopFiles = $state<{ path: string; data: any }[]>([]);
  let privateFiles = $state<{ path: string; data: any }[]>([]);
  let loading = $state(false);
  let error = $state("");
  let unsaved = $state(false);
  let saveStatus = $state("");
  let tab = $state<"shops" | "private">("shops");
  let selectedShop = $state(0);

  async function load() {
    if (!modPath) return;
    loading = true; error = "";
    try {
      const [s, p] = await Promise.all([api.loadShops(modPath), api.loadPrivateShops(modPath)]);
      shopFiles = s.map((r: any) => ({ path: r.path, data: r.data }));
      privateFiles = p.map((r: any) => ({ path: r.path, data: r.data }));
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
              <div class="border border-zinc-800 rounded-lg p-4 space-y-4">
                <div class="flex items-center justify-between">
                  <span class="font-mono text-sm text-emerald-400 font-semibold">{shop.shopId}</span>
                  <button onclick={() => removeShop(sIdx)} class="text-zinc-500 hover:text-red-400"><Trash2 size={13} /></button>
                </div>
                <div class="grid grid-cols-2 lg:grid-cols-4 gap-3">
                  <div><span class="text-[10px] text-zinc-500 uppercase block mb-0.5">Shop ID</span><input type="text" value={shop.shopId} onchange={(e) => { shop.shopId = (e.target as HTMLInputElement).value; markChanged(); }} class="w-full text-xs font-mono" /></div>
                  <div><span class="text-[10px] text-zinc-500 uppercase block mb-0.5">Name Key</span><input type="text" value={shop.nameKey || ""} onchange={(e) => { shop.nameKey = (e.target as HTMLInputElement).value; markChanged(); }} class="w-full text-xs font-mono" /></div>
                  <div><span class="text-[10px] text-zinc-500 uppercase block mb-0.5">Currency</span><input type="text" value={shop.currency} onchange={(e) => { shop.currency = (e.target as HTMLInputElement).value; markChanged(); }} class="w-full text-xs font-mono" /></div>
                  <div><span class="text-[10px] text-zinc-500 uppercase block mb-0.5">Reputation Key</span><input type="text" value={shop.reputationKey || ""} onchange={(e) => { shop.reputationKey = (e.target as HTMLInputElement).value; markChanged(); }} class="w-full text-xs font-mono" /></div>
                  <div><span class="text-[10px] text-zinc-500 uppercase block mb-0.5">Required Quest</span><input type="text" value={shop.requiredQuestId || ""} onchange={(e) => { shop.requiredQuestId = (e.target as HTMLInputElement).value; markChanged(); }} class="w-full text-xs font-mono" /></div>
                  <div><span class="text-[10px] text-zinc-500 uppercase block mb-0.5">Required Reputation</span><input type="number" value={shop.requiredReputation || 0} onchange={(e) => { shop.requiredReputation = parseInt((e.target as HTMLInputElement).value) || 0; markChanged(); }} class="w-full text-xs" /></div>
                </div>
                <div>
                  <div class="flex items-center justify-between mb-2">
                    <span class="text-sm font-semibold text-zinc-200">{lang === "ru" ? "Товары" : "Items"} ({(shop.items || []).length})</span>
                    <button onclick={() => addShopItem(sIdx)} class="text-[10px] text-emerald-400 hover:text-emerald-300 flex items-center gap-1"><Plus size={11} /> {lang === "ru" ? "Добавить" : "Add"}</button>
                  </div>
                  <div class="space-y-2">
                    {#each shop.items || [] as item, iIdx}
                      <div class="flex flex-col gap-2 bg-zinc-900 border border-zinc-800 rounded-md px-3 py-2">
                        <div class="grid grid-cols-2 lg:grid-cols-6 gap-2">
                          <input type="text" value={item.itemCode} onchange={(e) => { item.itemCode = (e.target as HTMLInputElement).value; markChanged(); }} class="text-xs font-mono" placeholder="item code" />
                          <input type="text" value={item.nameKey || ""} onchange={(e) => { item.nameKey = (e.target as HTMLInputElement).value; markChanged(); }} class="text-xs font-mono" placeholder="name key" />
                          <input type="number" value={item.cost || 0} onchange={(e) => { item.cost = parseInt((e.target as HTMLInputElement).value) || 0; markChanged(); }} class="text-xs" placeholder="cost" />
                          <input type="number" value={item.requiredReputation || 0} onchange={(e) => { item.requiredReputation = parseInt((e.target as HTMLInputElement).value) || 0; markChanged(); }} class="text-xs" placeholder="req rep" />
                          <input type="number" value={item.maxPurchases || -1} onchange={(e) => { item.maxPurchases = parseInt((e.target as HTMLInputElement).value) || -1; markChanged(); }} class="text-xs" placeholder="max purchases" />
                          <div class="flex items-center gap-2">
                            <input type="number" value={item.caseTier || 0} onchange={(e) => { item.caseTier = parseInt((e.target as HTMLInputElement).value) || 0; markChanged(); }} class="text-xs w-20" placeholder="case tier" />
                            <button onclick={() => removeShopItem(sIdx, iIdx)} class="text-zinc-600 hover:text-red-400"><X size={12} /></button>
                          </div>
                        </div>
                        {#if item.casePool}
                          <div class="flex flex-wrap gap-1">
                            {#each item.casePool as cp, cIdx}
                              <div class="flex items-center gap-1 bg-zinc-950 border border-zinc-800 rounded px-2 py-0.5">
                                <input type="text" value={cp} onchange={(e) => { item.casePool[cIdx] = (e.target as HTMLInputElement).value; markChanged(); }} class="w-32 text-[10px] font-mono bg-transparent border-none p-0" />
                                <button onclick={() => removeCasePoolItem(sIdx, iIdx, cIdx)} class="text-zinc-600 hover:text-red-400"><X size={10} /></button>
                              </div>
                            {/each}
                            <button onclick={() => addCasePoolItem(sIdx, iIdx)} class="text-[10px] text-emerald-400 border border-dashed border-emerald-500/30 rounded px-2 py-0.5 hover:bg-emerald-500/10">+ pool</button>
                          </div>
                        {/if}
                      </div>
                    {/each}
                  </div>
                </div>
                {#if shop.cases}
                  <div class="border-t border-zinc-800 pt-3">
                    <span class="text-[10px] text-zinc-500 uppercase block mb-2">{lang === "ru" ? "Настройки кейсов" : "Case Settings"}</span>
                    <div class="grid grid-cols-2 gap-3 text-xs text-zinc-300">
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
                          {#each Object.entries(shop.cases.qualityWeights) as [tier, weights]}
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
                  </div>
                {/if}
              </div>
            {/each}
            <button onclick={addShop} class="flex items-center gap-1 bg-emerald-500/10 hover:bg-emerald-500/20 border border-emerald-500/30 text-emerald-400 px-2.5 py-1 rounded text-xs"><Plus size={12} /> {lang === "ru" ? "Добавить магазин" : "Add Shop"}</button>
          {:else}
            {#each privateFiles as pf}
              <div class="border border-zinc-800 rounded-lg p-4 space-y-4">
                <div class="font-mono text-sm text-emerald-400 font-semibold">{pf.data.id}</div>
                <div class="grid grid-cols-2 gap-3">
                  <div><span class="text-[10px] text-zinc-500 uppercase block mb-0.5">ID</span><input type="text" value={pf.data.id} onchange={(e) => { pf.data.id = (e.target as HTMLInputElement).value; markChanged(); }} class="w-full text-xs font-mono" /></div>
                  <div><span class="text-[10px] text-zinc-500 uppercase block mb-0.5">Title Key</span><input type="text" value={pf.data.titleLangKey || ""} onchange={(e) => { pf.data.titleLangKey = (e.target as HTMLInputElement).value; markChanged(); }} class="w-full text-xs font-mono" /></div>
                  <div><span class="text-[10px] text-zinc-500 uppercase block mb-0.5">Currency</span><input type="text" value={pf.data.currencyItemCode || ""} onchange={(e) => { pf.data.currencyItemCode = (e.target as HTMLInputElement).value; markChanged(); }} class="w-full text-xs font-mono" /></div>
                  <div><span class="text-[10px] text-zinc-500 uppercase block mb-0.5">Survey Attribute</span><input type="text" value={pf.data.surveyAttribute || ""} onchange={(e) => { pf.data.surveyAttribute = (e.target as HTMLInputElement).value; markChanged(); }} class="w-full text-xs font-mono" /></div>
                  <div><span class="text-[10px] text-zinc-500 uppercase block mb-0.5">Survey Quiz ID</span><input type="text" value={pf.data.surveyQuizId || ""} onchange={(e) => { pf.data.surveyQuizId = (e.target as HTMLInputElement).value; markChanged(); }} class="w-full text-xs font-mono" /></div>
                  <div><span class="text-[10px] text-zinc-500 uppercase block mb-0.5">Survey Threshold</span><input type="number" value={pf.data.surveyPassedThreshold || 0} onchange={(e) => { pf.data.surveyPassedThreshold = parseInt((e.target as HTMLInputElement).value) || 0; markChanged(); }} class="w-full text-xs" /></div>
                  <div><span class="text-[10px] text-zinc-500 uppercase block mb-0.5">Survey Bonus</span><input type="number" value={pf.data.surveyAllowanceBonus || 0} onchange={(e) => { pf.data.surveyAllowanceBonus = parseInt((e.target as HTMLInputElement).value) || 0; markChanged(); }} class="w-full text-xs" /></div>
                </div>
                {#if pf.data.customAllowance}
                  <div class="bg-zinc-900 border border-zinc-800 rounded-md p-3">
                    <span class="text-xs font-semibold text-zinc-300">{lang === "ru" ? "Кастомный Allowance" : "Custom Allowance"}</span>
                    <div class="grid grid-cols-2 lg:grid-cols-4 gap-2 mt-2">
                      <input type="text" value={pf.data.customAllowance.id || ""} onchange={(e) => { pf.data.customAllowance.id = (e.target as HTMLInputElement).value; markChanged(); }} class="text-xs font-mono" placeholder="id" />
                      <input type="text" value={pf.data.customAllowance.titleLangKey || ""} onchange={(e) => { pf.data.customAllowance.titleLangKey = (e.target as HTMLInputElement).value; markChanged(); }} class="text-xs font-mono" placeholder="title key" />
                      <input type="number" value={pf.data.customAllowance.unitSize || 1} onchange={(e) => { pf.data.customAllowance.unitSize = parseInt((e.target as HTMLInputElement).value) || 1; markChanged(); }} class="text-xs" placeholder="unit size" />
                      <input type="number" value={pf.data.customAllowance.costPerUnit || 1} onchange={(e) => { pf.data.customAllowance.costPerUnit = parseInt((e.target as HTMLInputElement).value) || 1; markChanged(); }} class="text-xs" placeholder="cost" />
                    </div>
                  </div>
                {/if}
                {#if pf.data.customMaxAreas}
                  <div class="bg-zinc-900 border border-zinc-800 rounded-md p-3">
                    <span class="text-xs font-semibold text-zinc-300">{lang === "ru" ? "Кастомные Max Areas" : "Custom Max Areas"}</span>
                    <div class="grid grid-cols-2 lg:grid-cols-4 gap-2 mt-2">
                      <input type="text" value={pf.data.customMaxAreas.id || ""} onchange={(e) => { pf.data.customMaxAreas.id = (e.target as HTMLInputElement).value; markChanged(); }} class="text-xs font-mono" placeholder="id" />
                      <input type="text" value={pf.data.customMaxAreas.titleLangKey || ""} onchange={(e) => { pf.data.customMaxAreas.titleLangKey = (e.target as HTMLInputElement).value; markChanged(); }} class="text-xs font-mono" placeholder="title key" />
                      <input type="number" value={pf.data.customMaxAreas.unitSize || 1} onchange={(e) => { pf.data.customMaxAreas.unitSize = parseInt((e.target as HTMLInputElement).value) || 1; markChanged(); }} class="text-xs" placeholder="unit size" />
                      <input type="number" value={pf.data.customMaxAreas.costPerUnit || 1} onchange={(e) => { pf.data.customMaxAreas.costPerUnit = parseInt((e.target as HTMLInputElement).value) || 1; markChanged(); }} class="text-xs" placeholder="cost" />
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
