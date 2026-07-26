<script lang="ts">
  import { RefreshCw, Save, Plus, Search, ChevronRight, ChevronDown, X, AlertCircle, Skull, Heart, Zap, Bot } from "@lucide/svelte";
  import { loadBossEntities, saveJsonFile, api } from "../lib/fileService";
  import { createBossTemplate, type BossTemplateType } from "../lib/templates";
  import { BOSS_ABILITIES, BOSS_ABILITY_CODES, ENTITY_CLASSES, ENTITY_CLASS_CODES, ENTITY_SHAPES, ENTITY_SHAPE_CODES, ENTITY_TEXTURES, ENTITY_TEXTURE_CODES, type BossEntity, type BossBehavior, type BossStage } from "../lib/types";
  import { getStageFields, getFlatFields, isStagedAbility, getFieldTooltip, type AbilityFieldDef } from "../lib/abilitySchemas";
  import { t, type Lang } from "../lib/i18n";
  import { onEditorSave } from "../lib/useSaveShortcut";
  import ConfirmDialog from "./ConfirmDialog.svelte";
  import BoolToggle from "./BoolToggle.svelte";
  import InfoTooltip from "./InfoTooltip.svelte";
  import LangKeyInput from "./LangKeyInput.svelte";
  import DebuffHudPreview from "./DebuffHudPreview.svelte";
  import BossNameTagPreview from "./BossNameTagPreview.svelte";
  import { loadShapes, groupShapesByCategory, getVsGamePath, type ShapeEntry, type ShapeGroup } from "../lib/shapeStore";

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
  let saveStatus = $state("");
  let expandedAbilities = $state<Set<string>>(new Set());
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
  let newStageFieldPicker = $state<Record<string, string>>({});
  let newAbilityFieldPicker = $state<Record<number, string>>({});
  let dynamicShapes = $state<ShapeEntry[]>([]);
  let shapeGroups = $state<ShapeGroup[]>([]);
  let shapeFilter = $state("");
  let localizationData = $state<Record<string, Record<string, string>>>({});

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

  async function refreshShapes() {
    dynamicShapes = await loadShapes();
    shapeGroups = groupShapesByCategory(dynamicShapes);
  }

  $effect(() => { refreshShapes(); });

  let currentBoss = $derived.by(() => {
    if (selectedBoss >= 0 && selectedBoss < bosses.length) return bosses[selectedBoss];
    return null;
  });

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

  async function loadBosses() {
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
      bosses = bossResult;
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

  function toggleAbility(id: string) {
    if (expandedAbilities.has(id)) expandedAbilities.delete(id);
    else expandedAbilities.add(id);
    expandedAbilities = new Set(expandedAbilities);
  }

  function updateStageValue(abilityIdx: number, stageIdx: number, key: string, value: any) {
    if (!currentBoss) return;
    const abilities = (currentBoss.data.server?.behaviors ?? []).filter(
      (b) => b.code.startsWith("boss") && b.code !== "emotionstates"
    );
    const ability = abilities[abilityIdx];
    if (!ability?.stages?.[stageIdx]) return;
    ability.stages[stageIdx][key] = value;
    unsavedChanges.add(currentBoss.path);
    unsavedChanges = new Set(unsavedChanges);
    bosses = [...bosses];
  }

  function addStageField(abilityIdx: number, stageIdx: number, field: AbilityFieldDef) {
    if (!currentBoss) return;
    const abilities = (currentBoss.data.server?.behaviors ?? []).filter(
      (b) => b.code.startsWith("boss") && b.code !== "emotionstates"
    );
    const ability = abilities[abilityIdx];
    if (!ability?.stages?.[stageIdx]) return;
    if (!(field.key in ability.stages[stageIdx])) {
      ability.stages[stageIdx][field.key] = field.default !== undefined ? field.default : (field.type === "number" ? 0 : field.type === "boolean" ? false : field.type === "color" ? "#000000" : "");
      unsavedChanges.add(currentBoss.path);
      unsavedChanges = new Set(unsavedChanges);
      bosses = [...bosses];
    }
  }

  function removeStageKey(abilityIdx: number, stageIdx: number, key: string) {
    if (!currentBoss) return;
    const abilities = (currentBoss.data.server?.behaviors ?? []).filter(
      (b) => b.code.startsWith("boss") && b.code !== "emotionstates"
    );
    const ability = abilities[abilityIdx];
    if (!ability?.stages?.[stageIdx]) return;
    delete ability.stages[stageIdx][key];
    unsavedChanges.add(currentBoss.path);
    unsavedChanges = new Set(unsavedChanges);
    bosses = [...bosses];
  }

  function updateAbilityProperty(abilityIdx: number, key: string, value: any) {
    if (!currentBoss) return;
    const abilities = (currentBoss.data.server?.behaviors ?? []).filter(
      (b) => b.code.startsWith("boss") && b.code !== "emotionstates"
    );
    const ability = abilities[abilityIdx];
    if (!ability) return;
    ability[key] = value;
    unsavedChanges.add(currentBoss.path);
    unsavedChanges = new Set(unsavedChanges);
    bosses = [...bosses];
  }

  function addAbilityField(abilityIdx: number, field: AbilityFieldDef) {
    if (!currentBoss) return;
    const abilities = (currentBoss.data.server?.behaviors ?? []).filter(
      (b) => b.code.startsWith("boss") && b.code !== "emotionstates"
    );
    const ability = abilities[abilityIdx];
    if (!ability) return;
    if (!(field.key in ability)) {
      ability[field.key] = field.default !== undefined ? field.default : (field.type === "number" ? 0 : field.type === "boolean" ? false : field.type === "color" ? "#000000" : "");
      unsavedChanges.add(currentBoss.path);
      unsavedChanges = new Set(unsavedChanges);
      bosses = [...bosses];
    }
  }

  function removeAbilityProperty(abilityIdx: number, key: string) {
    if (!currentBoss) return;
    const abilities = (currentBoss.data.server?.behaviors ?? []).filter(
      (b) => b.code.startsWith("boss") && b.code !== "emotionstates"
    );
    const ability = abilities[abilityIdx];
    if (!ability) return;
    delete ability[key];
    unsavedChanges.add(currentBoss.path);
    unsavedChanges = new Set(unsavedChanges);
    bosses = [...bosses];
  }

  function addStage(abilityIdx: number) {
    if (!currentBoss) return;
    const abilities = (currentBoss.data.server?.behaviors ?? []).filter(
      (b) => b.code.startsWith("boss") && b.code !== "emotionstates"
    );
    const ability = abilities[abilityIdx];
    if (!ability) return;
    if (!ability.stages) ability.stages = [];
    const lastStage = ability.stages[ability.stages.length - 1];
    const newStage: BossStage = lastStage
      ? { ...JSON.parse(JSON.stringify(lastStage)), whenHealthRelBelow: Math.max(0.1, (lastStage.whenHealthRelBelow ?? 1) - 0.2) }
      : { whenHealthRelBelow: 0.5, cooldownSeconds: 10 };
    ability.stages.push(newStage);
    unsavedChanges.add(currentBoss.path);
    unsavedChanges = new Set(unsavedChanges);
    bosses = [...bosses];
  }

  function removeStage(abilityIdx: number, stageIdx: number) {
    if (!currentBoss) return;
    const abilities = (currentBoss.data.server?.behaviors ?? []).filter(
      (b) => b.code.startsWith("boss") && b.code !== "emotionstates"
    );
    const ability = abilities[abilityIdx];
    if (!ability?.stages) return;
    ability.stages.splice(stageIdx, 1);
    unsavedChanges.add(currentBoss.path);
    unsavedChanges = new Set(unsavedChanges);
    bosses = [...bosses];
  }

  let showAbilityPicker = $state(false);

  async function deleteBoss() {
    if (!currentBoss) return;
    try {
      await api.deleteJsonFile(currentBoss.path);
      showDeleteBoss = false;
      await loadBosses();
      if (selectedBoss >= bosses.length) selectedBoss = Math.max(0, bosses.length - 1);
    } catch (e: any) { error = e?.message || String(e); showDeleteBoss = false; }
  }

  function addAbility(code: string) {
    if (!currentBoss) return;
    if (!currentBoss.data.server) currentBoss.data.server = { behaviors: [] };
    const hasStages = isStagedAbility(code);
    const newBehavior: BossBehavior = { code };
    if (hasStages) {
      newBehavior.stages = [{ whenHealthRelBelow: 0.8, cooldownSeconds: 10 }];
    }
    currentBoss.data.server.behaviors.push(newBehavior);
    unsavedChanges.add(currentBoss.path);
    unsavedChanges = new Set(unsavedChanges);
    bosses = [...bosses];
    showAbilityPicker = false;
  }

  function removeAbility(abilityIdx: number) {
    if (!currentBoss) return;
    if (!confirm(t("bosses.deleteAbility", lang))) return;
    const abilities = (currentBoss.data.server?.behaviors ?? []).filter(
      (b) => b.code.startsWith("boss") && b.code !== "emotionstates"
    );
    const target = abilities[abilityIdx];
    const all = currentBoss.data.server!.behaviors;
    const idx = all.indexOf(target);
    if (idx >= 0) {
      all.splice(idx, 1);
      unsavedChanges.add(currentBoss.path);
      unsavedChanges = new Set(unsavedChanges);
      bosses = [...bosses];
    }
  }

  function updateBossHealth(value: string) {
    if (!currentBoss) return;
    const h = currentBoss.data.server?.behaviors.find((b) => b.code === "health");
    if (h) {
      const num = parseFloat(value);
      if (!isNaN(num)) {
        h.currenthealth = num;
        h.maxhealth = num;
        unsavedChanges.add(currentBoss.path);
        unsavedChanges = new Set(unsavedChanges);
        bosses = [...bosses];
      }
    }
  }

  async function saveCurrentBoss() {
    if (!currentBoss) return;
    saveStatus = t("bosses.saving", lang);
    try {
      await saveJsonFile(currentBoss.path, currentBoss.data);
      unsavedChanges.delete(currentBoss.path);
      unsavedChanges = new Set(unsavedChanges);
      saveStatus = t("bosses.saved", lang);
      setTimeout(() => (saveStatus = ""), 3000);
    } catch (e: any) {
      saveStatus = `${t("common.error", lang)}: ${e?.message || e}`;
    }
  }

  function getBossHealth(): number {
    if (!currentBoss) return 0;
    return currentBoss.data.server?.behaviors.find((b) => b.code === "health")?.maxhealth ?? 0;
  }

  function getAbilityDescription(code: string): string {
    const entry = BOSS_ABILITIES[code];
    if (!entry) return code;
    return entry[lang] || entry["en"] || code;
  }

  function markBossChanged() {
    if (!currentBoss) return;
    unsavedChanges.add(currentBoss.path);
    unsavedChanges = new Set(unsavedChanges);
    bosses = [...bosses];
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
      await api.createBossFile(modPath, code, template);

      await loadBosses();
      const idx = bosses.findIndex(b => b.data.code === code);
      if (idx >= 0) selectedBoss = idx;

      showCreateBoss = false;
      newBossCode = "";
      newBossHp = 1000;
      newBossHitboxX = 1.0;
      newBossHitboxY = 1.5;
      newBossTemplate = "basic";
    } catch (e: any) { createBossError = e?.message || String(e); }
  }

  let emotionStatesBehavior = $derived.by(() => {
    if (!currentBoss) return null;
    return (currentBoss.data.server?.behaviors ?? []).find(b => b.code === "emotionstates") ?? null;
  });

  function addEmotionStatesBehavior() {
    if (!currentBoss) return;
    if (!currentBoss.data.server) currentBoss.data.server = { behaviors: [] };
    if (!currentBoss.data.server.behaviors) currentBoss.data.server.behaviors = [];
    if (currentBoss.data.server.behaviors.some(b => b.code === "emotionstates")) return;
    currentBoss.data.server.behaviors.push({ code: "emotionstates", states: [] });
    unsavedChanges.add(currentBoss.path);
    unsavedChanges = new Set(unsavedChanges);
    bosses = [...bosses];
  }

  function addEmotionState() {
    if (!currentBoss || !emotionStatesBehavior) return;
    if (!emotionStatesBehavior.states) emotionStatesBehavior.states = [];
    emotionStatesBehavior.states.push({ code: "new-state", duration: 30, chance: 1, slot: 0, priority: 0.5, accumType: "noaccum" });
    unsavedChanges.add(currentBoss.path);
    unsavedChanges = new Set(unsavedChanges);
    bosses = [...bosses];
  }

  function removeEmotionState(idx: number) {
    if (!currentBoss || !emotionStatesBehavior) return;
    emotionStatesBehavior.states.splice(idx, 1);
    unsavedChanges.add(currentBoss.path);
    unsavedChanges = new Set(unsavedChanges);
    bosses = [...bosses];
  }

  function updateEmotionState(idx: number, key: string, value: string) {
    if (!currentBoss || !emotionStatesBehavior) return;
    const state = emotionStatesBehavior.states[idx];
    if (!state) return;
    if (["duration", "slot"].includes(key)) {
      state[key] = parseInt(value) || 0;
    } else if (["chance", "priority", "whenHealthRelBelow"].includes(key)) {
      state[key] = parseFloat(value) || 0;
    } else {
      state[key] = value;
    }
    unsavedChanges.add(currentBoss.path);
    unsavedChanges = new Set(unsavedChanges);
    bosses = [...bosses];
  }

  const accumTypes = ["noaccum", "add", "max", "replace"];

  $effect(() => {
    if (modPath) loadBosses();
  });
  $effect(() => onEditorSave(saveCurrentBoss));
