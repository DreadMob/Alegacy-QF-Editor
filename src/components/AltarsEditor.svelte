<script lang="ts">
  // Altar blocks of the pack (blocktypes with an altar block class) and knowledge books
  // (config/knowledge/*.json). Attribute names/defaults come from the framework:
  // BlockEntityBaseAltar(.Client).cs, BlockEntityAltarTemporal.cs, BlockEntityAltarHealing.cs,
  // AltarEffectRegistry.cs and Systems/Knowledge/KnowledgeAltar.cs.
  import { RefreshCw, Save, AlertCircle, Flame, BookOpen, Plus, X } from "@lucide/svelte";
  import { api, saveJsonFile } from "../lib/fileService";
  import { t, type Lang } from "../lib/i18n";
  import { onEditorSave } from "../lib/useSaveShortcut";
  import { recordChange, seedSnapshot, markSaved, snapshotFor, onEditorHistory } from "../lib/dirtyStore";
  import AutocompleteInput from "./AutocompleteInput.svelte";

  interface Props { modPath: string; lang: Lang; }
  let { modPath, lang }: Props = $props();

  type FileEntry = { path: string; data: any };
  let blocks = $state<FileEntry[]>([]);
  let books = $state<FileEntry[]>([]);
  let selected = $state<{ kind: "block" | "book"; index: number } | null>(null);
  let dirty = $state<Set<string>>(new Set());
  let loading = $state(false);
  let error = $state("");
  let saveStatus = $state("");

  type Field = { key: string; label: string; ru: string; kind: "num" | "text"; def: number | string; step?: string };

  const STRATEGIES = ["temporal-drain-reduction", "temporal-stability-suppression", "lunar-spawn-ward", "lunar-gravity"];

  const EFFECT_FIELDS: Field[] = [
    { key: "altarType", label: "Altar type", ru: "Тип алтаря", kind: "text", def: "temporal" },
    { key: "radius", label: "Radius (blocks)", ru: "Радиус (блоки)", kind: "num", def: 32 },
    { key: "drainReductionPercent", label: "Drain reduction %", ru: "Снижение утечки, %", kind: "num", def: 100 },
    { key: "stabilityRestorePerSecond", label: "Stability restore / s", ru: "Восстановление стабильности / с", kind: "num", def: 0.004, step: "0.001" },
    { key: "stabilityPulseAmount", label: "Stability pulse", ru: "Импульс стабильности", kind: "num", def: 0, step: "0.05" },
    { key: "gravityFactor", label: "Gravity factor (lunar-gravity)", ru: "Множитель гравитации (lunar-gravity)", kind: "num", def: 0.5, step: "0.05" },
  ];
  const FUEL_FIELDS: Field[] = [
    { key: "fuelItemPattern", label: "Fuel item pattern", ru: "Шаблон предмета-топлива", kind: "text", def: "gear-temporal" },
    { key: "daysPerFuelItem", label: "Days per item", ru: "Дней за предмет", kind: "num", def: 7 },
    { key: "maxDays", label: "Max days", ru: "Максимум дней", kind: "num", def: 1100 },
    { key: "lowFuelThreshold", label: "Low fuel warning (days)", ru: "Мало топлива (дней)", kind: "num", def: 7 },
  ];
  const HEALING_FIELDS: Field[] = [
    { key: "radius", label: "Radius (blocks)", ru: "Радиус (блоки)", kind: "num", def: 8 },
    { key: "healAmount", label: "Heal amount", ru: "Лечение", kind: "num", def: 2, step: "0.5" },
  ];
  const PRESENTATION_FIELDS: Field[] = [
    { key: "ambientSound", label: "Ambient sound", ru: "Фоновый звук", kind: "text", def: "sounds/block/riftward.ogg" },
    { key: "ambientSoundVolume", label: "Sound volume", ru: "Громкость", kind: "num", def: 0.5, step: "0.05" },
    { key: "ambientSoundRange", label: "Sound range", ru: "Дальность звука", kind: "num", def: 6 },
    { key: "activeAnimation", label: "Active animation", ru: "Анимация при работе", kind: "text", def: "on-spin" },
    { key: "ambientMusicKey", label: "Ambient music key", ru: "Ключ музыки", kind: "text", def: "" },
  ];
  const TEMPORAL_GUI_FIELDS: Field[] = [
    { key: "langKeyPrefix", label: "Lang key prefix", ru: "Префикс ключей перевода", kind: "text", def: "" },
    { key: "guiTheme", label: "GUI theme", ru: "Тема GUI", kind: "text", def: "" },
  ];

  let current = $derived(selected ? (selected.kind === "block" ? blocks[selected.index] : books[selected.index]) : null);
  let cls = $derived(selected?.kind === "block" ? (current?.data?.class ?? "") : "");
  let attrs = $derived(current?.data?.attributes ?? {});
  let bookIds = $derived(books.flatMap((f) => (f.data?.books ?? []).map((b: any) => b?.id).filter(Boolean)));

  const fileName = (p: string) => p.split(/[\\/]/).pop() ?? p;

  async function load() {
    if (!modPath) return;
    loading = true; error = "";
    try {
      const res = await api.loadAltars(modPath);
      blocks = res.blocks; books = res.books;
      for (const f of [...blocks, ...books]) seedSnapshot(f.path, f.data);
      dirty = new Set();
      if (!selected) selected = blocks.length ? { kind: "block", index: 0 } : books.length ? { kind: "book", index: 0 } : null;
    } catch (e: any) { error = e?.message || String(e); }
    loading = false;
  }

  function touch() {
    if (!current) return;
    dirty.add(current.path); dirty = new Set(dirty);
    if (selected!.kind === "block") blocks = [...blocks]; else books = [...books];
    recordChange(current.path, "config", "altars", current.data);
  }

  function setAttr(key: string, value: any) {
    if (!current) return;
    current.data.attributes = { ...(current.data.attributes ?? {}) };
    if (value === "" || value === undefined) delete current.data.attributes[key];
    else current.data.attributes[key] = value;
    touch();
  }

  // The altar opens `knowledgeBooks` (several books merge into one window); `knowledgeBook` is the one-book form.
  function altarBooks(): string[] {
    const many = attrs.knowledgeBooks;
    if (Array.isArray(many) && many.length) return many;
    return attrs.knowledgeBook ? [attrs.knowledgeBook] : [];
  }

  function setAltarBooks(text: string) {
    if (!current) return;
    const ids = text.split(",").map((s) => s.trim()).filter((s) => s);
    current.data.attributes = { ...(current.data.attributes ?? {}) };
    const a = current.data.attributes;
    if (ids.length === 1 && !Array.isArray(a.knowledgeBooks)) { a.knowledgeBook = ids[0]; }
    else { delete a.knowledgeBook; if (ids.length) a.knowledgeBooks = ids; else delete a.knowledgeBooks; }
    touch();
  }

  function numInput(e: Event): number | undefined {
    const raw = (e.target as HTMLInputElement).value;
    if (raw.trim() === "") return undefined;
    const v = parseFloat(raw);
    return Number.isFinite(v) ? v : undefined;
  }

  function setColor(i: number, e: Event) {
    const rgba: number[] = Array.isArray(attrs.particleColor) ? [...attrs.particleColor] : [100, 180, 255, 200];
    while (rgba.length < 4) rgba.push(200);
    rgba[i] = Math.max(0, Math.min(255, numInput(e) ?? 0));
    setAttr("particleColor", rgba);
  }

  // ── knowledge books ──
  function bookList(): any[] {
    if (!current) return [];
    if (!Array.isArray(current.data.books)) current.data.books = [];
    return current.data.books;
  }
  function setBook(bi: number, key: string, value: string) { bookList()[bi][key] = value; touch(); }
  function addBook() { bookList().push({ id: "", titleKey: "", pages: [] }); touch(); }
  function removeBook(bi: number) { bookList().splice(bi, 1); touch(); }
  function addPage(bi: number) { const b = bookList()[bi]; b.pages = [...(b.pages ?? []), { titleKey: "", textKey: "" }]; touch(); }
  function removePage(bi: number, pi: number) { bookList()[bi].pages.splice(pi, 1); touch(); }
  function setPage(bi: number, pi: number, key: string, value: string) { bookList()[bi].pages[pi][key] = value; touch(); }

  async function save() {
    if (dirty.size === 0) return;
    saveStatus = "...";
    try {
      for (const f of [...blocks, ...books]) {
        if (!dirty.has(f.path)) continue;
        await saveJsonFile(f.path, f.data); markSaved(f.path, f.data);
      }
      dirty = new Set(); saveStatus = t("common.saved", lang);
      setTimeout(() => saveStatus = "", 3000);
    } catch (e: any) { saveStatus = `Error: ${e?.message || e}`; }
  }

  $effect(() => { if (modPath) { selected = null; load(); } });
  $effect(() => onEditorSave(save, dirty.size > 0));
  $effect(() => onEditorHistory((entry, dir) => {
    for (const list of [blocks, books]) {
      for (const f of list) {
        const data = snapshotFor(entry, dir, f.path);
        if (data == null) continue;
        f.data = data; dirty.add(f.path);
      }
    }
    blocks = [...blocks]; books = [...books]; dirty = new Set(dirty);
  }));
