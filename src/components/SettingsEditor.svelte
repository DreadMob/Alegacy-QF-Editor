<script lang="ts">
  import { RefreshCw, Search, FolderOpen, Settings as SettingsIcon, FileJson } from "@lucide/svelte";
  import { api, openFolderDialog } from "../lib/fileService";
  import { t, type Lang } from "../lib/i18n";
  import { getVsGamePath, setVsGamePath, clearShapeCache, tryAutoDetectVsPath } from "../lib/shapeStore";
  import FrameworkConfigEditor from "./FrameworkConfigEditor.svelte";

  interface Props { lang: Lang; onSelectFolder?: () => void; currentFolder?: string; }
  let { lang, onSelectFolder, currentFolder = "" }: Props = $props();
  let backupDir = $state("");
  $effect(() => { api.backupFolder().then((p) => backupDir = p).catch(() => {}); });

  let vsGamePath = $state<string>(getVsGamePath());
  let vsPathStatus = $state("");
  let scanning = $state(false);
  let shapeCount = $state<number | null>(null);

  async function browseVsPath() {
    const selected = await openFolderDialog();
    if (!selected) return;
    vsGamePath = selected;
    setVsGamePath(selected);
    clearShapeCache();
    vsPathStatus = t("settings.pathSet", lang);
    setTimeout(() => vsPathStatus = "", 3000);
  }

  async function autoDetectVsPath() {
    scanning = true;
    const found = await tryAutoDetectVsPath();
    if (found) {
      vsGamePath = found;
      vsPathStatus = t("settings.vsFound", lang, [found]);
    } else {
      vsPathStatus = t("settings.notFoundAutomatically", lang);
    }
    setTimeout(() => vsPathStatus = "", 5000);
    scanning = false;
  }

  async function testShapeScan() {
    if (!vsGamePath) return;
    scanning = true;
    try {
      const shapes = await api.scanShapes(vsGamePath);
      shapeCount = shapes.length;
      vsPathStatus = t("settings.found0Shapes", lang, [shapes.length]);
    } catch (e: any) {
      vsPathStatus = `Error: ${e?.message || e}`;
      shapeCount = 0;
    }
    setTimeout(() => vsPathStatus = "", 5000);
    scanning = false;
  }

  function clearVsPath() {
    vsGamePath = "";
    setVsGamePath("");
    clearShapeCache();
    shapeCount = null;
    vsPathStatus = t("settings.pathCleared", lang);
    setTimeout(() => vsPathStatus = "", 3000);
  }
</script>

