<script lang="ts">
  import { Info } from "@lucide/svelte";

  interface Props {
    text: string;
    size?: number;
  }
  let { text, size = 12 }: Props = $props();
  let show = $state(false);
</script>

<!-- svelte-ignore a11y_no_static_element_interactions -->
<span class="relative inline-flex items-center" onmouseenter={() => (show = true)} onmouseleave={() => (show = false)} tabindex="-1">
  <Info {size} class="text-zinc-500 hover:text-zinc-300 cursor-help" />
  {#if show}
    <span
      class="absolute z-50 bottom-full left-1/2 -translate-x-1/2 mb-1 w-52 px-2.5 py-1.5 bg-zinc-800 border border-zinc-600 rounded-md text-[10px] text-zinc-200 leading-relaxed shadow-lg pointer-events-none whitespace-normal"
      role="tooltip"
    >
      {text}
    </span>
  {/if}
</span>
