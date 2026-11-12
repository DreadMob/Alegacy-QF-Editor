<script lang="ts">
  import { AlertCircle, AlertTriangle, RefreshCw, ChevronDown, ChevronRight, Key, Link, Copy, Info, ShieldCheck } from "@lucide/svelte";
  import { api } from "../lib/fileService";
  import { validateAll, type ValidationIssue } from "../lib/validation";
  import { t, type Lang } from "../lib/i18n";

  interface Props { modPath: string; lang: Lang; onNavigate?: (view: string, filter?: string) => void; }
  let { modPath, lang, onNavigate }: Props = $props();

  const typeToView: Record<string, string> = {
    quest: "quests", item: "items", boss: "bosses", npc: "npcs",
    encounter: "encounters", localization: "localization",
  };
  function navigateTo(issue: ValidationIssue) {
    const view = typeToView[issue.entityType];
    if (view && onNavigate) onNavigate(view, issue.entityId !== "(empty)" && issue.entityId !== "*" ? issue.entityId : undefined);
  }

  let issues = $state<ValidationIssue[]>([]);
  let loading = $state(false);
  let expandedTypes = $state<Set<string>>(new Set(["error"]));

  let errorCount = $derived(issues.filter(i => i.severity === "error").length);
  let warningCount = $derived(issues.filter(i => i.severity === "warning").length);

  // Group issues by type
  let groupedIssues = $derived.by(() => {
    const groups = new Map<string, ValidationIssue[]>();
    for (const issue of issues) {
      const key = `${issue.severity}:${issue.entityType}`;
      if (!groups.has(key)) groups.set(key, []);
      groups.get(key)!.push(issue);
    }
    return groups;
  });

  // Group missing lang keys separately for easy overview
  let missingLangKeys = $derived(issues.filter(i => i.missingKey && (i.field === "missing_key" || i.message.includes("Lang key not found"))));

  async function runValidation() {
    if (!modPath) return;
    loading = true;
    try {
      const [items, bosses, quests, npcs, langFilesRaw, encounters] = await Promise.all([
        api.loadItems(modPath).catch(() => []),
        api.loadBosses(modPath).catch(() => []),
        api.loadQuests(modPath).catch(() => []),
        api.loadNpcs(modPath).catch(() => []),
        api.loadLocalization(modPath).catch(() => []),
        api.loadEncounters(modPath).catch(() => []),
      ]);

      const langFiles = langFilesRaw.map((f: any) => ({ locale: f.locale, data: f.data }));

      issues = validateAll({
        items: items.map((i: any) => ({ path: i.path, item: i.item })),
        bosses: bosses.map((b: any) => ({ path: b.path, data: b.data })),
        quests: quests.map((q: any) => ({ path: q.path, data: q.data, category: q.category })),
        npcs: npcs.map((n: any) => ({ path: n.path, data: n.data, questGiver: n.quest_giver })),
        encounters,
        langFiles,
      });
    } catch (e: any) {
      issues = [{ severity: "error", entityType: "system", entityId: "", field: "", message: `Validation failed: ${e?.message || e}` }];
    }
    loading = false;
  }

  function toggleGroup(key: string) {
    if (expandedTypes.has(key)) expandedTypes.delete(key);
    else expandedTypes.add(key);
    expandedTypes = new Set(expandedTypes);
  }

  function getGroupLabel(key: string): string {
    const [severity, type] = key.split(":");
    const typeLabels: Record<string, Record<string, string>> = {
      item: { ru: "Предметы", en: "Items" },
      boss: { ru: "Боссы", en: "Bosses" },
      quest: { ru: "Квесты", en: "Quests" },
      npc: { ru: "NPC", en: "NPC" },
      encounter: { ru: "Энкаунтеры", en: "Encounters" },
      localization: { ru: "Локализация", en: "Localization" },
    };
    return typeLabels[type]?.[lang] || type;
  }

  async function copyMissingKeys() {
    const keys = missingLangKeys.map(i => i.missingKey).filter(Boolean);
    const unique = [...new Set(keys)];
    await navigator.clipboard.writeText(unique.join("\n"));
  }

  $effect(() => { if (modPath) runValidation(); });
</script>

