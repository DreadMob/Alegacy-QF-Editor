<script lang="ts">
  import { RefreshCw, Save, Plus, X, AlertCircle, Trash2, Trophy, ChevronDown, ChevronRight } from "@lucide/svelte";
  import { saveJsonFile, api } from "../lib/fileService";
  import { t, type Lang } from "../lib/i18n";
  import BoolToggle from "./BoolToggle.svelte";
  import LangKeySelect from "./LangKeySelect.svelte";
  import SealIconPreview from "./SealIconPreview.svelte";

  const SEAL_ICON_CODES = ["sword", "crown", "flame", "shield", "oath", "scroll", "diamond"];
  let showSealIconPicker = $state<Set<number>>(new Set());

  function toggleSealIconPicker(cIdx: number) {
    if (showSealIconPicker.has(cIdx)) showSealIconPicker.delete(cIdx);
    else showSealIconPicker.add(cIdx);
    showSealIconPicker = new Set(showSealIconPicker);
  }

  function setSealIcon(cIdx: number, icon: string) {
    const f = currentFile();
    if (!f) return;
    f.data.collections[cIdx].sealIcon = icon;
    showSealIconPicker.delete(cIdx);
    showSealIconPicker = new Set(showSealIconPicker);
    markChanged(); files = [...files];
  }

  function addSeal() {
    const f = currentFile();
    if (!f) return;
    if (!f.data.collections) f.data.collections = [];
    f.data.collections.push({
      id: "domain:new-seal",
      title: "domain:new-seal",
      description: "",
      icon: "✦",
      isSeal: true,
      sealIcon: "diamond",
      bonusPoints: 100,
      titleReward: "",
      achievements: []
    });
    markChanged(); files = [...files];
    expandedCol = new Set([...expandedCol, f.data.collections.length - 1]);
  }

  interface Props { modPath: string; lang: Lang; }
  let { modPath, lang }: Props = $props();

  let files = $state<{ path: string; data: any }[]>([]);
  let localizationData = $state<Record<string, Record<string, string>>>({});
  let loading = $state(false);
  let error = $state("");
  let unsaved = $state(false);
  let saveStatus = $state("");
  let tab = $state<"achievements" | "collections">("achievements");
  let selectedFile = $state(0);
  let expandedAch = $state<Set<number>>(new Set());
  let expandedCol = $state<Set<number>>(new Set());

  async function load() {
    if (!modPath) return;
    loading = true; error = "";
    try {
      const [result, loc] = await Promise.all([
        api.loadAchievements(modPath),
        api.loadLocalization(modPath),
      ]);
      files = result.map((r: any) => ({ path: r.path, data: r.data }));
      if (files.length > 0 && selectedFile >= files.length) selectedFile = 0;
      // Build localization map: Record<locale, Record<key, value>>
      const locMap: Record<string, Record<string, string>> = {};
      for (const l of loc) {
        if (!locMap[l.locale]) locMap[l.locale] = {};
        const data = l.data;
        if (data && typeof data === "object") {
          for (const [k, v] of Object.entries(data)) {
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

  function currentFile() { return files[selectedFile]; }

  let allAchievementIds = $derived.by(() => {
    const f = currentFile();
    if (!f) return [];
    return (f.data.achievements || []).map((a: any) => a.id as string);
  });

  let allCollectionIds = $derived.by(() => {
    const f = currentFile();
    if (!f) return [];
    return (f.data.collections || []).map((c: any) => c.id as string);
  });

  function toggleAch(idx: number) {
    if (expandedAch.has(idx)) expandedAch.delete(idx); else expandedAch.add(idx);
    expandedAch = new Set(expandedAch);
  }
  function toggleCol(idx: number) {
    if (expandedCol.has(idx)) expandedCol.delete(idx); else expandedCol.add(idx);
    expandedCol = new Set(expandedCol);
  }

  const triggerEvents = [
    { value: "quest", label: "quest — " + (lang === "ru" ? "Завершение квеста" : "Quest completion") },
    { value: "bosshunt", label: "bosshunt — " + (lang === "ru" ? "Убийство босса" : "Boss hunt kill") },
    { value: "trial", label: "trial — " + (lang === "ru" ? "Испытание" : "Hollow trial") },
    { value: "level", label: "level — " + (lang === "ru" ? "Достижение уровня" : "Reach level") },
    { value: "reputation", label: "reputation — " + (lang === "ru" ? "Репутация" : "Reputation") },
    { value: "collection", label: "collection — " + (lang === "ru" ? "Коллекция" : "Collection") },
    { value: "custom", label: "custom — " + (lang === "ru" ? "Кастомное событие" : "Custom event") },
  ];

  const rarities = [
    { value: 0, label: "0 — " + (lang === "ru" ? "Обычное" : "Common") },
    { value: 1, label: "1 — " + (lang === "ru" ? "Редкое" : "Rare") },
    { value: 2, label: "2 — " + (lang === "ru" ? "Эпическое" : "Epic") },
    { value: 3, label: "3 — " + (lang === "ru" ? "Легендарное" : "Legendary") },
  ];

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
    const used = new Set(f.data.collections[cIdx].achievements || []);
    const available = allAchievementIds.filter((id: string) => !used.has(id));
    if (available.length > 0) {
      f.data.collections[cIdx].achievements.push(available[0]);
    } else {
      f.data.collections[cIdx].achievements.push("domain:ach-id");
    }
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
              <div class="border border-zinc-800 rounded-lg overflow-hidden">
                <div class="flex items-center gap-2 px-4 py-2.5 bg-zinc-900/50 hover:bg-zinc-900 cursor-pointer transition-colors" onclick={() => toggleAch(idx)}>
                  {#if expandedAch.has(idx)}<ChevronDown size={13} class="text-zinc-500" />{:else}<ChevronRight size={13} class="text-zinc-500" />{/if}
                  <span class="text-lg">{ach.icon || "⭐"}</span>
                  <span class="font-mono text-sm text-amber-400 font-semibold flex-1 truncate">{ach.id}</span>
                  {#if ach.rarity}
                    <span class="text-[10px] px-1.5 py-0.5 rounded {ach.rarity === 3 ? 'bg-orange-500/10 text-orange-400' : ach.rarity === 2 ? 'bg-purple-500/10 text-purple-400' : 'bg-blue-500/10 text-blue-400'}">{["", "R", "E", "L"][ach.rarity]}</span>
                  {/if}
                  {#if ach.collectionId}<span class="text-[10px] text-zinc-600 bg-zinc-800 px-1.5 py-0.5 rounded">{ach.collectionId}</span>{/if}
                  <button onclick={(e) => { e.stopPropagation(); removeAchievement(idx); }} class="p-1 text-zinc-500 hover:text-red-400 hover:bg-red-500/10 rounded"><Trash2 size={12} /></button>
                </div>
                {#if expandedAch.has(idx)}
                  <div class="p-4 space-y-3 bg-zinc-950/50">
                    <div class="grid grid-cols-2 lg:grid-cols-3 gap-3">
                      <div class="flex flex-col gap-0.5">
                        <span class="text-[10px] text-zinc-500 uppercase font-semibold">ID</span>
                        <span class="text-[9px] text-zinc-600 mb-0.5">{lang === "ru" ? "Уникальный идентификатор" : "Unique identifier"}</span>
                        <input type="text" value={ach.id} onchange={(e) => { ach.id = (e.target as HTMLInputElement).value; markChanged(); }} class="w-full text-xs font-mono" />
                      </div>
                      <div class="flex flex-col gap-0.5">
                        <span class="text-[10px] text-zinc-500 uppercase font-semibold">Title Lang Key</span>
                        <span class="text-[9px] text-zinc-600 mb-0.5">{lang === "ru" ? "Ключ локализации названия" : "Localization key for title"}</span>
                        <LangKeySelect value={ach.title} {lang} {localizationData} onchange={(v) => { ach.title = v; markChanged(); }} oncreatekey={(k) => { api.addLocalizationKey(modPath, k, ach.title || k).then(() => load()); }} />
                      </div>
                      <div class="flex flex-col gap-0.5">
                        <span class="text-[10px] text-zinc-500 uppercase font-semibold">Description Lang Key</span>
                        <span class="text-[9px] text-zinc-600 mb-0.5">{lang === "ru" ? "Ключ локализации описания" : "Localization key for description"}</span>
                        <LangKeySelect value={ach.description || ""} {lang} {localizationData} onchange={(v) => { ach.description = v; markChanged(); }} oncreatekey={(k) => { api.addLocalizationKey(modPath, k, "").then(() => load()); }} />
                      </div>
                      <div class="flex flex-col gap-0.5">
                        <span class="text-[10px] text-zinc-500 uppercase font-semibold">Icon</span>
                        <span class="text-[9px] text-zinc-600 mb-0.5">{lang === "ru" ? "Эмодзи или путь к иконке" : "Emoji or icon path"}</span>
                        <input type="text" value={ach.icon || ""} onchange={(e) => { ach.icon = (e.target as HTMLInputElement).value; markChanged(); }} class="w-full text-xs" />
                      </div>
                      <div class="flex flex-col gap-0.5">
                        <span class="text-[10px] text-zinc-500 uppercase font-semibold">Category</span>
                        <span class="text-[9px] text-zinc-600 mb-0.5">{lang === "ru" ? "Группировка в UI" : "Grouping in UI"}</span>
                        <input type="text" value={ach.category || ""} onchange={(e) => { ach.category = (e.target as HTMLInputElement).value; markChanged(); }} class="w-full text-xs" />
                      </div>
                      <div class="flex flex-col gap-0.5">
                        <span class="text-[10px] text-zinc-500 uppercase font-semibold">Sort Order</span>
                        <span class="text-[9px] text-zinc-600 mb-0.5">{lang === "ru" ? "Порядок сортировки" : "Sort order"}</span>
                        <input type="number" value={ach.sortOrder || 0} onchange={(e) => { ach.sortOrder = parseInt((e.target as HTMLInputElement).value) || 0; markChanged(); }} class="w-full text-xs" />
                      </div>
                      <div class="flex flex-col gap-0.5">
                        <span class="text-[10px] text-zinc-500 uppercase font-semibold">Rarity</span>
                        <span class="text-[9px] text-zinc-600 mb-0.5">{lang === "ru" ? "Редкость (0-3)" : "Rarity (0-3)"}</span>
                        <select value={ach.rarity || 0} onchange={(e) => { ach.rarity = parseInt((e.target as HTMLSelectElement).value) || 0; markChanged(); }} class="w-full text-xs bg-zinc-900 border border-zinc-800 rounded px-2 py-1 text-zinc-300">
                          {#each rarities as r}<option value={r.value}>{r.label}</option>{/each}
                        </select>
                      </div>
                      <div class="flex flex-col gap-0.5">
                        <span class="text-[10px] text-zinc-500 uppercase font-semibold">Collection</span>
                        <span class="text-[9px] text-zinc-600 mb-0.5">{lang === "ru" ? "Коллекция, к которой относится" : "Collection this belongs to"}</span>
                        <select value={ach.collectionId || ""} onchange={(e) => { const v = (e.target as HTMLSelectElement).value; if (v) ach.collectionId = v; else delete ach.collectionId; markChanged(); }} class="w-full text-xs bg-zinc-900 border border-zinc-800 rounded px-2 py-1 text-zinc-300">
                          <option value="">— {lang === "ru" ? "нет" : "none"} —</option>
                          {#each allCollectionIds as colId}<option value={colId}>{colId}</option>{/each}
                        </select>
                      </div>
                      <div class="flex flex-col gap-0.5">
                        <span class="text-[10px] text-zinc-500 uppercase font-semibold">Trigger Event</span>
                        <span class="text-[9px] text-zinc-600 mb-0.5">{lang === "ru" ? "Тип события-триггера" : "Trigger event type"}</span>
                        <select value={ach.triggerEvent || "quest"} onchange={(e) => { ach.triggerEvent = (e.target as HTMLSelectElement).value; markChanged(); }} class="w-full text-xs bg-zinc-900 border border-zinc-800 rounded px-2 py-1 text-zinc-300">
                          {#each triggerEvents as ev}<option value={ev.value}>{ev.label}</option>{/each}
                        </select>
                      </div>
                      <div class="flex flex-col gap-0.5">
                        <span class="text-[10px] text-zinc-500 uppercase font-semibold">Trigger Code</span>
                        <span class="text-[9px] text-zinc-600 mb-0.5">{lang === "ru" ? "ID квеста/босса/события" : "Quest/boss/event ID"}</span>
                        <input type="text" value={ach.triggerCode || ""} onchange={(e) => { ach.triggerCode = (e.target as HTMLInputElement).value; markChanged(); }} class="w-full text-xs font-mono" />
                      </div>
                      {#if ach.threshold !== undefined}
                        <div class="flex flex-col gap-0.5">
                          <span class="text-[10px] text-zinc-500 uppercase font-semibold">Threshold</span>
                          <span class="text-[9px] text-zinc-600 mb-0.5">{lang === "ru" ? "Пороговое значение" : "Threshold value"}</span>
                          <input type="number" value={ach.threshold} onchange={(e) => { ach.threshold = parseInt((e.target as HTMLInputElement).value) || 0; markChanged(); }} class="w-full text-xs" />
                        </div>
                      {/if}
                    </div>
                  </div>
                {/if}
              </div>
            {/each}
          </div>
        {:else}
          <div class="max-w-4xl space-y-3">
            <div class="flex items-center justify-between">
              <h3 class="text-base font-semibold text-zinc-100">{lang === "ru" ? "Коллекции" : "Collections"}</h3>
              <div class="flex items-center gap-2">
                <button onclick={addSeal} class="flex items-center gap-1 bg-amber-500/10 hover:bg-amber-500/20 border border-amber-500/30 text-amber-400 px-2.5 py-1 rounded text-xs"><Plus size={12} /> {lang === "ru" ? "Добавить печать" : "Add Seal"}</button>
                <button onclick={addCollection} class="flex items-center gap-1 bg-emerald-500/10 hover:bg-emerald-500/20 border border-emerald-500/30 text-emerald-400 px-2.5 py-1 rounded text-xs"><Plus size={12} /> {lang === "ru" ? "Добавить коллекцию" : "Add Collection"}</button>
              </div>
            </div>
            {#each f.data.collections || [] as col, cIdx}
              <div class="border border-zinc-800 rounded-lg overflow-hidden">
                <div class="flex items-center gap-2 px-4 py-2.5 bg-zinc-900/50 hover:bg-zinc-900 cursor-pointer transition-colors" onclick={() => toggleCol(cIdx)}>
                  {#if expandedCol.has(cIdx)}<ChevronDown size={13} class="text-zinc-500" />{:else}<ChevronRight size={13} class="text-zinc-500" />{/if}
                  <span class="text-lg">{col.icon || "📜"}</span>
                  <span class="font-mono text-sm text-purple-400 font-semibold flex-1 truncate">{col.id}</span>
                  {#if col.isSeal}
                    <SealIconPreview sealIcon={col.sealIcon} size={28} />
                    <span class="text-[10px] bg-amber-500/10 text-amber-400 px-1.5 py-0.5 rounded border border-amber-500/20">Seal</span>
                  {/if}
                  <span class="text-[10px] text-zinc-600">{(col.achievements || []).length} {lang === "ru" ? "ачивок" : "ach"}</span>
                  <button onclick={(e) => { e.stopPropagation(); removeCollection(cIdx); }} class="p-1 text-zinc-500 hover:text-red-400 hover:bg-red-500/10 rounded"><Trash2 size={12} /></button>
                </div>
                {#if expandedCol.has(cIdx)}
                  <div class="p-4 space-y-3 bg-zinc-950/50">
                    <div class="grid grid-cols-2 lg:grid-cols-3 gap-3">
                      <div class="flex flex-col gap-0.5">
                        <span class="text-[10px] text-zinc-500 uppercase font-semibold">ID</span>
                        <span class="text-[9px] text-zinc-600 mb-0.5">{lang === "ru" ? "Уникальный идентификатор" : "Unique identifier"}</span>
                        <input type="text" value={col.id} onchange={(e) => { col.id = (e.target as HTMLInputElement).value; markChanged(); }} class="w-full text-xs font-mono" />
                      </div>
                      <div class="flex flex-col gap-0.5">
                        <span class="text-[10px] text-zinc-500 uppercase font-semibold">Title Lang Key</span>
                        <span class="text-[9px] text-zinc-600 mb-0.5">{lang === "ru" ? "Ключ локализации названия" : "Localization key for title"}</span>
                        <LangKeySelect value={col.title} {lang} {localizationData} onchange={(v) => { col.title = v; markChanged(); }} oncreatekey={(k) => { api.addLocalizationKey(modPath, k, col.title || k).then(() => load()); }} />
                      </div>
                      <div class="flex flex-col gap-0.5">
                        <span class="text-[10px] text-zinc-500 uppercase font-semibold">Description Lang Key</span>
                        <span class="text-[9px] text-zinc-600 mb-0.5">{lang === "ru" ? "Ключ локализации описания" : "Localization key for description"}</span>
                        <LangKeySelect value={col.description || ""} {lang} {localizationData} onchange={(v) => { col.description = v; markChanged(); }} oncreatekey={(k) => { api.addLocalizationKey(modPath, k, "").then(() => load()); }} />
                      </div>
                      <div class="flex flex-col gap-0.5">
                        <span class="text-[10px] text-zinc-500 uppercase font-semibold">Icon</span>
                        <span class="text-[9px] text-zinc-600 mb-0.5">{lang === "ru" ? "Эмодзи или путь к иконке" : "Emoji or icon path"}</span>
                        <input type="text" value={col.icon || ""} onchange={(e) => { col.icon = (e.target as HTMLInputElement).value; markChanged(); }} class="w-full text-xs" />
                      </div>
                      <div class="flex flex-col gap-0.5 col-span-2">
                        <div class="flex items-center gap-2">
                          <span class="text-[10px] text-zinc-500 uppercase font-semibold">Seal Icon</span>
                          <span class="text-[9px] text-zinc-600">{lang === "ru" ? "Иконка печати (если isSeal)" : "Seal icon (if isSeal)"}</span>
                          <button
                            onclick={() => toggleSealIconPicker(cIdx)}
                            class="ml-auto text-[10px] text-amber-400 hover:text-amber-300 px-2 py-0.5 border border-amber-500/30 rounded hover:bg-amber-500/10"
                          >{lang === "ru" ? "Выбрать" : "Pick"}</button>
                        </div>
                        <div class="flex items-center gap-3 bg-zinc-900 border border-zinc-800 rounded-md p-2">
                          <SealIconPreview sealIcon={col.sealIcon} size={56} />
                          <input type="text" value={col.sealIcon || ""} onchange={(e) => { col.sealIcon = (e.target as HTMLInputElement).value; markChanged(); }} class="w-24 text-xs font-mono" placeholder="diamond" />
                          {#if showSealIconPicker.has(cIdx)}
                            <div class="flex flex-wrap gap-2">
                              {#each SEAL_ICON_CODES as iconCode}
                                <button
                                  onclick={() => setSealIcon(cIdx, iconCode)}
                                  class="rounded transition-all {col.sealIcon === iconCode ? 'ring-2 ring-amber-400' : 'hover:ring-1 hover:ring-zinc-600'}"
                                >
                                  <SealIconPreview sealIcon={iconCode} size={36} selected={col.sealIcon === iconCode} />
                                </button>
                              {/each}
                            </div>
                          {/if}
                        </div>
                      </div>
                      <div class="flex flex-col gap-0.5">
                        <span class="text-[10px] text-zinc-500 uppercase font-semibold">Bonus Points</span>
                        <span class="text-[9px] text-zinc-600 mb-0.5">{lang === "ru" ? "Бонусные очки за завершение" : "Bonus points for completion"}</span>
                        <input type="number" value={col.bonusPoints || 0} onchange={(e) => { col.bonusPoints = parseInt((e.target as HTMLInputElement).value) || 0; markChanged(); }} class="w-full text-xs" />
                      </div>
                      <div class="flex flex-col gap-0.5">
                        <span class="text-[10px] text-zinc-500 uppercase font-semibold">Title Reward</span>
                        <span class="text-[9px] text-zinc-600 mb-0.5">{lang === "ru" ? "Ключ локализации награды-титула" : "Title reward lang key"}</span>
                        <input type="text" value={col.titleReward || ""} onchange={(e) => { col.titleReward = (e.target as HTMLInputElement).value; markChanged(); }} class="w-full text-xs font-mono" />
                      </div>
                      <div class="flex items-end pb-1">
                        <BoolToggle value={col.isSeal || false} onchange={(v) => { col.isSeal = v; markChanged(); files = [...files]; }} label="Is Seal" description={lang === "ru" ? "Является печатью" : "Is a seal collection"} />
                      </div>
                    </div>
                    <div class="border-t border-zinc-800 pt-3">
                      <div class="flex items-center justify-between mb-2">
                        <span class="text-[10px] text-zinc-500 uppercase font-semibold">{lang === "ru" ? "Достижения в коллекции" : "Achievements in collection"} ({(col.achievements || []).length})</span>
                        <button onclick={() => addCollectionAchievement(cIdx)} class="flex items-center gap-1 text-[10px] text-emerald-400 hover:text-emerald-300"><Plus size={10} /> {lang === "ru" ? "Добавить" : "Add"}</button>
                      </div>
                      <div class="space-y-1">
                        {#each col.achievements || [] as achId, aIdx}
                          <div class="flex items-center gap-2 bg-zinc-900 border border-zinc-800 rounded px-3 py-1.5">
                            <select value={achId} onchange={(e) => { col.achievements[aIdx] = (e.target as HTMLSelectElement).value; markChanged(); }} class="flex-1 text-xs font-mono bg-zinc-800 border border-zinc-700 rounded px-2 py-1 text-zinc-300">
                              <option value={achId}>{achId}</option>
                              {#each allAchievementIds as id}
                                {#if id !== achId}<option value={id}>{id}</option>{/if}
                              {/each}
                            </select>
                            <button onclick={() => removeCollectionAchievement(cIdx, aIdx)} class="text-zinc-600 hover:text-red-400"><X size={11} /></button>
                          </div>
                        {/each}
                        {#if (col.achievements || []).length === 0}
                          <div class="text-xs text-zinc-600 italic py-2 text-center">{lang === "ru" ? "Пусто — добавьте достижения из списка" : "Empty — add achievements from the list"}</div>
                        {/if}
                      </div>
                    </div>
                  </div>
                {/if}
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
