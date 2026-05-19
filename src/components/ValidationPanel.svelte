<script lang="ts">
  import { AlertCircle, AlertTriangle, Info, CheckCircle, X } from "@lucide/svelte";
  import type { ValidationIssue } from "../lib/validation";
  import { t, type Lang } from "../lib/i18n";

  interface Props {
    issues: ValidationIssue[];
    lang: Lang;
    onclose: () => void;
  }

  let { issues, lang, onclose }: Props = $props();

  let errors = $derived(issues.filter((i) => i.severity === "error"));
  let warnings = $derived(issues.filter((i) => i.severity === "warning"));
  let infos = $derived(issues.filter((i) => i.severity === "info"));
</script>

<div class="border border-zinc-800 rounded-lg overflow-hidden bg-zinc-950">
  <div class="flex items-center gap-3 px-4 py-3 border-b border-zinc-800 bg-zinc-900/50">
    <h3 class="text-sm font-semibold text-zinc-100">
      {t("validation.title", lang)}
    </h3>
    <div class="flex items-center gap-3 ml-auto">
      {#if errors.length > 0}
        <span class="flex items-center gap-1 text-xs text-red-400">
          <AlertCircle size={12} /> {errors.length}
        </span>
      {/if}
      {#if warnings.length > 0}
        <span class="flex items-center gap-1 text-xs text-amber-400">
          <AlertTriangle size={12} /> {warnings.length}
        </span>
      {/if}
      {#if infos.length > 0}
        <span class="flex items-center gap-1 text-xs text-blue-400">
          <Info size={12} /> {infos.length}
        </span>
      {/if}
      {#if issues.length === 0}
        <span class="flex items-center gap-1 text-xs text-emerald-400">
          <CheckCircle size={12} />
          {t("validation.allGood", lang)}
        </span>
      {/if}
      <button onclick={onclose} class="p-1 text-zinc-500 hover:text-zinc-300 rounded">
        <X size={14} />
      </button>
    </div>
  </div>

  {#if issues.length > 0}
    <div class="max-h-64 overflow-y-auto divide-y divide-zinc-800/50">
      {#each issues as issue}
        <div class="flex items-start gap-2.5 px-4 py-2.5 hover:bg-zinc-900/30">
          {#if issue.severity === "error"}
            <AlertCircle size={14} class="text-red-400 shrink-0 mt-0.5" />
          {:else if issue.severity === "warning"}
            <AlertTriangle size={14} class="text-amber-400 shrink-0 mt-0.5" />
          {:else}
            <Info size={14} class="text-blue-400 shrink-0 mt-0.5" />
          {/if}
          <div class="flex-1 min-w-0">
            <div class="flex items-center gap-2">
              <span class="text-xs font-mono text-zinc-300 truncate">{issue.entity}</span>
              <span class="text-[10px] text-zinc-600">{issue.field}</span>
            </div>
            <p class="text-xs text-zinc-400 mt-0.5">{issue.message}</p>
            {#if issue.referencedValue}
              <span class="text-[10px] font-mono text-zinc-600 mt-0.5 block truncate">→ {issue.referencedValue}</span>
            {/if}
          </div>
        </div>
      {/each}
    </div>
  {:else}
    <div class="px-4 py-6 text-center text-sm text-emerald-400">
      <CheckCircle size={24} class="mx-auto mb-2 opacity-60" />
      {t("validation.noIssues", lang)}
    </div>
  {/if}
</div>
