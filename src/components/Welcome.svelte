<script lang="ts">
  import { FileCode2, Skull, ScrollText, Sword, Info, Target, BarChart3, TrendingUp, ShieldCheck, Download, Upload, SearchCheck, Languages } from "@lucide/svelte";
  import { t, type Lang } from "../lib/i18n";
  import { api } from "../lib/fileService";
  import { ATTRIBUTE_NAMES } from "../lib/types";
  import { validateAll, type ValidationIssue } from "../lib/validation";
  import { save, open } from "@tauri-apps/plugin-dialog";

  interface Props { modPath: string; lang: Lang; onSelectFolder: () => void; }
  let { modPath, lang, onSelectFolder }: Props = $props();

  interface Stats {
    item_count: number; boss_count: number; quest_count: number;
    boss_hp_values: number[]; quests_by_category: Record<string, number>;
    items_by_folder: Record<string, number>; attribute_usage: Record<string, number>;
    attribute_ranges: Record<string, [number, number, number]>;
  }

  let stats = $state<Stats | null>(null);
  let loadingStats = $state(false);
  let analyticsError = $state("");
  let validationIssues = $state<ValidationIssue[] | null>(null);
  let validating = $state(false);
  let exporting = $state(false);
  let exportStatus = $state("");
  let locStats = $state<{ total: number; byLocale: Record<string, { filled: number; missing: number; empty: number }> } | null>(null);
  let hardcodeStats = $state<{ total: number; hardcoded: number; fields: { entity: string; code: string; field: string; value: string }[] } | null>(null);

  function isLangKey(s: string): boolean {
    if (!s) return false;
    if (s.includes("<") || s.includes(">")) return false;
    return /^[a-z0-9_-]+:[a-z0-9_-]+/i.test(s);
  }

  function isHardcodedText(s: string): boolean {
    if (!s || s.length < 2) return false;
    if (isLangKey(s)) return false;
    // Looks like plain text (has spaces or non-key characters)
    if (s.includes(" ")) return true;
    // Contains uppercase letters in the middle (not a code)
    if (/[a-z][A-Z]/.test(s)) return true;
    // Contains special chars typical of natural language
    if (/[!?.,;:()]/.test(s) && !s.includes(":")) return true;
    return false;
  }

  async function scanHardcodedKeys(path: string) {
    const fields: { entity: string; code: string; field: string; value: string }[] = [];
    try {
      const [items, bosses, npcs, quests] = await Promise.all([
        api.loadItems(path).catch(() => []),
        api.loadBosses(path).catch(() => []),
        api.loadNpcs(path).catch(() => []),
        api.loadQuests(path).catch(() => []),
      ]);
      // Items: name, description
      for (const item of items as any[]) {
        const code = item.item?.itemCode || item.item?.id || "unknown";
        if (item.item?.name && isHardcodedText(item.item.name)) fields.push({ entity: "item", code, field: "name", value: item.item.name });
        if (item.item?.description && isHardcodedText(item.item.description)) fields.push({ entity: "item", code, field: "description", value: item.item.description });
      }
      // Bosses: name
      for (const boss of bosses as any[]) {
        const code = boss.data?.code || "unknown";
        if (boss.data?.name && isHardcodedText(boss.data.name)) fields.push({ entity: "boss", code, field: "name", value: boss.data.name });
        if (boss.data?.title && isHardcodedText(boss.data.title)) fields.push({ entity: "boss", code, field: "title", value: boss.data.title });
      }
      // NPCs: name, dialogue text entries
      for (const npc of npcs as any[]) {
        const code = npc.code || "unknown";
        if (npc.data?.name && isHardcodedText(npc.data.name)) fields.push({ entity: "npc", code, field: "name", value: npc.data.name });
        if (npc.dialogue?.data?.components) {
          for (const comp of npc.dialogue.data.components) {
            for (const t of (comp.text || [])) {
              if (t.value && isHardcodedText(t.value)) fields.push({ entity: "npc", code, field: `dialogue.${comp.code}.text`, value: t.value });
            }
          }
        }
      }
      // Quests: stageTitleLangKey
      for (const quest of quests as any[]) {
        const code = quest.data?.id || "unknown";
        if (quest.data?.stages) {
          for (let i = 0; i < quest.data.stages.length; i++) {
            const stage = quest.data.stages[i];
            if (stage.stageTitleLangKey && isHardcodedText(stage.stageTitleLangKey)) fields.push({ entity: "quest", code, field: `stage[${i}].title`, value: stage.stageTitleLangKey });
          }
        }
      }
    } catch (e) { console.error("Hardcode scan error:", e); }
    const total = fields.length;
    hardcodeStats = { total, hardcoded: total, fields };
  }

  async function loadStats(path: string) {
    loadingStats = true;
    analyticsError = "";
    try {
      const timeout = new Promise((_, reject) => setTimeout(() => reject(new Error("Timeout")), 10000));
      const [statsResult, langResult] = await Promise.all([
        Promise.race([api.loadAnalytics(path), timeout]) as Promise<Stats>,
        api.loadLocalization(path).catch(() => []),
      ]);
      stats = statsResult;
      // Compute localization stats
      if (langResult && langResult.length > 0) {
        const byLocale: Record<string, { filled: number; missing: number; empty: number }> = {};
        const allKeys = new Set<string>();
        const localeKeys = new Map<string, Set<string>>();
        
        // First pass: collect all keys per locale
        for (const lf of langResult) {
          if (!localeKeys.has(lf.locale)) localeKeys.set(lf.locale, new Set());
          if (lf.data && typeof lf.data === "object") {
            for (const [key, value] of Object.entries(lf.data)) {
              if (key.startsWith("_")) continue;
              allKeys.add(key);
              if (value && value !== "") {
                localeKeys.get(lf.locale)!.add(key);
              }
            }
          }
        }
        
        // Second pass: compute stats relative to total keys
        const totalKeys = allKeys.size;
        for (const [locale, keys] of localeKeys) {
          const filled = keys.size;
          const missing = totalKeys - filled;
          // Count explicitly empty values (key exists but value is "")
          let emptyCount = 0;
          for (const lf of langResult) {
            if (lf.locale !== locale || !lf.data) continue;
            for (const [key, value] of Object.entries(lf.data)) {
              if (key.startsWith("_")) continue;
              if (value === "" || value === null) emptyCount++;
            }
          }
          byLocale[locale] = { filled, missing, empty: emptyCount };
        }
        
        locStats = { total: totalKeys, byLocale };
      }
      // Scan for hardcoded keys
      scanHardcodedKeys(path);
    } catch (e: any) {
      console.error("Analytics error:", e);
      analyticsError = String(e?.message || e);
      stats = null;
    }
    loadingStats = false;
  }

  async function runValidation() {
    if (!modPath) return;
    validating = true;
    try {
      const [quests, bosses, npcs, items, localization, encounters] = await Promise.all([
        api.loadQuests(modPath),
        api.loadBosses(modPath),
        api.loadNpcs(modPath),
        api.loadItems(modPath),
        api.loadLocalization(modPath),
        api.loadEncounters(modPath).catch(() => []),
      ]);
      validationIssues = validateAll({
        quests, bosses, items,
        npcs: npcs.map((n: any) => ({ path: n.path, data: n.data, questGiver: n.quest_giver })),
        langFiles: localization.map((f: any) => ({ path: f.path, locale: f.locale, data: f.data })),
        encounters,
      });
    } catch (e: any) {
      validationIssues = [{ severity: "error", entityType: "system", entityId: "", field: "", message: `Validation failed: ${e?.message || e}` }];
    }
    validating = false;
  }

  async function exportPack() {
    if (!modPath) return;
    exporting = true;
    exportStatus = "";
    try {
      const outputPath = await save({
        title: t("welcome.saveQuestPack", lang),
        filters: [{ name: "ZIP Archive", extensions: ["zip"] }],
      });
      if (!outputPath) { exporting = false; return; }
      await api.exportQuestPack(modPath, outputPath);
      exportStatus = `✓ ${t("validation.exported", lang)}: ${outputPath}`;
      setTimeout(() => exportStatus = "", 5000);
    } catch (e: any) {
      exportStatus = `Error: ${e?.message || e}`;
    }
    exporting = false;
  }

  let importStatus = $state("");

  async function importJson() {
    if (!modPath) return;
    importStatus = "";
    try {
      const filePath = await open({
        title: t("welcome.importJson", lang),
        filters: [{ name: "JSON", extensions: ["json"] }],
      });
      if (!filePath) return;
      const sourcePath = filePath as string;
      const targetPath = await api.importJsonIntoMod(modPath, sourcePath);
      const fileName = targetPath.split(/[\\/]/).pop() || "imported.json";
      importStatus = `✓ ${t("welcome.imported", lang)}: ${fileName}`;
      setTimeout(() => importStatus = "", 5000);
      // Reload stats
      loadStats(modPath);
    } catch (e: any) {
      importStatus = `Error: ${e?.message || e}`;
      setTimeout(() => importStatus = "", 5000);
    }
  }

  function getAttrName(attr: string): string {
    const entry = ATTRIBUTE_NAMES[attr];
    if (!entry) return attr;
    return entry[lang] || entry["en"] || attr;
  }

  function barWidth(value: number, max: number): number {
    return max > 0 ? Math.max(2, (value / max) * 100) : 0;
  }

  $effect(() => { if (modPath) loadStats(modPath); });
