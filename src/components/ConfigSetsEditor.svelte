<script lang="ts">
  // Pack configs without an own screen (night spawns, kill drops, abilities, ...): a form built from the
  // framework's JSON schema for each file, a raw JSON view, and the schema checks.
  import { FileJson, Plus, Save, Braces, AlertTriangle } from "@lucide/svelte";
  import { invoke } from "@tauri-apps/api/core";
  import { t, type Lang } from "../lib/i18n";
  import { CONFIG_KINDS, type ConfigKind } from "../lib/configKinds";
  import { checkValue, defaultFor } from "../lib/schemaForm";
  import { parseJsonText } from "../lib/jsonText";
  import { api, saveJsonFile } from "../lib/fileService";
  import { recordChange, seedSnapshot, markSaved, snapshotFor, onEditorHistory } from "../lib/dirtyStore";
  import { onEditorSave } from "../lib/useSaveShortcut";
  import SchemaField from "./SchemaField.svelte";

  interface Props { modPath: string; lang: Lang }
  let { modPath, lang }: Props = $props();

  interface ConfigSet { files: { path: string; data: any }[]; new_file_dir: string | null; single_file: string | null }
  const GROUPS = ["world", "bosses", "players", "quests"] as const;

  let sets = $state<Record<string, ConfigSet>>({});
  let kindName = $state(CONFIG_KINDS[0].name);
  let filePath = $state<string | null>(null);
  let unsaved = $state<Set<string>>(new Set());
  let status = $state("");
  let rawMode = $state(false);
  let rawText = $state("");
  let rawError = $state("");
  let newName = $state("");
  let error = $state("");

  const kind = $derived(CONFIG_KINDS.find((k) => k.name === kindName) as ConfigKind);
  const files = $derived(sets[kindName]?.files ?? []);
  const file = $derived(files.find((f) => f.path === filePath) ?? files[0]);
  const issues = $derived(file ? checkValue(file.data, kind.schema, kind.schema) : []);

  const shortPath = (p: string) => {
    const i = p.replace(/\\/g, "/").lastIndexOf("/config/");
    return i >= 0 ? p.slice(i + 8) : p;
  };
  const kindLabel = (k: ConfigKind) => t(`configsets.kind.${k.name}`, lang);

  async function load() {
    error = "";
    try {
      const loaded: Record<string, ConfigSet> = {};
      for (const k of CONFIG_KINDS) {
        loaded[k.name] = await invoke<ConfigSet>("load_config_set", { modPath, name: k.name, single: !!k.single });
        for (const f of loaded[k.name].files) seedSnapshot(f.path, f.data);
      }
      sets = loaded;
      unsaved = new Set();
      filePath = null;
    } catch (e: any) { error = String(e?.message ?? e); }
  }

  function changed() {
    if (!file) return;
    unsaved = new Set(unsaved).add(file.path);
    recordChange(file.path, "config", kindName, file.data);
  }

  async function save() {
    status = "...";
    try {
      for (const set of Object.values(sets)) {
        for (const f of set.files) {
          if (!unsaved.has(f.path)) continue;
          await saveJsonFile(f.path, $state.snapshot(f.data), true);
          markSaved(f.path, f.data);
        }
      }
      unsaved = new Set();
      status = t("common.saved", lang);
      setTimeout(() => (status = ""), 3000);
    } catch (e: any) { status = `${t("common.error", lang)}: ${e?.message ?? e}`; }
  }

  async function createFile() {
    const set = sets[kindName];
    let path: string;
    if (kind.single) {
      // Single-file kinds: the game reads only config/<name>.json, one per domain.
      if (!set?.single_file) return;
      path = set.single_file;
    } else {
      const name = newName.trim().replace(/\.json$/i, "");
      if (!set?.new_file_dir || !/^[\w.-]+$/.test(name)) return;
      path = `${set.new_file_dir}/${name}.json`;
    }
    if (files.some((f) => f.path === path)) return;
    const data = defaultFor(kind.schema, kind.schema);
    try {
      await api.createJsonFile(path, data);
      set.files.push({ path, data });
      if (kind.single) set.single_file = null;
      seedSnapshot(path, data);
      filePath = path;
      newName = "";
    } catch (e: any) { status = `${t("common.error", lang)}: ${e?.message ?? e}`; }
  }

  function openRaw() {
    rawText = JSON.stringify(file?.data, null, 2);
    rawError = "";
    rawMode = true;
  }
  function applyRaw() {
    if (!file) return;
    try { file.data = parseJsonText(rawText); rawError = ""; rawMode = false; changed(); }
    catch (e: any) { rawError = String(e?.message ?? e); }
  }

  $effect(() => { if (modPath) load(); });
  $effect(() => onEditorSave(save, unsaved.size > 0));
  $effect(() => onEditorHistory((entry, dir) => {
    for (const set of Object.values(sets)) {
      const f = set.files.find((x) => x.path === entry.filePath);
      if (!f) continue;
      const data = snapshotFor(entry, dir, f.path);
      if (data == null) return;
      f.data = data;
      unsaved = new Set(unsaved).add(f.path);
    }
  }));
</script>

