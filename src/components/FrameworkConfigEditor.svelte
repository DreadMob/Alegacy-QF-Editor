<script lang="ts">
  import { RefreshCw, Save, AlertCircle, FileJson, FolderOpen, Search } from "@lucide/svelte";
  import { api, saveJsonFile } from "../lib/fileService";
  import { t, type Lang } from "../lib/i18n";
  import { onEditorSave } from "../lib/useSaveShortcut";
  import { open } from "@tauri-apps/plugin-dialog";

  interface Props { lang: Lang; }
  let { lang }: Props = $props();

  let frameworkPath = $state<string>(localStorage.getItem("alegacy-framework-path") || "");
  let configs = $state<{ path: string; relative_path: string; data: any }[]>([]);
  let loading = $state(false);
  let error = $state("");
  let selected = $state<number>(-1);
  let unsavedChanges = $state<Set<string>>(new Set());
  let saveStatus = $state("");
  let searchText = $state("");

  let current = $derived.by(() => selected >= 0 && selected < configs.length ? configs[selected] : null);

  let filtered = $derived.by(() => {
    if (!searchText) return configs;
    const q = searchText.toLowerCase();
    return configs.filter(c => c.relative_path.toLowerCase().includes(q));
  });

  async function selectFrameworkFolder() {
    const result = await open({ directory: true, title: lang === "ru" ? "Выберите папку фреймворка" : "Select framework folder" });
    if (result) {
      frameworkPath = result as string;
      localStorage.setItem("alegacy-framework-path", frameworkPath);
      await load();
    }
  }

  async function load() {
    if (!frameworkPath) return;
    loading = true; error = "";
    try {
      configs = await api.loadFrameworkConfigs(frameworkPath);
      if (configs.length > 0 && selected < 0) selected = 0;
      if (configs.length === 0) error = lang === "ru" ? "Конфиги не найдены" : "No configs found";
    } catch (e: any) { error = e?.message || e; }
    loading = false;
  }

  function markChanged() {
    if (!current) return;
    unsavedChanges.add(current.path);
    unsavedChanges = new Set(unsavedChanges);
    configs = [...configs];
  }

  function updateField(key: string, value: any) {
    if (!current) return;
    current.data[key] = value;
    markChanged();
  }

  function addField() {
    if (!current) return;
    const key = prompt(lang === "ru" ? "Имя поля:" : "Field name:");
    if (!key) return;
    current.data[key] = "";
    markChanged();
  }

  function removeField(key: string) {
    if (!current) return;
    delete current.data[key];
    markChanged();
  }

  async function save() {
    saveStatus = "...";
    try {
      for (const path of unsavedChanges) {
        const cfg = configs.find(c => c.path === path);
        if (cfg) await saveJsonFile(cfg.path, cfg.data, false);
      }
      unsavedChanges = new Set();
      saveStatus = t("bosses.saved", lang);
      setTimeout(() => saveStatus = "", 3000);
    } catch (e: any) { saveStatus = `Error: ${e?.message || e}`; }
  }

  $effect(() => { if (frameworkPath) load(); });
  $effect(() => onEditorSave(save));
</script>

