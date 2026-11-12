<script lang="ts">
  interface Props {
    value: boolean;
    onchange: (value: boolean) => void;
    label?: string;
    description?: string;
    trueLabel?: string;
    falseLabel?: string;
  }
  let { value, onchange, label, description, trueLabel = "true", falseLabel = "false" }: Props = $props();
</script>

{#if label}
  <div class="flex flex-col gap-0.5">
    <span class="text-[10px] text-zinc-500 uppercase font-semibold">{label}</span>
    {#if description}<span class="text-[9px] text-zinc-600 mb-0.5">{description}</span>{/if}
    <button
      type="button"
      onclick={() => onchange(!value)}
      class="relative inline-flex h-6 w-11 items-center rounded-full border transition-colors shrink-0 {value ? 'bg-amber-500/80 border-amber-400/60' : 'bg-zinc-900 border-zinc-700 hover:border-zinc-600'}"
      title={value ? trueLabel : falseLabel}
    >
      <span class="inline-block h-4 w-4 transform rounded-full shadow-sm transition-transform {value ? 'translate-x-[22px] bg-zinc-50' : 'translate-x-[3px] bg-zinc-500'}"></span>
    </button>
  </div>
{:else}
  <button
    type="button"
    onclick={() => onchange(!value)}
    class="relative inline-flex h-6 w-11 items-center rounded-full border transition-colors shrink-0 {value ? 'bg-amber-500/80 border-amber-400/60' : 'bg-zinc-900 border-zinc-700 hover:border-zinc-600'}"
    title={value ? trueLabel : falseLabel}
  >
    <span class="inline-block h-4 w-4 transform rounded-full shadow-sm transition-transform {value ? 'translate-x-[22px] bg-zinc-50' : 'translate-x-[3px] bg-zinc-500'}"></span>
  </button>
{/if}