<div class="h-full flex">
  <!-- config kinds -->
  <div class="w-56 border-r border-zinc-800 bg-zinc-950 overflow-y-auto py-2">
    <div class="px-3 pb-2 text-[10px] text-zinc-500 leading-relaxed">{t("configsets.intro", lang)}</div>
    {#each GROUPS as group}
      <div class="px-3 pt-2 pb-1 text-[10px] font-semibold text-zinc-500 uppercase tracking-wider">{t(`configsets.group.${group}`, lang)}</div>
      {#each CONFIG_KINDS.filter((k) => k.group === group) as k}
        <button onclick={() => { kindName = k.name; filePath = null; rawMode = false; }} class="w-full text-left px-3 py-1 text-xs flex items-center gap-2 {k.name === kindName ? 'bg-zinc-800 text-zinc-100' : 'text-zinc-400 hover:bg-zinc-900'}">
          <span class="flex-1 truncate">{kindLabel(k)}</span>
          <span class="text-[10px] {sets[k.name]?.files.length ? 'text-zinc-400' : 'text-zinc-700'}">{sets[k.name]?.files.length ?? ""}</span>
        </button>
      {/each}
    {/each}
  </div>

  <!-- files of the kind -->
  <div class="w-60 border-r border-zinc-800 flex flex-col">
    <div class="px-3 py-2 border-b border-zinc-800">
      <div class="text-xs font-semibold text-zinc-200">{kindLabel(kind)}</div>
      <div class="text-[10px] text-zinc-600 font-mono">config/{kind.name}{kind.single ? ".json" : ""}</div>
    </div>
    <div class="flex-1 overflow-y-auto py-1">
      {#each files as f (f.path)}
        <button onclick={() => { filePath = f.path; rawMode = false; }} title={f.path} class="w-full text-left px-3 py-1 text-[11px] font-mono flex items-center gap-1.5 {f === file ? 'bg-zinc-800 text-zinc-100' : 'text-zinc-400 hover:bg-zinc-900'}">
          <FileJson size={12} class="shrink-0 text-zinc-600" />
          <span class="truncate flex-1">{shortPath(f.path)}</span>
          {#if unsaved.has(f.path)}<span class="w-1.5 h-1.5 rounded-full bg-amber-400"></span>{/if}
        </button>
      {:else}
        <div class="px-3 py-2 text-[11px] text-zinc-600">{t("configsets.noFiles", lang)}</div>
      {/each}
    </div>
    {#if kind.single}
      {#if sets[kindName]?.single_file}
        <div class="p-2 border-t border-zinc-800">
          <button onclick={createFile} title={sets[kindName].single_file} class="w-full flex items-center justify-center gap-1 text-[11px] font-mono px-2 py-1 text-zinc-400 hover:text-zinc-100 border border-zinc-800 rounded"><Plus size={12} />config/{kind.name}.json</button>
        </div>
      {/if}
    {:else if sets[kindName]?.new_file_dir}
      <div class="p-2 border-t border-zinc-800 flex gap-1">
        <input bind:value={newName} placeholder={t("configsets.newFile", lang)} onkeydown={(e) => e.key === "Enter" && createFile()} class="flex-1 min-w-0 text-[11px] font-mono px-1.5 py-1 bg-zinc-900 border border-zinc-800 rounded" />
        <button onclick={createFile} title={t("common.create", lang)} class="px-2 text-zinc-400 hover:text-zinc-100 border border-zinc-800 rounded"><Plus size={12} /></button>
      </div>
    {/if}
  </div>

  <!-- the file -->
  <div class="flex-1 flex flex-col min-w-0">
    <div class="flex items-center gap-2 px-4 py-2 border-b border-zinc-800 bg-zinc-950">
      <span class="text-[11px] font-mono text-zinc-400 truncate flex-1" title={file?.path}>{file ? shortPath(file.path) : ""}</span>
      {#if status}<span class="text-[10px] text-zinc-400">{status}</span>{/if}
      {#if file}
        <button onclick={() => (rawMode ? (rawMode = false) : openRaw())} class="text-[11px] flex items-center gap-1 px-2 py-1 rounded border border-zinc-800 {rawMode ? 'text-zinc-100 bg-zinc-800' : 'text-zinc-400 hover:text-zinc-100'}"><Braces size={12} />JSON</button>
      {/if}
      <button onclick={save} disabled={unsaved.size === 0} class="text-[11px] flex items-center gap-1 px-2 py-1 rounded bg-emerald-600/80 text-white disabled:opacity-40"><Save size={12} />{t("common.save", lang)}</button>
    </div>
    {#if error}<div class="px-4 py-2 text-xs text-red-400">{error}</div>{/if}
    <div class="flex-1 overflow-y-auto p-4">
      {#if !file}
        <div class="text-xs text-zinc-500 max-w-lg leading-relaxed">{kind.schema.description ?? ""}</div>
      {:else if rawMode}
        <textarea bind:value={rawText} spellcheck="false" class="w-full h-[70vh] text-[11px] font-mono p-2 bg-zinc-900 border border-zinc-800 rounded"></textarea>
        <div class="flex items-center gap-2 mt-2">
          <button onclick={applyRaw} class="text-[11px] px-2 py-1 rounded bg-zinc-800 text-zinc-100">{t("configsets.applyJson", lang)}</button>
          {#if rawError}<span class="text-[11px] text-red-400">{rawError}</span>{/if}
        </div>
      {:else}
        {#if kind.schema.description}<div class="text-[11px] text-zinc-500 mb-3 max-w-3xl leading-relaxed">{kind.schema.description}</div>{/if}
        {#if issues.length}
          <div class="mb-3 p-2 rounded border border-yellow-500/30 bg-yellow-500/5 text-[11px] text-yellow-300/90 space-y-0.5">
            <div class="flex items-center gap-1.5 font-semibold"><AlertTriangle size={12} />{t("configsets.issues", lang, [issues.length])}</div>
            {#each issues.slice(0, 20) as issue}<div class="font-mono">{issue.path}: {issue.message}</div>{/each}
          </div>
        {/if}
        {#key file.path}
          <SchemaField container={file} key="data" schema={kind.schema} root={kind.schema} {lang} onchange={changed} required />
        {/key}
      {/if}
    </div>
  </div>
</div>