</script>

<div class="h-full flex flex-col">
  <!-- Toolbar -->
  <div class="flex items-center gap-3 px-6 py-3 border-b border-zinc-800 bg-zinc-950">
    <h2 class="text-sm font-semibold text-zinc-100">{t("bosses.title", lang)}</h2>
    <span class="text-xs text-zinc-500">{bosses.length} {t("bosses.total", lang)}</span>

    <div class="ml-auto flex items-center gap-2">
      <button
        onclick={() => (showCreateBoss = !showCreateBoss)}
        class="flex items-center gap-1.5 bg-emerald-500/10 hover:bg-emerald-500/20 border border-emerald-500/30 text-emerald-400 px-3 py-1.5 rounded-md text-xs font-medium transition-colors"
      >
        <Plus size={13} />
        {t("create.boss", lang)}
      </button>
      <button
        onclick={() => showBatchHp = !showBatchHp}
        class="flex items-center gap-1.5 bg-amber-500/10 hover:bg-amber-500/20 border border-amber-500/30 text-amber-400 px-3 py-1.5 rounded-md text-xs font-medium transition-colors"
        title={lang === "ru" ? "Массовое изменение HP" : "Batch HP change"}
      >
        <Heart size={13} />
        {lang === "ru" ? "Баланс" : "Balance"}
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
      {#if unsavedChanges.size > 0}
        <button
          onclick={saveCurrentBoss}
          class="flex items-center gap-1.5 bg-blue-500/10 hover:bg-blue-500/20 border border-blue-500/30 text-blue-400 px-3 py-1.5 rounded-md text-xs font-medium transition-colors"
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
            <option value="tank">{lang === "ru" ? "Танк" : "Tank"}</option>
            <option value="fast">{lang === "ru" ? "Быстрый" : "Fast"}</option>
            <option value="bosshunt">{lang === "ru" ? "Босс-хант" : "Boss Hunt"}</option>
          </select>
        </div>
        <div class="flex items-end gap-2 mt-auto">
          <button
            onclick={createBoss}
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
        <span class="text-xs text-amber-400 font-semibold">{lang === "ru" ? "Массовое изменение HP всех боссов" : "Batch HP change for all bosses"}</span>
        <div class="flex items-center gap-2">
          <span class="text-xs text-zinc-400">×</span>
          <input type="number" step="0.1" min="0.1" bind:value={batchHpFactor} class="w-20 text-xs text-center" />
          <button onclick={applyBatchHp} class="flex items-center gap-1.5 bg-amber-500/10 hover:bg-amber-500/20 border border-amber-500/30 text-amber-400 px-3 py-1.5 rounded-md text-xs font-medium transition-colors">
            {lang === "ru" ? "Применить" : "Apply"}
          </button>
          <button onclick={() => showBatchHp = false} class="p-1.5 text-zinc-500 hover:text-zinc-300 rounded"><X size={13} /></button>
        </div>
        <span class="text-[10px] text-zinc-600">{lang === "ru" ? "Пример: 1.5 = +50% HP, 0.8 = -20% HP" : "Example: 1.5 = +50% HP, 0.8 = -20% HP"}</span>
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
                class="w-full flex items-center justify-between px-3 py-2 rounded-md text-xs transition-colors {selectedBoss === idx ? 'bg-blue-500/10 text-blue-400 border border-blue-500/30' : 'text-zinc-400 hover:bg-zinc-900 hover:text-zinc-200 border border-transparent'} {unsavedChanges.has(boss.path) ? '!border-emerald-500/40' : ''}"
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
                    class="w-full flex items-center justify-between px-3 py-2 rounded-md text-xs transition-colors ml-2 {selectedBoss === idx ? 'bg-blue-500/10 text-blue-400 border border-blue-500/30' : 'text-zinc-400 hover:bg-zinc-900 hover:text-zinc-200 border border-transparent'} {unsavedChanges.has(boss.path) ? '!border-emerald-500/40' : ''}"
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
                <button onclick={() => showDeleteBoss = true} class="ml-auto p-1.5 text-zinc-600 hover:text-red-400 hover:bg-red-500/10 rounded transition-colors" title={lang === "ru" ? "Удалить файл" : "Delete file"}>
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
                <span class="text-sm font-semibold text-zinc-100">{lang === "ru" ? "Внешний вид" : "Appearance"}</span>
              </button>
              {#if showAppearance}
                <div class="border border-t-0 border-zinc-800 rounded-b-lg p-4 space-y-3 bg-zinc-950/30">
                  <div class="flex flex-col gap-0.5">
                    <span class="text-[10px] text-zinc-500 uppercase font-semibold">{lang === "ru" ? "Ключ имени (bossnametag)" : "Name Lang Key (bossnametag)"}</span>
                    <span class="text-[9px] text-zinc-600 mb-0.5">{lang === "ru" ? "Ключ локализации для отображения имени босса" : "Localization key for boss display name"}</span>
                    <LangKeyInput value={getBossNameLangKey(currentBoss.data)} {lang} {localizationData} placeholder="alegacyvsquest:bossname-..." onchange={(v) => updateBossNameLangKey(v)} oncreatekey={(k) => { api.addLocalizationKey(modPath, k, "").then(() => loadBosses()); }} />
                  </div>
                  <div class="flex flex-col gap-0.5">
                    <span class="text-[10px] text-zinc-500 uppercase font-semibold">{lang === "ru" ? "Класс сущности" : "Entity Class"}</span>
                    <select value={currentBoss.data.class || "EntityAgent"} onchange={(e) => updateBossEntityField("class", (e.target as HTMLSelectElement).value)} class="w-full text-sm bg-zinc-900 border border-zinc-800 rounded px-2 py-1.5 text-zinc-200">
                      {#each ENTITY_CLASS_CODES as code}<option value={code}>{ENTITY_CLASSES[code]?.[lang] || ENTITY_CLASSES[code]?.["en"] || code}</option>{/each}
                    </select>
                  </div>
                  <div class="flex flex-col gap-0.5">
                    <span class="text-[10px] text-zinc-500 uppercase font-semibold">{lang === "ru" ? "Модель" : "Shape"}</span>
                    <div class="flex flex-col gap-1">
                      <div class="flex gap-2">
                        <select value={(currentBoss.data.client as any)?.shape?.base || ""} onchange={(e) => updateBossShape((e.target as HTMLSelectElement).value)} class="flex-1 text-sm bg-zinc-900 border border-zinc-800 rounded px-2 py-1.5 text-zinc-200">
                          <option value="">— {lang === "ru" ? "не выбрано" : "none"} —</option>
                          {#if shapeGroups.length === 0}
                            {#each ENTITY_SHAPE_CODES as code}<option value={code}>{ENTITY_SHAPES[code]?.[lang] || ENTITY_SHAPES[code]?.["en"] || code}</option>{/each}
                          {:else}
                            <optgroup label="{lang === "ru" ? "Быстрый доступ" : "Quick access"}">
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
                        <input type="text" bind:value={shapeFilter} placeholder={lang === "ru" ? "Фильтр шейпов..." : "Filter shapes..."} class="w-full text-[10px] bg-zinc-950 border border-zinc-800 rounded px-2 py-1 text-zinc-500" />
                      {/if}
                    </div>
                  </div>
                  <div class="flex flex-col gap-0.5">
                    <span class="text-[10px] text-zinc-500 uppercase font-semibold">{lang === "ru" ? "Текстура" : "Texture"}</span>
                    <div class="flex gap-2">
                      <select value={(currentBoss.data.client as any)?.texture?.base || ""} onchange={(e) => updateBossTexture((e.target as HTMLSelectElement).value)} class="flex-1 text-sm bg-zinc-900 border border-zinc-800 rounded px-2 py-1.5 text-zinc-200">
                        <option value="">— {lang === "ru" ? "не выбрано" : "none"} —</option>
                        {#each ENTITY_TEXTURE_CODES as code}<option value={code}>{ENTITY_TEXTURES[code]?.[lang] || ENTITY_TEXTURES[code]?.["en"] || code}</option>{/each}
                      </select>
                      <input type="text" value={(currentBoss.data.client as any)?.texture?.base || ""} onchange={(e) => updateBossTexture((e.target as HTMLInputElement).value)} class="w-56 text-xs font-mono bg-zinc-900 border border-zinc-800 rounded px-2 py-1.5 text-zinc-400" placeholder="custom:path" />
                    </div>
                  </div>
                  <div class="grid grid-cols-3 gap-3">
                    <div class="flex flex-col gap-0.5">
                      <span class="text-[10px] text-zinc-500 uppercase font-semibold">{lang === "ru" ? "Размер" : "Size"}</span>
                      <input type="number" step="0.05" value={currentBoss.data.client?.size ?? 1.0} onchange={(e) => updateBossClientField("size", parseFloat((e.target as HTMLInputElement).value) || 1.0)} class="w-full text-sm" />
                    </div>
                    <div class="flex flex-col gap-0.5">
                      <span class="text-[10px] text-zinc-500 uppercase font-semibold">{lang === "ru" ? "Хитбокс X" : "Hitbox X"}</span>
                      <input type="number" step="0.1" value={currentBoss.data.hitboxSize?.x ?? 0.6} onchange={(e) => updateBossHitbox("x", (e.target as HTMLInputElement).value)} class="w-full text-sm" />
                    </div>
                    <div class="flex flex-col gap-0.5">
                      <span class="text-[10px] text-zinc-500 uppercase font-semibold">{lang === "ru" ? "Хитбокс Y" : "Hitbox Y"}</span>
                      <input type="number" step="0.1" value={currentBoss.data.hitboxSize?.y ?? 1.75} onchange={(e) => updateBossHitbox("y", (e.target as HTMLInputElement).value)} class="w-full text-sm" />
                    </div>
                  </div>
                  <div class="flex flex-col gap-0.5">
                    <span class="text-[10px] text-zinc-500 uppercase font-semibold">{lang === "ru" ? "Рендерер" : "Renderer"}</span>
                    <select value={(currentBoss.data.client as any)?.renderer || "Shape"} onchange={(e) => updateBossClientField("renderer", (e.target as HTMLSelectElement).value)} class="w-full text-sm bg-zinc-900 border border-zinc-800 rounded px-2 py-1.5 text-zinc-200">
                      <option value="Shape">Shape</option>
                      <option value="EntityShape">EntityShape</option>
                    </select>
                  </div>
                  <BoolToggle value={currentBoss.data.canClimb ?? true} onchange={(v) => updateBossEntityField("canClimb", v)} label={lang === "ru" ? "Может лазить" : "Can Climb"} description={lang === "ru" ? "Разрешить боссу забираться на блоки" : "Allow boss to climb blocks"} />
                </div>
              {/if}
            </div>

            <!-- Abilities -->
            <div class="space-y-2">
              <div class="flex items-center justify-between mb-3">
                <h4 class="text-sm font-semibold text-zinc-100">{t("bosses.abilities", lang)} <span class="text-zinc-500 font-normal">({bossAbilities.length})</span></h4>
                <button
                  onclick={() => showAbilityPicker = !showAbilityPicker}
                  class="flex items-center gap-1.5 bg-zinc-900 hover:bg-zinc-800 border border-zinc-800 text-zinc-300 px-3 py-1.5 rounded-md text-xs font-medium transition-colors"
                >
                  <Plus size={13} />
                  {t("bosses.addAbility", lang)}
                </button>
              </div>

              {#if showAbilityPicker}
                <div class="border border-zinc-700 bg-zinc-900 rounded-lg p-2 mb-3 max-h-48 overflow-y-auto space-y-0.5">
                  {#each BOSS_ABILITY_CODES as code}
                    <button
                      onclick={() => addAbility(code)}
                      class="w-full flex items-center gap-3 px-3 py-2 rounded-md text-xs text-left hover:bg-zinc-800 transition-colors text-zinc-300 hover:text-zinc-100"
                    >
                      <span class="font-mono text-blue-400 font-semibold w-44 shrink-0">{code}</span>
                      <span class="text-zinc-500 truncate">{BOSS_ABILITIES[code]?.[lang] || BOSS_ABILITIES[code]?.["en"] || ""}</span>
                    </button>
                  {/each}
                </div>
              {/if}

              {#each bossAbilities as ability, abilityIdx}
                <div class="border border-zinc-800 rounded-lg overflow-hidden {expandedAbilities.has(`${abilityIdx}`) ? 'border-zinc-700' : ''}">
                  <!-- svelte-ignore a11y_no_static_element_interactions -->
                  <!-- svelte-ignore a11y_click_events_have_key_events -->
                  <div
                    onclick={() => toggleAbility(`${abilityIdx}`)}
                    class="flex items-center gap-2 px-3 py-2.5 bg-zinc-900/50 hover:bg-zinc-900 cursor-pointer transition-colors"
                  >
                    {#if expandedAbilities.has(`${abilityIdx}`)}
                      <ChevronDown size={13} class="text-zinc-500" />
                    {:else}
                      <ChevronRight size={13} class="text-zinc-500" />
                    {/if}
                    <span class="font-mono text-xs text-blue-400 font-semibold">{ability.code}</span>
                    <span class="text-xs text-zinc-500 flex-1 truncate">{getAbilityDescription(ability.code)}</span>
                    <span class="text-[10px] text-zinc-600">{ability.stages ? `${ability.stages.length} ${t("bosses.stages", lang)}` : t("bosses.noStages", lang)}</span>
                    <button
                      onclick={(e) => { e.stopPropagation(); removeAbility(abilityIdx); }}
                      class="p-1 text-zinc-500 hover:text-red-400 hover:bg-red-500/10 rounded transition-colors"
                      title="�������"
                    >
                      <X size={13} />
                    </button>
                  </div>

                  {#if expandedAbilities.has(`${abilityIdx}`)}
                    <div class="p-3 space-y-2 bg-zinc-950/50">
                      {#if ability.stages}
                        {#each ability.stages as stage, stageIdx}
                          {@const stageFields = getStageFields(ability.code)}
                          <div class="bg-zinc-900 border border-zinc-800 rounded-md p-3">
                            <div class="flex items-center gap-2 mb-2">
                      <span class="text-xs font-medium text-zinc-300">{t("bosses.stage", lang)} {stageIdx + 1}</span>
                              {#if stage.whenHealthRelBelow !== undefined}
                                <span class="text-[10px] bg-amber-500/10 text-amber-400 px-1.5 py-0.5 rounded border border-amber-500/20 font-mono">
                                  HP &lt; {(stage.whenHealthRelBelow * 100).toFixed(0)}%
                                </span>
                              {/if}
                              <button
                                onclick={() => removeStage(abilityIdx, stageIdx)}
                                class="ml-auto p-1 text-zinc-500 hover:text-red-400 hover:bg-red-500/10 rounded transition-colors"
                              >
                                <X size={12} />
                              </button>
                            </div>
                            <div class="grid grid-cols-2 md:grid-cols-3 gap-2">
                              {#each Object.keys(stage) as key}
                                {@const fieldDef = stageFields.find((f) => f.key === key)}
                                {@const tip = getFieldTooltip(key)}
                                <div class="flex flex-col gap-0.5">
                                  <div class="flex items-center gap-1">
                                    <span class="text-[10px] text-zinc-400 font-medium flex-1 truncate" title={key}>{fieldDef ? fieldDef.label[lang] : key}</span>
                                    {#if !fieldDef}
                                      <span class="text-[8px] text-amber-500/60 font-mono" title={lang === "ru" ? "Неизвестное поле" : "Unknown field"}>?</span>
                                    {/if}
                                    {#if tip}
                                      <InfoTooltip text={tip[lang]} size={11} />
                                    {/if}
                                    <button
                                      onclick={() => removeStageKey(abilityIdx, stageIdx, key)}
                                      class="text-zinc-600 hover:text-red-400 shrink-0"
                                      title={lang === "ru" ? "Удалить поле" : "Remove field"}
                                    ><X size={9} /></button>
                                  </div>
                                  {#if fieldDef?.type === "number"}
                                    <input
                                      type="number"
                                      class="text-xs bg-zinc-950 border border-zinc-800 rounded px-2 py-1 text-zinc-200"
                                      value={stage[key]}
                                      min={fieldDef.min}
                                      max={fieldDef.max}
                                      step={fieldDef.step ?? 1}
                                      onchange={(e) => updateStageValue(abilityIdx, stageIdx, key, parseFloat((e.target as HTMLInputElement).value) || 0)}
                                    />
                                  {:else if fieldDef?.type === "boolean"}
                                    <BoolToggle value={stage[key]} onchange={(v: boolean) => updateStageValue(abilityIdx, stageIdx, key, v)} />
                                  {:else if fieldDef?.type === "select"}
                                    <div class="flex items-center gap-1">
                                      <select
                                        class="text-xs bg-zinc-950 border border-zinc-800 rounded px-2 py-1 text-zinc-200 {key === 'particleEffect' ? 'flex-1' : 'w-full'}"
                                        value={stage[key]}
                                        onchange={(e) => updateStageValue(abilityIdx, stageIdx, key, (e.target as HTMLSelectElement).value)}
                                      >
                                        {#each fieldDef.options ?? [] as opt}
                                          <option value={opt}>{opt}</option>
                                        {/each}
                                      </select>
                                      {#if key === "particleEffect" && stage[key]}
                                        <span class="text-[9px] px-1.5 py-0.5 rounded font-mono whitespace-nowrap" style="background: rgba(168,85,247,0.15); color: rgb(192,132,252); border: 1px solid rgba(168,85,247,0.3);" title="Particle effect preview">
                                          {stage[key]}
                                        </span>
                                      {/if}
                                    </div>
                                  {:else if fieldDef?.type === "color"}
                                    <div class="flex items-center gap-1">
                                      <input
                                        type="color"
                                        class="h-7 w-7 rounded border border-zinc-800 bg-zinc-950 cursor-pointer"
                                        value={stage[key] || "#000000"}
                                        oninput={(e) => updateStageValue(abilityIdx, stageIdx, key, (e.target as HTMLInputElement).value)}
                                      />
                                      <input
                                        type="text"
                                        class="text-xs font-mono bg-zinc-950 border border-zinc-800 rounded px-2 py-1 text-zinc-200"
                                        value={stage[key]}
                                        onchange={(e) => updateStageValue(abilityIdx, stageIdx, key, (e.target as HTMLInputElement).value)}
                                      />
                                    </div>
                                  {:else if typeof stage[key] === "object"}
                                    <textarea
                                      class="text-[10px] font-mono min-h-[40px] resize-y bg-zinc-950 border border-zinc-800 rounded px-2 py-1 text-zinc-200"
                                      value={JSON.stringify(stage[key], null, 1)}
                                      onchange={(e) => {
                                        try {
                                          const parsed = JSON.parse((e.target as HTMLTextAreaElement).value);
                                          updateStageValue(abilityIdx, stageIdx, key, parsed);
                                        } catch {}
                                      }}
                                    ></textarea>
                                  {:else}
                                    <input
                                      type="text"
                                      class="text-xs bg-zinc-950 border border-zinc-800 rounded px-2 py-1 text-zinc-200"
                                      value={stage[key]}
                                      onchange={(e) => updateStageValue(abilityIdx, stageIdx, key, (e.target as HTMLInputElement).value)}
                                    />
                                  {/if}
                                </div>
                              {/each}
                            </div>
                            <!-- Debuff HUD Preview -->
                            {#if "hudColor" in stage || "hudIcon" in stage || "hudName" in stage || "debuffNameKey" in stage || "hideFromHud" in stage}
                              <div class="mt-2 pt-2 border-t border-zinc-800 flex justify-center">
                                <DebuffHudPreview
                                  hudColor={stage.hudColor}
                                  hudIcon={stage.hudIcon}
                                  hudName={stage.hudName}
                                  debuffNameKey={stage.debuffNameKey}
                                  hudDurationSec={stage.hudDurationSec}
                                  hideFromHud={stage.hideFromHud}
                                />
                              </div>
                            {/if}
                            <!-- Add field to stage via dropdown picker -->
                            {#if stageFields.filter((f) => !(f.key in stage)).length > 0}
                              {@const availableStageFields = stageFields.filter((f) => !(f.key in stage))}
                              <div class="flex items-center gap-1.5 mt-2 pt-2 border-t border-zinc-800">
                                <select
                                  class="flex-1 text-[10px] bg-zinc-950 border border-zinc-800 rounded px-2 py-1 text-zinc-300"
                                  value={newStageFieldPicker[`${abilityIdx}.${stageIdx}`] ?? ""}
                                  onchange={(e) => {
                                    const k = `${abilityIdx}.${stageIdx}`;
                                    newStageFieldPicker[k] = (e.target as HTMLSelectElement).value;
                                    newStageFieldPicker = { ...newStageFieldPicker };
                                  }}
                                >
                                  <option value="">{lang === "ru" ? "— Добавить поле —" : "— Add field —"}</option>
                                  {#each availableStageFields as f}
                                    <option value={f.key}>{f.label[lang]} ({f.key})</option>
                                  {/each}
                                </select>
                                <button
                                  onclick={() => {
                                    const k = `${abilityIdx}.${stageIdx}`;
                                    const selectedKey = newStageFieldPicker[k];
                                    if (selectedKey) {
                                      const field = stageFields.find((f) => f.key === selectedKey);
                                      if (field) addStageField(abilityIdx, stageIdx, field);
                                      newStageFieldPicker[k] = "";
                                      newStageFieldPicker = { ...newStageFieldPicker };
                                    }
                                  }}
                                  class="text-[10px] text-emerald-400 hover:text-emerald-300 px-2 py-1 border border-emerald-500/30 rounded hover:bg-emerald-500/10"
                                ><Plus size={10} /></button>
                              </div>
                            {/if}
                          </div>
                        {/each}
                        <button
                          onclick={() => addStage(abilityIdx)}
                          class="w-full flex items-center justify-center gap-1.5 bg-zinc-900/50 hover:bg-zinc-900 border border-dashed border-zinc-800 hover:border-zinc-700 text-zinc-400 px-3 py-2 rounded-md text-xs transition-colors"
                        >
                          <Plus size={12} />
                          {t("bosses.addStage", lang)}
                        </button>
                      {:else}
                        {@const flatFields = getFlatFields(ability.code)}
                        <!-- Non-staged ability: typed editable properties -->
                        <div class="grid grid-cols-2 md:grid-cols-3 gap-2">
                          {#each Object.entries(ability).filter(([k]) => k !== "code" && k !== "stages") as [key, value]}
                            {@const fieldDef = flatFields.find((f) => f.key === key)}
                            {@const tip = getFieldTooltip(key)}
                            <div class="flex flex-col gap-0.5">
                              <div class="flex items-center gap-1">
                                <span class="text-[10px] text-zinc-400 font-medium flex-1 truncate" title={key}>{fieldDef ? fieldDef.label[lang] : key}</span>
                                {#if !fieldDef}
                                  <span class="text-[8px] text-amber-500/60 font-mono" title={lang === "ru" ? "Неизвестное поле" : "Unknown field"}>?</span>
                                {/if}
                                {#if tip}
                                  <InfoTooltip text={tip[lang]} size={11} />
                                {/if}
                                <button
                                  onclick={() => removeAbilityProperty(abilityIdx, key)}
                                  class="text-zinc-600 hover:text-red-400 shrink-0"
                                  title={lang === "ru" ? "Удалить поле" : "Remove field"}
                                ><X size={9} /></button>
                              </div>
                              {#if fieldDef?.type === "number"}
                                <input
                                  type="number"
                                  class="text-xs bg-zinc-950 border border-zinc-800 rounded px-2 py-1 text-zinc-200"
                                  value={value}
                                  min={fieldDef.min}
                                  max={fieldDef.max}
                                  step={fieldDef.step ?? 1}
                                  onchange={(e) => updateAbilityProperty(abilityIdx, key, parseFloat((e.target as HTMLInputElement).value) || 0)}
                                />
                              {:else if fieldDef?.type === "boolean"}
                                <BoolToggle value={value} onchange={(v: boolean) => updateAbilityProperty(abilityIdx, key, v)} />
                              {:else if fieldDef?.type === "select"}
                                <select
                                  class="text-xs bg-zinc-950 border border-zinc-800 rounded px-2 py-1 text-zinc-200"
                                  value={value}
                                  onchange={(e) => updateAbilityProperty(abilityIdx, key, (e.target as HTMLSelectElement).value)}
                                >
                                  {#each fieldDef.options ?? [] as opt}
                                    <option value={opt}>{opt}</option>
                                  {/each}
                                </select>
                              {:else if fieldDef?.type === "color"}
                                <div class="flex items-center gap-1">
                                  <input
                                    type="color"
                                    class="h-7 w-7 rounded border border-zinc-800 bg-zinc-950 cursor-pointer"
                                    value={value || "#000000"}
                                    oninput={(e) => updateAbilityProperty(abilityIdx, key, (e.target as HTMLInputElement).value)}
                                  />
                                  <input
                                    type="text"
                                    class="text-xs font-mono bg-zinc-950 border border-zinc-800 rounded px-2 py-1 text-zinc-200"
                                    value={value}
                                    onchange={(e) => updateAbilityProperty(abilityIdx, key, (e.target as HTMLInputElement).value)}
                                  />
                                </div>
                              {:else if typeof value === "object"}
                                <textarea
                                  class="text-[10px] font-mono min-h-[40px] resize-y bg-zinc-950 border border-zinc-800 rounded px-2 py-1 text-zinc-200"
                                  value={JSON.stringify(value, null, 1)}
                                  onchange={(e) => {
                                    try {
                                      const parsed = JSON.parse((e.target as HTMLTextAreaElement).value);
                                      updateAbilityProperty(abilityIdx, key, parsed);
                                    } catch {}
                                  }}
                                ></textarea>
                              {:else}
                                <input
                                  type="text"
                                  class="text-xs bg-zinc-950 border border-zinc-800 rounded px-2 py-1 text-zinc-200"
                                  value={value}
                                  onchange={(e) => updateAbilityProperty(abilityIdx, key, (e.target as HTMLInputElement).value)}
                                />
                              {/if}
                            </div>
                          {/each}
                        </div>
                        <!-- Boss Name Tag Preview -->
                        {#if ability.code === "bossnametag"}
                          <div class="mt-2 pt-2 border-t border-zinc-800 flex justify-center">
                            <BossNameTagPreview
                              color={ability.color}
                              backgroundColor={ability.backgroundColor}
                              nameLangKey={ability.nameLangKey}
                              renderRange={ability.renderRange}
                            />
                          </div>
                        {/if}
                        <!-- Add field via dropdown picker -->
                        {#if flatFields.filter((f) => !(f.key in ability)).length > 0}
                          {@const availableFlatFields = flatFields.filter((f) => !(f.key in ability))}
                          <div class="flex items-center gap-1.5 mt-2 pt-2 border-t border-zinc-800">
                            <select
                              class="flex-1 text-[10px] bg-zinc-950 border border-zinc-800 rounded px-2 py-1 text-zinc-300"
                              value={newAbilityFieldPicker[abilityIdx] ?? ""}
                              onchange={(e) => {
                                newAbilityFieldPicker[abilityIdx] = (e.target as HTMLSelectElement).value;
                                newAbilityFieldPicker = { ...newAbilityFieldPicker };
                              }}
                            >
                              <option value="">{lang === "ru" ? "— Добавить поле —" : "— Add field —"}</option>
                              {#each availableFlatFields as f}
                                <option value={f.key}>{f.label[lang]} ({f.key})</option>
                              {/each}
                            </select>
                            <button
                              onclick={() => {
                                const selectedKey = newAbilityFieldPicker[abilityIdx];
                                if (selectedKey) {
                                  const field = flatFields.find((f) => f.key === selectedKey);
                                  if (field) addAbilityField(abilityIdx, field);
                                  newAbilityFieldPicker[abilityIdx] = "";
                                  newAbilityFieldPicker = { ...newAbilityFieldPicker };
                                }
                              }}
                              class="text-[10px] text-emerald-400 hover:text-emerald-300 px-2 py-1 border border-emerald-500/30 rounded hover:bg-emerald-500/10"
                            ><Plus size={10} /></button>
                          </div>
                        {/if}
                      {/if}
                    </div>
                  {/if}
                </div>
              {/each}
            </div>

            <!-- Emotion States -->
            <div class="space-y-2 mt-6 pt-4 border-t border-zinc-800">
              <div class="flex items-center justify-between mb-3">
                <h4 class="text-sm font-semibold text-zinc-100 flex items-center gap-2"><Zap size={14} class="text-amber-400" /> {lang === "ru" ? "Эмоциональные состояния" : "Emotion States"} <span class="text-zinc-500 font-normal">({emotionStatesBehavior?.states?.length || 0})</span></h4>
                {#if emotionStatesBehavior}
                  <button onclick={addEmotionState} class="flex items-center gap-1.5 bg-zinc-900 hover:bg-zinc-800 border border-zinc-800 text-zinc-300 px-3 py-1.5 rounded-md text-xs font-medium transition-colors"><Plus size={13} /> {lang === "ru" ? "Добавить" : "Add State"}</button>
                {:else}
                  <button onclick={addEmotionStatesBehavior} class="flex items-center gap-1.5 bg-amber-500/10 hover:bg-amber-500/20 border border-amber-500/30 text-amber-400 px-3 py-1.5 rounded-md text-xs font-medium transition-colors"><Plus size={13} /> {lang === "ru" ? "Добавить секцию" : "Add Section"}</button>
                {/if}
              </div>
              {#if emotionStatesBehavior}
                <div class="space-y-2">
                  {#each emotionStatesBehavior.states || [] as state, idx}
                    <div class="border border-zinc-800 rounded-lg p-3 bg-zinc-950/50">
                      <div class="flex items-center gap-2 mb-2">
                        <span class="font-mono text-xs text-amber-400 font-semibold flex-1">{state.code}</span>
                        {#if state.whenHealthRelBelow !== undefined}
                          <span class="text-[10px] bg-amber-500/10 text-amber-400 px-1.5 py-0.5 rounded border border-amber-500/20 font-mono">HP &lt; {(state.whenHealthRelBelow * 100).toFixed(0)}%</span>
                        {/if}
                        <button onclick={() => removeEmotionState(idx)} class="p-1 text-zinc-500 hover:text-red-400 hover:bg-red-500/10 rounded"><X size={12} /></button>
                      </div>
                      <div class="grid grid-cols-2 md:grid-cols-4 gap-2">
                        <div class="flex flex-col gap-0.5">
                          <span class="text-[10px] text-zinc-500 uppercase font-semibold">Code</span>
                          <span class="text-[9px] text-zinc-600 mb-0.5">{lang === "ru" ? "ID состояния" : "State ID"}</span>
                          <input type="text" value={state.code} onchange={(e) => updateEmotionState(idx, "code", (e.target as HTMLInputElement).value)} class="w-full text-xs font-mono" />
                        </div>
                        <div class="flex flex-col gap-0.5">
                          <span class="text-[10px] text-zinc-500 uppercase font-semibold">Duration</span>
                          <span class="text-[9px] text-zinc-600 mb-0.5">{lang === "ru" ? "Длительность (сек)" : "Duration (seconds)"}</span>
                          <input type="number" value={state.duration ?? 30} onchange={(e) => updateEmotionState(idx, "duration", (e.target as HTMLInputElement).value)} class="w-full text-xs" />
                        </div>
                        <div class="flex flex-col gap-0.5">
                          <span class="text-[10px] text-zinc-500 uppercase font-semibold">Chance</span>
                          <span class="text-[9px] text-zinc-600 mb-0.5">{lang === "ru" ? "Шанс (0-1)" : "Chance (0-1)"}</span>
                          <input type="number" step="0.1" value={state.chance ?? 1} onchange={(e) => updateEmotionState(idx, "chance", (e.target as HTMLInputElement).value)} class="w-full text-xs" />
                        </div>
                        <div class="flex flex-col gap-0.5">
                          <span class="text-[10px] text-zinc-500 uppercase font-semibold">Slot</span>
                          <span class="text-[9px] text-zinc-600 mb-0.5">{lang === "ru" ? "Слот состояния" : "State slot"}</span>
                          <input type="number" value={state.slot ?? 0} onchange={(e) => updateEmotionState(idx, "slot", (e.target as HTMLInputElement).value)} class="w-full text-xs" />
                        </div>
                        <div class="flex flex-col gap-0.5">
                          <span class="text-[10px] text-zinc-500 uppercase font-semibold">Priority</span>
                          <span class="text-[9px] text-zinc-600 mb-0.5">{lang === "ru" ? "Приоритет" : "Priority"}</span>
                          <input type="number" step="0.1" value={state.priority ?? 0.5} onchange={(e) => updateEmotionState(idx, "priority", (e.target as HTMLInputElement).value)} class="w-full text-xs" />
                        </div>
                        <div class="flex flex-col gap-0.5">
                          <span class="text-[10px] text-zinc-500 uppercase font-semibold">Accum Type</span>
                          <span class="text-[9px] text-zinc-600 mb-0.5">{lang === "ru" ? "Тип накопления" : "Accumulation type"}</span>
                          <select value={state.accumType || "noaccum"} onchange={(e) => updateEmotionState(idx, "accumType", (e.target as HTMLSelectElement).value)} class="w-full text-xs bg-zinc-900 border border-zinc-800 rounded px-2 py-1 text-zinc-300">
                            {#each accumTypes as at}<option value={at}>{at}</option>{/each}
                          </select>
                        </div>
                        <div class="flex flex-col gap-0.5">
                          <span class="text-[10px] text-zinc-500 uppercase font-semibold">HP Threshold</span>
                          <span class="text-[9px] text-zinc-600 mb-0.5">{lang === "ru" ? "Активация при HP < %" : "Activate when HP < %"}</span>
                          <input type="number" step="0.05" min="0" max="1" value={state.whenHealthRelBelow ?? ""} onchange={(e) => { const v = (e.target as HTMLInputElement).value; if (v) state.whenHealthRelBelow = parseFloat(v); else delete state.whenHealthRelBelow; unsavedChanges.add(currentBoss!.path); unsavedChanges = new Set(unsavedChanges); bosses = [...bosses]; }} class="w-full text-xs" placeholder="—" />
                        </div>
                      </div>
                    </div>
                  {/each}
                  {#if (emotionStatesBehavior.states || []).length === 0}
                    <div class="text-xs text-zinc-600 italic py-2 text-center">{lang === "ru" ? "Нет состояний" : "No states defined"}</div>
                  {/if}
                </div>
              {:else}
                <div class="text-xs text-zinc-600 italic py-2 text-center">{lang === "ru" ? "Секция эмоциональных состояний не создана. Нажмите «Добавить секцию»." : "Emotion states section not created. Click \"Add Section\"."}</div>
              {/if}
            </div>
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
  title={lang === "ru" ? "Удалить босса" : "Delete Boss"}
  message={lang === "ru" ? `Удалить босса "${currentBoss?.data.code}"?` : `Delete boss "${currentBoss?.data.code}"?`}
  {lang}
  onconfirm={deleteBoss}
  oncancel={() => showDeleteBoss = false}
/>
