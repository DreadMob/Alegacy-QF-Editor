<script lang="ts">
  import { AlertTriangle, X } from "@lucide/svelte";
  import { t, type Lang } from "../lib/i18n";

  interface Props {
    open: boolean;
    title: string;
    message: string;
    warnings?: string[];
    warningsLabel?: string;
    confirmLabel?: string;
    cancelLabel?: string;
    lang?: Lang;
    onconfirm: () => void;
    oncancel: () => void;
  }

  let {
    open,
    title,
    message,
    warnings = [],
    warningsLabel,
    confirmLabel,
    cancelLabel,
    lang = "en",
    onconfirm,
    oncancel,
  }: Props = $props();

  let confirmText = $derived(confirmLabel || t("delete.confirm", lang));
  let cancelText = $derived(cancelLabel || t("common.cancel", lang));
</script>

{#if open}
  <!-- svelte-ignore a11y_no_static_element_interactions -->
  <!-- svelte-ignore a11y_click_events_have_key_events -->
  <div
    class="fixed inset-0 z-[100] flex items-center justify-center bg-black/60 backdrop-blur-sm"
    onclick={oncancel}
  >
    <!-- svelte-ignore a11y_no_static_element_interactions -->
    <!-- svelte-ignore a11y_click_events_have_key_events -->
    <div
      class="bg-zinc-900 border border-zinc-700 rounded-lg shadow-2xl w-full max-w-md mx-4"
      onclick={(e) => e.stopPropagation()}
    >
      <!-- Header -->
      <div class="flex items-center gap-3 px-5 py-4 border-b border-zinc-800">
        <div class="bg-red-500/10 p-2 rounded-md">
          <AlertTriangle size={18} class="text-red-400" />
        </div>
        <h3 class="text-sm font-semibold text-zinc-100 flex-1">{title}</h3>
        <button
          onclick={oncancel}
          class="p-1 text-zinc-500 hover:text-zinc-300 rounded transition-colors"
        >
          <X size={16} />
        </button>
      </div>

      <!-- Body -->
      <div class="px-5 py-4 space-y-3">
        <p class="text-sm text-zinc-300">{message}</p>

        {#if warnings.length > 0}
          <div class="bg-amber-500/5 border border-amber-500/20 rounded-md p-3">
            <div class="text-xs font-semibold text-amber-400 mb-1.5">
              {warningsLabel ?? t("common.dependencies", lang)}
            </div>
            <ul class="space-y-0.5">
              {#each warnings as warning}
                <li class="text-xs text-amber-300/80 font-mono truncate">• {warning}</li>
              {/each}
            </ul>
          </div>
        {/if}
      </div>

      <!-- Footer -->
      <div class="flex items-center justify-end gap-2 px-5 py-3 border-t border-zinc-800">
        <button
          onclick={oncancel}
          class="px-4 py-2 text-xs font-medium text-zinc-400 hover:text-zinc-200 bg-zinc-800 hover:bg-zinc-700 border border-zinc-700 rounded-md transition-colors"
        >
          {cancelText}
        </button>
        <button
          onclick={onconfirm}
          class="px-4 py-2 text-xs font-medium text-red-100 bg-red-600 hover:bg-red-500 rounded-md transition-colors"
        >
          {confirmText}
        </button>
      </div>
    </div>
  </div>
{/if}
