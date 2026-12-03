<script lang="ts">
  import { untrack } from "svelte";
  import { retainDrafts, saveDrafts } from "../lib/editorDrafts";
  import { RefreshCw, Save, Plus, Search, ChevronRight, ChevronDown, X, AlertCircle, Skull, Heart, Zap, Bot } from "@lucide/svelte";
  import { loadBossEntities, saveJsonFile, api } from "../lib/fileService";
  import { createBossTemplate, type BossTemplateType } from "../lib/templates";
  import { DEFAULT_ENTITY_CLASS, DEFAULT_ENTITY_RENDERER, normalizeEntityAppearance } from "../lib/entityAppearance";
  import { BOSS_ABILITIES, BOSS_ABILITY_CODES, ENTITY_CLASSES, ENTITY_CLASS_CODES, ENTITY_SHAPES, ENTITY_SHAPE_CODES, ENTITY_TEXTURES, ENTITY_TEXTURE_CODES, type BossEntity, type BossBehavior, type BossStage } from "../lib/types";
  import { getStageFields, getFlatFields, isStagedAbility, getFieldTooltip, type AbilityFieldDef } from "../lib/abilitySchemas";
  import { t, type Lang } from "../lib/i18n";
  import { resolveDisplayName } from "../lib/displayNames";
  import { onEditorSave } from "../lib/useSaveShortcut";
  import { recordChange, seedSnapshot, markSaved, snapshotFor, onEditorHistory } from "../lib/dirtyStore";
  import ConfirmDialog from "./ConfirmDialog.svelte";
  import BoolToggle from "./BoolToggle.svelte";
  import InfoTooltip from "./InfoTooltip.svelte";
  import LangKeyInput from "./LangKeyInput.svelte";
  import DebuffHudPreview from "./DebuffHudPreview.svelte";
  import BossNameTagPreview from "./BossNameTagPreview.svelte";
  import BossAbilities from "./BossAbilities.svelte";
  import BossEmotionStates from "./BossEmotionStates.svelte";
  import { loadShapes, groupShapesByCategory, type ShapeGroup } from "../lib/shapeStore";

  interface Props {
    modPath: string;
    lang: Lang;
    initialFilter?: string;
  }

  let { modPath, lang, initialFilter = "" }: Props = $props();

  let bosses = $state<{ path: string; folder: string; data: BossEntity }[]>([]);
  let selectedBoss = $state<number>(-1);
  let loading = $state(false);
  let error = $state("");
  let unsavedChanges = $state<Set<string>>(new Set());
  let savingBosses = $state(false);
  let saveStatus = $state("");
  let bossFilter = $state("");

  // Apply initial filter from command palette navigation
  $effect(() => { if (initialFilter) bossFilter = initialFilter; });
  let showCreateBoss = $state(false);
  let showAppearance = $state(false);
  let newBossCode = $state("");
  let newBossHp = $state(1000);
  let newBossHitboxX = $state(1.0);
  let newBossHitboxY = $state(1.5);
  let newBossTemplate = $state<BossTemplateType>("basic");
  let createBossError = $state("");
  let showDeleteBoss = $state(false);
  let showBatchHp = $state(false);
  let batchHpFactor = $state(1.0);
  let shapeGroups = $state<ShapeGroup[]>([]);
  let shapeFilter = $state("");
  let localizationData = $state<Record<string, Record<string, string>>>({});

  function touch() {
    if (!currentBoss) return;
    unsavedChanges.add(currentBoss.path);
    unsavedChanges = new Set(unsavedChanges);
    recordChange(currentBoss.path, "boss", currentBoss.data.code ?? "", currentBoss.data);
    bosses = [...bosses];
  }

  let filteredShapeGroups = $derived.by(() => {
    if (!shapeFilter) return shapeGroups;
    const f = shapeFilter.toLowerCase();
    return shapeGroups
      .map((g) => ({
        ...g,
        shapes: g.shapes.filter((s) => s.name.toLowerCase().includes(f) || s.path.toLowerCase().includes(f)),
      }))
      .filter((g) => g.shapes.length > 0);
  });

  $effect(() => {
    let active = true;
    loadShapes(modPath).then(shapes => { if (active) shapeGroups = groupShapesByCategory(shapes); });
    return () => { active = false; };
  });

  let currentBoss = $derived.by(() => {
    if (selectedBoss >= 0 && selectedBoss < bosses.length) return bosses[selectedBoss];
    return null;
  });
  let canSaveCurrentBoss = $derived(currentBoss &&
    (unsavedChanges.size > 0 || normalizeEntityAppearance(currentBoss.data) !== currentBoss.data));

  let bossAbilities = $derived.by(() => {
    if (!currentBoss) return [];
    return (currentBoss.data.server?.behaviors ?? []).filter(
      (b) => b.code.startsWith("boss") && b.code !== "emotionstates"
    );
  });

  let filteredBosses = $derived.by(() => {
    if (!bossFilter) return bosses;
    const f = bossFilter.toLowerCase();
    return bosses.filter((b) => b.data.code.toLowerCase().includes(f) || b.folder.toLowerCase().includes(f));
  });

  let bossFolders = $derived.by(() => {
    const map = new Map<string, number[]>();
    for (let i = 0; i < bosses.length; i++) {
      const folder = bosses[i].folder || "root";
      if (!map.has(folder)) map.set(folder, []);
      map.get(folder)!.push(i);
    }
    return map;
  });

  let collapsedFolders = $state<Set<string>>(new Set());

  function toggleFolder(folder: string) {
    if (collapsedFolders.has(folder)) collapsedFolders.delete(folder);
    else collapsedFolders.add(folder);
    collapsedFolders = new Set(collapsedFolders);
  }

  let loadId = 0;
  async function loadBosses() {
    const request = ++loadId;
    if (!modPath) {
      error = t("bosses.selectFolder", lang);
      return;
    }
    loading = true;
    error = "";
    try {
      const [bossResult, langResult] = await Promise.all([
        loadBossEntities(modPath),
        api.loadLocalization(modPath).catch(() => []),
      ]);
      if (request !== loadId) return;
      bosses = retainDrafts(bossResult, bosses, unsavedChanges);
      for (const b of bosses) if (!unsavedChanges.has(b.path)) seedSnapshot(b.path, b.data);
      const langObj: Record<string, Record<string, string>> = {};
      for (const lf of langResult) {
        if (!langObj[lf.locale]) langObj[lf.locale] = {};
        Object.assign(langObj[lf.locale], lf.data);
      }
      localizationData = langObj;
      if (bosses.length > 0) selectedBoss = 0;
      else error = t("bosses.notFound", lang);
    } catch (e: any) {
      error = `${e?.message || e}`;
    }
    loading = false;
    // Restore last selected boss
    const savedCode = localStorage.getItem("alegacy-boss-selected");
    if (savedCode) {
      const idx = bosses.findIndex(b => b.data.code === savedCode);
      if (idx >= 0) selectedBoss = idx;
    }
  }

  function isLangKey(s: string): boolean {
    if (!s) return false;
    if (s.includes("<") || s.includes(">")) return false;
    return /^[a-z0-9_-]+:[a-z0-9_-]+/i.test(s);
  }

  function getLocalizedText(key: string): string {
    if (!key) return "";
    const bareKey = key.includes(":") ? key.substring(key.indexOf(":") + 1) : key;
    const keysToTry = [key, bareKey];
    for (const k of keysToTry) {
      const data = localizationData[lang];
      if (data && k in data) return data[k];
      const ru = localizationData["ru"];
      if (ru && k in ru) return ru[k];
      const en = localizationData["en"];
      if (en && k in en) return en[k];
    }
    return "";
  }

  function stripHtml(s: string): string {
    return s.replace(/<[^>]*>/g, "").trim();
  }

  function getBossNameTagBehavior(data: BossEntity): any | null {
    const behaviors = (data.client as any)?.behaviors || [];
    return behaviors.find((b: any) => b.code === "bossnametag") || null;
  }

  function getBossNameLangKey(data: BossEntity): string {
    const nt = getBossNameTagBehavior(data);
    return nt?.nameLangKey || "";
  }

  function getBossDisplayName(data: BossEntity): string {
    const key = getBossNameLangKey(data);
    if (key) {
      const translated = getLocalizedText(key);
      if (translated) return stripHtml(translated);
      return key;
    }
    // No explicit nameLangKey — try the pack's item-creature-<code> convention
    const conventional = resolveDisplayName("entity", data.code, localizationData, lang);
    if (conventional) return stripHtml(conventional);
    return data.code;
  }

  function updateBossNameLangKey(value: string) {
    if (!currentBoss) return;
    if (!currentBoss.data.client) (currentBoss.data as any).client = { behaviors: [] };
    if (!(currentBoss.data.client as any).behaviors) (currentBoss.data.client as any).behaviors = [];
    let nt = getBossNameTagBehavior(currentBoss.data);
    if (!nt) {
      nt = { code: "bossnametag" };
      (currentBoss.data.client as any).behaviors.push(nt);
    }
    if (value) nt.nameLangKey = value;
    else delete nt.nameLangKey;
    markBossChanged();
  }

  // Persist selected boss
  $effect(() => {
    if (selectedBoss >= 0 && bosses[selectedBoss]) {
      localStorage.setItem("alegacy-boss-selected", bosses[selectedBoss].data.code);
    }
  });


  async function deleteBoss() {
    if (!currentBoss || savingBosses) return;
    const path = currentBoss.path;
    try {
      await api.deleteJsonFile(path);
      unsavedChanges.delete(path);
      unsavedChanges = new Set(unsavedChanges);
      showDeleteBoss = false;
      await loadBosses();
      if (selectedBoss >= bosses.length) selectedBoss = Math.max(0, bosses.length - 1);
    } catch (e: any) { error = e?.message || String(e); showDeleteBoss = false; }
  }

  function updateBossHealth(value: string) {
    if (!currentBoss) return;
    const h = currentBoss.data.server?.behaviors.find((b) => b.code === "health");
    if (h) {
      const num = parseFloat(value);
      if (!isNaN(num)) {
        h.currenthealth = num;
        h.maxhealth = num;
        touch();
      }
    }
  }

  async function saveCurrentBoss() {
    if (!currentBoss || savingBosses) return;
    const paths = new Set(unsavedChanges);
    if (normalizeEntityAppearance(currentBoss.data) !== currentBoss.data) paths.add(currentBoss.path);
    if (paths.size === 0) return;
    savingBosses = true;
    saveStatus = t("bosses.saving", lang);
    try {
      for (const b of bosses) {
        if (!paths.has(b.path)) continue;
        const data = normalizeEntityAppearance(b.data);
        if (data === b.data) continue;
        b.data = data;
        recordChange(b.path, "boss", b.data.code, data);
        unsavedChanges.add(b.path);
      }
      unsavedChanges = new Set(unsavedChanges);
      await saveDrafts(paths, path => bosses.find(b => b.path === path), saveJsonFile, (path, data) => {
        markSaved(path, data);
        unsavedChanges.delete(path);
        unsavedChanges = new Set(unsavedChanges);
      });
      saveStatus = t("bosses.saved", lang);
      setTimeout(() => (saveStatus = ""), 3000);
    } catch (e: any) {
      saveStatus = `${t("common.error", lang)}: ${e?.message || e}`;
    } finally {
      savingBosses = false;
    }
  }

  function getBossHealth(): number {
    if (!currentBoss) return 0;
    return currentBoss.data.server?.behaviors.find((b) => b.code === "health")?.maxhealth ?? 0;
  }

  function markBossChanged() {
    if (!currentBoss) return;
    touch();
  }

  function updateBossEntityField(field: string, value: any) {
    if (!currentBoss) return;
    (currentBoss.data as any)[field] = value;
    markBossChanged();
  }

  function updateBossClientField(field: string, value: any) {
    if (!currentBoss) return;
    if (!currentBoss.data.client) (currentBoss.data as any).client = { behaviors: [] };
    (currentBoss.data.client as any)[field] = value;
    markBossChanged();
  }

  function updateBossShape(base: string) {
    if (!currentBoss) return;
    if (!currentBoss.data.client) (currentBoss.data as any).client = { behaviors: [] };
    if (!(currentBoss.data.client as any).shape) (currentBoss.data.client as any).shape = {};
    (currentBoss.data.client as any).shape.base = base;
    markBossChanged();
  }

  function updateBossTexture(base: string) {
    if (!currentBoss) return;
    if (!currentBoss.data.client) (currentBoss.data as any).client = { behaviors: [] };
    if (!(currentBoss.data.client as any).texture) (currentBoss.data.client as any).texture = {};
    (currentBoss.data.client as any).texture.base = base;
    markBossChanged();
  }

  function updateBossHitbox(axis: "x" | "y", value: string) {
    if (!currentBoss) return;
    const n = parseFloat(value);
    if (isNaN(n)) return;
    if (!currentBoss.data.hitboxSize) currentBoss.data.hitboxSize = { x: 0.6, y: 1.75 };
    currentBoss.data.hitboxSize[axis] = n;
    markBossChanged();
  }

  function applyBatchHp() {
    if (batchHpFactor <= 0) return;
    for (const boss of bosses) {
      const h = boss.data.server?.behaviors?.find((b) => b.code === "health");
      if (h && h.maxhealth) {
        h.maxhealth = Math.round(h.maxhealth * batchHpFactor);
        h.currenthealth = h.maxhealth;
        unsavedChanges.add(boss.path);
      }
    }
    unsavedChanges = new Set(unsavedChanges);
    bosses = [...bosses];
    showBatchHp = false;
    batchHpFactor = 1.0;
  }

  async function createBoss() {
    createBossError = "";
    const code = newBossCode.trim();
    if (!code || code.length < 3 || code.length > 64) { createBossError = "Code: 3-64 characters"; return; }
    if (!/^[a-z0-9\-]+$/.test(code)) { createBossError = "Code: only lowercase letters, digits, dash"; return; }
    if (bosses.some(b => b.data.code === code)) { createBossError = "Boss with this code already exists"; return; }

    try {
      const template = createBossTemplate(code, newBossHp, newBossHitboxX, newBossHitboxY, newBossTemplate);
      const path = await api.createBossFile(modPath, code, template);

      await loadBosses();
      const idx = bosses.findIndex(b => b.path === path);
      if (idx >= 0) selectedBoss = idx;

      showCreateBoss = false;
      newBossCode = "";
      newBossHp = 1000;
      newBossHitboxX = 1.0;
      newBossHitboxY = 1.5;
      newBossTemplate = "basic";
    } catch (e: any) { createBossError = e?.message || String(e); }
  }


  $effect(() => {
    if (modPath) untrack(() => void loadBosses());
  });
  $effect(() => onEditorSave(saveCurrentBoss, unsavedChanges.size > 0));
  $effect(() => onEditorHistory((entry, dir) => {
    const idx = bosses.findIndex(b => b.path === entry.filePath);
    if (idx < 0) return;
    const data = snapshotFor(entry, dir, bosses[idx].path);
    if (data == null) return;
    bosses[idx] = { ...bosses[idx], data: data as BossEntity };
    unsavedChanges.add(entry.filePath); unsavedChanges = new Set(unsavedChanges);
    bosses = [...bosses];
  }));
