<script lang="ts">
  import { invoke } from "@tauri-apps/api/core";
  import { Zap, AlertTriangle, XCircle, CheckCircle } from "@lucide/svelte";
  import type { Lang } from "../lib/i18n";

  interface Props { modPath: string; lang: Lang; }
  let { modPath, lang }: Props = $props();

  interface RaidEntry { path: string; raid_id: string; title: string; data: any; }
  interface ValidationResult { raid_id: string; errors: string[]; warnings: string[]; }

  let raids = $state<RaidEntry[]>([]);
  let results = $state<ValidationResult[]>([]);
  let loading = $state(false);

  async function loadAndValidate() {
    if (!modPath) return;
    loading = true;
    try {
      raids = await invoke("load_raids", { modPath });
      const validations: ValidationResult[] = [];
      for (const raid of raids) {
        const result: ValidationResult = await invoke("validate_raid", { data: raid.data });
        validations.push(result);
      }
      results = validations;
    } catch {}
    loading = false;
  }

  $effect(() => { loadAndValidate(); });

  let totalErrors = $derived(results.reduce((sum, r) => sum + r.errors.length, 0));
  let totalWarnings = $derived(results.reduce((sum, r) => sum + r.warnings.length, 0));
</script>

<div class="h-full overflow-y-auto p-6">
  <div class="max-w-4xl">
    <h2 class="text-lg font-semibold text-zinc-100 mb-2 flex items-center gap-2">
      <Zap size={20} class="text-purple-400" />
      {lang === "ru" ? "Валидация рейдов" : "Raid Validation"}
    </h2>
    <p class="text-sm text-zinc-500 mb-4">{lang === "ru" ? "Проверка всех рейд-конфигов на ошибки и предупреждения." : "Check all raid configs for errors and warnings."}</p>

    <!-- Summary -->
    <div class="flex gap-3 mb-6">
      <div class="flex items-center gap-2 bg-zinc-900 border border-zinc-800 rounded-lg px-4 py-2">
        <span class="text-sm text-zinc-400">{lang === "ru" ? "Рейдов" : "Raids"}:</span>
        <span class="text-sm font-bold text-zinc-200">{raids.length}</span>
      </div>
      <div class="flex items-center gap-2 bg-zinc-900 border {totalErrors > 0 ? 'border-red-500/30' : 'border-zinc-800'} rounded-lg px-4 py-2">
        <XCircle size={14} class="text-red-400" />
        <span class="text-sm font-bold {totalErrors > 0 ? 'text-red-400' : 'text-zinc-400'}">{totalErrors}</span>
        <span class="text-xs text-zinc-500">{lang === "ru" ? "ошибок" : "errors"}</span>
      </div>
      <div class="flex items-center gap-2 bg-zinc-900 border {totalWarnings > 0 ? 'border-amber-500/30' : 'border-zinc-800'} rounded-lg px-4 py-2">
        <AlertTriangle size={14} class="text-amber-400" />
        <span class="text-sm font-bold {totalWarnings > 0 ? 'text-amber-400' : 'text-zinc-400'}">{totalWarnings}</span>
        <span class="text-xs text-zinc-500">{lang === "ru" ? "предупр." : "warnings"}</span>
      </div>
    </div>

    <!-- Results per raid -->
    <div class="space-y-3">
      {#each results as result}
        <div class="bg-zinc-900 border border-zinc-800 rounded-lg p-4">
          <div class="flex items-center gap-2 mb-2">
            {#if result.errors.length === 0 && result.warnings.length === 0}
              <CheckCircle size={16} class="text-emerald-400" />
            {:else if result.errors.length > 0}
              <XCircle size={16} class="text-red-400" />
            {:else}
              <AlertTriangle size={16} class="text-amber-400" />
            {/if}
            <span class="text-sm font-medium text-zinc-200">{result.raid_id}</span>
            {#if result.errors.length === 0 && result.warnings.length === 0}
              <span class="text-[10px] text-emerald-400 ml-2">✓ OK</span>
            {/if}
          </div>

          {#if result.errors.length > 0}
            <div class="space-y-1 mb-2">
              {#each result.errors as err}
                <div class="flex items-start gap-2 text-sm text-red-400">
                  <span class="shrink-0 mt-0.5">✗</span>
                  <span>{err}</span>
                </div>
              {/each}
            </div>
          {/if}

          {#if result.warnings.length > 0}
            <div class="space-y-1">
              {#each result.warnings as warn}
                <div class="flex items-start gap-2 text-sm text-amber-400/80">
                  <span class="shrink-0 mt-0.5">⚠</span>
                  <span>{warn}</span>
                </div>
              {/each}
            </div>
          {/if}
        </div>
      {/each}

      {#if results.length === 0 && !loading}
        <div class="text-center py-12 text-zinc-600 text-sm">
          {lang === "ru" ? "Нет рейдов для валидации." : "No raids to validate."}
        </div>
      {/if}
    </div>
  </div>
</div>