<div class="h-full flex flex-col">
  <div class="flex items-center gap-3 px-6 py-3 border-b border-zinc-800 bg-zinc-950">
    <h2 class="text-sm font-semibold text-zinc-100">{t("validationpanel.validation", lang)}</h2>
    <div class="flex items-center gap-2">
      {#if errorCount > 0}
        <span class="text-[10px] bg-red-500/10 text-red-400 px-2 py-0.5 rounded border border-red-500/20">{errorCount} {t("validationpanel.errors", lang)}</span>
      {/if}
      {#if warningCount > 0}
        <span class="text-[10px] bg-amber-500/10 text-amber-400 px-2 py-0.5 rounded border border-amber-500/20">{warningCount} {t("validationpanel.warnings", lang)}</span>
      {/if}
      {#if issues.length === 0 && !loading}
        <span class="text-[10px] bg-emerald-500/10 text-emerald-400 px-2 py-0.5 rounded border border-emerald-500/20">✓ OK</span>
      {/if}
    </div>
    <div class="ml-auto flex items-center gap-2">
      {#if missingLangKeys.length > 0}
        <button onclick={copyMissingKeys} class="flex items-center gap-1.5 bg-zinc-900 hover:bg-zinc-800 border border-zinc-800 text-zinc-300 px-3 py-1.5 rounded-md text-xs font-medium transition-colors">
          <Copy size={13} />{t("validationpanel.copyKeys", lang)}
        </button>
      {/if}
      <button onclick={runValidation} disabled={loading} class="flex items-center gap-1.5 bg-zinc-900 hover:bg-zinc-800 border border-zinc-800 text-zinc-300 px-3 py-1.5 rounded-md text-xs font-medium transition-colors disabled:opacity-50">
        <RefreshCw size={13} class={loading ? "animate-spin" : ""} />{t("validationpanel.validate", lang)}
      </button>
    </div>
  </div>

  {#if loading}
    <div class="flex-1 flex items-center justify-center text-zinc-500 text-sm"><RefreshCw size={16} class="animate-spin mr-2" /></div>
  {:else}
    <div class="flex-1 overflow-y-auto">
      {#if issues.length === 0}
        <div class="flex flex-col items-center justify-center h-full text-zinc-500 gap-2">
          <ShieldCheck size={36} strokeWidth={1.25} class="text-emerald-400/70" />
          <span class="text-sm">{t("validationpanel.noIssuesFound", lang)}</span>
        </div>
      {:else}
        <!-- Missing lang keys summary -->
        {#if missingLangKeys.length > 0}
          <div class="mx-4 mt-4 bg-amber-500/5 border border-amber-500/20 rounded-lg p-4">
            <div class="flex items-center gap-2 mb-3">
              <Key size={14} class="text-amber-400" />
              <span class="text-sm font-semibold text-zinc-200">{t("validationpanel.missingLocalizationKeys", lang)} ({missingLangKeys.length})</span>
            </div>
            <div class="space-y-1 max-h-48 overflow-y-auto">
              {#each [...new Set(missingLangKeys.map(i => i.missingKey))] as key}
                <div class="flex items-center gap-2 text-xs">
                  <span class="font-mono text-amber-400/80 bg-zinc-900 px-2 py-0.5 rounded">{key}</span>
                  <span class="text-zinc-600">←</span>
                  <span class="text-zinc-500 truncate">
                    {missingLangKeys.filter(i => i.missingKey === key).map(i => `${i.entityType}:${i.entityId}`).slice(0, 3).join(", ")}
                  </span>
                </div>
              {/each}
            </div>
          </div>
        {/if}

        <!-- Grouped issues -->
        <div class="p-4 space-y-2">
          {#each [...groupedIssues.entries()].sort((a, b) => a[0].localeCompare(b[0])) as [groupKey, groupIssues]}
            <div class="border border-zinc-800 rounded-lg overflow-hidden">
              <!-- svelte-ignore a11y_no_static_element_interactions -->
              <!-- svelte-ignore a11y_click_events_have_key_events -->
              <div onclick={() => toggleGroup(groupKey)} class="flex items-center gap-2 px-4 py-2.5 bg-zinc-900/50 hover:bg-zinc-900 cursor-pointer">
                {#if expandedTypes.has(groupKey)}<ChevronDown size={13} class="text-zinc-500" />{:else}<ChevronRight size={13} class="text-zinc-500" />{/if}
                {#if groupKey.startsWith("error:")}<AlertCircle size={13} class="text-red-400" />{:else if groupKey.startsWith("info:")}<Info size={13} class="text-sky-400" />{:else}<AlertTriangle size={13} class="text-amber-400" />{/if}
                <span class="text-sm font-medium text-zinc-200">{getGroupLabel(groupKey)}</span>
                <span class="text-[10px] text-zinc-500 bg-zinc-800 px-1.5 py-0.5 rounded">{groupIssues.length}</span>
              </div>
              {#if expandedTypes.has(groupKey)}
                <div class="divide-y divide-zinc-800/50">
                  {#each groupIssues as issue}
                    <!-- svelte-ignore a11y_no_static_element_interactions -->
                    <!-- svelte-ignore a11y_click_events_have_key_events -->
                    <div class="px-4 py-2.5 hover:bg-zinc-900/30 {typeToView[issue.entityType] && onNavigate ? 'cursor-pointer' : ''}" onclick={() => navigateTo(issue)} title={typeToView[issue.entityType] ? t("validation.openEntity", lang) : undefined}>
                      <div class="flex items-start gap-2">
                        {#if issue.severity === "error"}
                          <AlertCircle size={13} class="text-red-400 shrink-0 mt-0.5" />
                        {:else}
                          <AlertTriangle size={13} class="text-amber-400 shrink-0 mt-0.5" />
                        {/if}
                        <div class="flex-1 min-w-0">
                          <div class="text-xs text-zinc-300">{issue.message}</div>
                          <div class="flex items-center gap-2 mt-1">
                            {#if issue.code}
                              <span class="text-[10px] font-mono text-zinc-400 bg-zinc-800 px-1.5 py-0.5 rounded">{issue.code}</span>
                            {/if}
                            <span class="text-[10px] font-mono text-zinc-500">{issue.entityId}</span>
                            {#if issue.field}
                              <span class="text-[10px] text-zinc-600">· {issue.field}</span>
                            {/if}
                            {#if issue.missingKey}
                              <span class="text-[10px] font-mono text-red-400/70 bg-red-500/10 px-1.5 py-0.5 rounded">{issue.missingKey}</span>
                            {/if}
                          </div>
                          {#if issue.hint}
                            <div class="text-[10px] text-zinc-600 mt-1 italic">{issue.hint}</div>
                          {/if}
                        </div>
                      </div>
                    </div>
                  {/each}
                </div>
              {/if}
            </div>
          {/each}
        </div>
      {/if}
    </div>
  {/if}
</div>
