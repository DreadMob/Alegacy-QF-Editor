<script lang="ts">
  import { RefreshCw, Save, Plus, X, AlertCircle, Trash2, Trophy, ChevronDown, ChevronRight } from "@lucide/svelte";
  import { saveJsonFile, api } from "../lib/fileService";
  import { t, type Lang } from "../lib/i18n";
  import { onEditorSave } from "../lib/useSaveShortcut";
  import BoolToggle from "./BoolToggle.svelte";
  import LangKeySelect from "./LangKeySelect.svelte";
  import SealIconPreview from "./SealIconPreview.svelte";
  import RewardEditor from "./RewardEditor.svelte";
  import AchievementCardPreview from "./AchievementCardPreview.svelte";

  const SEAL_ICON_CODES = ["sword", "crown", "flame", "shield", "oath", "scroll", "diamond"];
  let showSealIconPicker = $state<Set<number>>(new Set());

  function toggleSealIconPicker(cIdx: number) {
    if (showSealIconPicker.has(cIdx)) showSealIconPicker.delete(cIdx);
    else showSealIconPicker.add(cIdx);
    showSealIconPicker = new Set(showSealIconPicker);
  }

  function setSealIcon(fileIdx: number, cIdx: number, icon: string) {
    const f = files[fileIdx];
    if (!f) return;
    f.data.collections[cIdx].sealIcon = icon;
    showSealIconPicker.delete(cIdx);
    showSealIconPicker = new Set(showSealIconPicker);
    markChanged(); files = [...files];
  }

  function addSeal() {
    const f = files[0] || currentFile();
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
  let tab = $state<"achievements" | "collections" | "titles">("achievements");
  let selectedFile = $state(0);
  let expandedAch = $state<Set<number>>(new Set());
  let expandedCol = $state<Set<number>>(new Set());

  let titleFiles = $state<{ path: string; data: any }[]>([]);
  let selectedTitleFile = $state(0);

  async function load() {
    if (!modPath) return;
    loading = true; error = "";
    try {
      const [result, loc, titles] = await Promise.all([
        api.loadAchievements(modPath),
        api.loadLocalization(modPath),
        api.loadTitles(modPath),
      ]);
      files = result.map((r: any) => ({ path: r.path, data: r.data }));
      titleFiles = titles.map((r: any) => ({ path: r.path, data: r.data }));
      if (files.length > 0 && selectedFile >= files.length) selectedFile = 0;
      if (titleFiles.length > 0 && selectedTitleFile >= titleFiles.length) selectedTitleFile = 0;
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

  function stripHtml(s: string): string {
    return s.replace(/<[^>]*>/g, "").trim();
  }

  function resolveLangKey(key: string): string {
    if (!key) return "";
    const bareKey = key.includes(":") ? key.substring(key.indexOf(":") + 1) : key;
    const locale = lang === "ru" ? "ru" : "en";
    const locMap = localizationData[locale];
    if (locMap) {
      if (locMap[key]) return stripHtml(locMap[key]);
      if (locMap[bareKey]) return stripHtml(locMap[bareKey]);
    }
    for (const loc of Object.values(localizationData)) {
      if (loc[key]) return stripHtml(loc[key]);
      if (loc[bareKey]) return stripHtml(loc[bareKey]);
    }
    return "";
  }

  function getAchievementTitle(achId: string): string {
    for (const f of files) {
      const ach = (f.data.achievements || []).find((a: any) => a.id === achId);
      if (ach?.title) return ach.title;
    }
    return "";
  }

  async function save() {
    saveStatus = "...";
    try {
      for (const f of files) await saveJsonFile(f.path, f.data, false);
      for (const tf of titleFiles) await saveJsonFile(tf.path, tf.data, false);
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
    const ids: string[] = [];
    for (const f of files) {
      for (const c of (f.data.collections || [])) ids.push(c.id as string);
    }
    return ids;
  });

  let allCollections = $derived.by(() => {
    const cols: { file: any; idx: number; data: any }[] = [];
    for (const f of files) {
      for (let i = 0; i < (f.data.collections || []).length; i++) {
        cols.push({ file: f, idx: i, data: f.data.collections[i] });
      }
    }
    return cols;
  });

  let allAchievementIdsGlobal = $derived.by(() => {
    const ids: string[] = [];
    for (const f of files) {
      for (const a of (f.data.achievements || [])) ids.push(a.id as string);
    }
    return ids;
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
    { value: "bosskill", label: "bosskill — " + (lang === "ru" ? "Убийство босса" : "Boss kill") },
    { value: "bosskillgroup", label: "bosskillgroup — " + (lang === "ru" ? "Групповое убийство босса" : "Boss kill (group)") },
    { value: "trialkill", label: "trialkill — " + (lang === "ru" ? "Убийство босса испытания" : "Trial boss kill") },
    { value: "kill", label: "kill — " + (lang === "ru" ? "Убийство моба" : "Mob kill") },
    { value: "collect", label: "collect — " + (lang === "ru" ? "Сбор предметов" : "Collect items") },
    { value: "craft", label: "craft — " + (lang === "ru" ? "Крафт" : "Craft") },
    { value: "explore", label: "explore — " + (lang === "ru" ? "Исследование" : "Explore") },
    { value: "blockbreak", label: "blockbreak — " + (lang === "ru" ? "Добыча блоков" : "Block break") },
    { value: "blockplace", label: "blockplace — " + (lang === "ru" ? "Установка блоков" : "Block place") },
    { value: "death", label: "death — " + (lang === "ru" ? "Смерти" : "Deaths") },
    { value: "travel", label: "travel — " + (lang === "ru" ? "Перемещение" : "Travel") },
    { value: "login", label: "login — " + (lang === "ru" ? "Вход в игру" : "Login") },
    { value: "trade", label: "trade — " + (lang === "ru" ? "Торговля" : "Trade") },
    { value: "harvest", label: "harvest — " + (lang === "ru" ? "Сбор урожая" : "Harvest") },
    { value: "tame", label: "tame — " + (lang === "ru" ? "Приручение" : "Tame") },
    { value: "reroll", label: "reroll — " + (lang === "ru" ? "Реролл" : "Reroll") },
    { value: "repair", label: "repair — " + (lang === "ru" ? "Ремонт" : "Repair") },
    { value: "playtime", label: "playtime — " + (lang === "ru" ? "Время в игре" : "Playtime") },
    { value: "pvpkill", label: "pvpkill — " + (lang === "ru" ? "PvP убийство" : "PvP kill") },
    { value: "pvpdeath", label: "pvpdeath — " + (lang === "ru" ? "PvP смерть" : "PvP death") },
    { value: "eat", label: "eat — " + (lang === "ru" ? "Еда" : "Eat") },
    { value: "drink", label: "drink — " + (lang === "ru" ? "Напитки" : "Drink") },
    { value: "sleep", label: "sleep — " + (lang === "ru" ? "Сон" : "Sleep") },
    { value: "mount", label: "mount — " + (lang === "ru" ? "Верхом" : "Mount") },
    { value: "interact", label: "interact — " + (lang === "ru" ? "Взаимодействие" : "Interact") },
    { value: "transmog", label: "transmog — " + (lang === "ru" ? "Трансмог" : "Transmog") },
    { value: "leaderrank", label: "leaderrank — " + (lang === "ru" ? "Ранг лидера" : "Leader rank") },
    { value: "duel", label: "duel — " + (lang === "ru" ? "Дуэль" : "Duel") },
    { value: "reputation", label: "reputation — " + (lang === "ru" ? "Репутация" : "Reputation") },
    { value: "rune", label: "rune — " + (lang === "ru" ? "Экипировка руны" : "Rune equip") },
    { value: "runelevel", label: "runelevel — " + (lang === "ru" ? "Уровень руны" : "Rune level") },
    { value: "encounter", label: "encounter — " + (lang === "ru" ? "Энкаунтер" : "Encounter") },
  ];

  const rarities = [
    { value: 0, label: "0 — " + (lang === "ru" ? "Обычное" : "Common") },
    { value: 1, label: "1 — " + (lang === "ru" ? "Необычное" : "Uncommon") },
    { value: 2, label: "2 — " + (lang === "ru" ? "Редкое" : "Rare") },
    { value: 3, label: "3 — " + (lang === "ru" ? "Эпическое" : "Epic") },
    { value: 4, label: "4 — " + (lang === "ru" ? "Легендарное" : "Legendary") },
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
      triggerCode: "",
      titleReward: ""
    });
    markChanged(); files = [...files];
  }

  function addTier(achIdx: number) {
    const f = currentFile();
    if (!f) return;
    const ach = f.data.achievements[achIdx];
    if (!ach.tiers) ach.tiers = [];
    ach.tiers.push({ threshold: ach.tiers.length === 0 ? 10 : ach.tiers[ach.tiers.length - 1].threshold * 2, rarity: 0, label: "" });
    markChanged(); files = [...files];
  }
  function removeTier(achIdx: number, tierIdx: number) {
    const f = currentFile();
    if (!f) return;
    f.data.achievements[achIdx].tiers.splice(tierIdx, 1);
    markChanged(); files = [...files];
  }

  function addCondition(achIdx: number) {
    const f = currentFile();
    if (!f) return;
    const ach = f.data.achievements[achIdx];
    if (!ach.conditions) ach.conditions = [];
    ach.conditions.push({ triggerEvent: "quest", triggerCode: "", threshold: 1 });
    markChanged(); files = [...files];
  }
  function removeCondition(achIdx: number, condIdx: number) {
    const f = currentFile();
    if (!f) return;
    f.data.achievements[achIdx].conditions.splice(condIdx, 1);
    markChanged(); files = [...files];
  }

  function addRequire(achIdx: number) {
    const f = currentFile();
    if (!f) return;
    const ach = f.data.achievements[achIdx];
    if (!ach.requires) ach.requires = [];
    const available = allAchievementIds.filter((id: string) => !(ach.requires as string[]).includes(id));
    ach.requires.push(available.length > 0 ? available[0] : "domain:ach-id");
    markChanged(); files = [...files];
  }
  function removeRequire(achIdx: number, reqIdx: number) {
    const f = currentFile();
    if (!f) return;
    f.data.achievements[achIdx].requires.splice(reqIdx, 1);
    markChanged(); files = [...files];
  }

  function addTag(achIdx: number, field: "requireTags" | "requireNoTags") {
    const f = currentFile();
    if (!f) return;
    const ach = f.data.achievements[achIdx];
    if (!ach[field]) ach[field] = [];
    const tag = prompt(lang === "ru" ? "Тег:" : "Tag:");
    if (!tag) return;
    ach[field].push(tag);
    markChanged(); files = [...files];
  }
  function removeTag(achIdx: number, field: "requireTags" | "requireNoTags", tagIdx: number) {
    const f = currentFile();
    if (!f) return;
    f.data.achievements[achIdx][field].splice(tagIdx, 1);
    markChanged(); files = [...files];
  }

  function removeAchievement(idx: number) {
    const f = currentFile();
    if (!f) return;
    f.data.achievements.splice(idx, 1);
    markChanged(); files = [...files];
  }

  function addCollection() {
    const f = files[0] || currentFile();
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

  function removeCollection(fileIdx: number, colIdx: number) {
    const f = files[fileIdx];
    if (!f) return;
    f.data.collections.splice(colIdx, 1);
    markChanged(); files = [...files];
  }

  function addCollectionAchievement(fileIdx: number, cIdx: number) {
    const f = files[fileIdx];
    if (!f) return;
    const used = new Set(f.data.collections[cIdx].achievements || []);
    const available = allAchievementIdsGlobal.filter((id: string) => !used.has(id));
    if (available.length > 0) {
      f.data.collections[cIdx].achievements.push(available[0]);
    } else {
      f.data.collections[cIdx].achievements.push("domain:ach-id");
    }
    markChanged(); files = [...files];
  }

  function removeCollectionAchievement(fileIdx: number, cIdx: number, aIdx: number) {
    const f = files[fileIdx];
    if (!f) return;
    f.data.collections[cIdx].achievements.splice(aIdx, 1);
    markChanged(); files = [...files];
  }

  // ─── Titles helpers ──────────────────────────────────────────────────────
  let allTitleIds = $derived.by(() => {
    const ids: string[] = [];
    for (const tf of titleFiles) {
      if (tf.data && typeof tf.data === "object") {
        for (const key of Object.keys(tf.data)) ids.push(key);
      }
    }
    return ids;
  });

  function currentTitleFile() { return titleFiles[selectedTitleFile]; }

  function addTitle() {
    const tf = currentTitleFile();
    if (!tf) return;
    const domain = tf.path.split(/[\\/]/).find((p: string) => p === "albase" || p === "alstory") || "albase";
    const id = `${domain}:title-new-${Date.now() % 10000}`;
    tf.data[id] = {
      titleKey: id,
      category: "achievements",
      icon: "★",
      sortOrder: 100,
      unlockSource: "seal",
      colorHex: "#f59e0b"
    };
    markChanged(); titleFiles = [...titleFiles];
  }

  function removeTitle(id: string) {
    const tf = currentTitleFile();
    if (!tf) return;
    delete tf.data[id];
    markChanged(); titleFiles = [...titleFiles];
  }

  function updateTitleField(id: string, field: string, value: any) {
    const tf = currentTitleFile();
    if (!tf || !tf.data[id]) return;
    tf.data[id][field] = value;
    markChanged(); titleFiles = [...titleFiles];
  }

  $effect(() => { if (modPath) load(); });
  $effect(() => onEditorSave(save));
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
        <button onclick={() => tab = "titles"} class="px-3 py-1 rounded text-xs font-medium transition-colors {tab === 'titles' ? 'bg-zinc-700 text-zinc-100' : 'text-zinc-500 hover:text-zinc-300'}">{lang === "ru" ? "Титулы" : "Titles"} ({titleFiles.reduce((s: number, tf: any) => s + (tf.data ? Object.keys(tf.data).length : 0), 0)})</button>
      </div>

      <div class="flex-1 overflow-y-auto p-6">
        {#if tab === "achievements"}
          <div class="max-w-4xl space-y-3">
            <div class="flex items-center gap-3 bg-zinc-900 border border-zinc-800 rounded-lg px-4 py-2">
              <BoolToggle value={f.data.broadcastUnlock ?? true} onchange={(v) => { f.data.broadcastUnlock = v; markChanged(); files = [...files]; }} label="Broadcast Unlock" description={lang === "ru" ? "Сообщать всем" : "Notify all players"} />
              <div class="flex items-center gap-1.5">
                <span class="text-[10px] text-zinc-500 uppercase">Unlock Sound</span>
                <input type="text" value={f.data.unlockSound || ""} onchange={(e) => { f.data.unlockSound = (e.target as HTMLInputElement).value; markChanged(); files = [...files]; }} class="text-xs font-mono bg-zinc-950 border border-zinc-800 rounded px-2 py-1 text-zinc-300 w-48" placeholder="albase:sounds/..." />
              </div>
            </div>
            <div class="flex items-center justify-between">
              <h3 class="text-base font-semibold text-zinc-100">{lang === "ru" ? "Достижения" : "Achievements"}</h3>
              <button onclick={addAchievement} class="flex items-center gap-1 bg-emerald-500/10 hover:bg-emerald-500/20 border border-emerald-500/30 text-emerald-400 px-2.5 py-1 rounded text-xs"><Plus size={12} /> {lang === "ru" ? "Добавить" : "Add"}</button>
            </div>
            {#each f.data.achievements || [] as ach, idx}
              <div class="border border-zinc-800 rounded-lg overflow-hidden">
                <div class="flex items-center gap-2 px-4 py-2.5 bg-zinc-900/50 hover:bg-zinc-900 cursor-pointer transition-colors" onclick={() => toggleAch(idx)}>
                  {#if expandedAch.has(idx)}<ChevronDown size={13} class="text-zinc-500" />{:else}<ChevronRight size={13} class="text-zinc-500" />{/if}
                  <span class="text-lg">{ach.icon || "⭐"}</span>
                  <span class="text-sm text-zinc-100 font-semibold flex-1 truncate">{resolveLangKey(ach.title) || ach.id}</span>
                  <span class="text-[10px] font-mono text-zinc-500 truncate max-w-[200px]">{ach.id}</span>
                  {#if ach.rarity}
                    <span class="text-[10px] px-1.5 py-0.5 rounded {ach.rarity === 4 ? 'bg-red-500/10 text-red-400' : ach.rarity === 3 ? 'bg-orange-500/10 text-orange-400' : ach.rarity === 2 ? 'bg-purple-500/10 text-purple-400' : 'bg-blue-500/10 text-blue-400'}">{["", "U", "R", "E", "L"][ach.rarity] || ""}</span>
                  {/if}
                  {#if ach.collectionId}<span class="text-[10px] text-zinc-600 bg-zinc-800 px-1.5 py-0.5 rounded">{ach.collectionId}</span>{/if}
                  <button onclick={(e) => { e.stopPropagation(); removeAchievement(idx); }} class="p-1 text-zinc-500 hover:text-red-400 hover:bg-red-500/10 rounded"><Trash2 size={12} /></button>
                </div>
                {#if expandedAch.has(idx)}
                  <div class="p-4 space-y-4 bg-zinc-950/50">
                    <!-- Achievement Card Preview -->
                    <div class="bg-zinc-900/50 border border-zinc-800 rounded-lg p-2">
                      <div class="text-[10px] text-zinc-500 uppercase font-semibold mb-1">{lang === "ru" ? "Предпросмотр карточки" : "Card Preview"}</div>
                      <AchievementCardPreview icon={ach.icon || ""} title={ach.title || ""} resolvedTitle={resolveLangKey(ach.title)} description={ach.description || ""} resolvedDescription={resolveLangKey(ach.description)} rarity={ach.rarity || 0} secret={ach.secret || false} unlocked={false} progress={0} threshold={ach.threshold || 0} {lang} />
                    </div>
                    <!-- Basic fields -->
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
                        <select value={ach.category || ""} onchange={(e) => { const v = (e.target as HTMLSelectElement).value; if (v) ach.category = v; else delete ach.category; markChanged(); }} class="w-full text-xs bg-zinc-900 border border-zinc-800 rounded px-2 py-1 text-zinc-300">
                          <option value="">—</option>
                          <option value="general">general</option>
                          <option value="combat">combat</option>
                          <option value="exploration">exploration</option>
                          <option value="collection">collection</option>
                          <option value="event">event</option>
                          <option value="seasonal">seasonal</option>
                          <option value="trial">trial</option>
                          <option value="boss">boss</option>
                          <option value="pvp">pvp</option>
                          <option value="social">social</option>
                        </select>
                      </div>
                      <div class="flex flex-col gap-0.5">
                        <span class="text-[10px] text-zinc-500 uppercase font-semibold">Sort Order</span>
                        <span class="text-[9px] text-zinc-600 mb-0.5">{lang === "ru" ? "Порядок сортировки" : "Sort order"}</span>
                        <input type="number" value={ach.sortOrder || 0} onchange={(e) => { ach.sortOrder = parseInt((e.target as HTMLInputElement).value) || 0; markChanged(); }} class="w-full text-xs" />
                      </div>
                      <div class="flex flex-col gap-0.5">
                        <span class="text-[10px] text-zinc-500 uppercase font-semibold">Rarity</span>
                        <span class="text-[9px] text-zinc-600 mb-0.5">{lang === "ru" ? "Редкость (0-4)" : "Rarity (0-4)"}</span>
                        <select value={ach.rarity || 0} onchange={(e) => { ach.rarity = parseInt((e.target as HTMLSelectElement).value) || 0; markChanged(); }} class="w-full text-xs bg-zinc-900 border border-zinc-800 rounded px-2 py-1 text-zinc-300">
                          {#each rarities as r}<option value={r.value}>{r.label}</option>{/each}
                        </select>
                      </div>
                      <div class="flex flex-col gap-0.5">
                        <span class="text-[10px] text-zinc-500 uppercase font-semibold">Collection</span>
                        <span class="text-[9px] text-zinc-600 mb-0.5">{lang === "ru" ? "Коллекция" : "Collection"}</span>
                        <select value={ach.collectionId || ""} onchange={(e) => { const v = (e.target as HTMLSelectElement).value; if (v) ach.collectionId = v; else delete ach.collectionId; markChanged(); }} class="w-full text-xs bg-zinc-900 border border-zinc-800 rounded px-2 py-1 text-zinc-300">
                          <option value="">— {lang === "ru" ? "нет" : "none"} —</option>
                          {#each allCollectionIds as colId}<option value={colId}>{colId}</option>{/each}
                        </select>
                      </div>
                      <div class="flex flex-col gap-0.5">
                        <span class="text-[10px] text-zinc-500 uppercase font-semibold">Title Reward</span>
                        <span class="text-[9px] text-zinc-600 mb-0.5">{lang === "ru" ? "Титул за выполнение" : "Title granted on completion"}</span>
                        <select value={ach.titleReward || ""} onchange={(e) => { const v = (e.target as HTMLSelectElement).value; if (v) ach.titleReward = v; else delete ach.titleReward; markChanged(); }} class="w-full text-xs font-mono bg-zinc-900 border border-zinc-800 rounded px-2 py-1 text-zinc-300">
                          <option value="">— {lang === "ru" ? "нет" : "none"} —</option>
                          {#each allTitleIds as tid}<option value={tid}>{tid}</option>{/each}
                        </select>
                      </div>
                    </div>

                    <!-- Trigger fields -->
                    <div class="border-t border-zinc-800 pt-3">
                      <div class="text-[10px] text-zinc-500 uppercase font-semibold mb-2">{lang === "ru" ? "Триггер" : "Trigger"}</div>
                      <div class="grid grid-cols-2 lg:grid-cols-4 gap-3">
                        <div class="flex flex-col gap-0.5">
                          <span class="text-[10px] text-zinc-500 uppercase">Trigger Event</span>
                          <select value={ach.triggerEvent || "quest"} onchange={(e) => { ach.triggerEvent = (e.target as HTMLSelectElement).value; markChanged(); }} class="w-full text-xs bg-zinc-900 border border-zinc-800 rounded px-2 py-1 text-zinc-300">
                            {#each triggerEvents as ev}<option value={ev.value}>{ev.label}</option>{/each}
                          </select>
                        </div>
                        <div class="flex flex-col gap-0.5">
                          <span class="text-[10px] text-zinc-500 uppercase">Trigger Code</span>
                          <input type="text" value={ach.triggerCode || ""} onchange={(e) => { ach.triggerCode = (e.target as HTMLInputElement).value; markChanged(); }} class="w-full text-xs font-mono" placeholder="* for any" />
                        </div>
                        <div class="flex flex-col gap-0.5">
                          <span class="text-[10px] text-zinc-500 uppercase">Trigger Extra</span>
                          <input type="text" value={ach.triggerExtra || ""} onchange={(e) => { ach.triggerExtra = (e.target as HTMLInputElement).value; markChanged(); }} class="w-full text-xs font-mono" placeholder="tier number, etc." />
                        </div>
                        <div class="flex flex-col gap-0.5">
                          <span class="text-[10px] text-zinc-500 uppercase">Threshold</span>
                          <input type="number" value={ach.threshold || 0} onchange={(e) => { ach.threshold = parseInt((e.target as HTMLInputElement).value) || 0; markChanged(); }} class="w-full text-xs" />
                        </div>
                      </div>
                    </div>

                    <!-- Flags -->
                    <div class="border-t border-zinc-800 pt-3">
                      <div class="text-[10px] text-zinc-500 uppercase font-semibold mb-2">{lang === "ru" ? "Флаги" : "Flags"}</div>
                      <div class="flex flex-wrap gap-4">
                        <BoolToggle value={ach.secret || false} onchange={(v) => { ach.secret = v; markChanged(); files = [...files]; }} label="Secret" description={lang === "ru" ? "Скрытое достижение" : "Hidden achievement"} />
                        <BoolToggle value={ach.hideProgress || false} onchange={(v) => { ach.hideProgress = v; markChanged(); files = [...files]; }} label="Hide Progress" description={lang === "ru" ? "Скрыть прогресс" : "Hide progress bar"} />
                        <BoolToggle value={ach.showRequiresProgress || false} onchange={(v) => { ach.showRequiresProgress = v; markChanged(); files = [...files]; }} label="Show Requires Progress" description={lang === "ru" ? "Показать прогресс зависимостей" : "Show sub-achievement progress"} />
                        <BoolToggle value={ach.requireSolo || false} onchange={(v) => { ach.requireSolo = v; markChanged(); files = [...files]; }} label="Require Solo" description={lang === "ru" ? "Только соло" : "Solo only"} />
                        <BoolToggle value={ach.isCommunity || false} onchange={(v) => { ach.isCommunity = v; markChanged(); files = [...files]; }} label="Community" description={lang === "ru" ? "Глобальное" : "Global progress"} />
                        <BoolToggle value={ach.repeatable || false} onchange={(v) => { ach.repeatable = v; markChanged(); files = [...files]; }} label="Repeatable" description={lang === "ru" ? "Повторяемое" : "Can unlock multiple times"} />
                        <BoolToggle value={ach.discoverable || false} onchange={(v) => { ach.discoverable = v; markChanged(); files = [...files]; }} label="Discoverable" description={lang === "ru" ? "Открываемое (видно только после выполнения условий)" : "Discoverable (visible only after conditions met)"} />
                      </div>
                    </div>

                    <!-- Challenge conditions -->
                    <div class="border-t border-zinc-800 pt-3">
                      <div class="text-[10px] text-zinc-500 uppercase font-semibold mb-2">{lang === "ru" ? "Условия испытания" : "Challenge Conditions"}</div>
                      <div class="grid grid-cols-2 lg:grid-cols-3 gap-3">
                        <div class="flex flex-col gap-0.5">
                          <span class="text-[10px] text-zinc-500 uppercase">Min Group Size</span>
                          <input type="number" value={ach.requireMinGroupSize || 0} onchange={(e) => { ach.requireMinGroupSize = parseInt((e.target as HTMLInputElement).value) || 0; markChanged(); }} class="w-full text-xs" />
                        </div>
                        <div class="flex flex-col gap-0.5">
                          <span class="text-[10px] text-zinc-500 uppercase">Max Fight Minutes</span>
                          <input type="number" step="0.5" value={ach.requireMaxFightMinutes || 0} onchange={(e) => { ach.requireMaxFightMinutes = parseFloat((e.target as HTMLInputElement).value) || 0; markChanged(); }} class="w-full text-xs" />
                        </div>
                        <div class="flex flex-col gap-0.5">
                          <span class="text-[10px] text-zinc-500 uppercase">Prerequisite</span>
                          <select value={ach.prerequisite || ""} onchange={(e) => { const v = (e.target as HTMLSelectElement).value; if (v) ach.prerequisite = v; else delete ach.prerequisite; markChanged(); }} class="w-full text-xs font-mono bg-zinc-900 border border-zinc-800 rounded px-2 py-1 text-zinc-300">
                            <option value="">—</option>
                            {#each allAchievementIds as aid}
                              {#if aid !== ach.id}<option value={aid}>{resolveLangKey(getAchievementTitle(aid)) || aid}</option>{/if}
                            {/each}
                          </select>
                        </div>
                      </div>
                      <!-- Require Tags -->
                      <div class="mt-2">
                        <div class="flex items-center justify-between mb-1">
                          <span class="text-[10px] text-zinc-500 uppercase">Require Tags</span>
                          <button onclick={() => addTag(idx, "requireTags")} class="text-[10px] text-emerald-400 hover:text-emerald-300">+ add</button>
                        </div>
                        <div class="flex flex-wrap gap-1.5">
                          {#each ach.requireTags || [] as tag, tagIdx}
                            <div class="flex items-center gap-1 bg-zinc-900 border border-zinc-800 rounded px-2 py-0.5">
                              <span class="text-[10px] text-zinc-300 font-mono">{tag}</span>
                              <button onclick={() => removeTag(idx, "requireTags", tagIdx)} class="text-zinc-600 hover:text-red-400"><X size={9} /></button>
                            </div>
                          {/each}
                        </div>
                      </div>
                      <!-- Require NO Tags -->
                      <div class="mt-2">
                        <div class="flex items-center justify-between mb-1">
                          <span class="text-[10px] text-zinc-500 uppercase">Require NO Tags</span>
                          <button onclick={() => addTag(idx, "requireNoTags")} class="text-[10px] text-emerald-400 hover:text-emerald-300">+ add</button>
                        </div>
                        <div class="flex flex-wrap gap-1.5">
                          {#each ach.requireNoTags || [] as tag, tagIdx}
                            <div class="flex items-center gap-1 bg-zinc-900 border border-zinc-800 rounded px-2 py-0.5">
                              <span class="text-[10px] text-zinc-300 font-mono">{tag}</span>
                              <button onclick={() => removeTag(idx, "requireNoTags", tagIdx)} class="text-zinc-600 hover:text-red-400"><X size={9} /></button>
                            </div>
                          {/each}
                        </div>
                      </div>
                    </div>

                    <!-- Requires (sub-achievements) -->
                    <div class="border-t border-zinc-800 pt-3">
                      <div class="flex items-center justify-between mb-2">
                        <span class="text-[10px] text-zinc-500 uppercase font-semibold">{lang === "ru" ? "Зависимости" : "Requires (sub-achievements)"}</span>
                        <button onclick={() => addRequire(idx)} class="text-[10px] text-emerald-400 hover:text-emerald-300">+ add</button>
                      </div>
                      <div class="space-y-1">
                        {#each ach.requires || [] as reqId, reqIdx}
                          <div class="flex items-center gap-2 bg-zinc-900 border border-zinc-800 rounded px-3 py-1.5">
                            <select value={reqId} onchange={(e) => { ach.requires[reqIdx] = (e.target as HTMLSelectElement).value; markChanged(); }} class="flex-1 text-xs font-mono bg-zinc-800 border border-zinc-700 rounded px-2 py-1 text-zinc-300">
                              <option value={reqId}>{resolveLangKey(getAchievementTitle(reqId)) || reqId}</option>
                              {#each allAchievementIds as id}
                                {#if id !== reqId}<option value={id}>{resolveLangKey(getAchievementTitle(id)) || id}</option>{/if}
                              {/each}
                            </select>
                            <button onclick={() => removeRequire(idx, reqIdx)} class="text-zinc-600 hover:text-red-400"><X size={11} /></button>
                          </div>
                        {/each}
                      </div>
                    </div>

                    <!-- Tiers -->
                    <div class="border-t border-zinc-800 pt-3">
                      <div class="flex items-center justify-between mb-2">
                        <span class="text-[10px] text-zinc-500 uppercase font-semibold">{lang === "ru" ? "Уровни (tiers)" : "Tiers"}</span>
                        <button onclick={() => addTier(idx)} class="text-[10px] text-emerald-400 hover:text-emerald-300">+ add</button>
                      </div>
                      <div class="space-y-1.5">
                        {#each ach.tiers || [] as tier, tierIdx}
                          <div class="flex items-center gap-2 bg-zinc-900 border border-zinc-800 rounded px-3 py-2">
                            <input type="number" value={tier.threshold} onchange={(e) => { tier.threshold = parseInt((e.target as HTMLInputElement).value) || 0; markChanged(); }} class="w-20 text-xs text-center" placeholder="threshold" />
                            <select value={tier.rarity || 0} onchange={(e) => { tier.rarity = parseInt((e.target as HTMLSelectElement).value) || 0; markChanged(); }} class="text-xs bg-zinc-950 border border-zinc-800 rounded px-1 py-0.5 text-zinc-300">
                              {#each rarities as r}<option value={r.value}>{r.value}</option>{/each}
                            </select>
                            <LangKeySelect value={tier.label || ""} {lang} {localizationData} onchange={(v) => { tier.label = v; markChanged(); }} oncreatekey={(k) => { api.addLocalizationKey(modPath, k, "").then(() => load()); }} className="flex-1 text-xs font-mono" />
                            <select value={tier.titleReward || ""} onchange={(e) => { const v = (e.target as HTMLSelectElement).value; if (v) tier.titleReward = v; else delete tier.titleReward; markChanged(); }} class="text-xs font-mono bg-zinc-950 border border-zinc-800 rounded px-1 py-0.5 text-zinc-300">
                              <option value="">— title —</option>
                              {#each allTitleIds as tid}<option value={tid}>{tid}</option>{/each}
                            </select>
                            <button onclick={() => removeTier(idx, tierIdx)} class="text-zinc-600 hover:text-red-400"><X size={11} /></button>
                          </div>
                          <div class="w-full pl-1">
                            <RewardEditor rewards={tier.rewards} {lang} onchange={() => { markChanged(); files = [...files]; }} />
                          </div>
                        {/each}
                      </div>
                    </div>

                    <!-- Conditions (multi-condition) -->
                    <div class="border-t border-zinc-800 pt-3">
                      <div class="flex items-center justify-between mb-2">
                        <span class="text-[10px] text-zinc-500 uppercase font-semibold">{lang === "ru" ? "Мульти-условия" : "Conditions (multi)"}</span>
                        <button onclick={() => addCondition(idx)} class="text-[10px] text-emerald-400 hover:text-emerald-300">+ add</button>
                      </div>
                      <div class="space-y-1.5">
                        {#each ach.conditions || [] as cond, condIdx}
                          <div class="flex items-center gap-2 bg-zinc-900 border border-zinc-800 rounded px-3 py-2">
                            <select value={cond.triggerEvent || "quest"} onchange={(e) => { cond.triggerEvent = (e.target as HTMLSelectElement).value; markChanged(); }} class="text-xs bg-zinc-950 border border-zinc-800 rounded px-1 py-0.5 text-zinc-300">
                              {#each triggerEvents as ev}<option value={ev.value}>{ev.value}</option>{/each}
                            </select>
                            <input type="text" value={cond.triggerCode || ""} onchange={(e) => { cond.triggerCode = (e.target as HTMLInputElement).value; markChanged(); }} class="flex-1 text-xs font-mono" placeholder="trigger code" />
                            <input type="text" value={cond.triggerExtra || ""} onchange={(e) => { cond.triggerExtra = (e.target as HTMLInputElement).value; markChanged(); }} class="w-16 text-xs font-mono" placeholder="extra" />
                            <input type="number" value={cond.threshold || 1} onchange={(e) => { cond.threshold = parseInt((e.target as HTMLInputElement).value) || 1; markChanged(); }} class="w-16 text-xs text-center" placeholder="threshold" />
                            <button onclick={() => removeCondition(idx, condIdx)} class="text-zinc-600 hover:text-red-400"><X size={11} /></button>
                          </div>
                        {/each}
                      </div>
                    </div>

                    <!-- Availability -->
                    <div class="border-t border-zinc-800 pt-3">
                      <div class="text-[10px] text-zinc-500 uppercase font-semibold mb-2">{lang === "ru" ? "Доступность" : "Availability"}</div>
                      <div class="grid grid-cols-2 lg:grid-cols-3 gap-3">
                        <div class="flex flex-col gap-0.5">
                          <span class="text-[10px] text-zinc-500 uppercase">Available From</span>
                          <span class="text-[9px] text-zinc-600 mb-0.5">{lang === "ru" ? "Unix timestamp" : "Unix timestamp"}</span>
                          <input type="number" value={ach.availableFrom ?? ""} onchange={(e) => { const v = (e.target as HTMLInputElement).value; if (v) ach.availableFrom = parseInt(v); else delete ach.availableFrom; markChanged(); }} class="w-full text-xs font-mono" placeholder="—" />
                        </div>
                        <div class="flex flex-col gap-0.5">
                          <span class="text-[10px] text-zinc-500 uppercase">Available Until</span>
                          <span class="text-[9px] text-zinc-600 mb-0.5">{lang === "ru" ? "Unix timestamp" : "Unix timestamp"}</span>
                          <input type="number" value={ach.availableUntil ?? ""} onchange={(e) => { const v = (e.target as HTMLInputElement).value; if (v) ach.availableUntil = parseInt(v); else delete ach.availableUntil; markChanged(); }} class="w-full text-xs font-mono" placeholder="—" />
                        </div>
                        <div class="flex flex-col gap-0.5">
                          <span class="text-[10px] text-zinc-500 uppercase">Seasonal Months</span>
                          <span class="text-[9px] text-zinc-600 mb-0.5">{lang === "ru" ? "Месяцы (1-12), через запятую" : "Months (1-12), comma-separated"}</span>
                          <input type="text" value={(ach.seasonalMonths || []).join(",")} onchange={(e) => { const v = (e.target as HTMLInputElement).value; if (v.trim()) ach.seasonalMonths = v.split(",").map((s: string) => parseInt(s.trim())).filter((n: number) => !isNaN(n) && n >= 1 && n <= 12); else delete ach.seasonalMonths; markChanged(); }} class="w-full text-xs font-mono" placeholder="1,2,12" />
                        </div>
                      </div>
                    </div>

                    <!-- Rewards -->
                    <div class="border-t border-zinc-800 pt-3">
                      <RewardEditor rewards={ach.rewards} {lang} onchange={() => { markChanged(); files = [...files]; }} />
                    </div>

                    <!-- Misc fields -->
                    <div class="border-t border-zinc-800 pt-3">
                      <div class="grid grid-cols-2 lg:grid-cols-4 gap-3">
                        <div class="flex flex-col gap-0.5">
                          <span class="text-[10px] text-zinc-500 uppercase">Custom Points</span>
                          <input type="number" value={ach.customPoints ?? ""} onchange={(e) => { const v = (e.target as HTMLInputElement).value; if (v) ach.customPoints = parseInt(v); else delete ach.customPoints; markChanged(); }} class="w-full text-xs" placeholder="auto" />
                        </div>
                        <div class="flex flex-col gap-0.5">
                          <span class="text-[10px] text-zinc-500 uppercase">Cooldown (s)</span>
                          <input type="number" value={ach.cooldownSeconds || 86400} onchange={(e) => { ach.cooldownSeconds = parseInt((e.target as HTMLInputElement).value) || 86400; markChanged(); }} class="w-full text-xs" />
                        </div>
                        <div class="flex flex-col gap-0.5">
                          <span class="text-[10px] text-zinc-500 uppercase">Unlock Sound</span>
                          <input type="text" value={ach.unlockSound || ""} onchange={(e) => { ach.unlockSound = (e.target as HTMLInputElement).value; markChanged(); }} class="w-full text-xs font-mono" placeholder="inherit" />
                        </div>
                        <div class="flex flex-col gap-0.5">
                          <span class="text-[10px] text-zinc-500 uppercase">Streak Type</span>
                          <select value={ach.streakType || ""} onchange={(e) => { const v = (e.target as HTMLSelectElement).value; if (v) ach.streakType = v; else delete ach.streakType; markChanged(); }} class="w-full text-xs font-mono bg-zinc-900 border border-zinc-800 rounded px-2 py-1 text-zinc-300">
                            <option value="">—</option>
                            <option value="daily">daily</option>
                            <option value="weekly">weekly</option>
                            <option value="monthly">monthly</option>
                          </select>
                        </div>
                        <div class="flex flex-col gap-0.5">
                          <span class="text-[10px] text-zinc-500 uppercase">Streak Required</span>
                          <input type="number" value={ach.streakRequired || 0} onchange={(e) => { ach.streakRequired = parseInt((e.target as HTMLInputElement).value) || 0; markChanged(); }} class="w-full text-xs" />
                        </div>
                      </div>
                    </div>
                  </div>
                {/if}
              </div>
            {/each}
          </div>
        {:else if tab === "collections"}
          <div class="max-w-4xl space-y-3">
            <div class="flex items-center justify-between">
              <h3 class="text-base font-semibold text-zinc-100">{lang === "ru" ? "Коллекции" : "Collections"}</h3>
              <div class="flex items-center gap-2">
                <button onclick={addSeal} class="flex items-center gap-1 bg-amber-500/10 hover:bg-amber-500/20 border border-amber-500/30 text-amber-400 px-2.5 py-1 rounded text-xs"><Plus size={12} /> {lang === "ru" ? "Добавить печать" : "Add Seal"}</button>
                <button onclick={addCollection} class="flex items-center gap-1 bg-emerald-500/10 hover:bg-emerald-500/20 border border-emerald-500/30 text-emerald-400 px-2.5 py-1 rounded text-xs"><Plus size={12} /> {lang === "ru" ? "Добавить коллекцию" : "Add Collection"}</button>
              </div>
            </div>
            {#each allCollections as col, gIdx}
              {@const fileIdx = files.indexOf(col.file)}
              {@const cIdx = col.idx}
              <div class="border border-zinc-800 rounded-lg overflow-hidden">
                <div class="flex items-center gap-2 px-4 py-2.5 bg-zinc-900/50 hover:bg-zinc-900 cursor-pointer transition-colors" onclick={() => toggleCol(gIdx)}>
                  {#if expandedCol.has(gIdx)}<ChevronDown size={13} class="text-zinc-500" />{:else}<ChevronRight size={13} class="text-zinc-500" />{/if}
                  <span class="text-lg">{col.data.icon || "📜"}</span>
                  <span class="text-sm text-zinc-100 font-semibold flex-1 truncate">{resolveLangKey(col.data.title) || col.data.id}</span>
                  <span class="text-[10px] font-mono text-zinc-500 truncate max-w-[200px]">{col.data.id}</span>
                  {#if col.data.isSeal}
                    <SealIconPreview sealIcon={col.data.sealIcon} size={28} />
                    <span class="text-[10px] bg-amber-500/10 text-amber-400 px-1.5 py-0.5 rounded border border-amber-500/20">Seal</span>
                  {/if}
                  <span class="text-[10px] text-zinc-600">{(col.data.achievements || []).length} {lang === "ru" ? "ачивок" : "ach"}</span>
                  <button onclick={(e) => { e.stopPropagation(); removeCollection(fileIdx, cIdx); }} class="p-1 text-zinc-500 hover:text-red-400 hover:bg-red-500/10 rounded"><Trash2 size={12} /></button>
                </div>
                {#if expandedCol.has(gIdx)}
                  <div class="p-4 space-y-3 bg-zinc-950/50">
                    <div class="grid grid-cols-2 lg:grid-cols-3 gap-3">
                      <div class="flex flex-col gap-0.5">
                        <span class="text-[10px] text-zinc-500 uppercase font-semibold">ID</span>
                        <span class="text-[9px] text-zinc-600 mb-0.5">{lang === "ru" ? "Уникальный идентификатор" : "Unique identifier"}</span>
                        <input type="text" value={col.data.id} onchange={(e) => { col.data.id = (e.target as HTMLInputElement).value; markChanged(); }} class="w-full text-xs font-mono" />
                      </div>
                      <div class="flex flex-col gap-0.5">
                        <span class="text-[10px] text-zinc-500 uppercase font-semibold">Title Lang Key</span>
                        <span class="text-[9px] text-zinc-600 mb-0.5">{lang === "ru" ? "Ключ локализации названия" : "Localization key for title"}</span>
                        <LangKeySelect value={col.data.title} {lang} {localizationData} onchange={(v) => { col.data.title = v; markChanged(); }} oncreatekey={(k) => { api.addLocalizationKey(modPath, k, col.data.title || k).then(() => load()); }} />
                      </div>
                      <div class="flex flex-col gap-0.5">
                        <span class="text-[10px] text-zinc-500 uppercase font-semibold">Description Lang Key</span>
                        <span class="text-[9px] text-zinc-600 mb-0.5">{lang === "ru" ? "Ключ локализации описания" : "Localization key for description"}</span>
                        <LangKeySelect value={col.data.description || ""} {lang} {localizationData} onchange={(v) => { col.data.description = v; markChanged(); }} oncreatekey={(k) => { api.addLocalizationKey(modPath, k, "").then(() => load()); }} />
                      </div>
                      <div class="flex flex-col gap-0.5">
                        <span class="text-[10px] text-zinc-500 uppercase font-semibold">Icon</span>
                        <span class="text-[9px] text-zinc-600 mb-0.5">{lang === "ru" ? "Эмодзи или путь к иконке" : "Emoji or icon path"}</span>
                        <input type="text" value={col.data.icon || ""} onchange={(e) => { col.data.icon = (e.target as HTMLInputElement).value; markChanged(); }} class="w-full text-xs" />
                      </div>
                      <div class="flex flex-col gap-0.5 col-span-2">
                        <div class="flex items-center gap-2">
                          <span class="text-[10px] text-zinc-500 uppercase font-semibold">Seal Icon</span>
                          <span class="text-[9px] text-zinc-600">{lang === "ru" ? "Иконка печати (если isSeal)" : "Seal icon (if isSeal)"}</span>
                          <button
                            onclick={() => toggleSealIconPicker(gIdx)}
                            class="ml-auto text-[10px] text-amber-400 hover:text-amber-300 px-2 py-0.5 border border-amber-500/30 rounded hover:bg-amber-500/10"
                          >{lang === "ru" ? "Выбрать" : "Pick"}</button>
                        </div>
                        <div class="flex items-center gap-3 bg-zinc-900 border border-zinc-800 rounded-md p-2">
                          <SealIconPreview sealIcon={col.data.sealIcon} size={56} />
                          <input type="text" value={col.data.sealIcon || ""} onchange={(e) => { col.data.sealIcon = (e.target as HTMLInputElement).value; markChanged(); }} class="w-24 text-xs font-mono" placeholder="diamond" />
                          {#if showSealIconPicker.has(gIdx)}
                            <div class="flex flex-wrap gap-2">
                              {#each SEAL_ICON_CODES as iconCode}
                                <button
                                  onclick={() => setSealIcon(fileIdx, cIdx, iconCode)}
                                  class="rounded transition-all {col.data.sealIcon === iconCode ? 'ring-2 ring-amber-400' : 'hover:ring-1 hover:ring-zinc-600'}"
                                >
                                  <SealIconPreview sealIcon={iconCode} size={36} selected={col.data.sealIcon === iconCode} />
                                </button>
                              {/each}
                            </div>
                          {/if}
                        </div>
                      </div>
                      <div class="flex flex-col gap-0.5">
                        <span class="text-[10px] text-zinc-500 uppercase font-semibold">Sort Order</span>
                        <span class="text-[9px] text-zinc-600 mb-0.5">{lang === "ru" ? "Порядок сортировки (по умолч. 100)" : "Sort order (default 100)"}</span>
                        <input type="number" value={col.data.sortOrder ?? 100} onchange={(e) => { col.data.sortOrder = parseInt((e.target as HTMLInputElement).value) || 100; markChanged(); }} class="w-full text-xs" />
                      </div>
                      <div class="flex flex-col gap-0.5">
                        <span class="text-[10px] text-zinc-500 uppercase font-semibold">Bonus Points</span>
                        <span class="text-[9px] text-zinc-600 mb-0.5">{lang === "ru" ? "Бонусные очки за завершение" : "Bonus points for completion"}</span>
                        <input type="number" value={col.data.bonusPoints || 0} onchange={(e) => { col.data.bonusPoints = parseInt((e.target as HTMLInputElement).value) || 0; markChanged(); }} class="w-full text-xs" />
                      </div>
                      <div class="flex flex-col gap-0.5">
                        <span class="text-[10px] text-zinc-500 uppercase font-semibold">Title Reward</span>
                        <span class="text-[9px] text-zinc-600 mb-0.5">{lang === "ru" ? "Ключ локализации награды-титула" : "Title reward lang key"}</span>
                        <select value={col.data.titleReward || ""} onchange={(e) => { const v = (e.target as HTMLSelectElement).value; if (v) col.data.titleReward = v; else delete col.data.titleReward; markChanged(); }} class="w-full text-xs font-mono bg-zinc-900 border border-zinc-800 rounded px-2 py-1 text-zinc-300">
                          <option value="">— {lang === "ru" ? "нет" : "none"} —</option>
                          {#each allTitleIds as tid}<option value={tid}>{tid}</option>{/each}
                        </select>
                      </div>
                      <div class="flex items-end pb-1">
                        <BoolToggle value={col.data.isSeal || false} onchange={(v) => { col.data.isSeal = v; markChanged(); files = [...files]; }} label="Is Seal" description={lang === "ru" ? "Является печатью" : "Is a seal collection"} />
                      </div>
                    </div>
                    <div class="border-t border-zinc-800 pt-3">
                      <div class="flex items-center justify-between mb-2">
                        <span class="text-[10px] text-zinc-500 uppercase font-semibold">{lang === "ru" ? "Достижения в коллекции" : "Achievements in collection"} ({(col.data.achievements || []).length})</span>
                        <button onclick={() => addCollectionAchievement(fileIdx, cIdx)} class="flex items-center gap-1 text-[10px] text-emerald-400 hover:text-emerald-300"><Plus size={10} /> {lang === "ru" ? "Добавить" : "Add"}</button>
                      </div>
                      <div class="space-y-1">
                        {#each col.data.achievements || [] as achId, aIdx}
                          <div class="flex items-center gap-2 bg-zinc-900 border border-zinc-800 rounded px-3 py-1.5">
                            <select value={achId} onchange={(e) => { col.data.achievements[aIdx] = (e.target as HTMLSelectElement).value; markChanged(); }} class="flex-1 text-xs font-mono bg-zinc-800 border border-zinc-700 rounded px-2 py-1 text-zinc-300">
                              <option value={achId}>{resolveLangKey(getAchievementTitle(achId)) || achId}</option>
                              {#each allAchievementIdsGlobal as id}
                                {#if id !== achId}<option value={id}>{resolveLangKey(getAchievementTitle(id)) || id}</option>{/if}
                              {/each}
                            </select>
                            <button onclick={() => removeCollectionAchievement(fileIdx, cIdx, aIdx)} class="text-zinc-600 hover:text-red-400"><X size={11} /></button>
                          </div>
                        {/each}
                        {#if (col.data.achievements || []).length === 0}
                          <div class="text-xs text-zinc-600 italic py-2 text-center">{lang === "ru" ? "Пусто — добавьте достижения из списка" : "Empty — add achievements from the list"}</div>
                        {/if}
                      </div>
                    </div>
                    <!-- Required Tiers -->
                    <div class="border-t border-zinc-800 pt-3">
                      <div class="flex items-center justify-between mb-2">
                        <span class="text-[10px] text-zinc-500 uppercase font-semibold">{lang === "ru" ? "Минимальные уровни (requiredTiers)" : "Required Tiers"}</span>
                        <button onclick={() => { if (!col.data.requiredTiers) col.data.requiredTiers = {}; col.data.requiredTiers[allAchievementIdsGlobal[0] || 'domain:ach-id'] = 0; markChanged(); files = [...files]; }} class="text-[10px] text-emerald-400 hover:text-emerald-300">+ add</button>
                      </div>
                      <div class="space-y-1">
                        {#each Object.entries(col.data.requiredTiers || {}) as [achId, minTier], rtIdx}
                          <div class="flex items-center gap-2 bg-zinc-900 border border-zinc-800 rounded px-3 py-1.5">
                            <select value={achId} onchange={(e) => { const newKey = (e.target as HTMLSelectElement).value; const val = col.data.requiredTiers[achId]; delete col.data.requiredTiers[achId]; col.data.requiredTiers[newKey] = val; markChanged(); files = [...files]; }} class="flex-1 text-xs font-mono bg-zinc-800 border border-zinc-700 rounded px-2 py-1 text-zinc-300">
                              <option value={achId}>{achId}</option>
                              {#each allAchievementIdsGlobal as id}{#if id !== achId}<option value={id}>{id}</option>{/if}{/each}
                            </select>
                            <input type="number" value={minTier} onchange={(e) => { col.data.requiredTiers[achId] = parseInt((e.target as HTMLInputElement).value) || 0; markChanged(); }} class="w-16 text-xs text-center" title="Min tier index (0-based)" />
                            <button onclick={() => { delete col.data.requiredTiers[achId]; markChanged(); files = [...files]; }} class="text-zinc-600 hover:text-red-400"><X size={11} /></button>
                          </div>
                        {/each}
                        {#if !col.data.requiredTiers || Object.keys(col.data.requiredTiers).length === 0}
                          <div class="text-xs text-zinc-600 italic py-1 text-center">{lang === "ru" ? "Не задано — достаточно любого уровня" : "None set — any tier is sufficient"}</div>
                        {/if}
                      </div>
                    </div>
                    <!-- Collection Rewards -->
                    <div class="border-t border-zinc-800 pt-3">
                      <RewardEditor rewards={col.data.rewards} {lang} onchange={() => { markChanged(); files = [...files]; }} />
                    </div>
                  </div>
                {/if}
              </div>
            {/each}
            {#if allCollections.length === 0}
              <div class="text-sm text-zinc-600 italic py-4 text-center">{lang === "ru" ? "Нет коллекций — нажмите «Добавить коллекцию»" : "No collections — click \"Add Collection\""}</div>
            {/if}
          </div>
        {:else if tab === "titles"}
          <div class="max-w-4xl space-y-3">
            <div class="flex items-center justify-between">
              <h3 class="text-base font-semibold text-zinc-100">{lang === "ru" ? "Титулы" : "Titles"}</h3>
              <button onclick={addTitle} class="flex items-center gap-1 bg-amber-500/10 hover:bg-amber-500/20 border border-amber-500/30 text-amber-400 px-2.5 py-1 rounded text-xs"><Plus size={12} /> {lang === "ru" ? "Добавить титул" : "Add Title"}</button>
            </div>
            {#if titleFiles.length > 1}
              <div class="flex gap-1 mb-2">
                {#each titleFiles as tf, ti}
                  <button onclick={() => selectedTitleFile = ti} class="px-2.5 py-1 rounded text-xs font-medium transition-colors {selectedTitleFile === ti ? 'bg-zinc-700 text-zinc-100' : 'text-zinc-500 hover:text-zinc-300'}">{tf.path.split(/[\\/]/).pop()}</button>
                {/each}
              </div>
            {/if}
            {#if currentTitleFile() && currentTitleFile().data}
              {@const ctf = currentTitleFile()}
              {#each Object.keys(ctf.data) as titleId}
                {@const title = ctf.data[titleId]}
                <div class="border border-zinc-800 rounded-lg p-4 space-y-3 bg-zinc-950/50">
                  <div class="flex items-center gap-2">
                    <span class="text-lg">{title.icon || "★"}</span>
                    <span class="text-sm text-zinc-100 font-semibold flex-1 truncate">{resolveLangKey(title.titleKey || titleId) || titleId}</span>
                    <span class="text-[10px] font-mono text-zinc-500 truncate max-w-[200px]">{titleId}</span>
                    {#if title.colorHex}<span class="w-4 h-4 rounded-full border border-zinc-700" style="background:{title.colorHex}"></span>{/if}
                    <button onclick={() => removeTitle(titleId)} class="p-1 text-zinc-500 hover:text-red-400 hover:bg-red-500/10 rounded"><Trash2 size={12} /></button>
                  </div>
                  <div class="grid grid-cols-2 lg:grid-cols-3 gap-3">
                    <div class="flex flex-col gap-0.5">
                      <span class="text-[10px] text-zinc-500 uppercase font-semibold">ID</span>
                      <input type="text" value={titleId} onchange={(e) => { const newId = (e.target as HTMLInputElement).value; if (newId && newId !== titleId) { ctf.data[newId] = ctf.data[titleId]; delete ctf.data[titleId]; markChanged(); titleFiles = [...titleFiles]; } }} class="w-full text-xs font-mono" />
                    </div>
                    <div class="flex flex-col gap-0.5">
                      <span class="text-[10px] text-zinc-500 uppercase font-semibold">Title Key</span>
                      <span class="text-[9px] text-zinc-600 mb-0.5">{lang === "ru" ? "Ключ локализации" : "Localization key"}</span>
                      <LangKeySelect value={title.titleKey || titleId} {lang} {localizationData} onchange={(v) => updateTitleField(titleId, "titleKey", v)} oncreatekey={(k) => { api.addLocalizationKey(modPath, k, title.titleKey || k).then(() => load()); }} />
                    </div>
                    <div class="flex flex-col gap-0.5">
                      <span class="text-[10px] text-zinc-500 uppercase font-semibold">Description Key</span>
                      <span class="text-[9px] text-zinc-600 mb-0.5">{lang === "ru" ? "Ключ локализации описания" : "Description key"}</span>
                      <LangKeySelect value={title.descriptionKey || ""} {lang} {localizationData} onchange={(v) => updateTitleField(titleId, "descriptionKey", v)} oncreatekey={(k) => { api.addLocalizationKey(modPath, k, "").then(() => load()); }} />
                    </div>
                    <div class="flex flex-col gap-0.5">
                      <span class="text-[10px] text-zinc-500 uppercase font-semibold">Category</span>
                      <select value={title.category || "general"} onchange={(e) => updateTitleField(titleId, "category", (e.target as HTMLSelectElement).value)} class="w-full text-xs bg-zinc-900 border border-zinc-800 rounded px-2 py-1 text-zinc-300">
                        <option value="general">general</option>
                        <option value="achievements">achievements</option>
                        <option value="trials">trials</option>
                        <option value="events">events</option>
                      </select>
                    </div>
                    <div class="flex flex-col gap-0.5">
                      <span class="text-[10px] text-zinc-500 uppercase font-semibold">Icon</span>
                      <input type="text" value={title.icon || ""} onchange={(e) => updateTitleField(titleId, "icon", (e.target as HTMLInputElement).value)} class="w-full text-xs" />
                    </div>
                    <div class="flex flex-col gap-0.5">
                      <span class="text-[10px] text-zinc-500 uppercase font-semibold">Sort Order</span>
                      <input type="number" value={title.sortOrder || 100} onchange={(e) => updateTitleField(titleId, "sortOrder", parseInt((e.target as HTMLInputElement).value) || 100)} class="w-full text-xs" />
                    </div>
                    <div class="flex flex-col gap-0.5">
                      <span class="text-[10px] text-zinc-500 uppercase font-semibold">Unlock Source</span>
                      <input type="text" value={title.unlockSource || ""} onchange={(e) => updateTitleField(titleId, "unlockSource", (e.target as HTMLInputElement).value)} class="w-full text-xs font-mono" placeholder="seal / achievement:id" />
                    </div>
                    <div class="flex flex-col gap-0.5">
                      <span class="text-[10px] text-zinc-500 uppercase font-semibold">Color (hex)</span>
                      <div class="flex gap-2">
                        <input type="text" value={title.colorHex || ""} onchange={(e) => updateTitleField(titleId, "colorHex", (e.target as HTMLInputElement).value)} class="flex-1 text-xs font-mono" placeholder="#f59e0b" />
                        {#if title.colorHex}<span class="w-6 h-6 rounded border border-zinc-700 shrink-0" style="background:{title.colorHex}"></span>{/if}
                      </div>
                    </div>
                  </div>
                </div>
              {/each}
              {#if Object.keys(ctf.data).length === 0}
                <div class="text-sm text-zinc-600 italic py-4 text-center">{lang === "ru" ? "Нет титулов — нажмите «Добавить титул»" : "No titles — click \"Add Title\""}</div>
              {/if}
            {:else}
              <div class="text-sm text-zinc-600 italic py-4 text-center">{lang === "ru" ? "Файлы титулов не найдены" : "No title files found"}</div>
            {/if}
          </div>
        {/if}
      </div>
    {/if}
  {:else}
    <div class="flex-1 flex items-center justify-center text-sm text-zinc-500 italic">{lang === "ru" ? "Файлы достижений не найдены" : "No achievement files found"}</div>
  {/if}
</div>