<div class="h-full flex flex-col">
  <div class="flex items-center gap-3 px-6 py-3 border-b border-zinc-800 bg-zinc-950">
    <h2 class="text-sm font-semibold text-zinc-100 flex items-center gap-2"><SettingsIcon size={16} class="text-amber-400" />{t("app.settings", lang)}</h2>
  </div>

  <div class="flex-1 overflow-y-auto p-6">
    <div class="max-w-2xl space-y-6">
      {#if onSelectFolder}
        <h3 class="text-base font-semibold text-zinc-100 flex items-center gap-2"><FolderOpen size={18} class="text-amber-400" />{t("settings.modFolder", lang)}</h3>
        <div class="bg-zinc-900/50 border border-zinc-800 rounded-lg p-4">
          <p class="text-xs text-zinc-400 leading-relaxed mb-3">
            {t("settings.selectTheQuestPackFolder", lang)}
          </p>
          {#if currentFolder}
            <div class="text-[11px] text-zinc-500 mb-3">{t("settings.currentFolder", lang)}: <span class="font-mono text-zinc-300 select-all break-all">{currentFolder}</span></div>
          {/if}
          <button onclick={onSelectFolder} class="flex items-center gap-2 bg-zinc-800 hover:bg-zinc-700 border border-zinc-700 text-zinc-300 px-3 py-2 rounded-md text-xs font-medium transition-colors">
            <FolderOpen size={14} />
            {t("settings.changeFolder", lang)}
          </button>
        </div>
      {/if}

      {#if backupDir}
        <h3 class="text-base font-semibold text-zinc-100 flex items-center gap-2 pt-4 border-t border-zinc-800"><FolderOpen size={18} class="text-amber-400" />{t("settings.backups", lang)}</h3>
        <div class="bg-zinc-900/50 border border-zinc-800 rounded-lg p-4">
          <p class="text-xs text-zinc-400 leading-relaxed mb-2">{t("settings.backupsDesc", lang)}</p>
          <div class="text-[11px] font-mono text-zinc-300 select-all break-all">{backupDir}</div>
        </div>
      {/if}

      <h3 class="text-base font-semibold text-zinc-100 flex items-center gap-2 {onSelectFolder ? 'pt-4 border-t border-zinc-800' : ''}"><FolderOpen size={18} class="text-amber-400" />{t("settings.vintageStoryGamePath", lang)}</h3>

      <div class="bg-zinc-900/50 border border-zinc-800 rounded-lg p-4 space-y-3">
        <p class="text-xs text-zinc-400 leading-relaxed">
          {lang === "ru"
            ? "Укажите папку установки Vintage Story (где лежит папка assets/). Это позволит редактору автоматически подтягивать все ванильные шейпы (дрифтеры, боуторны, шиверы, животные и т.д.) для выбора в редакторах боссов и NPC."
            : "Point to your Vintage Story installation folder (where the assets/ folder lives). This lets the editor automatically pull all vanilla shapes (drifters, bowtorns, shivers, animals, etc.) for selection in boss and NPC editors."}
        </p>

        <div class="flex items-center gap-2">
          <input
            type="text"
            value={vsGamePath}
            onchange={(e) => { vsGamePath = (e.target as HTMLInputElement).value; setVsGamePath(vsGamePath); clearShapeCache(); }}
            placeholder="C:\Program Files\Vintage Story"
            class="flex-1 text-sm font-mono bg-zinc-950 border border-zinc-800 rounded px-3 py-2 text-zinc-300 focus:border-amber-500/50"
          />
          <button onclick={browseVsPath} class="flex items-center gap-1.5 bg-zinc-800 hover:bg-zinc-700 border border-zinc-700 text-zinc-300 px-3 py-2 rounded-md text-xs font-medium transition-colors">
            <FolderOpen size={14} />{t("settings.browse", lang)}
          </button>
        </div>

        <div class="flex items-center gap-2">
          <button onclick={autoDetectVsPath} disabled={scanning} class="flex items-center gap-1.5 bg-amber-500/10 hover:bg-amber-500/20 border border-amber-500/30 text-amber-400 px-3 py-1.5 rounded-md text-xs font-medium transition-colors disabled:opacity-50">
            {#if scanning}<RefreshCw size={12} class="animate-spin" />{:else}<Search size={12} />{/if}
            {t("settings.autoDetect", lang)}
          </button>
          <button onclick={testShapeScan} disabled={scanning || !vsGamePath} class="flex items-center gap-1.5 bg-emerald-500/10 hover:bg-emerald-500/20 border border-emerald-500/30 text-emerald-400 px-3 py-1.5 rounded-md text-xs font-medium transition-colors disabled:opacity-50">
            {#if scanning}<RefreshCw size={12} class="animate-spin" />{:else}<Search size={12} />{/if}
            {t("settings.testScan", lang)}
          </button>
          {#if vsGamePath}
            <button onclick={clearVsPath} class="ml-auto text-xs text-red-400 hover:text-red-300 transition-colors">
              {t("settings.clear", lang)}
            </button>
          {/if}
        </div>

        {#if vsPathStatus}
          <div class="text-xs text-emerald-400 bg-emerald-500/5 border border-emerald-500/20 rounded px-3 py-1.5">{vsPathStatus}</div>
        {/if}

        {#if shapeCount !== null}
          <div class="text-xs text-zinc-500">
            {t("settings.shapesFound0", lang, [shapeCount])}
          </div>
        {/if}

        {#if !vsGamePath}
          <div class="text-xs text-amber-400/70 bg-amber-500/5 border border-amber-500/20 rounded px-3 py-2">
            {t("settings.noPathSetBossAnd", lang)}
          </div>
        {/if}
      </div>

      <h3 class="text-base font-semibold text-zinc-100 flex items-center gap-2 pt-4 border-t border-zinc-800"><FileJson size={18} class="text-amber-400" />{t("frameworkconfig.frameworkConfigs", lang)}</h3>

      <div class="bg-zinc-900/50 border border-zinc-800 rounded-lg overflow-hidden" style="height: 500px;">
        <FrameworkConfigEditor {lang} />
      </div>
    </div>
  </div>
</div>
