<script lang="ts">
  import { RefreshCw, Save, Plus, X, AlertCircle, Trash2, Trophy } from "@lucide/svelte";
  import { saveJsonFile, api } from "../lib/fileService";
  import { t, type Lang } from "../lib/i18n";

  interface Props { modPath: string; lang: Lang; }
  let { modPath, lang }: Props = $props();

  let files = $state<{ path: string; data: any }[]>([]);
  let loading = $state(false);
  let error = $state("");
  let unsaved = $state(false);
  let saveStatus = $state("");
  let tab = $state<"achievements" | "collections">("achievements");
  let selectedFile = $state(0);

  async function load() {
    if (!modPath) return;
    loading = true; error = "";
    try {
      const result = await api.loadAchievements(modPath);
      files = result.map((r: any) => ({ path: r.path, data: r.data }));
      if (files.length > 0 && selectedFile >= files.length) selectedFile = 0;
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

  function currentFile() { return files[selectedFile]; }

  function addAchievement() {
    const f = currentFile();
    if (!f) return;
    if (!f.data.achievements) f.data.achievements = [];
    f.data.achievements.push({
      id: "domain:new-achievement",
      title: "domain:new-achievement",
      description: "",
      icon: "⭐",
      category: "general",
      sortOrder: 1,
      rarity: 0,
      triggerEvent: "quest",
      triggerCode: ""
    });
    markChanged(); files = [...files];
  }

  function removeAchievement(idx: number) {
    const f = currentFile();
    if (!f) return;
    f.data.achievements.splice(idx, 1);
    markChanged(); files = [...files];
  }

  function addCollection() {
    const f = currentFile();
    if (!f) return;
    if (!f.data.collections) f.data.collections = [];
    f.data.collections.push({
      id: "domain:new-collection",
      title: "domain:new-collection",
      description: "",
      icon: "📜",
      isSeal: false,
      bonusPoints: 0,
      achievements: []
    });
    markChanged(); files = [...files];
  }

  function removeCollection(idx: number) {
    const f = currentFile();
    if (!f) return;
    f.data.collections.splice(idx, 1);
    markChanged(); files = [...files];
  }

  function addCollectionAchievement(cIdx: number) {
    const f = currentFile();
    if (!f) return;
    f.data.collections[cIdx].achievements.push("domain:ach-id");
    markChanged(); files = [...files];
  }

  function removeCollectionAchievement(cIdx: number, aIdx: number) {
    const f = currentFile();
    if (!f) return;
    f.data.collections[cIdx].achievements.splice(aIdx, 1);
    markChanged(); files = [...files];
  }

  $effect(() => { if (modPath) load(); });
</script>

<div class="h-full flex flex-col">
  <div class="flex items-center gap-3 px-6 py-3 border-b border-zinc-800 bg-zinc-950">
    <h2 class="text-sm font-semibold text-zinc-100 flex items-center gap-2"><Trophy size={16} class="text-amber-400" />{lang === "ru" ? "Достижения" : "Achievements"}</h2>
    {#if files.length > 1}
      <div class="flex gap-1 ml-3">
        {#each files as f, i}
          <button onclick={() => selectedFile = i} class="px-2.5 py-1 rounded text-xs font-medium transition-colors {selectedFile === i ? 'bg-zinc-700 text-zinc-100' : 'text-zinc-500 hover:text-zinc-300'}">{f.path.split(/[\\/]/).pop()}</button>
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

  {#if files.length > 0}
    {@const f = currentFile()}
    {#if f}
      <div class="flex items-center gap-0.5 bg-zinc-900 border-b border-zinc-800 px-6 py-1">
        <button onclick={() => tab = "achievements"} class="px-3 py-1 rounded text-xs font-medium transition-colors {tab === 'achievements' ? 'bg-zinc-700 text-zinc-100' : 'text-zinc-500 hover:text-zinc-300'}">{lang === "ru" ? "Достижения" : "Achievements"} ({(f.data.achievements || []).length})</button>
        <button onclick={() => tab = "collections"} class="px-3 py-1 rounded text-xs font-medium transition-colors {tab === 'collections' ? 'bg-zinc-700 text-zinc-100' : 'text-zinc-500 hover:text-zinc-300'}">{lang === "ru" ? "Коллекции" : "Collections"} ({(f.data.collections || []).length})</button>
      </div>

      <div class="flex-1 overflow-y-auto p-6">
        {#if tab === "achievements"}
          <div class="max-w-4xl space-y-3">
            <div class="flex items-center justify-between">
              <h3 class="text-base font-semibold text-zinc-100">{lang === "ru" ? "Достижения" : "Achievements"}</h3>
              <button onclick={addAchievement} class="flex items-center gap-1 bg-emerald-500/10 hover:bg-emerald-500/20 border border-emerald-500/30 text-emerald-400 px-2.5 py-1 rounded text-xs"><Plus size={12} /> {lang === "ru" ? "Добавить" : "Add"}</button>
            </div>
            {#each f.data.achievements || [] as ach, idx}
              <div class="border border-zinc-800 rounded-lg p-4 space-y-3">
                <div class="flex items-center justify-between">
                  <span class="font-mono text-sm text-amber-400 font-semibold">{ach.id}</span>
                  <button onclick={() => removeAchievement(idx)} class="text-zinc-500 hover:text-red-400"><Trash2 size={13} /></button>
                </div>
                <div class="grid grid-cols-2 lg:grid-cols-4 gap-3">
                  <div><span class="text-[10px] text-zinc-500 uppercase block mb-0.5">ID</span><input type="text" value={ach.id} onchange={(e) => { ach.id = (e.target as HTMLInputElement).value; markChanged(); }} class="w-full text-xs font-mono" /></div>
                  <div><span class="text-[10px] text-zinc-500 uppercase block mb-0.5">Title Key</span><input type="text" value={ach.title} onchange={(e) => { ach.title = (e.target as HTMLInputElement).value; markChanged(); }} class="w-full text-xs font-mono" /></div>
                  <div><span class="text-[10px] text-zinc-500 uppercase block mb-0.5">Description Key</span><input type="text" value={ach.description || ""} onchange={(e) => { ach.description = (e.target as HTMLInputElement).value; markChanged(); }} class="w-full text-xs font-mono" /></div>
                  <div><span class="text-[10px] text-zinc-500 uppercase block mb-0.5">Icon</span><input type="text" value={ach.icon || ""} onchange={(e) => { ach.icon = (e.target as HTMLInputElement).value; markChanged(); }} class="w-full text-xs" /></div>
                  <div><span class="text-[10px] text-zinc-500 uppercase block mb-0.5">Category</span><input type="text" value={ach.category || ""} onchange={(e) => { ach.category = (e.target as HTMLInputElement).value; markChanged(); }} class="w-full text-xs" /></div>
                  <div><span class="text-[10px] text-zinc-500 uppercase block mb-0.5">Sort Order</span><input type="number" value={ach.sortOrder || 0} onchange={(e) => { ach.sortOrder = parseInt((e.target as HTMLInputElement).value) || 0; markChanged(); }} class="w-full text-xs" /></div>
                  <div><span class="text-[10px] text-zinc-500 uppercase block mb-0.5">Rarity</span><input type="number" value={ach.rarity || 0} onchange={(e) => { ach.rarity = parseInt((e.target as HTMLInputElement).value) || 0; markChanged(); }} class="w-full text-xs" /></div>
                  <div><span class="text-[10px] text-zinc-500 uppercase block mb-0.5">Collection ID</span><input type="text" value={ach.collectionId || ""} onchange={(e) => { ach.collectionId = (e.target as HTMLInputElement).value; markChanged(); }} class="w-full text-xs font-mono" /></div>
                  <div><span class="text-[10px] text-zinc-500 uppercase block mb-0.5">Trigger Event</span><input type="text" value={ach.triggerEvent || ""} onchange={(e) => { ach.triggerEvent = (e.target as HTMLInputElement).value; markChanged(); }} class="w-full text-xs" /></div>
                  <div><span class="text-[10px] text-zinc-500 uppercase block mb-0.5">Trigger Code</span><input type="text" value={ach.triggerCode || ""} onchange={(e) => { ach.triggerCode = (e.target as HTMLInputElement).value; markChanged(); }} class="w-full text-xs font-mono" /></div>
                  {#if ach.threshold !== undefined}
                    <div><span class="text-[10px] text-zinc-500 uppercase block mb-0.5">Threshold</span><input type="number" value={ach.threshold} onchange={(e) => { ach.threshold = parseInt((e.target as HTMLInputElement).value) || 0; markChanged(); }} class="w-full text-xs" /></div>
                  {/if}
                </div>
              </div>
            {/each}
          </div>
        {:else}
          <div class="max-w-4xl space-y-3">
            <div class="flex items-center justify-between">
              <h3 class="text-base font-semibold text-zinc-100">{lang === "ru" ? "Коллекции" : "Collections"}</h3>
              <button onclick={addCollection} class="flex items-center gap-1 bg-emerald-500/10 hover:bg-emerald-500/20 border border-emerald-500/30 text-emerald-400 px-2.5 py-1 rounded text-xs"><Plus size={12} /> {lang === "ru" ? "Добавить" : "Add"}</button>
            </div>
            {#each f.data.collections || [] as col, cIdx}
              <div class="border border-zinc-800 rounded-lg p-4 space-y-3">
                <div class="flex items-center justify-between">
                  <span class="font-mono text-sm text-purple-400 font-semibold">{col.id}</span>
                  <button onclick={() => removeCollection(cIdx)} class="text-zinc-500 hover:text-red-400"><Trash2 size={13} /></button>
                </div>
                <div class="grid grid-cols-2 lg:grid-cols-4 gap-3">
                  <div><span class="text-[10px] text-zinc-500 uppercase block mb-0.5">ID</span><input type="text" value={col.id} onchange={(e) => { col.id = (e.target as HTMLInputElement).value; markChanged(); }} class="w-full text-xs font-mono" /></div>
                  <div><span class="text-[10px] text-zinc-500 uppercase block mb-0.5">Title Key</span><input type="text" value={col.title} onchange={(e) => { col.title = (e.target as HTMLInputElement).value; markChanged(); }} class="w-full text-xs font-mono" /></div>
                  <div><span class="text-[10px] text-zinc-500 uppercase block mb-0.5">Description Key</span><input type="text" value={col.description || ""} onchange={(e) => { col.description = (e.target as HTMLInputElement).value; markChanged(); }} class="w-full text-xs font-mono" /></div>
                  <div><span class="text-[10px] text-zinc-500 uppercase block mb-0.5">Icon</span><input type="text" value={col.icon || ""} onchange={(e) => { col.icon = (e.target as HTMLInputElement).value; markChanged(); }} class="w-full text-xs" /></div>
                  <div><span class="text-[10px] text-zinc-500 uppercase block mb-0.5">Seal Icon</span><input type="text" value={col.sealIcon || ""} onchange={(e) => { col.sealIcon = (e.target as HTMLInputElement).value; markChanged(); }} class="w-full text-xs" /></div>
                  <div><span class="text-[10px] text-zinc-500 uppercase block mb-0.5">Is Seal</span><select value={col.isSeal ? "true" : "false"} onchange={(e) => { col.isSeal = (e.target as HTMLSelectElement).value === "true"; markChanged(); }} class="w-full text-xs bg-zinc-900 border border-zinc-800 rounded px-2 py-1 text-zinc-300"><option value="true">Yes</option><option value="false">No</option></select></div>
                  <div><span class="text-[10px] text-zinc-500 uppercase block mb-0.5">Bonus Points</span><input type="number" value={col.bonusPoints || 0} onchange={(e) => { col.bonusPoints = parseInt((e.target as HTMLInputElement).value) || 0; markChanged(); }} class="w-full text-xs" /></div>
                  <div><span class="text-[10px] text-zinc-500 uppercase block mb-0.5">Title Reward</span><input type="text" value={col.titleReward || ""} onchange={(e) => { col.titleReward = (e.target as HTMLInputElement).value; markChanged(); }} class="w-full text-xs font-mono" /></div>
                </div>
                <div>
                  <div class="flex items-center justify-between mb-1.5">
                    <span class="text-[10px] text-zinc-500 uppercase">{lang === "ru" ? "Достижения" : "Achievements"}</span>
                    <button onclick={() => addCollectionAchievement(cIdx)} class="text-[10px] text-emerald-400 hover:text-emerald-300">+ add</button>
                  </div>
                  <div class="flex flex-wrap gap-1.5">
                    {#each col.achievements || [] as achId, aIdx}
                      <div class="flex items-center gap-1 bg-zinc-900 border border-zinc-800 rounded px-2 py-1">
                        <input type="text" value={achId} onchange={(e) => { col.achievements[aIdx] = (e.target as HTMLInputElement).value; markChanged(); }} class="w-48 text-xs font-mono bg-transparent border-none p-0 focus:ring-0" />
                        <button onclick={() => removeCollectionAchievement(cIdx, aIdx)} class="text-zinc-600 hover:text-red-400"><X size={10} /></button>
                      </div>
                    {/each}
                  </div>
                </div>
              </div>
            {/each}
          </div>
        {/if}
      </div>
    {/if}
  {:else}
    <div class="flex-1 flex items-center justify-center text-sm text-zinc-500 italic">{lang === "ru" ? "Файлы достижений не найдены" : "No achievement files found"}</div>
  {/if}
</div>