</script>

{#snippet fieldGrid(fields: Field[])}
  <div class="grid grid-cols-2 lg:grid-cols-3 gap-3">
    {#each fields as f}
      <label class="flex flex-col gap-0.5">
        <span class="text-[10px] text-zinc-500 uppercase font-semibold">{lang === "ru" ? f.ru : f.label}</span>
        {#if f.kind === "num"}
          <input type="number" step={f.step ?? "1"} value={attrs[f.key] ?? ""} placeholder={String(f.def)} onchange={(e) => setAttr(f.key, numInput(e))} class="text-xs bg-zinc-950 border border-zinc-800 rounded px-2 py-1.5" />
        {:else}
          <input type="text" value={attrs[f.key] ?? ""} placeholder={String(f.def)} onchange={(e) => setAttr(f.key, (e.target as HTMLInputElement).value)} class="text-xs bg-zinc-950 border border-zinc-800 rounded px-2 py-1.5 font-mono" />
        {/if}
      </label>
    {/each}
  </div>
{/snippet}

<div class="h-full flex flex-col">
  <div class="flex items-center gap-3 px-6 py-3 border-b border-zinc-800 bg-zinc-950">
    <h2 class="text-sm font-semibold text-zinc-100 flex items-center gap-2"><Flame size={16} class="text-orange-400" />{t("altars.title", lang)}</h2>
    <div class="ml-auto flex items-center gap-2">
      <button onclick={load} disabled={loading || !modPath} class="flex items-center gap-1.5 bg-zinc-900 hover:bg-zinc-800 border border-zinc-800 text-zinc-300 px-3 py-1.5 rounded-md text-xs font-medium transition-colors disabled:opacity-50"><RefreshCw size={13} class={loading ? "animate-spin" : ""} /></button>
      {#if dirty.size > 0}<button onclick={save} class="flex items-center gap-1.5 bg-amber-500/10 hover:bg-amber-500/20 border border-amber-500/30 text-amber-400 px-3 py-1.5 rounded-md text-xs font-medium transition-colors"><Save size={13} />{t("common.save", lang)} ({dirty.size})</button>{/if}
    </div>
  </div>
  {#if saveStatus}<div class="px-6 py-1.5 text-xs text-emerald-400 bg-emerald-500/5 border-b border-emerald-500/20">{saveStatus}</div>{/if}
  {#if error}<div class="mx-6 mt-3 flex items-start gap-2 bg-red-500/10 border border-red-500/30 rounded-md p-3 text-sm text-red-400"><AlertCircle size={16} class="shrink-0 mt-0.5" /><span>{error}</span></div>{/if}

  <div class="flex-1 flex min-h-0">
    <div class="w-64 border-r border-zinc-800 overflow-y-auto p-3 space-y-4">
      <div>
        <div class="text-[10px] font-semibold text-zinc-500 uppercase tracking-wider mb-1.5 px-1">{t("altars.blocks", lang)}</div>
        {#each blocks as b, i}
          {@const active = selected?.kind === "block" && selected.index === i}
          <button onclick={() => selected = { kind: "block", index: i }} class="w-full text-left px-2.5 py-1.5 rounded text-xs {active ? 'bg-amber-500/10 text-amber-400' : 'text-zinc-400 hover:bg-zinc-900'}">
            <div class="font-medium truncate">{b.data?.code ?? fileName(b.path)}{dirty.has(b.path) ? " •" : ""}</div>
            <div class="text-[10px] text-zinc-600 font-mono truncate">{b.data?.class}</div>
          </button>
        {:else}
          <div class="text-[11px] text-zinc-600 px-1">{t("altars.noAltars", lang)}</div>
        {/each}
      </div>
      <div>
        <div class="text-[10px] font-semibold text-zinc-500 uppercase tracking-wider mb-1.5 px-1">{t("altars.books", lang)}</div>
        {#each books as f, i}
          {@const active = selected?.kind === "book" && selected.index === i}
          <button onclick={() => selected = { kind: "book", index: i }} class="w-full flex items-center gap-2 text-left px-2.5 py-1.5 rounded text-xs {active ? 'bg-amber-500/10 text-amber-400' : 'text-zinc-400 hover:bg-zinc-900'}">
            <BookOpen size={12} class="shrink-0" /><span class="truncate">{fileName(f.path)}{dirty.has(f.path) ? " •" : ""}</span>
          </button>
        {/each}
      </div>
    </div>

    <div class="flex-1 overflow-y-auto p-6">
      {#if loading}
        <div class="flex items-center justify-center text-zinc-500 text-sm"><RefreshCw size={16} class="animate-spin mr-2" /></div>
      {:else if current && selected?.kind === "block"}
        <div class="max-w-3xl space-y-6">
          <div class="text-xs text-zinc-500 font-mono">{current.path}</div>
          {#if cls === "BlockKnowledgeAltar"}
            <div class="bg-zinc-900/50 border border-zinc-800 rounded-lg p-4 space-y-2">
              <h3 class="text-xs font-semibold text-zinc-400 uppercase tracking-wider">{t("altars.knowledge", lang)}</h3>
              <span class="text-[10px] text-zinc-500 uppercase font-semibold">knowledgeBooks</span>
              <span class="text-[9px] text-zinc-600">{t("altars.booksHint", lang)}</span>
              <AutocompleteInput value={altarBooks().join(", ")} suggestions={bookIds} onchange={(v: string) => setAltarBooks(v)} />
              {#if altarBooks().some((b) => !bookIds.includes(b))}
                <div class="text-[11px] text-yellow-500">{t("altars.unknownBook", lang)}</div>
              {/if}
            </div>
          {:else}
            <div class="bg-zinc-900/50 border border-zinc-800 rounded-lg p-4 space-y-4">
              <h3 class="text-xs font-semibold text-zinc-400 uppercase tracking-wider">{t("altars.effect", lang)}</h3>
              {#if cls === "ALBaseAltarHealing"}
                {@render fieldGrid(HEALING_FIELDS)}
              {:else}
                <label class="flex flex-col gap-0.5 max-w-xs">
                  <span class="text-[10px] text-zinc-500 uppercase font-semibold">altarStrategy</span>
                  <select value={attrs.altarStrategy ?? "temporal-drain-reduction"} onchange={(e) => setAttr("altarStrategy", (e.target as HTMLSelectElement).value)} class="text-xs bg-zinc-950 border border-zinc-800 rounded px-2 py-1.5">
                    {#each STRATEGIES as s}<option value={s}>{s}</option>{/each}
                  </select>
                </label>
                {@render fieldGrid(EFFECT_FIELDS)}
              {/if}
            </div>
            {#if cls === "ALBaseAltarTemporal"}
              <div class="bg-zinc-900/50 border border-zinc-800 rounded-lg p-4 space-y-4">
                <h3 class="text-xs font-semibold text-zinc-400 uppercase tracking-wider">{t("altars.fuel", lang)}</h3>
                {@render fieldGrid(FUEL_FIELDS)}
              </div>
            {/if}
            <div class="bg-zinc-900/50 border border-zinc-800 rounded-lg p-4 space-y-4">
              <h3 class="text-xs font-semibold text-zinc-400 uppercase tracking-wider">{t("altars.presentation", lang)}</h3>
              {@render fieldGrid(cls === "ALBaseAltarTemporal" ? [...PRESENTATION_FIELDS, ...TEMPORAL_GUI_FIELDS] : PRESENTATION_FIELDS)}
              {#if cls === "ALBaseAltarTemporal"}
                <div class="flex items-center gap-2">
                  <span class="text-[10px] text-zinc-500 uppercase font-semibold">{t("altars.particleColor", lang)}</span>
                  {#each [0, 1, 2, 3] as ci}
                    <input type="number" min="0" max="255" value={Array.isArray(attrs.particleColor) ? (attrs.particleColor[ci] ?? "") : ""} onchange={(e) => setColor(ci, e)} class="w-16 text-xs bg-zinc-950 border border-zinc-800 rounded px-2 py-1" />
                  {/each}
                  {#if Array.isArray(attrs.particleColor)}
                    <span class="w-5 h-5 rounded border border-zinc-700" style="background: rgba({attrs.particleColor[0]},{attrs.particleColor[1]},{attrs.particleColor[2]},{(attrs.particleColor[3] ?? 200) / 255})"></span>
                  {/if}
                </div>
              {/if}
            </div>
          {/if}
        </div>
      {:else if current && selected?.kind === "book"}
        <div class="max-w-3xl space-y-4">
          <div class="text-xs text-zinc-500 font-mono">{current.path}</div>
          {#each current.data?.books ?? [] as book, bi}
            <div class="bg-zinc-900/50 border border-zinc-800 rounded-lg p-4 space-y-3">
              <div class="flex items-center gap-2">
                <BookOpen size={14} class="text-zinc-500" />
                <span class="text-sm text-zinc-200 font-medium">{book.id || "—"}</span>
                <button onclick={() => removeBook(bi)} class="ml-auto text-zinc-600 hover:text-red-400"><X size={14} /></button>
              </div>
              <div class="grid grid-cols-3 gap-3">
                {#each ["id", "titleKey", "worldBossEvent"] as key}
                  <label class="flex flex-col gap-0.5">
                    <span class="text-[10px] text-zinc-500 uppercase font-semibold">{key}</span>
                    <input type="text" value={book[key] ?? ""} onchange={(e) => setBook(bi, key, (e.target as HTMLInputElement).value)} class="text-xs bg-zinc-950 border border-zinc-800 rounded px-2 py-1.5 font-mono" />
                  </label>
                {/each}
              </div>
              <div class="text-[10px] text-zinc-500 uppercase font-semibold">{t("altars.pages", lang)} ({book.pages?.length ?? 0})</div>
              {#each book.pages ?? [] as page, pi}
                <div class="flex items-center gap-2">
                  <span class="text-[10px] text-zinc-600 w-5">{pi + 1}</span>
                  <input type="text" value={page.titleKey ?? ""} placeholder="titleKey" onchange={(e) => setPage(bi, pi, "titleKey", (e.target as HTMLInputElement).value)} class="flex-1 text-xs bg-zinc-950 border border-zinc-800 rounded px-2 py-1 font-mono" />
                  <input type="text" value={page.textKey ?? ""} placeholder="textKey" onchange={(e) => setPage(bi, pi, "textKey", (e.target as HTMLInputElement).value)} class="flex-1 text-xs bg-zinc-950 border border-zinc-800 rounded px-2 py-1 font-mono" />
                  <button onclick={() => removePage(bi, pi)} class="text-zinc-600 hover:text-red-400"><X size={12} /></button>
                </div>
              {/each}
              <button onclick={() => addPage(bi)} class="flex items-center gap-1 text-xs text-zinc-400 hover:text-zinc-200"><Plus size={12} />{t("altars.addPage", lang)}</button>
            </div>
          {/each}
          <button onclick={addBook} class="flex items-center gap-1 text-xs text-zinc-400 hover:text-zinc-200"><Plus size={12} />{t("altars.addBook", lang)}</button>
        </div>
      {/if}
    </div>
  </div>
</div>
