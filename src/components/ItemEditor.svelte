<script lang="ts">
  import { RefreshCw, Save, Search, Copy, Trash2, Plus, AlertCircle, X, Table, LayoutGrid, ChevronRight, ChevronDown, FolderOpen, Zap, Gem } from "@lucide/svelte";
  import { loadItemConfigs, saveJsonFile, api } from "../lib/fileService";
  import { createItemTemplate } from "../lib/templates";
  import { ATTRIBUTE_NAMES, PERCENT_ATTRIBUTES, attrToDisplay, attrFromDisplay, attrSuffix, EFFECT_TYPES, EFFECT_TYPE_CODES, EFFECT_TRIGGERS, EFFECT_TRIGGER_CODES, type ActionItem, type ItemConfigFile, type ItemEffect } from "../lib/types";
  import { t, type Lang } from "../lib/i18n";
  import { onEditorSave } from "../lib/useSaveShortcut";
  import { recordChange, seedSnapshot, markSaved, snapshotFor, onEditorHistory } from "../lib/dirtyStore";
  import ItemPreview from "./ItemPreview.svelte";
  import LangKeySelect from "./LangKeySelect.svelte";
  import BoolToggle from "./BoolToggle.svelte";
  import InfoTooltip from "./InfoTooltip.svelte";

  interface Props {
    modPath: string;
    lang: Lang;
    initialFilter?: string;
  }

  let { modPath, lang, initialFilter = "" }: Props = $props();

  let items = $state<{ path: string; item: ActionItem }[]>([]);
  let loading = $state(false);
  let error = $state("");
  let filter = $state("");
  let localizationData = $state<Record<string, Record<string, string>>>({});

  // Apply initial filter from command palette navigation
  $effect(() => { if (initialFilter) filter = initialFilter; });
  let selectedItem = $state<number>(-1);
  let unsavedChanges = $state<Set<string>>(new Set());
  let saveStatus = $state("");
  let newAttrName = $state("");
  let viewMode = $state<"cards" | "table" | "quality">(localStorage.getItem("alegacy-item-view") as any || "cards");
  let editingCell = $state<{ row: number; col: string } | null>(null);
  let editingValue = $state("");
  let collapsedFolders = $state<Set<string>>(new Set());
  let showCreateItem = $state(false);
  let newItemId = $state("");
  let newItemCode = $state("");
  let newItemName = $state("");
  let createItemError = $state("");
  let showEffectPicker = $state(false);
  let newEffectArgKey = $state<Record<number, { key: string; value: string }>>({});

  // All known attribute keys for dropdown
  let allKnownAttrs = $derived.by(() => Object.keys(ATTRIBUTE_NAMES));
  let availableAttrs = $derived.by(() => {
    if (!currentItem) return allKnownAttrs;
    const existing = new Set(Object.keys(currentItem.item.attributes));
    return allKnownAttrs.filter((a) => !existing.has(a));
  });

  // Group items by folder
  function getFolderName(path: string): string {
    const parts = path.replace(/\\/g, "/").split("/");
    const configIdx = parts.indexOf("itemconfig");
    if (configIdx >= 0 && configIdx < parts.length - 1) {
      return parts.slice(configIdx + 1, -1).join("/") || "root";
    }
    return "root";
  }

  let folders = $derived.by(() => {
    const map = new Map<string, number[]>();
    for (let i = 0; i < items.length; i++) {
      const folder = getFolderName(items[i].path);
      if (!map.has(folder)) map.set(folder, []);
      map.get(folder)!.push(i);
    }
    return map;
  });

  function toggleFolder(folder: string) {
    if (collapsedFolders.has(folder)) collapsedFolders.delete(folder);
    else collapsedFolders.add(folder);
    collapsedFolders = new Set(collapsedFolders);
  }

  let filteredItems = $derived.by(() => {
    if (!filter) return items;
    const f = filter.toLowerCase();
    return items.filter(({ item }) =>
      item.id.toLowerCase().includes(f) ||
      (item.name && item.name.toLowerCase().includes(f)) ||
      item.itemCode.toLowerCase().includes(f)
    );
  });

  let currentItem = $derived.by(() => {
    if (selectedItem >= 0 && selectedItem < items.length) return items[selectedItem];
    return null;
  });

  async function loadItems() {
    if (!modPath) { error = t("items.notFound", lang); return; }
    loading = true;
    error = "";
    try {
      const [configs, loc] = await Promise.all([
        loadItemConfigs(modPath),
        api.loadLocalization(modPath).catch(() => []),
      ]);
      const newItems: { path: string; item: ActionItem }[] = [];
      for (const { path, data } of configs) {
        if (!data.actionItems) continue;
        for (const item of data.actionItems) {
          if (!item.attributes) item.attributes = {};
          if (!item.showAttributes) item.showAttributes = [];
          if (!item.hideVanillaTooltips) item.hideVanillaTooltips = [];
          newItems.push({ path, item });
        }
      }
      items = newItems;
      // Seed one baseline per FILE (several action items can share a file)
      const byPathSeed = new Map<string, ActionItem[]>();
      for (const { path, item } of items) { (byPathSeed.get(path) ?? byPathSeed.set(path, []).get(path)!).push(item); }
      for (const [p, list] of byPathSeed) seedSnapshot(p, { actionItems: list });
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
      if (newItems.length > 0 && selectedItem < 0) selectedItem = 0;
      if (newItems.length === 0) error = t("items.notFound", lang);
    } catch (e: any) {
      error = `${e?.message || e}`;
    }
    loading = false;
    // Restore last selected item
    const savedId = localStorage.getItem("alegacy-item-selected");
    if (savedId) {
      const idx = items.findIndex(i => i.item.id === savedId);
      if (idx >= 0) selectedItem = idx;
    }
  }

  // Persist selected item
  $effect(() => {
    if (selectedItem >= 0 && items[selectedItem]) {
      localStorage.setItem("alegacy-item-selected", items[selectedItem].item.id);
    }
  });

  function fileDataFor(path: string) {
    return { actionItems: items.filter(i => i.path === path).map(i => i.item) };
  }

  function markChanged() {
    if (!currentItem) return;
    unsavedChanges.add(currentItem.path);
    unsavedChanges = new Set(unsavedChanges);
    recordChange(currentItem.path, "item", currentItem.item.id, fileDataFor(currentItem.path));
    items = [...items];
  }

  function updateAttr(attr: string, value: string) {
    if (!currentItem) return;
    const num = parseFloat(value);
    if (!isNaN(num)) {
      currentItem.item.attributes[attr] = attrFromDisplay(attr, num);
      markChanged();
    }
  }

  function removeAttr(attr: string) {
    if (!currentItem) return;
    delete currentItem.item.attributes[attr];
    currentItem.item.showAttributes = currentItem.item.showAttributes.filter((a) => a !== attr);
    markChanged();
  }

  function toggleShowAttribute(attr: string) {
    if (!currentItem) return;
    const idx = currentItem.item.showAttributes.indexOf(attr);
    if (idx >= 0) {
      currentItem.item.showAttributes.splice(idx, 1);
    } else {
      currentItem.item.showAttributes.push(attr);
    }
    markChanged();
  }

  function toggleHideVanilla(vtip: string) {
    if (!currentItem) return;
    if (!currentItem.item.hideVanillaTooltips) currentItem.item.hideVanillaTooltips = [];
    const idx = currentItem.item.hideVanillaTooltips.indexOf(vtip);
    if (idx >= 0) {
      currentItem.item.hideVanillaTooltips.splice(idx, 1);
    } else {
      currentItem.item.hideVanillaTooltips.push(vtip);
    }
    markChanged();
  }

  function addAttr() {
    if (!currentItem || !newAttrName.trim()) return;
    const name = newAttrName.trim();
    currentItem.item.attributes[name] = 0;
    if (!currentItem.item.showAttributes.includes(name)) {
      currentItem.item.showAttributes.push(name);
    }
    newAttrName = "";
    markChanged();
  }

  function addAttrFromDropdown(attrKey: string) {
    if (!currentItem || !attrKey) return;
    currentItem.item.attributes[attrKey] = 0;
    if (!currentItem.item.showAttributes.includes(attrKey)) {
      currentItem.item.showAttributes.push(attrKey);
    }
    markChanged();
  }

  // ── Effects ──────────────────────────────────────────────────────────
  function addEffect(effectId: string) {
    if (!currentItem) return;
    if (!currentItem.item.effects) currentItem.item.effects = [];
    const schema = EFFECT_TYPES[effectId];
    const newEffect: ItemEffect = {
      trigger: "onUse",
      id: effectId,
      args: {},
    };
    if (schema) {
      for (const arg of schema.args) {
        newEffect.args![arg.key] = arg.default ?? (arg.type === "number" ? 0 : arg.type === "boolean" ? false : "");
      }
    }
    currentItem.item.effects.push(newEffect);
    showEffectPicker = false;
    markChanged();
  }

  function removeEffect(idx: number) {
    if (!currentItem?.item.effects) return;
    currentItem.item.effects.splice(idx, 1);
    markChanged();
  }

  function updateEffectField(idx: number, field: "trigger" | "id", value: string) {
    if (!currentItem?.item.effects) return;
    currentItem.item.effects[idx][field] = value;
    if (field === "id") {
      // Reset args to schema defaults when effect type changes
      const schema = EFFECT_TYPES[value];
      if (schema) {
        const newArgs: Record<string, any> = {};
        for (const arg of schema.args) {
          newArgs[arg.key] = arg.default ?? (arg.type === "number" ? 0 : arg.type === "boolean" ? false : "");
        }
        currentItem.item.effects[idx].args = newArgs;
      }
    }
    markChanged();
  }

  function updateEffectArg(idx: number, argKey: string, value: string) {
    if (!currentItem?.item.effects) return;
    const effect = currentItem.item.effects[idx];
    if (!effect.args) effect.args = {};
    const schema = EFFECT_TYPES[effect.id];
    const argSchema = schema?.args.find(a => a.key === argKey);
    if (argSchema?.type === "number") {
      const num = parseFloat(value);
      effect.args[argKey] = isNaN(num) ? 0 : num;
    } else if (argSchema?.type === "boolean") {
      effect.args[argKey] = value === "true";
    } else {
      effect.args[argKey] = value;
    }
    markChanged();
  }

  function addEffectArg(idx: number, key: string, value: string) {
    if (!currentItem?.item.effects || !key.trim()) return;
    const effect = currentItem.item.effects[idx];
    if (!effect.args) effect.args = {};
    const numVal = parseFloat(value);
    if (!isNaN(numVal) && value.trim() !== "" && /^-?\d+\.?\d*$/.test(value.trim())) {
      effect.args[key.trim()] = numVal;
    } else if (value === "true" || value === "false") {
      effect.args[key.trim()] = value === "true";
    } else {
      effect.args[key.trim()] = value;
    }
    markChanged();
  }

  function removeEffectArg(idx: number, argKey: string) {
    if (!currentItem?.item.effects) return;
    const effect = currentItem.item.effects[idx];
    if (!effect.args) return;
    delete effect.args[argKey];
    markChanged();
  }

  function toggleBlockField(field: "blockMove" | "blockEquip" | "blockDrop" | "blockDeath" | "blockGroundStorage") {
    if (!currentItem) return;
    currentItem.item[field] = !currentItem.item[field];
    markChanged();
  }

  function createNewItem() {
    if (items.length === 0) return;
    // Use the first item's path as default file
    const targetPath = currentItem?.path || items[0].path;
    const newItem: ActionItem = {
      id: "new-item-" + Date.now().toString(36),
      itemCode: "new-item",
      name: "",
      description: "",
      actions: [],
      attributes: {},
      showAttributes: [],
    };
    items = [...items, { path: targetPath, item: newItem }];
    unsavedChanges.add(targetPath);
    unsavedChanges = new Set(unsavedChanges);
    selectedItem = items.length - 1;
  }

  async function createItem() {
    createItemError = "";
    const id = newItemId.trim();
    const code = newItemCode.trim();
    if (!id || id.length > 64) { createItemError = "ID required (max 64 chars)"; return; }
    if (!code || code.length > 64) { createItemError = "Item code required (max 64 chars)"; return; }
    if (items.some(i => i.item.id === id)) { createItemError = "Item with this ID already exists"; return; }

    // Find target file - use first existing item's path, or construct one
    let targetPath: string;
    if (items.length > 0) {
      targetPath = items[0].path;
    } else {
      targetPath = await api.getDefaultItemConfigPath(modPath);
    }

    const template = createItemTemplate(id, code, newItemName.trim(), "");

    try {
      // Load existing file or create new
      const existingItems = items.filter(i => i.path === targetPath).map(i => i.item);
      const fileData = { actionItems: [...existingItems, template] };
      await api.saveJsonFile(targetPath, fileData, true);

      // Reload
      await loadItems();
      const idx = items.findIndex(i => i.item.id === id);
      if (idx >= 0) selectedItem = idx;

      showCreateItem = false;
      newItemId = "";
      newItemCode = "";
      newItemName = "";
    } catch (e: any) {
      createItemError = e?.message || String(e);
    }
  }

  function updateField(field: "id" | "itemCode" | "name" | "description", value: string) {
    if (!currentItem) return;
    (currentItem.item as any)[field] = value;
    markChanged();
  }

  function duplicateItem() {
    if (!currentItem) return;
    const newId = prompt("ID нового предмета:", currentItem.item.id + "-copy");
    if (!newId) return;
    const newItem: ActionItem = JSON.parse(JSON.stringify(currentItem.item));
    newItem.id = newId;
    newItem.itemCode = newId;
    items = [...items, { path: currentItem.path, item: newItem }];
    unsavedChanges.add(currentItem.path);
    unsavedChanges = new Set(unsavedChanges);
    selectedItem = items.length - 1;
  }

  function deleteItem() {
    if (!currentItem) return;
    if (!confirm(`${t("items.delete", lang)} "${currentItem.item.id}"?`)) return;
    unsavedChanges.add(currentItem.path);
    items = items.filter((_, i) => i !== selectedItem);
    unsavedChanges = new Set(unsavedChanges);
    if (selectedItem >= items.length) selectedItem = items.length - 1;
  }

  async function saveAll() {
    saveStatus = "...";
    try {
      const byPath = new Map<string, ActionItem[]>();
      for (const { path, item } of items) {
        if (!byPath.has(path)) byPath.set(path, []);
        byPath.get(path)!.push(item);
      }
      for (const path of unsavedChanges) {
        if (path === qualityPath && qualityConfig) { await saveJsonFile(qualityPath, qualityConfig); markSaved(qualityPath, qualityConfig); continue; }
        const fileItems = byPath.get(path);
        if (fileItems) { await saveJsonFile(path, { actionItems: fileItems } as ItemConfigFile); markSaved(path, { actionItems: fileItems }); }
      }
      unsavedChanges = new Set();
      saveStatus = t("items.saved", lang);
      setTimeout(() => (saveStatus = ""), 3000);
    } catch (e: any) {
      saveStatus = `Error: ${e?.message || e}`;
    }
  }

  function stripHtml(s: string): string {
    return s.replace(/<[^>]*>/g, "");
  }

  function extractColor(s: string): string | null {
    const match = s.match(/<font\s+color="([^"]+)">/i);
    return match ? match[1] : null;
  }

  function wrapWithColor(text: string, color: string): string {
    const clean = text.replace(/<\/?font[^>]*>/gi, "");
    return `<font color="${color}">${clean}</font>`;
  }

  function setFieldColor(field: "name" | "description", color: string) {
    if (!currentItem) return;
    const current = currentItem.item[field] || "";
    (currentItem.item as any)[field] = wrapWithColor(current, color);
    markChanged();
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

  function getDisplayName(item: ActionItem): string {
    const name = item.name || "";
    if (isLangKey(name)) {
      const translated = getLocalizedText(name);
      if (translated) return stripHtml(translated);
      return name;
    }
    return stripHtml(name);
  }

  function getDisplayColor(item: ActionItem): string | null {
    const name = item.name || "";
    if (isLangKey(name)) {
      const translated = getLocalizedText(name);
      if (translated) return extractColor(translated);
      return null;
    }
    return extractColor(name);
  }

  function getAttrName(attr: string): string {
    const entry = ATTRIBUTE_NAMES[attr];
    if (!entry) return attr;
    return entry[lang] || entry["en"] || attr;
  }

  // Table mode helpers
  let allAttrKeys = $derived.by(() => {
    const keys = new Set<string>();
    for (const { item } of items) {
      for (const k of Object.keys(item.attributes)) keys.add(k);
    }
    return Array.from(keys).sort();
  });

  function setViewMode(mode: "cards" | "table" | "quality") {
    viewMode = mode;
    localStorage.setItem("alegacy-item-view", mode);
  }

  function startEdit(row: number, col: string, value: string) {
    editingCell = { row, col };
    editingValue = value;
  }

  function commitEdit() {
    if (!editingCell) return;
    const entry = filteredItems[editingCell.row];
    if (!entry) { editingCell = null; return; }
    const col = editingCell.col;
    if (col === "id" || col === "itemCode" || col === "name" || col === "description") {
      (entry.item as any)[col] = editingValue;
    } else {
      // attribute — convert from display (percentage) to raw
      const num = parseFloat(editingValue);
      if (!isNaN(num)) {
        entry.item.attributes[col] = attrFromDisplay(col, num);
      }
    }
    unsavedChanges.add(entry.path);
    unsavedChanges = new Set(unsavedChanges);
    recordChange(entry.path, "item", entry.item.id, fileDataFor(entry.path));
    items = [...items];
    editingCell = null;
  }

  function cancelEdit() {
    editingCell = null;
  }

  // ─── Quality config ──────────────────────────────────────────────────────
  interface QualityTier {
    id: string; name: string; color: string; chance: number;
    minBonusPercent: number; maxBonusPercent: number;
    bonusMode: string; perAttribute: boolean; exclusive: boolean;
    applicableItems: string[];
  }
  interface QualityConfig { qualities: QualityTier[]; }
  let qualityConfig = $state<QualityConfig | null>(null);
  let qualityPath = $state("");
  let selectedQuality = $state<number>(-1);
  let currentQuality = $derived.by(() => qualityConfig && selectedQuality >= 0 && selectedQuality < qualityConfig.qualities.length ? qualityConfig.qualities[selectedQuality] : null);

  async function loadQuality() {
    if (!modPath) return;
    try {
      const result = await api.loadQuality(modPath);
      if (result) {
        qualityPath = result[0];
        qualityConfig = result[1] as QualityConfig;
        seedSnapshot(qualityPath, qualityConfig);
        if (qualityConfig.qualities.length > 0) selectedQuality = 0;
      }
    } catch { /* quality config not found */ }
  }

  function markQualityChanged() {
    if (qualityPath) {
      unsavedChanges.add(qualityPath);
      recordChange(qualityPath, "quality", "quality", qualityConfig);
      unsavedChanges = new Set(unsavedChanges);
    }
    qualityConfig = { ...qualityConfig! };
  }

  function updateQualityField(field: string, value: string) {
    if (!currentQuality) return;
    if (["chance","minBonusPercent","maxBonusPercent"].includes(field)) {
      const n = parseFloat(value); if (!isNaN(n)) (currentQuality as any)[field] = n;
    } else if (["perAttribute","exclusive"].includes(field)) {
      (currentQuality as any)[field] = value === "true";
    } else { (currentQuality as any)[field] = value; }
    markQualityChanged();
  }

  function addQualityTier() {
    if (!qualityConfig) return;
    qualityConfig.qualities.push({ id: "new-tier", name: "NEW", color: "#FFFFFF", chance: 0.1, minBonusPercent: 0, maxBonusPercent: 10, bonusMode: "all", perAttribute: true, exclusive: false, applicableItems: [] });
    selectedQuality = qualityConfig.qualities.length - 1; markQualityChanged();
  }

  function removeQualityTier(idx: number) {
    if (!qualityConfig) return;
    qualityConfig.qualities.splice(idx, 1);
    if (selectedQuality >= qualityConfig.qualities.length) selectedQuality = qualityConfig.qualities.length - 1;
    markQualityChanged();
  }

  function addQualityItem() {
    if (!currentQuality) return;
    currentQuality.applicableItems.push("modid:item-id");
    markQualityChanged();
  }

  function removeQualityItem(idx: number) {
    if (!currentQuality) return;
    currentQuality.applicableItems.splice(idx, 1);
    markQualityChanged();
  }

  function updateQualityItem(idx: number, value: string) {
    if (!currentQuality) return;
    currentQuality.applicableItems[idx] = value;
    markQualityChanged();
  }

  $effect(() => { if (modPath) loadItems(); });
  $effect(() => { if (modPath) loadQuality(); });
  $effect(() => onEditorSave(saveAll));
  $effect(() => onEditorHistory((entry, dir) => {
    const data = snapshotFor(entry, dir, entry.filePath);
    if (data == null) return;
    if (entry.filePath === qualityPath) {
      qualityConfig = data as any;
      unsavedChanges.add(entry.filePath); unsavedChanges = new Set(unsavedChanges);
      return;
    }
    const list = (data as any)?.actionItems as ActionItem[] | undefined;
    if (!list) return;
    items = items.filter(i => i.path !== entry.filePath)
      .concat(list.map(item => ({ path: entry.filePath, item })));
    unsavedChanges.add(entry.filePath); unsavedChanges = new Set(unsavedChanges);
    items = [...items];
  }));
</script>

<div class="h-full flex flex-col">
  <!-- Toolbar -->
  <div class="flex items-center gap-3 px-6 py-3 border-b border-zinc-800 bg-zinc-950">
    <h2 class="text-sm font-semibold text-zinc-100">{t("items.title", lang)}</h2>
    <span class="text-xs text-zinc-500">{items.length} {t("items.total", lang)}</span>

    <!-- View mode toggle -->
    <div class="flex items-center gap-0.5 bg-zinc-900 border border-zinc-800 rounded-md p-0.5 ml-3">
      <button
        onclick={() => setViewMode("cards")}
        class="flex items-center gap-1.5 px-2.5 py-1 rounded text-xs font-medium transition-colors {viewMode === 'cards' ? 'bg-zinc-700 text-zinc-100' : 'text-zinc-500 hover:text-zinc-300'}"
      >
        <LayoutGrid size={12} />
        {t("items.editMode", lang)}
      </button>
      <button
        onclick={() => setViewMode("table")}
        class="flex items-center gap-1.5 px-2.5 py-1 rounded text-xs font-medium transition-colors {viewMode === 'table' ? 'bg-zinc-700 text-zinc-100' : 'text-zinc-500 hover:text-zinc-300'}"
      >
        <Table size={12} />
        {t("items.tableMode", lang)}
      </button>
      <button
        onclick={() => setViewMode("quality")}
        class="flex items-center gap-1.5 px-2.5 py-1 rounded text-xs font-medium transition-colors {viewMode === 'quality' ? 'bg-zinc-700 text-zinc-100' : 'text-zinc-500 hover:text-zinc-300'}"
      >
        <Gem size={12} />
        {t("item.quality", lang)}
      </button>
    </div>

    <div class="ml-auto flex items-center gap-2">
      <button data-tour="item-create" onclick={() => (showCreateItem = !showCreateItem)} class="flex items-center gap-1.5 bg-emerald-500/10 hover:bg-emerald-500/20 border border-emerald-500/30 text-emerald-400 px-3 py-1.5 rounded-md text-xs font-medium transition-colors">
        <Plus size={13} />
        {t("items.newItem", lang)}
      </button>
      <button onclick={loadItems} disabled={loading} class="flex items-center gap-1.5 bg-zinc-900 hover:bg-zinc-800 border border-zinc-800 text-zinc-300 px-3 py-1.5 rounded-md text-xs font-medium transition-colors disabled:opacity-50">
        <RefreshCw size={13} class={loading ? "animate-spin" : ""} />
        {t("items.refresh", lang)}
      </button>
      {#if unsavedChanges.size > 0}
        <button data-tour="item-save" onclick={saveAll} class="flex items-center gap-1.5 bg-amber-500/10 hover:bg-amber-500/20 border border-amber-500/30 text-amber-400 px-3 py-1.5 rounded-md text-xs font-medium transition-colors">
          <Save size={13} />
          {t("items.save", lang)} ({unsavedChanges.size})
        </button>
      {/if}
    </div>
  </div>

  {#if showCreateItem}
    <div class="px-6 py-3 border-b border-zinc-800 bg-zinc-900/50">
      <div class="flex items-end gap-3 flex-wrap">
        <div class="flex flex-col gap-1">
          <span class="text-xs text-zinc-500">{t("form.itemId", lang)} *</span>
          <input data-tour="item-id-input" type="text" bind:value={newItemId} placeholder="unique-item-id" maxlength={64} class="px-2.5 py-1.5 text-xs bg-zinc-900 border border-zinc-700 rounded-md text-zinc-200 w-48 focus:border-violet-500 focus:outline-none" />
        </div>
        <div class="flex flex-col gap-1">
          <span class="text-xs text-zinc-500">{t("form.itemCode", lang)} *</span>
          <input data-tour="item-code-input" type="text" bind:value={newItemCode} placeholder="game:itemcode" maxlength={64} class="px-2.5 py-1.5 text-xs bg-zinc-900 border border-zinc-700 rounded-md text-zinc-200 w-48 focus:border-violet-500 focus:outline-none" />
        </div>
        <div class="flex flex-col gap-1">
          <span class="text-xs text-zinc-500">{t("form.itemName", lang)}</span>
          <input type="text" bind:value={newItemName} placeholder="Display Name" class="px-2.5 py-1.5 text-xs bg-zinc-900 border border-zinc-700 rounded-md text-zinc-200 w-48 focus:border-violet-500 focus:outline-none" />
        </div>
        <button data-tour="item-create-confirm" onclick={createItem} class="flex items-center gap-1.5 bg-violet-500/10 hover:bg-violet-500/20 border border-violet-500/30 text-violet-400 px-3 py-1.5 rounded-md text-xs font-medium transition-colors">
          <Plus size={13} />
          {t("common.create", lang)}
        </button>
        <button onclick={() => { showCreateItem = false; createItemError = ""; }} class="flex items-center gap-1.5 bg-zinc-800 hover:bg-zinc-700 border border-zinc-700 text-zinc-400 px-3 py-1.5 rounded-md text-xs font-medium transition-colors">
          <X size={13} />
          {t("common.cancel", lang)}
        </button>
      </div>
      {#if createItemError}
        <div class="mt-2 flex items-center gap-1.5 text-xs text-red-400">
          <AlertCircle size={12} />
          {createItemError}
        </div>
      {/if}
    </div>
  {/if}

  {#if saveStatus}
    <div class="px-6 py-1.5 text-xs text-emerald-400 bg-emerald-500/5 border-b border-emerald-500/20">{saveStatus}</div>
  {/if}
  {#if error}
    <div class="mx-6 mt-3 flex items-start gap-2 bg-red-500/10 border border-red-500/30 rounded-md p-3 text-sm text-red-400">
      <AlertCircle size={16} class="shrink-0 mt-0.5" /><span>{error}</span>
    </div>
  {/if}

  {#if loading}
    <div class="flex-1 flex items-center justify-center text-zinc-500 text-sm">
      <RefreshCw size={16} class="animate-spin mr-2" /> {t("items.loading", lang)}
    </div>
  {:else if items.length > 0}
    {#if viewMode === "table"}
      <!-- TABLE MODE -->
      <div class="flex-1 flex flex-col overflow-hidden">
        <div class="p-3 border-b border-zinc-800">
          <div class="relative w-72">
            <Search size={13} class="absolute left-2.5 top-1/2 -translate-y-1/2 text-zinc-500" />
            <input type="text" placeholder={t("items.search", lang)} bind:value={filter} class="pl-8 pr-3 py-1.5 w-full text-xs" />
          </div>
        </div>
        <div class="flex-1 overflow-auto">
          <table class="w-full text-xs border-collapse">
            <thead class="sticky top-0 z-10 bg-zinc-950">
              <tr class="border-b border-zinc-800">
                <th class="text-left px-3 py-2 text-zinc-500 font-medium whitespace-nowrap">ID</th>
                <th class="text-left px-3 py-2 text-zinc-500 font-medium whitespace-nowrap">Item Code</th>
                <th class="text-left px-3 py-2 text-zinc-500 font-medium whitespace-nowrap">{t("items.name", lang)}</th>
                {#each allAttrKeys as attr}
                  <th class="text-right px-3 py-2 text-zinc-500 font-medium whitespace-nowrap" title={attr}>{getAttrName(attr)}</th>
                {/each}
              </tr>
            </thead>
            <tbody>
              {#each filteredItems as entry, rowIdx}
                <tr class="border-b border-zinc-800/50 hover:bg-zinc-900/50 transition-colors {unsavedChanges.has(entry.path) ? 'bg-emerald-500/5' : ''}">
                  <!-- ID -->
                  <td class="px-3 py-1.5 font-mono text-zinc-300 whitespace-nowrap"
                    ondblclick={() => startEdit(rowIdx, "id", entry.item.id)}
                  >
                    {#if editingCell?.row === rowIdx && editingCell?.col === "id"}
                      <input type="text" bind:value={editingValue} onblur={commitEdit} onkeydown={(e) => { if (e.key === "Enter") commitEdit(); if (e.key === "Escape") cancelEdit(); }} class="w-full text-xs font-mono" />
                    {:else}
                      {entry.item.id}
                    {/if}
                  </td>
                  <!-- Item Code -->
                  <td class="px-3 py-1.5 font-mono text-zinc-400 whitespace-nowrap"
                    ondblclick={() => startEdit(rowIdx, "itemCode", entry.item.itemCode)}
                  >
                    {#if editingCell?.row === rowIdx && editingCell?.col === "itemCode"}
                      <input type="text" bind:value={editingValue} onblur={commitEdit} onkeydown={(e) => { if (e.key === "Enter") commitEdit(); if (e.key === "Escape") cancelEdit(); }} class="w-full text-xs font-mono" />
                    {:else}
                      {entry.item.itemCode}
                    {/if}
                  </td>
                  <!-- Name -->
                  <td class="px-3 py-1.5 text-zinc-300 max-w-[200px] truncate"
                    ondblclick={() => startEdit(rowIdx, "name", entry.item.name || "")}
                  >
                    {#if editingCell?.row === rowIdx && editingCell?.col === "name"}
                      <input type="text" bind:value={editingValue} onblur={commitEdit} onkeydown={(e) => { if (e.key === "Enter") commitEdit(); if (e.key === "Escape") cancelEdit(); }} class="w-full text-xs" />
                    {:else}
                      {getDisplayName(entry.item)}
                    {/if}
                  </td>
                  <!-- Attributes -->
                  {#each allAttrKeys as attr}
                    {@const val = entry.item.attributes[attr]}
                    {@const dv = val !== undefined ? attrToDisplay(attr, val) : undefined}
                    <td
                      class="px-3 py-1.5 text-right font-mono whitespace-nowrap cursor-pointer {val !== undefined && val > 0 ? 'text-emerald-400' : val !== undefined && val < 0 ? 'text-red-400' : 'text-zinc-600'}"
                      ondblclick={() => startEdit(rowIdx, attr, dv !== undefined ? String(Math.round(dv * 100) / 100) : "0")}
                    >
                      {#if editingCell?.row === rowIdx && editingCell?.col === attr}
                        <input type="number" step={PERCENT_ATTRIBUTES.has(attr) ? "1" : "0.01"} bind:value={editingValue} onblur={commitEdit} onkeydown={(e) => { if (e.key === "Enter") commitEdit(); if (e.key === "Escape") cancelEdit(); }} class="w-20 text-xs text-right font-mono" />
                      {:else}
                        {dv !== undefined ? (Math.round(dv * 100) / 100) + attrSuffix(attr) : "—"}
                      {/if}
                    </td>
                  {/each}
                </tr>
              {/each}
            </tbody>
          </table>
        </div>
        <div class="px-6 py-2 border-t border-zinc-800 text-[10px] text-zinc-500">
          {filteredItems.length} / {items.length} · {t("items.dblclick", lang)}
        </div>
      </div>
    {:else if viewMode === "quality"}
      <!-- QUALITY MODE -->
      {#if qualityConfig}
        <div class="flex-1 flex overflow-hidden">
          <div class="w-56 border-r border-zinc-800 bg-zinc-950 flex flex-col overflow-y-auto p-2 space-y-0.5">
            {#each qualityConfig.qualities as tier, idx}
              <button onclick={() => selectedQuality = idx} class="w-full flex items-center gap-2 px-3 py-2 rounded-md text-xs transition-colors {selectedQuality === idx ? 'bg-amber-500/10 text-amber-400 border border-amber-500/30' : 'text-zinc-400 hover:bg-zinc-900 hover:text-zinc-200 border border-transparent'}">
                <div class="w-3 h-3 rounded-full shrink-0" style="background-color: {tier.color}"></div>
                <span class="truncate font-medium">{tier.name}</span>
                <span class="text-[10px] text-zinc-600 ml-auto">{(tier.chance * 100).toFixed(0)}%</span>
              </button>
            {/each}
            <button onclick={addQualityTier} class="flex items-center gap-1.5 bg-emerald-500/10 hover:bg-emerald-500/20 border border-emerald-500/30 text-emerald-400 px-3 py-2 rounded-md text-xs font-medium transition-colors mt-2"><Plus size={13} />{t("common.add", lang)}</button>
          </div>

          <div class="flex-1 overflow-y-auto p-6">
            {#if currentQuality}
              <div class="max-w-3xl space-y-5">
                <div class="flex items-center justify-between">
                  <div class="flex items-center gap-3">
                    <div class="w-6 h-6 rounded-md border border-zinc-700" style="background-color: {currentQuality.color}"></div>
                    <h3 class="text-lg font-bold" style="color: {currentQuality.color}">{currentQuality.name}</h3>
                  </div>
                  <button onclick={() => removeQualityTier(selectedQuality)} class="flex items-center gap-1.5 text-red-400 hover:bg-red-500/10 px-2 py-1 rounded text-xs"><Trash2 size={13} />{t("common.delete", lang)}</button>
                </div>

                <div class="grid grid-cols-2 gap-4">
                  <div><span class="text-[10px] text-zinc-500 uppercase">ID</span><input type="text" value={currentQuality.id} onchange={(e) => updateQualityField("id", (e.target as HTMLInputElement).value)} class="w-full text-sm font-mono mt-0.5" /></div>
                  <div><span class="text-[10px] text-zinc-500 uppercase">Name</span><input type="text" value={currentQuality.name} onchange={(e) => updateQualityField("name", (e.target as HTMLInputElement).value)} class="w-full text-sm mt-0.5" /></div>
                  <div><span class="text-[10px] text-zinc-500 uppercase">Color</span><div class="flex gap-2 mt-0.5"><input type="color" value={currentQuality.color} oninput={(e) => updateQualityField("color", (e.target as HTMLInputElement).value)} class="w-10 h-8 rounded border border-zinc-700 cursor-pointer bg-transparent p-0.5" /><input type="text" value={currentQuality.color} onchange={(e) => updateQualityField("color", (e.target as HTMLInputElement).value)} class="flex-1 text-sm font-mono" /></div></div>
                  <div><span class="text-[10px] text-zinc-500 uppercase flex items-center gap-1">Chance <InfoTooltip text={t("item.dropChanceForThisQuality", lang)} size={10} /></span><input type="number" step="0.01" value={currentQuality.chance} onchange={(e) => updateQualityField("chance", (e.target as HTMLInputElement).value)} class="w-full text-sm mt-0.5" /></div>
                  <div><span class="text-[10px] text-zinc-500 uppercase">Min Bonus %</span><input type="number" value={currentQuality.minBonusPercent} onchange={(e) => updateQualityField("minBonusPercent", (e.target as HTMLInputElement).value)} class="w-full text-sm mt-0.5" /></div>
                  <div><span class="text-[10px] text-zinc-500 uppercase">Max Bonus %</span><input type="number" value={currentQuality.maxBonusPercent} onchange={(e) => updateQualityField("maxBonusPercent", (e.target as HTMLInputElement).value)} class="w-full text-sm mt-0.5" /></div>
                  <div><span class="text-[10px] text-zinc-500 uppercase flex items-center gap-1">Bonus Mode <InfoTooltip text={t("item.whichAttributesToAffectAll", lang)} size={10} /></span><select value={currentQuality.bonusMode} onchange={(e) => updateQualityField("bonusMode", (e.target as HTMLSelectElement).value)} class="w-full text-sm mt-0.5 bg-zinc-900 border border-zinc-800 rounded px-2 py-1 text-zinc-300"><option value="all">all</option><option value="buffs">buffs</option><option value="debuffs">debuffs</option></select></div>
                  <div><span class="text-[10px] text-zinc-500 uppercase flex items-center gap-1">Per Attribute <InfoTooltip text={t("item.ifTrueEachAttributeGets", lang)} size={10} /></span><select value={currentQuality.perAttribute ? "true" : "false"} onchange={(e) => updateQualityField("perAttribute", (e.target as HTMLSelectElement).value)} class="w-full text-sm mt-0.5 bg-zinc-900 border border-zinc-800 rounded px-2 py-1 text-zinc-300"><option value="true">true</option><option value="false">false</option></select></div>
                  <div><span class="text-[10px] text-zinc-500 uppercase flex items-center gap-1">Exclusive <InfoTooltip text={t("item.ifTrueOnlyOneQuality", lang)} size={10} /></span><select value={currentQuality.exclusive ? "true" : "false"} onchange={(e) => updateQualityField("exclusive", (e.target as HTMLSelectElement).value)} class="w-full text-sm mt-0.5 bg-zinc-900 border border-zinc-800 rounded px-2 py-1 text-zinc-300"><option value="true">true</option><option value="false">false</option></select></div>
                </div>

                <div class="border border-zinc-800 rounded-lg p-4">
                  <div class="flex items-center justify-between mb-3">
                    <h4 class="text-sm font-semibold text-zinc-100 flex items-center gap-1.5">Applicable Items <InfoTooltip text={t("item.listOfItemIdsAction", lang)} size={12} /> <span class="text-zinc-500 font-normal">({currentQuality.applicableItems.length})</span></h4>
                    <button onclick={addQualityItem} class="flex items-center gap-1 bg-zinc-800 hover:bg-zinc-700 text-zinc-300 px-2 py-1 rounded text-xs"><Plus size={11} /></button>
                  </div>
                  <div class="space-y-1.5 max-h-60 overflow-y-auto">
                    {#each currentQuality.applicableItems as item, idx}
                      <div class="flex items-center gap-2">
                        <input type="text" value={item} onchange={(e) => updateQualityItem(idx, (e.target as HTMLInputElement).value)} class="flex-1 text-xs font-mono" />
                        <button onclick={() => removeQualityItem(idx)} class="p-1 text-zinc-500 hover:text-red-400 rounded"><X size={12} /></button>
                      </div>
                    {/each}
                  </div>
                </div>
              </div>
            {:else}
              <div class="h-full flex items-center justify-center text-zinc-500 text-sm">{t("item.selectAQualityTier", lang)}</div>
            {/if}
          </div>
        </div>
      {:else}
        <div class="flex-1 flex items-center justify-center text-zinc-500 text-sm">{t("item.qualityconfigJsonNotFound", lang)}</div>
      {/if}
    {:else}
      <!-- CARDS MODE -->
    <div class="flex-1 flex overflow-hidden">
      <!-- Item list (left panel) -->
      <div class="w-72 border-r border-zinc-800 bg-zinc-950 flex flex-col">
        <div class="p-3 border-b border-zinc-800">
          <div class="relative">
            <Search size={13} class="absolute left-2.5 top-1/2 -translate-y-1/2 text-zinc-500" />
            <input type="text" placeholder={t("items.search", lang)} bind:value={filter} class="pl-8 pr-3 py-1.5 w-full text-xs" />
          </div>
        </div>
        <div class="flex-1 overflow-y-auto p-2 space-y-0.5">
          {#if filter}
            {#each filteredItems as entry, i}
              {@const idx = items.indexOf(entry)}
              <button
                onclick={() => (selectedItem = idx)}
                class="w-full text-left px-3 py-2 rounded-md text-xs transition-colors {selectedItem === idx ? 'bg-amber-500/10 text-amber-400 border border-amber-500/30' : 'text-zinc-400 hover:bg-zinc-900 hover:text-zinc-200 border border-transparent'} {unsavedChanges.has(entry.path) ? '!border-emerald-500/40' : ''}"
              >
                <div class="text-[11px] truncate" style="color: {getDisplayColor(entry.item) || '#d4d4d8'}">{getDisplayName(entry.item) || entry.item.id}</div>
                <div class="font-mono text-[9px] text-zinc-600 truncate mt-0.5">{entry.item.id}</div>
              </button>
            {/each}
          {:else}
            {#each [...folders.entries()] as [folder, indices]}
              <!-- svelte-ignore a11y_no_static_element_interactions -->
              <!-- svelte-ignore a11y_click_events_have_key_events -->
              <div onclick={() => toggleFolder(folder)} class="flex items-center gap-1.5 px-2 py-1.5 cursor-pointer text-zinc-500 hover:text-zinc-300 select-none">
                {#if collapsedFolders.has(folder)}<ChevronRight size={12} />{:else}<ChevronDown size={12} />{/if}
                <FolderOpen size={12} />
                <span class="text-[10px] font-semibold uppercase tracking-wider">{folder}</span>
                <span class="text-[10px] text-zinc-600 ml-auto">{indices.length}</span>
              </div>
              {#if !collapsedFolders.has(folder)}
                {#each indices as idx}
                  {@const entry = items[idx]}
                  <button
                    onclick={() => (selectedItem = idx)}
                    class="w-full text-left px-3 py-2 rounded-md text-xs transition-colors ml-2 {selectedItem === idx ? 'bg-amber-500/10 text-amber-400 border border-amber-500/30' : 'text-zinc-400 hover:bg-zinc-900 hover:text-zinc-200 border border-transparent'} {unsavedChanges.has(entry.path) ? '!border-emerald-500/40' : ''}"
                  >
                    <div class="text-[11px] truncate" style="color: {getDisplayColor(entry.item) || '#d4d4d8'}">{getDisplayName(entry.item) || entry.item.id}</div>
                    <div class="font-mono text-[9px] text-zinc-600 truncate mt-0.5">{entry.item.id}</div>
                  </button>
                {/each}
              {/if}
            {/each}
          {/if}
        </div>
        <div class="p-2 border-t border-zinc-800 text-[10px] text-zinc-600 text-center">
          {filteredItems.length} / {items.length}
        </div>
      </div>

      <!-- Item detail (right panel) -->
      <div class="flex-1 overflow-y-auto">
        {#if currentItem}
          <div class="p-6 max-w-3xl space-y-6">
            <!-- Header -->
            <div class="flex items-start justify-between">
              <div class="space-y-2 flex-1 min-w-0">
                <div>
                  <span class="text-[10px] text-zinc-500 uppercase tracking-wider">ID</span>
                  <input type="text" value={currentItem.item.id} onchange={(e) => updateField("id", (e.target as HTMLInputElement).value)} class="w-full text-sm font-mono mt-0.5" />
                </div>
                <div>
                  <span class="text-[10px] text-zinc-500 uppercase tracking-wider">Item Code</span>
                  <input type="text" value={currentItem.item.itemCode} onchange={(e) => updateField("itemCode", (e.target as HTMLInputElement).value)} class="w-full text-sm font-mono mt-0.5" />
                </div>
                <div>
                  <span class="text-[10px] text-zinc-500 uppercase tracking-wider">{t("items.name", lang)}</span>
                  {#if isLangKey(currentItem.item.name || "")}
                    <div class="mt-0.5">
                      <LangKeySelect value={currentItem.item.name || ""} {lang} {localizationData} placeholder="item name key..." onchange={(v) => updateField("name", v)} oncreatekey={(k) => { api.addLocalizationKey(modPath, k, "").then(() => loadItems()); }} />
                    </div>
                  {:else}
                    <div class="flex items-center gap-2 mt-0.5">
                      <input type="text" value={currentItem.item.name || ""} onchange={(e) => updateField("name", (e.target as HTMLInputElement).value)} class="flex-1 text-sm" />
                      <input
                        type="color"
                        value={extractColor(currentItem.item.name || "") || "#ffffff"}
                        oninput={(e) => setFieldColor("name", (e.target as HTMLInputElement).value)}
                        class="w-8 h-8 rounded border border-zinc-700 cursor-pointer bg-transparent p-0.5"
                        title="Name color"
                      />
                    </div>
                  {/if}
                  {#if currentItem.item.name}
                    <div class="mt-1.5 text-sm font-medium px-2 py-1 bg-zinc-900 rounded border border-zinc-800" style="color: {getDisplayColor(currentItem.item) || '#e4e4e7'}">
                      {getDisplayName(currentItem.item)}
                    </div>
                  {/if}
                </div>
                <div>
                  <span class="text-[10px] text-zinc-500 uppercase tracking-wider">Description</span>
                  {#if isLangKey(currentItem.item.description || "")}
                    <div class="mt-0.5">
                      <LangKeySelect value={currentItem.item.description || ""} {lang} {localizationData} placeholder="item description key..." onchange={(v) => updateField("description", v)} oncreatekey={(k) => { api.addLocalizationKey(modPath, k, "").then(() => loadItems()); }} />
                    </div>
                  {:else}
                    <div class="flex items-center gap-2 mt-0.5">
                      <input type="text" value={currentItem.item.description || ""} onchange={(e) => updateField("description", (e.target as HTMLInputElement).value)} class="flex-1 text-sm" />
                      <input
                        type="color"
                        value={extractColor(currentItem.item.description || "") || "#9ca3af"}
                        oninput={(e) => setFieldColor("description", (e.target as HTMLInputElement).value)}
                        class="w-8 h-8 rounded border border-zinc-700 cursor-pointer bg-transparent p-0.5"
                        title="Description color"
                      />
                    </div>
                  {/if}
                  {#if currentItem.item.description}
                    {@const descTranslated = isLangKey(currentItem.item.description) ? getLocalizedText(currentItem.item.description) : currentItem.item.description}
                    <div class="mt-1.5 text-xs px-2 py-1 bg-zinc-900 rounded border border-zinc-800 whitespace-pre-wrap" style="color: {extractColor(descTranslated) || '#9ca3af'}">
                      {stripHtml(descTranslated)}
                    </div>
                  {/if}
                </div>
              </div>
              <div class="flex items-center gap-1 ml-4 shrink-0">
                <button onclick={duplicateItem} class="p-2 text-zinc-500 hover:text-zinc-200 hover:bg-zinc-800 rounded-md transition-colors" title={t("items.duplicate", lang)}><Copy size={14} /></button>
                <button onclick={deleteItem} class="p-2 text-zinc-500 hover:text-red-400 hover:bg-red-500/10 rounded-md transition-colors" title={t("items.delete", lang)}><Trash2 size={14} /></button>
              </div>
            </div>

            <!-- VS-style Preview -->
            <ItemPreview item={currentItem.item} {lang} {localizationData} />

            <!-- Attributes -->
            <div>
              <div class="flex items-center justify-between mb-3">
                <h4 class="text-sm font-semibold text-zinc-100">Attributes <span class="text-zinc-500 font-normal">({Object.keys(currentItem.item.attributes).length})</span></h4>
              </div>

              <div class="space-y-2">
                {#each Object.entries(currentItem.item.attributes) as [attr, value]}
                  {@const displayVal = attrToDisplay(attr, value)}
                  {@const suffix = attrSuffix(attr)}
                  <div class="flex items-center gap-3 bg-zinc-900 border border-zinc-800 rounded-md px-3 py-2 group">
                    <span class="text-xs text-zinc-400 font-mono w-44 truncate shrink-0" title={attr}>{getAttrName(attr)}{suffix ? ` (${suffix})` : ""}</span>
                    <input
                      type="number"
                      step={suffix ? "1" : "0.01"}
                      value={Math.round(displayVal * 100) / 100}
                      onchange={(e) => updateAttr(attr, (e.target as HTMLInputElement).value)}
                      class="flex-1 text-sm text-right {displayVal > 0 ? 'text-emerald-400' : displayVal < 0 ? 'text-red-400' : 'text-zinc-400'}"
                    />
                    {#if suffix}<span class="text-[10px] text-zinc-600 shrink-0">{suffix}</span>{/if}
                    <!-- Visual bar -->
                    <div class="w-24 h-1.5 bg-zinc-800 rounded-full overflow-hidden shrink-0">
                      {#if displayVal > 0}
                        <div class="h-full bg-emerald-500/60 rounded-full" style="width: {Math.min(100, Math.abs(suffix ? displayVal : displayVal * 50))}%"></div>
                      {:else if displayVal < 0}
                        <div class="h-full bg-red-500/60 rounded-full" style="width: {Math.min(100, Math.abs(suffix ? displayVal : displayVal * 50))}%"></div>
                      {/if}
                    </div>
                    <button
                      onclick={() => removeAttr(attr)}
                      class="p-1 text-zinc-600 hover:text-red-400 opacity-0 group-hover:opacity-100 transition-all"
                    >
                      <X size={12} />
                    </button>
                  </div>
                {/each}
              </div>

              <!-- Add attribute -->
              <div class="flex items-center gap-2 mt-3">
                <select
                  onchange={(e) => { const v = (e.target as HTMLSelectElement).value; if (v) { addAttrFromDropdown(v); (e.target as HTMLSelectElement).value = ""; } }}
                  class="flex-1 text-xs bg-zinc-900 border border-zinc-800 rounded-md px-2 py-1.5 text-zinc-300"
                >
                  <option value="">+ {t("items.addAttr", lang)}...</option>
                  {#each availableAttrs as attr}
                    <option value={attr}>{getAttrName(attr)} ({attr})</option>
                  {/each}
                </select>
                <input
                  type="text"
                  placeholder="custom..."
                  bind:value={newAttrName}
                  onkeydown={(e) => { if (e.key === "Enter") addAttr(); }}
                  class="w-32 text-xs"
                />
                <button
                  onclick={addAttr}
                  disabled={!newAttrName.trim()}
                  class="flex items-center gap-1 bg-zinc-900 hover:bg-zinc-800 border border-zinc-800 text-zinc-300 px-2.5 py-1.5 rounded-md text-xs font-medium transition-colors disabled:opacity-30"
                >
                  <Plus size={12} />
                </button>
              </div>
            </div>

            <!-- Effects -->
            <div>
              <div class="flex items-center justify-between mb-3">
                <h4 class="text-sm font-semibold text-zinc-100 flex items-center gap-1.5">
                  <Zap size={13} class="text-amber-400" />
                  {t("item.effects", lang)}
                  <span class="text-zinc-500 font-normal">({currentItem.item.effects?.length || 0})</span>
                </h4>
                <button
                  onclick={() => showEffectPicker = !showEffectPicker}
                  class="flex items-center gap-1.5 bg-zinc-900 hover:bg-zinc-800 border border-zinc-800 text-zinc-300 px-3 py-1.5 rounded-md text-xs font-medium transition-colors"
                >
                  <Plus size={13} />
                  {t("item.addEffect", lang)}
                </button>
              </div>

              {#if showEffectPicker}
                <div class="border border-zinc-700 bg-zinc-900 rounded-lg p-2 mb-3 max-h-56 overflow-y-auto space-y-0.5">
                  {#each EFFECT_TYPE_CODES as code}
                    <button
                      onclick={() => addEffect(code)}
                      class="w-full flex items-center gap-3 px-3 py-2 rounded-md text-xs text-left hover:bg-zinc-800 transition-colors text-zinc-300 hover:text-zinc-100"
                    >
                      <span class="font-mono text-amber-400 font-semibold w-40 shrink-0">{code}</span>
                      <span class="text-zinc-500 truncate">{EFFECT_TYPES[code]?.desc?.[lang] || EFFECT_TYPES[code]?.desc?.["en"] || ""}</span>
                    </button>
                  {/each}
                </div>
              {/if}

              <div class="space-y-2">
                {#each currentItem.item.effects || [] as effect, effIdx}
                  <div class="border border-zinc-800 rounded-lg overflow-hidden bg-zinc-900/50">
                    <!-- Effect header -->
                    <div class="flex items-center gap-2 px-3 py-2 bg-zinc-900/50">
                      <span class="font-mono text-xs text-amber-400 font-semibold flex-1 truncate">{effect.id}</span>
                      <span class="text-[10px] text-zinc-500">{EFFECT_TYPES[effect.id]?.desc?.[lang] || EFFECT_TYPES[effect.id]?.desc?.["en"] || ""}</span>
                      <button
                        onclick={() => removeEffect(effIdx)}
                        class="p-1 text-zinc-500 hover:text-red-400 hover:bg-red-500/10 rounded transition-colors"
                      >
                        <X size={12} />
                      </button>
                    </div>
                    <!-- Effect body -->
                    <div class="p-3 space-y-3">
                      <!-- Trigger & ID selectors -->
                      <div class="grid grid-cols-2 gap-2">
                        <div class="flex flex-col gap-0.5">
                          <span class="text-[9px] text-zinc-500 uppercase font-semibold">Trigger</span>
                          <select
                            value={effect.trigger}
                            onchange={(e) => updateEffectField(effIdx, "trigger", (e.target as HTMLSelectElement).value)}
                            class="w-full text-xs bg-zinc-950 border border-zinc-800 rounded px-2 py-1 text-zinc-200"
                          >
                            {#each EFFECT_TRIGGER_CODES as tr}
                              <option value={tr}>{EFFECT_TRIGGERS[tr]?.[lang] || EFFECT_TRIGGERS[tr]?.["en"] || tr}</option>
                            {/each}
                            {#if !EFFECT_TRIGGER_CODES.includes(effect.trigger)}
                              <option value={effect.trigger}>{effect.trigger}</option>
                            {/if}
                          </select>
                        </div>
                        <div class="flex flex-col gap-0.5">
                          <span class="text-[9px] text-zinc-500 uppercase font-semibold">Effect ID</span>
                          <select
                            value={effect.id}
                            onchange={(e) => updateEffectField(effIdx, "id", (e.target as HTMLSelectElement).value)}
                            class="w-full text-xs bg-zinc-950 border border-zinc-800 rounded px-2 py-1 text-zinc-200"
                          >
                            {#each EFFECT_TYPE_CODES as code}
                              <option value={code}>{code}</option>
                            {/each}
                            {#if !EFFECT_TYPE_CODES.includes(effect.id)}
                              <option value={effect.id}>{effect.id}</option>
                            {/if}
                          </select>
                        </div>
                      </div>

                      <!-- Args -->
                      {#if effect.args && Object.keys(effect.args).length > 0}
                        <div class="grid grid-cols-2 md:grid-cols-3 gap-2">
                          {#each Object.keys(effect.args) as argKey}
                            {@const schema = EFFECT_TYPES[effect.id]?.args.find(a => a.key === argKey)}
                            <div class="flex flex-col gap-0.5">
                              <div class="flex items-center gap-1">
                                <span class="text-[10px] text-zinc-500 font-mono flex-1 truncate" title={schema?.label?.[lang] || argKey}>
                                  {schema?.label?.[lang] || schema?.label?.["en"] || argKey}
                                </span>
                                <button
                                  onclick={() => removeEffectArg(effIdx, argKey)}
                                  class="text-zinc-600 hover:text-red-400 shrink-0"
                                  title={t("item.remove", lang)}
                                ><X size={9} /></button>
                              </div>
                              {#if schema?.type === "boolean" || typeof effect.args[argKey] === "boolean"}
                                <BoolToggle value={effect.args[argKey]} onchange={(v: boolean) => updateEffectArg(effIdx, argKey, String(v))} />
                              {:else if typeof effect.args[argKey] === "object"}
                                <textarea
                                  class="text-[10px] font-mono min-h-[36px] resize-y bg-zinc-950 border border-zinc-800 rounded px-2 py-1 text-zinc-200"
                                  value={JSON.stringify(effect.args[argKey], null, 1)}
                                  onchange={(e) => {
                                    try {
                                      if (effect.args) {
                                        effect.args[argKey] = JSON.parse((e.target as HTMLTextAreaElement).value);
                                        markChanged();
                                      }
                                    } catch {}
                                  }}
                                ></textarea>
                              {:else}
                                <input
                                  type="text"
                                  class="text-xs bg-zinc-950 border border-zinc-800 rounded px-2 py-1 text-zinc-200"
                                  value={effect.args[argKey]}
                                  onchange={(e) => updateEffectArg(effIdx, argKey, (e.target as HTMLInputElement).value)}
                                />
                              {/if}
                            </div>
                          {/each}
                        </div>
                      {/if}

                      <!-- Add new arg -->
                      <div class="flex items-center gap-1.5 pt-2 border-t border-zinc-800">
                        <input
                          type="text"
                          placeholder={t("item.key", lang)}
                          class="flex-1 text-[10px] font-mono bg-zinc-950 border border-zinc-800 rounded px-2 py-1"
                          value={newEffectArgKey[effIdx]?.key ?? ""}
                          oninput={(e) => {
                            newEffectArgKey[effIdx] = { key: (e.target as HTMLInputElement).value, value: newEffectArgKey[effIdx]?.value ?? "" };
                            newEffectArgKey = { ...newEffectArgKey };
                          }}
                        />
                        <input
                          type="text"
                          placeholder={t("item.value", lang)}
                          class="flex-1 text-[10px] bg-zinc-950 border border-zinc-800 rounded px-2 py-1"
                          value={newEffectArgKey[effIdx]?.value ?? ""}
                          oninput={(e) => {
                            newEffectArgKey[effIdx] = { key: newEffectArgKey[effIdx]?.key ?? "", value: (e.target as HTMLInputElement).value };
                            newEffectArgKey = { ...newEffectArgKey };
                          }}
                          onkeydown={(e) => {
                            if (e.key === "Enter") {
                              const na = newEffectArgKey[effIdx];
                              if (na && na.key.trim()) {
                                addEffectArg(effIdx, na.key.trim(), na.value);
                                newEffectArgKey[effIdx] = { key: "", value: "" };
                                newEffectArgKey = { ...newEffectArgKey };
                              }
                            }
                          }}
                        />
                        <button
                          onclick={() => {
                            const na = newEffectArgKey[effIdx];
                            if (na && na.key.trim()) {
                              addEffectArg(effIdx, na.key.trim(), na.value);
                              newEffectArgKey[effIdx] = { key: "", value: "" };
                              newEffectArgKey = { ...newEffectArgKey };
                            }
                          }}
                          class="text-[10px] text-emerald-400 hover:text-emerald-300 px-2 py-1 border border-emerald-500/30 rounded hover:bg-emerald-500/10"
                        ><Plus size={10} /></button>
                      </div>
                    </div>
                  </div>
                {/each}
                {#if !currentItem.item.effects || currentItem.item.effects.length === 0}
                  <div class="text-xs text-zinc-600 italic py-2 text-center">{t("item.noEffects", lang)}</div>
                {/if}
              </div>
            </div>

            <!-- Block Fields -->
            <div>
              <h4 class="text-xs font-semibold text-zinc-400 mb-2">{t("item.restrictions", lang)}</h4>
              <div class="grid grid-cols-2 md:grid-cols-3 gap-2">
                {#each ["blockMove", "blockEquip", "blockDrop", "blockDeath", "blockGroundStorage"] as field}
                  <button
                    onclick={() => toggleBlockField(field as any)}
                    class="flex items-center gap-2 px-3 py-2 rounded-md text-xs border transition-colors {currentItem.item[field as keyof ActionItem] ? 'bg-amber-500/10 border-amber-500/30 text-amber-400' : 'bg-zinc-900 border-zinc-800 text-zinc-500 hover:text-zinc-300'}"
                  >
                    <span class="w-2 h-2 rounded-full {currentItem.item[field as keyof ActionItem] ? 'bg-amber-400' : 'bg-zinc-700'}"></span>
                    <span>{lang === "ru" ? ({ blockMove: "Блок. перемещение", blockEquip: "Блок. надевание", blockDrop: "Блок. выброс", blockDeath: "Блок. при смерти", blockGroundStorage: "Блок. хранилище" } as any)[field] : ({ blockMove: "Block Move", blockEquip: "Block Equip", blockDrop: "Block Drop", blockDeath: "Block Death", blockGroundStorage: "Block Ground Storage" } as any)[field]}</span>
                  </button>
                {/each}
              </div>
            </div>

            <!-- Show Attributes -->
            <div>
              <h4 class="text-xs font-semibold text-zinc-400 mb-2">{t("item.showAttributes", lang)}</h4>
              <p class="text-[10px] text-zinc-600 mb-2">{t("item.whichCustomAttributesToShow", lang)}</p>
              <div class="flex flex-wrap gap-1.5">
                {#each Object.keys(currentItem.item.attributes) as attr}
                  <button
                    onclick={() => toggleShowAttribute(attr)}
                    class="text-[10px] px-2 py-1 rounded font-mono transition-colors {currentItem.item.showAttributes.includes(attr) ? 'bg-emerald-500/15 border border-emerald-500/40 text-emerald-300' : 'bg-zinc-800 border border-zinc-700 text-zinc-500 hover:text-zinc-300'}"
                  >
                    {#if currentItem.item.showAttributes.includes(attr)}<span class="mr-1">✓</span>{/if}{attr}
                  </button>
                {/each}
                {#if Object.keys(currentItem.item.attributes).length === 0}
                  <span class="text-[10px] text-zinc-600 italic">{t("item.noAttributes", lang)}</span>
                {/if}
              </div>
            </div>

            <!-- Hide Vanilla Tooltips -->
            <div>
              <h4 class="text-xs font-semibold text-zinc-400 mb-2">{t("item.hideVanillaTooltips", lang)}</h4>
              <p class="text-[10px] text-zinc-600 mb-2">{t("item.whichVanillaTooltipSectionsTo", lang)}</p>
              <div class="flex flex-wrap gap-1.5">
                {#each ["durability", "miningspeed", "storage", "nutrition", "attackpower", "combustible", "grinding", "crushing", "temperature", "modsource"] as vtip}
                  <button
                    onclick={() => toggleHideVanilla(vtip)}
                    class="text-[10px] px-2 py-1 rounded font-mono transition-colors {(currentItem.item.hideVanillaTooltips || []).includes(vtip) ? 'bg-red-500/15 border border-red-500/40 text-red-300' : 'bg-zinc-800 border border-zinc-700 text-zinc-500 hover:text-zinc-300'}"
                  >
                    {#if (currentItem.item.hideVanillaTooltips || []).includes(vtip)}<span class="mr-1">✕</span>{/if}{vtip}
                  </button>
                {/each}
              </div>
            </div>

            <!-- File path -->
            <div class="text-[10px] text-zinc-600 font-mono border-t border-zinc-800 pt-3">
              {currentItem.path}
            </div>
          </div>
        {:else}
          <div class="h-full flex items-center justify-center text-zinc-500 text-sm">
            {t("items.notFound", lang)}
          </div>
        {/if}
      </div>
    </div>
    {/if}
  {/if}
</div>