</script>

<div class="h-full overflow-y-auto p-8">
  <div class="max-w-6xl mx-auto space-y-8">
    <!-- Header -->
    <div class="flex items-center gap-4">
      <img src="/logo.png" alt="AQF" class="w-12 h-12 rounded-lg" />
      <div>
        <h1 class="text-2xl font-semibold text-zinc-100 tracking-tight">{t("welcome.title", lang)}</h1>
        <p class="text-sm text-zinc-400">{t("welcome.subtitle", lang)}</p>
      </div>
    </div>

    {#if !modPath}
      <div class="bg-zinc-900 border border-zinc-800 rounded-lg p-6 text-center">
        <p class="text-zinc-200 text-sm font-medium mb-2">{t("welcome.selectPrompt", lang)}</p>
        <p class="text-zinc-400 text-xs max-w-xl mx-auto mb-2 leading-relaxed">{t("welcome.selectHelp", lang)}</p>
        <p class="text-zinc-500 text-[11px] font-mono mb-2">{t("welcome.selectExample", lang)}</p>
        <p class="text-zinc-500 text-xs mb-4">{t("welcome.noPackYet", lang)}</p>
        <button onclick={onSelectFolder} class="bg-amber-500/10 hover:bg-amber-500/20 text-amber-400 px-4 py-2 rounded-md text-sm font-medium transition-colors border border-amber-500/30">{t("app.selectFolder", lang)}</button>
      </div>
    {:else if loadingStats}
      <div class="text-zinc-500 text-sm">Loading analytics... <button onclick={() => { loadingStats = false; }} class="text-amber-400 underline ml-2">skip</button></div>
    {:else if analyticsError}
      <div class="text-red-400 text-sm bg-red-500/10 border border-red-500/30 rounded p-3">{analyticsError}</div>
    {:else if stats}
      <!-- Stats Cards -->
      <div class="grid grid-cols-2 sm:grid-cols-4 gap-4">
        <div class="bg-zinc-900 border border-zinc-800 rounded-lg p-4">
          <div class="flex items-center gap-3"><Sword size={18} class="text-amber-400" /><div><div class="text-2xl font-bold text-zinc-100">{stats.item_count}</div><div class="text-[11px] text-zinc-500">{t("welcome.itemConfigs", lang)}</div></div></div>
        </div>
        <div class="bg-zinc-900 border border-zinc-800 rounded-lg p-4">
          <div class="flex items-center gap-3"><Skull size={18} class="text-red-400" /><div><div class="text-2xl font-bold text-zinc-100">{stats.boss_count}</div><div class="text-[11px] text-zinc-500">{t("welcome.bossConfigs", lang)}</div></div></div>
        </div>
        <div class="bg-zinc-900 border border-zinc-800 rounded-lg p-4">
          <div class="flex items-center gap-3"><ScrollText size={18} class="text-emerald-400" /><div><div class="text-2xl font-bold text-zinc-100">{stats.quest_count}</div><div class="text-[11px] text-zinc-500">{t("welcome.activeQuests", lang)}</div></div></div>
        </div>
      </div>

      <!-- Hardcoded Keys Detection -->
      {#if hardcodeStats}
        <div class="bg-zinc-900 border border-zinc-800 rounded-lg p-5">
          <div class="flex items-center gap-2 mb-3">
            <SearchCheck size={15} strokeWidth={1.75} class="text-amber-500/80" />
            <h3 class="text-sm font-semibold text-zinc-200">{t("welcome.hardcodedText", lang)}</h3>
            <span class="text-xs text-zinc-500 ml-auto">
              {#if hardcodeStats.total === 0}
                <span class="text-emerald-400">{t("welcome.allClean", lang)}</span>
              {:else}
                {hardcodeStats.total} {t("welcome.fieldsWithTextInsteadOf", lang)}
              {/if}
            </span>
          </div>
          {#if hardcodeStats.total > 0}
            <div class="space-y-1.5 max-h-48 overflow-y-auto">
              {#each hardcodeStats.fields as f}
                <div class="flex items-center gap-2 text-xs bg-zinc-950/50 border border-zinc-800 rounded px-2.5 py-1.5">
                  <span class="text-[9px] font-bold uppercase shrink-0 {f.entity === 'item' ? 'text-amber-400' : f.entity === 'boss' ? 'text-red-400' : f.entity === 'npc' ? 'text-emerald-400' : 'text-purple-400'}">{f.entity}</span>
                  <span class="font-mono text-zinc-500 text-[10px] shrink-0">{f.code}</span>
                  <span class="text-zinc-600 text-[10px] shrink-0">→</span>
                  <span class="text-zinc-400 text-[10px] shrink-0">{f.field}</span>
                  <span class="text-amber-400/80 text-[10px] truncate ml-auto" title={f.value}>{f.value.length > 50 ? f.value.slice(0, 50) + "..." : f.value}</span>
                </div>
              {/each}
            </div>
            <div class="text-[10px] text-zinc-600 mt-2">
              {t("welcome.theseFieldsShouldContainA", lang)}
            </div>
          {:else}
            <div class="text-xs text-zinc-500">{t("welcome.allFieldsUseLocalizationKeys", lang)}</div>
          {/if}
        </div>
      {/if}

      <!-- Actions: Validate & Export -->
      <div class="flex items-center gap-3">
        <button
          onclick={runValidation}
          disabled={validating}
          class="flex items-center gap-2 bg-amber-500/10 hover:bg-amber-500/20 border border-amber-500/30 text-amber-400 px-4 py-2 rounded-md text-sm font-medium transition-colors disabled:opacity-50"
        >
          <ShieldCheck size={16} />
          {validating ? t("common.validating", lang) : t("common.validate", lang)}
        </button>
        <button
          onclick={exportPack}
          disabled={exporting}
          class="flex items-center gap-2 bg-amber-500/10 hover:bg-amber-500/20 border border-amber-500/30 text-amber-400 px-4 py-2 rounded-md text-sm font-medium transition-colors disabled:opacity-50"
        >
          <Download size={16} />
          {exporting ? t("common.exporting", lang) : t("validation.exportZip", lang)}
        </button>
        <button
          onclick={importJson}
          class="flex items-center gap-2 bg-purple-500/10 hover:bg-purple-500/20 border border-purple-500/30 text-purple-400 px-4 py-2 rounded-md text-sm font-medium transition-colors"
        >
          <Upload size={16} />
          {t("welcome.importJson2", lang)}
        </button>
        {#if exportStatus}
          <span class="text-xs {exportStatus.startsWith('Error') ? 'text-red-400' : 'text-emerald-400'}">{exportStatus}</span>
        {/if}
        {#if importStatus}
          <span class="text-xs {importStatus.startsWith('Error') ? 'text-red-400' : 'text-emerald-400'}">{importStatus}</span>
        {/if}
      </div>

      <!-- Validation Results -->
      {#if validationIssues !== null}
        <div class="bg-zinc-900 border border-zinc-800 rounded-lg p-5">
          <div class="flex items-center gap-3 mb-3">
            <span class="text-sm font-semibold text-zinc-100">{t("welcome.validationResults", lang)}</span>
            {#if validationIssues.length === 0}
              <span class="text-[10px] bg-emerald-500/10 text-emerald-400 px-2 py-0.5 rounded border border-emerald-500/20">✓ OK</span>
            {:else}
              <span class="text-[10px] bg-red-500/10 text-red-400 px-2 py-0.5 rounded border border-red-500/20">{validationIssues.filter(i => i.severity === "error").length} err</span>
              <span class="text-[10px] bg-amber-500/10 text-amber-400 px-2 py-0.5 rounded border border-amber-500/20">{validationIssues.filter(i => i.severity === "warning").length} warn</span>
            {/if}
            <button onclick={() => validationIssues = null} class="ml-auto text-zinc-500 hover:text-zinc-300 text-xs">✕</button>
          </div>
          {#if validationIssues.length > 0}
            <div class="space-y-1 max-h-64 overflow-y-auto">
              {#each validationIssues.slice(0, 200) as issue}
                <div class="flex items-start gap-2 text-xs">
                  <span class="shrink-0 mt-[5px] w-1.5 h-1.5 rounded-full {issue.severity === "error" ? "bg-red-400" : issue.severity === "info" ? "bg-sky-400" : "bg-amber-400"}"></span>
                  <span class="font-mono text-zinc-500 shrink-0">{issue.entityType}:{issue.entityId}</span>
                  <span class="text-zinc-300">{issue.message}</span>
                  {#if issue.missingKey}<span class="font-mono text-red-400/70">{issue.missingKey}</span>{/if}
                </div>
              {/each}
              {#if validationIssues.length > 200}
                <div class="text-[10px] text-zinc-500 pt-1">+{validationIssues.length - 200} {t("welcome.moreSeeTheValidationTab", lang)}</div>
              {/if}
            </div>
          {/if}
        </div>
      {/if}

      <!-- Localization Progress -->
      {#if locStats && Object.keys(locStats.byLocale).length > 0}
        <div class="bg-zinc-900 border border-zinc-800 rounded-lg p-5">
          <div class="flex items-center gap-2 mb-3">
            <Languages size={15} strokeWidth={1.75} class="text-amber-500/80" />
            <h3 class="text-sm font-semibold text-zinc-200">{t("welcome.localizationProgress", lang)}</h3>
            <span class="text-xs text-zinc-500 ml-auto">{locStats.total} {t("welcome.uniqueKeys", lang)}</span>
          </div>
          <div class="space-y-2.5">
            {#each Object.entries(locStats.byLocale).sort((a, b) => b[1].filled - a[1].filled) as [locale, info]}
              {@const pct = locStats.total > 0 ? Math.round((info.filled / locStats.total) * 100) : 0}
              <div class="flex items-center gap-3">
                <span class="text-xs font-bold text-zinc-300 uppercase w-8">{locale}</span>
                <div class="flex-1 h-5 bg-zinc-800 rounded-md overflow-hidden relative">
                  <div class="h-full rounded-md transition-all {pct === 100 ? 'bg-emerald-500/70' : pct > 80 ? 'bg-amber-500/60' : pct > 50 ? 'bg-amber-500/60' : 'bg-red-500/50'}" style="width: {pct}%"></div>
                  <span class="absolute inset-0 flex items-center justify-center text-[10px] font-semibold text-zinc-200">{pct}%</span>
                </div>
                <div class="text-right w-28">
                  <span class="text-xs text-zinc-300">{info.filled}/{locStats.total}</span>
                  {#if info.missing > 0}
                    <span class="text-[10px] text-red-400 ml-1">(-{info.missing})</span>
                  {/if}
                  {#if info.empty > 0}
                    <span class="text-[10px] text-amber-400 ml-1">(⚠{info.empty})</span>
                  {/if}
                </div>
              </div>
            {/each}
          </div>
          <div class="flex items-center gap-4 mt-3 text-[10px] text-zinc-600">
            <span class="flex items-center gap-1"><span class="w-2 h-2 rounded-sm bg-emerald-500/70"></span> {t("welcome.translated", lang)}</span>
            <span class="flex items-center gap-1"><span class="text-red-400">-N</span> {t("welcome.missing", lang)}</span>
            <span class="flex items-center gap-1"><span class="text-amber-400">⚠N</span> {t("welcome.emptyValue", lang)}</span>
          </div>
        </div>
      {/if}

      <!-- Charts Row -->
      <div class="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <!-- Boss HP Distribution -->
        {#if stats.boss_hp_values.length > 0}
          <div class="bg-zinc-900 border border-zinc-800 rounded-lg p-5">
            <div class="flex items-center gap-2 mb-4">
              <BarChart3 size={16} class="text-red-400" />
              <h3 class="text-sm font-semibold text-zinc-200">{t("welcome.bossHpDistribution", lang)}</h3>
            </div>
            <div class="flex items-end gap-1 h-32">
              {#each stats.boss_hp_values as hp, i}
                <div class="flex-1 flex flex-col items-center justify-end h-full">
                  <div class="w-full bg-gradient-to-t from-red-500/60 to-red-400/30 rounded-t" style="height: {barWidth(hp, Math.max(...stats.boss_hp_values))}%"></div>
                </div>
              {/each}
            </div>
            <div class="flex justify-between text-[10px] text-zinc-500 mt-2">
              <span>Min: {Math.min(...stats.boss_hp_values)}</span>
              <span>Avg: {Math.round((stats.boss_hp_values.reduce((a,b)=>a+b,0)/stats.boss_hp_values.length))}</span>
              <span>Max: {Math.max(...stats.boss_hp_values)}</span>
            </div>
          </div>
        {/if}

        <!-- Quests by Category -->
        {#if Object.keys(stats.quests_by_category).length > 0}
          <div class="bg-zinc-900 border border-zinc-800 rounded-lg p-5">
            <div class="flex items-center gap-2 mb-4">
              <ScrollText size={16} class="text-emerald-400" />
              <h3 class="text-sm font-semibold text-zinc-200">{t("welcome.questsByCategory", lang)}</h3>
            </div>
            <div class="space-y-2">
              {#each Object.entries(stats.quests_by_category).sort((a, b) => b[1] - a[1]) as [cat, count]}
                {@const maxCount = Math.max(...Object.values(stats.quests_by_category))}
                <div class="flex items-center gap-3">
                  <span class="text-xs text-zinc-400 w-24 truncate font-mono">{cat}</span>
                  <div class="flex-1 h-5 bg-zinc-800 rounded overflow-hidden">
                    <div class="h-full bg-emerald-500/40 rounded" style="width: {barWidth(count, maxCount)}%"></div>
                  </div>
                  <span class="text-xs text-zinc-500 w-8 text-right">{count}</span>
                </div>
              {/each}
            </div>
          </div>
        {/if}
      </div>

      <!-- Attribute Balance Analysis -->
      <div class="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <!-- Top Attributes -->
        <div class="bg-zinc-900 border border-zinc-800 rounded-lg p-5">
          <div class="flex items-center gap-2 mb-4">
            <TrendingUp size={16} class="text-amber-400" />
            <h3 class="text-sm font-semibold text-zinc-200">{t("welcome.attributeUsage", lang)}</h3>
          </div>
          <div class="space-y-2">
            {#each Object.entries(stats.attribute_usage).sort((a,b)=>b[1]-a[1]).slice(0,10) as [attr, count]}
              {@const maxCount = Object.entries(stats.attribute_usage).sort((a,b)=>b[1]-a[1]).slice(0,10)[0]?.[1] || 1}
              <div class="flex items-center gap-3">
                <span class="text-xs text-zinc-400 w-32 truncate">{getAttrName(attr)}</span>
                <div class="flex-1 h-4 bg-zinc-800 rounded overflow-hidden">
                  <div class="h-full bg-amber-500/40 rounded" style="width: {barWidth(count, maxCount)}%"></div>
                </div>
                <span class="text-[10px] text-zinc-500 w-6 text-right">{count}</span>
              </div>
            {/each}
          </div>
        </div>

        <!-- Attribute Ranges (Balance View) -->
        <div class="bg-zinc-900 border border-zinc-800 rounded-lg p-5">
          <div class="flex items-center gap-2 mb-4">
            <BarChart3 size={16} class="text-amber-400" />
            <h3 class="text-sm font-semibold text-zinc-200">{t("welcome.attributeRangesBalance", lang)}</h3>
          </div>
          <div class="space-y-2.5 max-h-64 overflow-y-auto">
            {#each Object.entries(stats.attribute_ranges).sort((a, b) => (stats!.attribute_usage[b[0]]||0) - (stats!.attribute_usage[a[0]]||0)).slice(0, 12) as [attr, range]}
              <div class="flex items-center gap-2">
                <span class="text-[10px] text-zinc-400 w-28 truncate">{getAttrName(attr)}</span>
                <div class="flex-1 relative h-3 bg-zinc-800 rounded">
                  <div class="absolute top-0 h-full bg-amber-500/30 rounded" style="left: {Math.max(0, (range[0] / Math.max(Math.abs(range[0]), Math.abs(range[1]), 1)) * 50 + 50)}%; width: {Math.min(100, ((range[1] - range[0] || 1) / Math.max(Math.abs(range[0]), Math.abs(range[1]), 1)) * 50)}%"></div>
                  <div class="absolute top-0 h-full w-0.5 bg-amber-400" style="left: {Math.max(0, Math.min(100, (range[2] / Math.max(Math.abs(range[0]), Math.abs(range[1]), 1)) * 50 + 50))}%"></div>
                </div>
                <span class="text-[9px] text-zinc-600 w-20 text-right font-mono">{range[0].toFixed(2)}..{range[1].toFixed(2)}</span>
              </div>
            {/each}
          </div>
        </div>
      </div>

      <!-- Items by Folder -->
      {#if Object.keys(stats.items_by_folder).length > 1}
        <div class="bg-zinc-900 border border-zinc-800 rounded-lg p-5">
          <div class="flex items-center gap-2 mb-4">
            <Sword size={16} class="text-amber-400" />
            <h3 class="text-sm font-semibold text-zinc-200">{t("welcome.itemsByGroup", lang)}</h3>
          </div>
          <div class="flex items-end gap-4 h-24">
            {#each Object.entries(stats.items_by_folder) as [folder, count]}
              {@const maxCount = Math.max(...Object.values(stats.items_by_folder))}
              <div class="flex-1 flex flex-col items-center">
                <div class="w-full bg-amber-500/40 rounded-t" style="height: {barWidth(count, maxCount)}%"></div>
                <span class="text-[10px] text-zinc-500 mt-1 truncate w-full text-center">{folder}</span>
                <span class="text-[10px] text-zinc-600">{count}</span>
              </div>
            {/each}
          </div>
        </div>
      {/if}

      <!-- Tips -->
      <div class="border border-zinc-800 bg-zinc-900/30 rounded-lg p-5">
        <div class="flex items-center gap-2 mb-3"><Info size={16} class="text-zinc-400" /><h3 class="text-sm font-medium text-zinc-200">{t("welcome.tips", lang)}</h3></div>
        <ul class="space-y-1.5">
          <li class="flex items-start gap-2 text-sm text-zinc-400"><span class="text-zinc-600 mt-0.5">•</span><span>{t("welcome.tip1", lang)}</span></li>
          <li class="flex items-start gap-2 text-sm text-zinc-400"><span class="text-zinc-600 mt-0.5">•</span><span>{t("welcome.tip2", lang)}</span></li>
          <li class="flex items-start gap-2 text-sm text-zinc-400"><span class="text-zinc-600 mt-0.5">•</span><span>{t("welcome.tip3", lang)}</span></li>
        </ul>
      </div>
    {/if}
  </div>
</div>
