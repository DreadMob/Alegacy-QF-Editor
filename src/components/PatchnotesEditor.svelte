<script lang="ts">
  import { RefreshCw, Save, Plus, Trash2, AlertCircle, GitBranch, FileText, Download, Copy, ArrowRight, Upload } from "@lucide/svelte";
  import { api } from "../lib/fileService";
  import { t, type Lang } from "../lib/i18n";
  import { open } from "@tauri-apps/plugin-dialog";

  interface Props { modPath: string; lang: Lang; }
  let { modPath, lang }: Props = $props();

  interface Snapshot {
    id: string; label: string; timestamp: string;
    item_count: number; boss_count: number; quest_count: number;
  }

  let snapshots = $state<Snapshot[]>([]);
  let loading = $state(false);
  let error = $state("");
  let newLabel = $state("");
  let creating = $state(false);

  // Patchnote generation
  let fromSnapshot = $state<string>("");
  let toSnapshot = $state<string>("__current__");
  let patchnote = $state("");
  let generating = $state(false);

  async function loadSnapshots() {
    if (!modPath) return;
    loading = true; error = "";
    try {
      snapshots = await api.listSnapshots(modPath);
      if (snapshots.length > 0 && !fromSnapshot) fromSnapshot = snapshots[0].id;
    } catch (e: any) { error = e?.message || e; }
    loading = false;
  }

  async function createSnapshot() {
    if (!modPath || !newLabel.trim()) return;
    creating = true;
    try {
      await api.createSnapshot(modPath, newLabel.trim());
      newLabel = "";
      await loadSnapshots();
    } catch (e: any) { error = e?.message || e; }
    creating = false;
  }

  async function deleteSnapshot(id: string) {
    if (!confirm(lang === "ru" ? `Удалить снапшот?` : `Delete snapshot?`)) return;
    try {
      await api.deleteSnapshot(modPath, id);
      await loadSnapshots();
      if (fromSnapshot === id) fromSnapshot = snapshots[0]?.id || "";
    } catch (e: any) { error = e?.message || e; }
  }

  async function generate() {
    if (!fromSnapshot) return;
    generating = true; patchnote = "";
    try {
      const to = toSnapshot === "__current__" ? null : toSnapshot;
      patchnote = await api.generatePatchnote(modPath, fromSnapshot, to, lang);
    } catch (e: any) { error = e?.message || e; }
    generating = false;
  }

  async function generateFromZip() {
    if (!modPath) return;
    try {
      const zipPath = await open({
        title: lang === "ru" ? "Выбрать ZIP старой версии" : "Select ZIP of old version",
        filters: [{ name: "ZIP Archive", extensions: ["zip"] }],
      });
      if (!zipPath) return;
      generating = true; patchnote = "";
      patchnote = await api.generatePatchnoteFromZip(modPath, zipPath as string, lang);
    } catch (e: any) { error = e?.message || e; }
    generating = false;
  }

  async function copyToClipboard() {
    if (!patchnote) return;
    await navigator.clipboard.writeText(patchnote);
  }

  async function saveToFile() {
    if (!patchnote || !modPath) return;
    const timestamp = new Date().toISOString().slice(0, 10);
    const filePath = `${modPath}\\.snapshots\\patchnote-${timestamp}.md`;
    try {
      await api.writeTextFile(filePath, patchnote);
    } catch (e: any) { error = e?.message || e; }
  }

  function formatTimestamp(ts: string): string {
    if (!ts) return "";
    // Format: 20250519-191850 → 2025-05-19 19:18
    return `${ts.slice(0,4)}-${ts.slice(4,6)}-${ts.slice(6,8)} ${ts.slice(9,11)}:${ts.slice(11,13)}`;
  }

  function renderMarkdown(md: string): string {
    return md
      // Headers
      .replace(/^### (.+)$/gm, '<h3 class="text-sm font-semibold text-zinc-200 mt-4 mb-2 flex items-center gap-2">$1</h3>')
      .replace(/^## (.+)$/gm, '<h2 class="text-base font-bold text-zinc-100 mt-5 mb-3 pb-2 border-b border-zinc-800">$1</h2>')
      .replace(/^# (.+)$/gm, '<h1 class="text-lg font-bold text-zinc-50 mb-4">$1</h1>')
      // Blockquotes
      .replace(/^> (.+)$/gm, '<div class="border-l-2 border-emerald-500/50 pl-3 py-1 text-emerald-400 text-sm italic my-2">$1</div>')
      // Bold
      .replace(/\*\*(.+?)\*\*/g, '<strong class="text-zinc-100 font-semibold">$1</strong>')
      // Inline code
      .replace(/`(.+?)`/g, '<code class="bg-zinc-800 text-blue-300 px-1.5 py-0.5 rounded text-[11px] font-mono">$1</code>')
      // Strikethrough
      .replace(/~~(.+?)~~/g, '<del class="text-red-400/60 line-through">$1</del>')
      // List items with indentation
      .replace(/^  - (.+)$/gm, '<div class="pl-6 py-0.5 text-xs text-zinc-400">• $1</div>')
      .replace(/^- (.+)$/gm, '<div class="py-0.5 text-sm text-zinc-300 flex items-start gap-2"><span class="text-zinc-600 mt-0.5">•</span><span>$1</span></div>')
      // Horizontal rule
      .replace(/^---$/gm, '<hr class="border-zinc-800 my-4" />')
      // Paragraphs (empty lines)
      .replace(/\n\n/g, '<div class="h-3"></div>')
      // Line breaks
      .replace(/\n/g, '<br />');
  }

  $effect(() => { if (modPath) loadSnapshots(); });
</script>

<div class="h-full flex flex-col">
  <!-- Header -->
  <div class="flex items-center gap-3 px-6 py-3 border-b border-zinc-800 bg-zinc-950">
    <h2 class="text-sm font-semibold text-zinc-100">{lang === "ru" ? "Патчноуты" : "Patch Notes"}</h2>
    <span class="text-xs text-zinc-500">{snapshots.length} {lang === "ru" ? "снапшотов" : "snapshots"}</span>
    <div class="ml-auto flex items-center gap-2">
      <button onclick={loadSnapshots} disabled={loading} class="flex items-center gap-1.5 bg-zinc-900 hover:bg-zinc-800 border border-zinc-800 text-zinc-300 px-3 py-1.5 rounded-md text-xs font-medium transition-colors disabled:opacity-50">
        <RefreshCw size={13} class={loading ? "animate-spin" : ""} />
      </button>
    </div>
  </div>
  {#if error}<div class="mx-6 mt-3 flex items-start gap-2 bg-red-500/10 border border-red-500/30 rounded-md p-3 text-sm text-red-400"><AlertCircle size={16} class="shrink-0 mt-0.5" /><span>{error}</span></div>{/if}

  <div class="flex-1 flex overflow-hidden">
    <!-- Left panel: Snapshots -->
    <div class="w-80 border-r border-zinc-800 bg-zinc-950 flex flex-col">
      <!-- Create snapshot -->
      <div class="p-4 border-b border-zinc-800 space-y-3">
        <div class="text-[10px] font-semibold text-zinc-500 uppercase tracking-wider">{lang === "ru" ? "Создать снапшот" : "Create Snapshot"}</div>
        <div class="flex items-center gap-2">
          <input
            type="text"
            placeholder={lang === "ru" ? "Название версии..." : "Version label..."}
            bind:value={newLabel}
            onkeydown={(e) => { if (e.key === "Enter") createSnapshot(); }}
            class="flex-1 text-xs"
          />
          <button
            onclick={createSnapshot}
            disabled={!newLabel.trim() || creating}
            class="flex items-center gap-1.5 bg-emerald-500/10 hover:bg-emerald-500/20 border border-emerald-500/30 text-emerald-400 px-3 py-1.5 rounded-md text-xs font-medium transition-colors disabled:opacity-30"
          >
            <Plus size={13} />
          </button>
        </div>
        <p class="text-[10px] text-zinc-600">{lang === "ru" ? "Снапшот сохраняет текущее состояние всех предметов, боссов и квестов" : "Snapshot saves current state of all items, bosses and quests"}</p>
      </div>

      <!-- Snapshot list -->
      <div class="flex-1 overflow-y-auto p-2 space-y-1">
        {#each snapshots as snap}
          <div class="group bg-zinc-900/50 hover:bg-zinc-900 border border-zinc-800 rounded-lg p-3 transition-colors {fromSnapshot === snap.id ? 'border-blue-500/40 bg-blue-500/5' : ''}">
            <div class="flex items-center justify-between mb-1">
              <button onclick={() => fromSnapshot = snap.id} class="flex items-center gap-2 text-left flex-1 min-w-0">
                <GitBranch size={13} class="shrink-0 {fromSnapshot === snap.id ? 'text-blue-400' : 'text-zinc-500'}" />
                <span class="text-xs font-semibold truncate {fromSnapshot === snap.id ? 'text-blue-400' : 'text-zinc-200'}">{snap.label}</span>
              </button>
              <button onclick={() => deleteSnapshot(snap.id)} class="p-1 text-zinc-600 hover:text-red-400 opacity-0 group-hover:opacity-100 transition-all rounded"><Trash2 size={12} /></button>
            </div>
            <div class="flex items-center gap-3 text-[10px] text-zinc-500 pl-5">
              <span>{formatTimestamp(snap.timestamp)}</span>
              <span>{snap.item_count}i · {snap.boss_count}b · {snap.quest_count}q</span>
            </div>
          </div>
        {/each}
        {#if snapshots.length === 0 && !loading}
          <div class="text-center text-zinc-600 text-xs py-8">{lang === "ru" ? "Нет снапшотов. Создай первый!" : "No snapshots. Create your first!"}</div>
        {/if}
      </div>
    </div>

    <!-- Right panel: Patchnote generator -->
    <div class="flex-1 flex flex-col overflow-hidden">
      <!-- Generator controls -->
      <div class="p-4 border-b border-zinc-800 space-y-3">
        <div class="text-[10px] font-semibold text-zinc-500 uppercase tracking-wider">{lang === "ru" ? "Генератор патчноута" : "Patchnote Generator"}</div>
        <div class="flex items-center gap-3">
          <div class="flex-1">
            <span class="text-[10px] text-zinc-500 mb-1 block">{lang === "ru" ? "От (старое)" : "From (old)"}</span>
            <select bind:value={fromSnapshot} class="w-full text-xs bg-zinc-900 border border-zinc-800 rounded-md px-2.5 py-1.5 text-zinc-300">
              {#each snapshots as snap}
                <option value={snap.id}>{snap.label} ({formatTimestamp(snap.timestamp)})</option>
              {/each}
            </select>
          </div>
          <ArrowRight size={16} class="text-zinc-600 mt-4 shrink-0" />
          <div class="flex-1">
            <span class="text-[10px] text-zinc-500 mb-1 block">{lang === "ru" ? "До (новое)" : "To (new)"}</span>
            <select bind:value={toSnapshot} class="w-full text-xs bg-zinc-900 border border-zinc-800 rounded-md px-2.5 py-1.5 text-zinc-300">
              <option value="__current__">{lang === "ru" ? "⚡ Текущее состояние" : "⚡ Current State"}</option>
              {#each snapshots as snap}
                <option value={snap.id}>{snap.label} ({formatTimestamp(snap.timestamp)})</option>
              {/each}
            </select>
          </div>
          <button
            onclick={generate}
            disabled={!fromSnapshot || generating}
            class="flex items-center gap-1.5 bg-blue-500/10 hover:bg-blue-500/20 border border-blue-500/30 text-blue-400 px-4 py-1.5 rounded-md text-xs font-medium transition-colors disabled:opacity-30 mt-4 shrink-0"
          >
            <FileText size={13} />
            {generating ? "..." : (lang === "ru" ? "Сгенерировать" : "Generate")}
          </button>
          <button
            onclick={generateFromZip}
            disabled={generating}
            class="flex items-center gap-1.5 bg-purple-500/10 hover:bg-purple-500/20 border border-purple-500/30 text-purple-400 px-4 py-1.5 rounded-md text-xs font-medium transition-colors disabled:opacity-30 mt-2 shrink-0"
          >
            <Upload size={13} />
            {lang === "ru" ? "Сравнить с ZIP" : "Compare with ZIP"}
          </button>
        </div>
      </div>

      <!-- Patchnote output -->
      <div class="flex-1 overflow-y-auto">
        {#if patchnote}
          <div class="p-4">
            <div class="flex items-center gap-2 mb-3">
              <button onclick={copyToClipboard} class="flex items-center gap-1.5 bg-zinc-900 hover:bg-zinc-800 border border-zinc-800 text-zinc-300 px-3 py-1.5 rounded-md text-xs font-medium transition-colors">
                <Copy size={13} />{lang === "ru" ? "Копировать" : "Copy"}
              </button>
              <button onclick={saveToFile} class="flex items-center gap-1.5 bg-zinc-900 hover:bg-zinc-800 border border-zinc-800 text-zinc-300 px-3 py-1.5 rounded-md text-xs font-medium transition-colors">
                <Download size={13} />{lang === "ru" ? "Сохранить .md" : "Save .md"}
              </button>
            </div>
            <div class="bg-zinc-900 border border-zinc-800 rounded-lg p-6 prose-patch leading-relaxed">{@html renderMarkdown(patchnote)}</div>
          </div>
        {:else if !generating}
          <div class="flex-1 flex items-center justify-center text-zinc-600 text-sm p-8 text-center">
            {lang === "ru" ? "Выбери снапшот слева и нажми «Сгенерировать» чтобы увидеть изменения" : "Select a snapshot and click Generate to see changes"}
          </div>
        {:else}
          <div class="flex-1 flex items-center justify-center text-zinc-500 text-sm"><RefreshCw size={16} class="animate-spin mr-2" /></div>
        {/if}
      </div>
    </div>
  </div>
</div>
