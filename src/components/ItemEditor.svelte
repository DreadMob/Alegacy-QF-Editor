<script lang="ts">
  import { untrack } from "svelte";
  import { RefreshCw, Save, Search, Copy, Trash2, Plus, AlertCircle, X, Table, LayoutGrid, ChevronRight, ChevronDown, FolderOpen, Zap, Gem } from "@lucide/svelte";
  import { loadItemConfigs, saveJsonFile, api } from "../lib/fileService";
  import { createItemTemplate } from "../lib/templates";
  import { ATTRIBUTE_NAMES, PERCENT_ATTRIBUTES, attrToDisplay, attrFromDisplay, attrSuffix, EFFECT_TYPES, EFFECT_TYPE_CODES, EFFECT_TRIGGERS, EFFECT_TRIGGER_CODES, type ActionItem, type ItemConfigFile, type ItemEffect } from "../lib/types";
  import { t, type Lang } from "../lib/i18n";
  import { onEditorSave } from "../lib/useSaveShortcut";
  import { retainDrafts, saveDrafts } from "../lib/editorDrafts";
  import { recordChange, seedSnapshot, markSaved, snapshotFor, onEditorHistory } from "../lib/dirtyStore";
  import ItemPreview from "./ItemPreview.svelte";
  import LangKeySelect from "./LangKeySelect.svelte";
  import BoolToggle from "./BoolToggle.svelte";
  import InfoTooltip from "./InfoTooltip.svelte";
  import ItemQualityPanel, { type QualityConfig } from "./ItemQualityPanel.svelte";
  import ItemEffectsSection from "./ItemEffectsSection.svelte";

  interface Props {
    modPath: string;
    lang: Lang;
    initialFilter?: string;
  }

  let { modPath, lang, initialFilter = "" }: Props = $props();

  let items = $state<{ path: string; item: ActionItem }[]>([]);
  let itemFiles = $state<Record<string, ItemConfigFile>>({});
  let writing = $state(false);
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

  let loadId = 0;
  async function loadItems() {
    if (!modPath) { error = t("items.notFound", lang); return; }
    const request = ++loadId;
    loading = true;
    error = "";
    try {
      const [configs, loc] = await Promise.all([
        loadItemConfigs(modPath),
        api.loadLocalization(modPath).catch(() => []),
      ]);
      if (request !== loadId) return;
      const currentPath = currentItem?.path;
      const currentId = currentItem?.item.id ?? localStorage.getItem("alegacy-item-selected");
      const drafts = Object.keys(itemFiles).filter(path => unsavedChanges.has(path))
        .map(path => ({ path, data: fileDataFor(path) }));
      const files = retainDrafts(configs, drafts, unsavedChanges);
      itemFiles = Object.fromEntries(files.map(({ path, data }) => [path, data]));
      const newItems: { path: string; item: ActionItem }[] = [];
      for (const { path, data } of files) {
        for (const item of data.actionItems) {
          if (!item.attributes) item.attributes = {};
          if (!item.showAttributes) item.showAttributes = [];
          if (!item.hideVanillaTooltips) item.hideVanillaTooltips = [];
          newItems.push({ path, item });
        }
        if (!unsavedChanges.has(path)) seedSnapshot(path, data);
      }
      items = newItems;
      selectedItem = items.length ? Math.max(0, items.findIndex(entry =>
        entry.item.id === currentId && (!currentPath || entry.path === currentPath))) : -1;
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
      if (newItems.length === 0) error = t("items.notFound", lang);
    } catch (e: any) {
      if (request === loadId) error = String(e?.message || e);
    } finally {
      if (request === loadId) loading = false;
    }
  }

  // Persist selected item
  $effect(() => {
    if (selectedItem >= 0 && items[selectedItem]) {
      localStorage.setItem("alegacy-item-selected", items[selectedItem].item.id);
    }
  });

  function fileDataFor(path: string): ItemConfigFile {
    return { ...itemFiles[path], actionItems: items.filter(i => i.path === path).map(i => i.item) };
  }

  function recordItemFile(path: string, id: string) {
    unsavedChanges = new Set(unsavedChanges).add(path);
    recordChange(path, "item", id, fileDataFor(path));
  }

  function markChanged() {
    if (!currentItem) return;
    recordItemFile(currentItem.path, currentItem.item.id);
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

  // Effects editing lives in ItemEffectsSection.svelte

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
    if (writing) return;
    createItemError = "";
    const id = newItemId.trim();
    const code = newItemCode.trim();
    if (!id || id.length > 64) { createItemError = "ID required (max 64 chars)"; return; }
    if (!code || code.length > 64) { createItemError = "Item code required (max 64 chars)"; return; }
    if (items.some(i => i.item.id === id)) { createItemError = "Item with this ID already exists"; return; }

    const template = createItemTemplate(id, code, newItemName.trim(), "");
    writing = true;
    try {
      const targetPath = currentItem?.path ?? Object.keys(itemFiles)[0] ?? await api.getDefaultItemConfigPath(modPath);
      if (!itemFiles[targetPath]) {
        await api.createJsonFile(targetPath, { actionItems: [template] });
      } else {
        const draft = fileDataFor(targetPath);
        const initial = JSON.stringify(draft);
        const data = { ...draft, actionItems: [...draft.actionItems, template] };
        await saveJsonFile(targetPath, data);
        if (JSON.stringify(fileDataFor(targetPath)) === initial) {
          markSaved(targetPath, data);
          unsavedChanges = new Set([...unsavedChanges].filter(path => path !== targetPath));
        } else {
          items = [...items, { path: targetPath, item: template }];
        }
      }
      await loadItems();
      const idx = items.findIndex(i => i.item.id === id);
      if (idx >= 0) selectedItem = idx;

      showCreateItem = false;
      newItemId = "";
      newItemCode = "";
      newItemName = "";
    } catch (e: any) {
      createItemError = e?.message || String(e);
    } finally {
      writing = false;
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
    const { path, item } = currentItem;
    items = items.filter((_, i) => i !== selectedItem);
    recordItemFile(path, item.id);
    if (selectedItem >= items.length) selectedItem = items.length - 1;
  }

  async function saveAll() {
    if (writing || unsavedChanges.size === 0) return;
    writing = true;
    saveStatus = "...";
    try {
      await saveDrafts(unsavedChanges, path => {
        if (path === qualityPath && qualityConfig) return { path, data: qualityConfig };
        if (itemFiles[path]) return { path, data: fileDataFor(path) };
      }, saveJsonFile, (path, data) => {
        markSaved(path, data);
        unsavedChanges = new Set([...unsavedChanges].filter(dirty => dirty !== path));
      });
      saveStatus = t("items.saved", lang);
      setTimeout(() => (saveStatus = ""), 3000);
    } catch (e: any) {
      saveStatus = `Error: ${e?.message || e}`;
    } finally {
      writing = false;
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
  // QualityTier / QualityConfig live in ItemQualityPanel.svelte
  let qualityConfig = $state<QualityConfig | null>(null);
  let qualityPath = $state("");
  let selectedQuality = $state<number>(-1);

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

  $effect(() => { if (modPath) untrack(() => void loadItems()); });
  $effect(() => { if (modPath) loadQuality(); });
  $effect(() => onEditorSave(saveAll, unsavedChanges.size > 0));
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
      <button onclick={loadItems} disabled={loading || writing} class="flex items-center gap-1.5 bg-zinc-900 hover:bg-zinc-800 border border-zinc-800 text-zinc-300 px-3 py-1.5 rounded-md text-xs font-medium transition-colors disabled:opacity-50">
        <RefreshCw size={13} class={loading ? "animate-spin" : ""} />
        {t("items.refresh", lang)}
      </button>
      {#if unsavedChanges.size > 0}
        <button data-tour="item-save" onclick={saveAll} disabled={writing} class="flex items-center gap-1.5 bg-amber-500/10 hover:bg-amber-500/20 border border-amber-500/30 text-amber-400 px-3 py-1.5 rounded-md text-xs font-medium transition-colors">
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
        <button data-tour="item-create-confirm" onclick={createItem} disabled={writing} class="flex items-center gap-1.5 bg-violet-500/10 hover:bg-violet-500/20 border border-violet-500/30 text-violet-400 px-3 py-1.5 rounded-md text-xs font-medium transition-colors">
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
        <ItemQualityPanel bind:qualityConfig bind:selectedQuality {lang} onChange={markQualityChanged} />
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

            <ItemEffectsSection item={currentItem.item} {lang} onChange={markChanged} />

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