</script>

<div class="h-full flex flex-col">
  <!-- Toolbar -->
  <div class="flex items-center gap-3 px-6 py-3 border-b border-zinc-800 bg-zinc-950">
    <h2 class="text-sm font-semibold text-zinc-100">{t("bosses.title", lang)}</h2>
    <span class="text-xs text-zinc-500">{bosses.length} {t("bosses.total", lang)}</span>

    <div class="ml-auto flex items-center gap-2">
      <button
        data-tour="boss-create"
        onclick={() => (showCreateBoss = !showCreateBoss)}
        class="flex items-center gap-1.5 bg-emerald-500/10 hover:bg-emerald-500/20 border border-emerald-500/30 text-emerald-400 px-3 py-1.5 rounded-md text-xs font-medium transition-colors"
      >
        <Plus size={13} />
        {t("create.boss", lang)}
      </button>
      <button
        onclick={() => showBatchHp = !showBatchHp}
        class="flex items-center gap-1.5 bg-amber-500/10 hover:bg-amber-500/20 border border-amber-500/30 text-amber-400 px-3 py-1.5 rounded-md text-xs font-medium transition-colors"
        title={t("boss.batchHpChange", lang)}
      >
        <Heart size={13} />
        {t("boss.balance", lang)}
      </button>
      <button
        onclick={loadBosses}
        disabled={loading}
        class="flex items-center gap-1.5 bg-zinc-900 hover:bg-zinc-800 border border-zinc-800 text-zinc-300 px-3 py-1.5 rounded-md text-xs font-medium transition-colors disabled:opacity-50"
      >
        <RefreshCw size={13} class={loading ? "animate-spin" : ""} />
        {t("bosses.refresh", lang)}
      </button>

      {#if currentBoss}
        <button
          onclick={() => showDeleteBoss = true}
          class="flex items-center gap-1.5 bg-red-500/10 hover:bg-red-500/20 border border-red-500/30 text-red-400 px-3 py-1.5 rounded-md text-xs font-medium transition-colors"
        >
          <X size={13} />
        </button>
      {/if}
      {#if canSaveCurrentBoss}
        <button
          data-tour="boss-save"
          onclick={saveCurrentBoss}
          class="flex items-center gap-1.5 bg-amber-500/10 hover:bg-amber-500/20 border border-amber-500/30 text-amber-400 px-3 py-1.5 rounded-md text-xs font-medium transition-colors"
        >
          <Save size={13} />
          {t("bosses.save", lang)}
        </button>
      {/if}
    </div>
  </div>

  {#if showCreateBoss}
    <div class="px-6 py-4 border-b border-zinc-800 bg-zinc-900/50">
      <div class="flex items-center gap-4 flex-wrap">
        <div class="flex flex-col gap-1">
          <span class="text-[10px] text-zinc-500 uppercase tracking-wider">{t("form.bossCode", lang)}</span>
          <input
            data-tour="boss-code-input"
            type="text"
            bind:value={newBossCode}
            placeholder="my-boss"
            class="w-40 text-xs"
          />
        </div>
        <div class="flex flex-col gap-1">
          <span class="text-[10px] text-zinc-500 uppercase tracking-wider">{t("form.hp", lang)}</span>
          <input
            type="number"
            bind:value={newBossHp}
            class="w-24 text-xs"
          />
        </div>
        <div class="flex flex-col gap-1">
          <span class="text-[10px] text-zinc-500 uppercase tracking-wider">{t("form.hitboxX", lang)}</span>
          <input
            type="number"
            step="0.1"
            bind:value={newBossHitboxX}
            class="w-20 text-xs"
          />
        </div>
        <div class="flex flex-col gap-1">
          <span class="text-[10px] text-zinc-500 uppercase tracking-wider">{t("form.hitboxY", lang)}</span>
          <input
            type="number"
            step="0.1"
            bind:value={newBossHitboxY}
            class="w-20 text-xs"
          />
        </div>
        <div class="flex flex-col gap-1">
          <span class="text-[10px] text-zinc-500 uppercase tracking-wider">{t("form.template", lang)}</span>
          <select bind:value={newBossTemplate} class="text-xs">
            <option value="basic">{t("form.templateBasic", lang)}</option>
            <option value="phased">{t("form.templatePhased", lang)}</option>
            <option value="summoner">{t("form.templateSummoner", lang)}</option>
            <option value="tank">{t("boss.tank", lang)}</option>
            <option value="fast">{t("boss.fast", lang)}</option>
          </select>
        </div>
        <div class="flex items-end gap-2 mt-auto">
          <button
            data-tour="boss-create-confirm" onclick={createBoss}
            class="flex items-center gap-1.5 bg-emerald-500/10 hover:bg-emerald-500/20 border border-emerald-500/30 text-emerald-400 px-3 py-1.5 rounded-md text-xs font-medium transition-colors"
          >
            <Plus size={13} />
            {t("common.create", lang)}
          </button>
          <button
            onclick={() => { showCreateBoss = false; createBossError = ""; }}
            class="flex items-center gap-1.5 bg-zinc-900 hover:bg-zinc-800 border border-zinc-800 text-zinc-300 px-3 py-1.5 rounded-md text-xs font-medium transition-colors"
          >
            <X size={13} />
            {t("common.cancel", lang)}
          </button>
        </div>
      </div>
      {#if createBossError}
        <div class="mt-2 text-xs text-red-400">{createBossError}</div>
      {/if}
    </div>
  {/if}

  {#if showBatchHp}
    <div class="px-6 py-3 border-b border-zinc-800 bg-amber-500/5">
      <div class="flex items-center gap-4">
        <span class="text-xs text-amber-400 font-semibold">{t("boss.batchHpChangeForAll", lang)}</span>
        <div class="flex items-center gap-2">
          <span class="text-xs text-zinc-400">×</span>
          <input type="number" step="0.1" min="0.1" bind:value={batchHpFactor} class="w-20 text-xs text-center" />
          <button onclick={applyBatchHp} class="flex items-center gap-1.5 bg-amber-500/10 hover:bg-amber-500/20 border border-amber-500/30 text-amber-400 px-3 py-1.5 rounded-md text-xs font-medium transition-colors">
            {t("boss.apply", lang)}
          </button>
          <button onclick={() => showBatchHp = false} class="p-1.5 text-zinc-500 hover:text-zinc-300 rounded"><X size={13} /></button>
        </div>
        <span class="text-[10px] text-zinc-600">{t("boss.example1550Hp", lang)}</span>
      </div>
    </div>
  {/if}

  {#if saveStatus}
    <div class="px-6 py-1.5 text-xs text-emerald-400 bg-emerald-500/5 border-b border-emerald-500/20">{saveStatus}</div>
  {/if}

  {#if error}
    <div class="mx-6 mt-4 flex items-start gap-2 bg-red-500/10 border border-red-500/30 rounded-md p-3 text-sm text-red-400">
      <AlertCircle size={16} class="shrink-0 mt-0.5" />
      <span>{error}</span>
    </div>
  {/if}

  {#if loading}
    <div class="flex-1 flex items-center justify-center text-zinc-500 text-sm">
      <RefreshCw size={16} class="animate-spin mr-2" /> {t("bosses.loading", lang)}
    </div>
  {:else if bosses.length > 0}
    <div class="flex-1 flex overflow-hidden">
      <!-- Boss list -->
      <div class="w-64 border-r border-zinc-800 bg-zinc-950 flex flex-col">
        <div class="p-3 border-b border-zinc-800">
          <div class="relative">
            <Search size={13} class="absolute left-2.5 top-1/2 -translate-y-1/2 text-zinc-500" />
            <input
              type="text"
              placeholder={t("common.filter", lang)}
              bind:value={bossFilter}
              class="pl-8 pr-3 py-1.5 w-full text-xs"
            />
          </div>
        </div>
        <div class="flex-1 overflow-y-auto p-2 space-y-0.5">
          {#if bossFilter}
            {#each filteredBosses as boss}
              {@const idx = bosses.indexOf(boss)}
              <button
                onclick={() => (selectedBoss = idx)}
                class="w-full flex items-center justify-between px-3 py-2 rounded-md text-xs transition-colors {selectedBoss === idx ? 'bg-amber-500/10 text-amber-400 border border-amber-500/30' : 'text-zinc-400 hover:bg-zinc-900 hover:text-zinc-200 border border-transparent'} {unsavedChanges.has(boss.path) ? '!border-emerald-500/40' : ''}"
              >
                <span class="truncate">{getBossDisplayName(boss.data)}</span>
                <span class="text-[10px] text-zinc-500 shrink-0 ml-2">
                  {boss.data.server?.behaviors?.find((b) => b.code === "health")?.maxhealth ?? "?"}
                </span>
              </button>
            {/each}
          {:else}
            {#each [...bossFolders.entries()] as [folder, indices]}
              <!-- svelte-ignore a11y_no_static_element_interactions -->
              <!-- svelte-ignore a11y_click_events_have_key_events -->
              <div onclick={() => toggleFolder(folder)} class="flex items-center gap-1.5 px-2 py-1.5 cursor-pointer text-zinc-500 hover:text-zinc-300 select-none">
                {#if collapsedFolders.has(folder)}<ChevronRight size={12} />{:else}<ChevronDown size={12} />{/if}
                <Skull size={12} class="text-zinc-600" />
                <span class="text-[10px] font-semibold uppercase tracking-wider">{folder}</span>
                <span class="text-[10px] text-zinc-600 ml-auto">{indices.length}</span>
              </div>
              {#if !collapsedFolders.has(folder)}
                {#each indices as idx}
                  {@const boss = bosses[idx]}
                  <button
                    onclick={() => (selectedBoss = idx)}
                    class="w-full flex items-center justify-between px-3 py-2 rounded-md text-xs transition-colors ml-2 {selectedBoss === idx ? 'bg-amber-500/10 text-amber-400 border border-amber-500/30' : 'text-zinc-400 hover:bg-zinc-900 hover:text-zinc-200 border border-transparent'} {unsavedChanges.has(boss.path) ? '!border-emerald-500/40' : ''}"
                  >
                    <span class="truncate">{getBossDisplayName(boss.data)}</span>
                    <span class="text-[10px] text-zinc-500 shrink-0 ml-2">
                      {boss.data.server?.behaviors?.find((b) => b.code === "health")?.maxhealth ?? "?"}
                    </span>
                  </button>
                {/each}
              {/if}
            {/each}
          {/if}
        </div>
      </div>

      <!-- Boss details -->
      <div class="flex-1 overflow-y-auto">
        {#if currentBoss}
          <div class="p-6 max-w-4xl">
            <!-- Header -->
            <div class="mb-6 pb-4 border-b border-zinc-800">
              <div class="flex items-center gap-3 mb-3">
                <div class="bg-zinc-900 p-2 rounded-md border border-zinc-800">
                  <Skull size={18} class="text-zinc-300" />
                </div>
                <h3 class="text-lg font-semibold text-zinc-100">{getBossDisplayName(currentBoss.data)}</h3>
                <span class="text-[10px] font-mono text-zinc-500">{currentBoss.data.code}</span>
                {#if currentBoss.data.class}
                  <span class="text-[10px] font-mono bg-zinc-800 text-zinc-400 px-2 py-0.5 rounded">{currentBoss.data.class}</span>
                {/if}
                {#if currentBoss.data.tags?.length}
                  {#each currentBoss.data.tags as tag}
                    <span class="text-[10px] bg-amber-500/10 text-amber-400 px-2 py-0.5 rounded border border-amber-500/20">{tag}</span>
                  {/each}
                {/if}
                <button onclick={() => showDeleteBoss = true} class="ml-auto p-1.5 text-zinc-600 hover:text-red-400 hover:bg-red-500/10 rounded transition-colors" title={t("boss.deleteFile", lang)}>
                  <X size={14} />
                </button>
              </div>

              <div class="flex items-center gap-4 text-xs">
                <label class="flex items-center gap-2">
                  <Heart size={13} class="text-red-400" />
                  <span class="text-zinc-400">HP:</span>
                  <input
                    type="number"
                    value={getBossHealth()}
                    onchange={(e) => updateBossHealth((e.target as HTMLInputElement).value)}
                    class="w-24 text-xs"
                  />
                </label>
                {#if currentBoss.data.hitboxSize}
                  <span class="text-zinc-500">Hitbox: {currentBoss.data.hitboxSize.x}?{currentBoss.data.hitboxSize.y}</span>
                {/if}
                {#if currentBoss.data.client?.size}
                  <span class="text-zinc-500">Size: {currentBoss.data.client.size}</span>
                {/if}
              </div>

              <!-- HP bar with phase markers -->
              <div class="mt-4">
                <div class="text-[10px] text-zinc-500 uppercase tracking-wider mb-1.5">{t("bosses.phases", lang)}</div>
                <div class="relative h-6 bg-gradient-to-r from-red-500/40 via-amber-500/40 to-emerald-500/40 rounded">
                  {#each bossAbilities as ability}
                    {#if ability.stages}
                      {#each ability.stages as stage}
                        {#if stage.whenHealthRelBelow !== undefined && stage.whenHealthRelBelow < 1}
                          <div
                            class="absolute top-0 bottom-0 w-0.5 bg-zinc-100"
                            style="left: {stage.whenHealthRelBelow * 100}%"
                            title="{ability.code} @ {(stage.whenHealthRelBelow * 100).toFixed(0)}%"
                          ></div>
                        {/if}
                      {/each}
                    {/if}
                  {/each}
                </div>
                <div class="flex justify-between text-[10px] text-zinc-600 mt-0.5">
                  <span>0%</span>
                  <span>50%</span>
                  <span>100%</span>
                </div>
              </div>
            </div>

            <!-- Appearance -->
            <div class="mb-4">
              <button onclick={() => showAppearance = !showAppearance} class="flex items-center gap-2 w-full px-3 py-2 bg-zinc-900/50 hover:bg-zinc-900 rounded-t-lg border border-zinc-800 transition-colors">
                {#if showAppearance}<ChevronDown size={13} class="text-zinc-500" />{:else}<ChevronRight size={13} class="text-zinc-500" />{/if}
                <Bot size={14} class="text-zinc-400" />
                <span class="text-sm font-semibold text-zinc-100">{t("boss.appearance", lang)}</span>
              </button>
              {#if showAppearance}
                <div class="border border-t-0 border-zinc-800 rounded-b-lg p-4 space-y-3 bg-zinc-950/30">
                  <div class="flex flex-col gap-0.5">
                    <span class="text-[10px] text-zinc-500 uppercase font-semibold">{t("boss.nameLangKeyBossnametag", lang)}</span>
                    <span class="text-[9px] text-zinc-600 mb-0.5">{t("boss.localizationKeyForBossDisplay", lang)}</span>
                    <LangKeyInput value={getBossNameLangKey(currentBoss.data)} {lang} {localizationData} placeholder="alegacyvsquest:bossname-..." onchange={(v) => updateBossNameLangKey(v)} oncreatekey={(k) => { api.addLocalizationKey(modPath, k, "").then(() => loadBosses()); }} />
                  </div>
                  <div class="flex flex-col gap-0.5">
                    <span class="text-[10px] text-zinc-500 uppercase font-semibold">{t("boss.entityClass", lang)}</span>
                    <select value={currentBoss.data.class || DEFAULT_ENTITY_CLASS} onchange={(e) => updateBossEntityField("class", (e.target as HTMLSelectElement).value)} class="w-full text-sm bg-zinc-900 border border-zinc-800 rounded px-2 py-1.5 text-zinc-200">
                      {#each ENTITY_CLASS_CODES as code}<option value={code}>{ENTITY_CLASSES[code]?.[lang] || ENTITY_CLASSES[code]?.["en"] || code}</option>{/each}
                    </select>
                  </div>
                  <div class="flex flex-col gap-0.5">
                    <span class="text-[10px] text-zinc-500 uppercase font-semibold">{t("boss.shape", lang)}</span>
                    <div class="flex flex-col gap-1">
                      <div class="flex gap-2">
                        <select value={(currentBoss.data.client as any)?.shape?.base || ""} onchange={(e) => updateBossShape((e.target as HTMLSelectElement).value)} class="flex-1 text-sm bg-zinc-900 border border-zinc-800 rounded px-2 py-1.5 text-zinc-200">
                          <option value="">— {t("boss.none", lang)} —</option>
                          {#if shapeGroups.length === 0}
                            {#each ENTITY_SHAPE_CODES as code}<option value={code}>{ENTITY_SHAPES[code]?.[lang] || ENTITY_SHAPES[code]?.["en"] || code}</option>{/each}
                          {:else}
                            <optgroup label="{t("boss.quickAccess", lang)}">
                              {#each ENTITY_SHAPE_CODES as code}<option value={code}>{ENTITY_SHAPES[code]?.[lang] || ENTITY_SHAPES[code]?.["en"] || code}</option>{/each}
                            </optgroup>
                            {#each filteredShapeGroups as group}
                              <optgroup label={group.category}>
                                {#each group.shapes as shape}
                                  <option value={shape.path}>{shape.name}</option>
                                {/each}
                              </optgroup>
                            {/each}
                          {/if}
                        </select>
                        <input type="text" value={(currentBoss.data.client as any)?.shape?.base || ""} onchange={(e) => updateBossShape((e.target as HTMLInputElement).value)} class="w-56 text-xs font-mono bg-zinc-900 border border-zinc-800 rounded px-2 py-1.5 text-zinc-400" placeholder="custom:path" />
                      </div>
                      {#if shapeGroups.length > 0}
                        <input type="text" bind:value={shapeFilter} placeholder={t("boss.filterShapes", lang)} class="w-full text-[10px] bg-zinc-950 border border-zinc-800 rounded px-2 py-1 text-zinc-500" />
                      {/if}
                    </div>
                  </div>
                  <div class="flex flex-col gap-0.5">
                    <span class="text-[10px] text-zinc-500 uppercase font-semibold">{t("boss.texture", lang)}</span>
                    <div class="flex gap-2">
                      <select value={(currentBoss.data.client as any)?.texture?.base || ""} onchange={(e) => updateBossTexture((e.target as HTMLSelectElement).value)} class="flex-1 text-sm bg-zinc-900 border border-zinc-800 rounded px-2 py-1.5 text-zinc-200">
                        <option value="">— {t("boss.none", lang)} —</option>
                        {#each ENTITY_TEXTURE_CODES as code}<option value={code}>{ENTITY_TEXTURES[code]?.[lang] || ENTITY_TEXTURES[code]?.["en"] || code}</option>{/each}
                      </select>
                      <input type="text" value={(currentBoss.data.client as any)?.texture?.base || ""} onchange={(e) => updateBossTexture((e.target as HTMLInputElement).value)} class="w-56 text-xs font-mono bg-zinc-900 border border-zinc-800 rounded px-2 py-1.5 text-zinc-400" placeholder="custom:path" />
                    </div>
                  </div>
                  <div class="grid grid-cols-3 gap-3">
                    <div class="flex flex-col gap-0.5">
                      <span class="text-[10px] text-zinc-500 uppercase font-semibold">{t("boss.size", lang)}</span>
                      <input type="number" step="0.05" value={currentBoss.data.client?.size ?? 1.0} onchange={(e) => updateBossClientField("size", parseFloat((e.target as HTMLInputElement).value) || 1.0)} class="w-full text-sm" />
                    </div>
                    <div class="flex flex-col gap-0.5">
                      <span class="text-[10px] text-zinc-500 uppercase font-semibold">{t("boss.hitboxX", lang)}</span>
                      <input type="number" step="0.1" value={currentBoss.data.hitboxSize?.x ?? 0.6} onchange={(e) => updateBossHitbox("x", (e.target as HTMLInputElement).value)} class="w-full text-sm" />
                    </div>
                    <div class="flex flex-col gap-0.5">
                      <span class="text-[10px] text-zinc-500 uppercase font-semibold">{t("boss.hitboxY", lang)}</span>
                      <input type="number" step="0.1" value={currentBoss.data.hitboxSize?.y ?? 1.75} onchange={(e) => updateBossHitbox("y", (e.target as HTMLInputElement).value)} class="w-full text-sm" />
                    </div>
                  </div>
                  <div class="flex flex-col gap-0.5">
                    <span class="text-[10px] text-zinc-500 uppercase font-semibold">{t("boss.renderer", lang)}</span>
                    <select value={currentBoss.data.client?.renderer || DEFAULT_ENTITY_RENDERER} onchange={(e) => updateBossClientField("renderer", (e.target as HTMLSelectElement).value)} class="w-full text-sm bg-zinc-900 border border-zinc-800 rounded px-2 py-1.5 text-zinc-200">
                      <option value={DEFAULT_ENTITY_RENDERER}>{DEFAULT_ENTITY_RENDERER}</option>
                      <option value="EntityShape">EntityShape</option>
                    </select>
                  </div>
                  <BoolToggle value={currentBoss.data.canClimb ?? true} onchange={(v) => updateBossEntityField("canClimb", v)} label={t("boss.canClimb", lang)} description={t("boss.allowBossToClimbBlocks", lang)} />
                </div>
              {/if}
            </div>

            <BossAbilities boss={currentBoss.data} {bossAbilities} {lang} onChange={touch} />

            <BossEmotionStates boss={currentBoss.data} {lang} onChange={touch} onMarkDirty={() => { unsavedChanges.add(currentBoss!.path); unsavedChanges = new Set(unsavedChanges); bosses = [...bosses]; }} />
          </div>
        {:else}
          <div class="h-full flex items-center justify-center text-zinc-500 text-sm">
            {t("bosses.select", lang)}
          </div>
        {/if}
      </div>
    </div>
  {/if}
</div>

<ConfirmDialog
  open={showDeleteBoss}
  title={t("boss.deleteBoss", lang)}
  message={t("boss.deleteBoss0", lang, [currentBoss?.data.code])}
  {lang}
  onconfirm={deleteBoss}
  oncancel={() => showDeleteBoss = false}
/>
