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
      class="relative inline-flex h-6 w-11 items-center rounded-full transition-colors shrink-0 {value ? 'bg-emerald-500/80' : 'bg-zinc-700'}"
      title={value ? trueLabel : falseLabel}
    >
      <span class="inline-block h-4 w-4 transform rounded-full bg-white transition-transform {value ? 'translate-x-6' : 'translate-x-1'}"></span>
    </button>
  </div>
{:else}
  <button
    type="button"
    onclick={() => onchange(!value)}
    class="relative inline-flex h-6 w-11 items-center rounded-full transition-colors shrink-0 {value ? 'bg-emerald-500/80' : 'bg-zinc-700'}"
    title={value ? trueLabel : falseLabel}
  >
    <span class="inline-block h-4 w-4 transform rounded-full bg-white transition-transform {value ? 'translate-x-6' : 'translate-x-1'}"></span>
  </button>
{/if}