<div class="h-full flex flex-col">
  <div class="flex items-center gap-3 px-6 py-3 border-b border-zinc-800 bg-zinc-950">
    <h2 class="text-sm font-semibold text-zinc-100">{lang === "ru" ? "Конфиги фреймворка" : "Framework Configs"}</h2>
    <span class="text-xs text-zinc-500">{configs.length}</span>
    <div class="ml-auto flex items-center gap-2">
      <button onclick={selectFrameworkFolder} class="flex items-center gap-1.5 bg-zinc-900 hover:bg-zinc-800 border border-zinc-800 text-zinc-300 px-3 py-1.5 rounded-md text-xs font-medium transition-colors"><FolderOpen size={13} />{lang === "ru" ? "Папка" : "Folder"}</button>
      <button onclick={load} disabled={loading || !frameworkPath} class="flex items-center gap-1.5 bg-zinc-900 hover:bg-zinc-800 border border-zinc-800 text-zinc-300 px-3 py-1.5 rounded-md text-xs font-medium transition-colors disabled:opacity-50"><RefreshCw size={13} class={loading ? "animate-spin" : ""} /></button>
      {#if unsavedChanges.size > 0}
        <button onclick={save} class="flex items-center gap-1.5 bg-blue-500/10 hover:bg-blue-500/20 border border-blue-500/30 text-blue-400 px-3 py-1.5 rounded-md text-xs font-medium transition-colors"><Save size={13} />{t("quests.save", lang)}</button>
      {/if}
    </div>
  </div>
  {#if saveStatus}<div class="px-6 py-1.5 text-xs text-emerald-400 bg-emerald-500/5 border-b border-emerald-500/20">{saveStatus}</div>{/if}
  {#if error}<div class="mx-6 mt-3 flex items-start gap-2 bg-red-500/10 border border-red-500/30 rounded-md p-3 text-sm text-red-400"><AlertCircle size={16} class="shrink-0 mt-0.5" /><span>{error}</span></div>{/if}

  {#if !frameworkPath}
    <div class="flex-1 flex flex-col items-center justify-center text-zinc-500 gap-4">
      <FileJson size={48} class="text-zinc-700" />
      <p class="text-sm">{lang === "ru" ? "Выберите папку фреймворка для начала" : "Select framework folder to start"}</p>
      <button onclick={selectFrameworkFolder} class="flex items-center gap-2 bg-blue-500/10 hover:bg-blue-500/20 border border-blue-500/30 text-blue-400 px-4 py-2 rounded-md text-sm font-medium transition-colors"><FolderOpen size={16} />{lang === "ru" ? "Выбрать папку" : "Select folder"}</button>
    </div>
  {:else if loading}
    <div class="flex-1 flex items-center justify-center text-zinc-500 text-sm"><RefreshCw size={16} class="animate-spin mr-2" /></div>
  {:else if configs.length > 0}
    <div class="flex-1 flex overflow-hidden">
      <div class="w-72 border-r border-zinc-800 bg-zinc-950 flex flex-col overflow-hidden">
        <div class="p-2 border-b border-zinc-800">
          <div class="relative">
            <Search size={12} class="absolute left-2.5 top-1/2 -translate-y-1/2 text-zinc-600" />
            <input type="text" placeholder={lang === "ru" ? "Поиск..." : "Search..."} bind:value={searchText} class="w-full pl-7 pr-2 py-1.5 text-xs bg-zinc-900 border border-zinc-800 rounded text-zinc-300 placeholder:text-zinc-600 focus:outline-none focus:border-zinc-700" />
          </div>
        </div>
        <div class="flex-1 overflow-y-auto p-2 space-y-0.5">
          {#each filtered as cfg, idx}
            {@const realIdx = configs.indexOf(cfg)}
            <button onclick={() => selected = realIdx} class="w-full flex items-center gap-2 px-3 py-2 rounded-md text-xs transition-colors {selected === realIdx ? 'bg-blue-500/10 text-blue-400 border border-blue-500/30' : 'text-zinc-400 hover:bg-zinc-900 hover:text-zinc-200 border border-transparent'} {unsavedChanges.has(cfg.path) ? '!border-emerald-500/40' : ''}">
              <FileJson size={12} class="shrink-0 text-zinc-600" />
              <span class="truncate font-mono text-[11px]">{cfg.relative_path}</span>
            </button>
          {/each}
        </div>
      </div>

      <div class="flex-1 overflow-y-auto p-6">
        {#if current}
          <div class="max-w-3xl space-y-4">
            <div class="flex items-center gap-3 mb-2">
              <FileJson size={18} class="text-zinc-400" />
              <h3 class="text-sm font-semibold text-zinc-100 font-mono">{current.relative_path}</h3>
            </div>
            <div class="text-[10px] text-zinc-600 font-mono border-b border-zinc-800 pb-2">{current.path}</div>

            <div class="space-y-2">
              {#each Object.entries(current.data) as [key, value]}
                <div class="flex items-start gap-2 bg-zinc-900 border border-zinc-800 rounded-md p-3">
                  <div class="flex-1 min-w-0">
                    <div class="text-[10px] text-zinc-500 uppercase mb-1">{key}</div>
                    {#if typeof value === "string"}
                      {#if value.length > 60}
                        <textarea value={value} onchange={(e) => updateField(key, (e.target as HTMLTextAreaElement).value)} class="w-full text-xs font-mono bg-zinc-950 border border-zinc-800 rounded px-2 py-1.5 text-zinc-300 focus:outline-none focus:border-zinc-700" rows="3"></textarea>
                      {:else}
                        <input type="text" value={value} onchange={(e) => updateField(key, (e.target as HTMLInputElement).value)} class="w-full text-xs font-mono bg-zinc-950 border border-zinc-800 rounded px-2 py-1.5 text-zinc-300 focus:outline-none focus:border-zinc-700" />
                      {/if}
                    {:else if typeof value === "number"}
                      <input type="number" value={value} onchange={(e) => updateField(key, parseFloat((e.target as HTMLInputElement).value))} class="w-full text-xs font-mono bg-zinc-950 border border-zinc-800 rounded px-2 py-1.5 text-zinc-300 focus:outline-none focus:border-zinc-700" />
                    {:else if typeof value === "boolean"}
                      <button onclick={() => updateField(key, !value)} class="text-xs px-2 py-1 rounded border border-zinc-700 {value ? 'bg-emerald-500/10 text-emerald-400 border-emerald-500/30' : 'bg-zinc-800 text-zinc-400'}">{value ? "true" : "false"}</button>
                    {:else if Array.isArray(value)}
                      <textarea value={JSON.stringify(value, null, 2)} onchange={(e) => { try { updateField(key, JSON.parse((e.target as HTMLTextAreaElement).value)); } catch {} }} class="w-full text-xs font-mono bg-zinc-950 border border-zinc-800 rounded px-2 py-1.5 text-zinc-300 focus:outline-none focus:border-zinc-700" rows="4"></textarea>
                    {:else if value && typeof value === "object"}
                      <textarea value={JSON.stringify(value, null, 2)} onchange={(e) => { try { updateField(key, JSON.parse((e.target as HTMLTextAreaElement).value)); } catch {} }} class="w-full text-xs font-mono bg-zinc-950 border border-zinc-800 rounded px-2 py-1.5 text-zinc-300 focus:outline-none focus:border-zinc-700" rows="6"></textarea>
                    {/if}
                  </div>
                  <button onclick={() => removeField(key)} class="p-1 text-zinc-600 hover:text-red-400 rounded shrink-0"><RefreshCw size={12} /></button>
                </div>
              {/each}
            </div>

            <button onclick={addField} class="text-xs text-zinc-500 hover:text-zinc-300 border border-dashed border-zinc-800 hover:border-zinc-700 rounded-md px-3 py-2 w-full transition-colors">+ {lang === "ru" ? "Добавить поле" : "Add field"}</button>
          </div>
        {/if}
      </div>
    </div>
  {:else}
    <div class="flex-1 flex flex-col items-center justify-center text-zinc-500 gap-3">
      <FileJson size={48} class="text-zinc-700" />
      <p class="text-sm">{lang === "ru" ? "Конфиги не найдены в выбранной папке" : "No configs found in selected folder"}</p>
      <p class="text-xs text-zinc-600">{frameworkPath}</p>
    </div>
  {/if}
</div>
