<script lang="ts">
  interface Props {
    label: string;
    description?: string;
    children: import("svelte").Snippet;
  }
  let { label, description, children }: Props = $props();
</script>

<div class="flex flex-col gap-0.5">
  <span class="text-[10px] text-zinc-500 uppercase font-semibold">{label}</span>
  {#if description}<span class="text-[9px] text-zinc-600 mb-0.5 leading-tight">{description}</span>{/if}
  {@render children()}
</div>
