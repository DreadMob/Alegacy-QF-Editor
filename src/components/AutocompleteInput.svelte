<script lang="ts">
  import { ChevronDown } from "@lucide/svelte";

  interface Props {
    value: string;
    suggestions: string[];
    placeholder?: string;
    noMatchText?: string;
    className?: string;
    onchange: (value: string) => void;
  }

  let { value, suggestions, placeholder = "", noMatchText = "Нет совпадений", className = "", onchange }: Props = $props();

  let open = $state(false);
  // svelte-ignore state_referenced_locally
  let query = $state(value);
  let debounceTimer: ReturnType<typeof setTimeout> | null = null;
  let inputEl: HTMLInputElement | undefined = $state();

  let filtered = $derived.by(() => {
    if (!query) return suggestions.slice(0, 50);
    const q = query.toLowerCase();
    return suggestions.filter((s) => s.toLowerCase().includes(q)).slice(0, 50);
  });

  function handleInput(e: Event) {
    const val = (e.target as HTMLInputElement).value;
    query = val;
    open = true;

    if (debounceTimer) clearTimeout(debounceTimer);
    debounceTimer = setTimeout(() => {
      onchange(val);
    }, 200);
  }

  function handleFocus() {
    query = value;
    open = true;
  }

  function handleBlur() {
    setTimeout(() => {
      open = false;
    }, 150);
  }

  function selectItem(item: string) {
    query = item;
    open = false;
    onchange(item);
  }

  $effect(() => {
    query = value;
  });
</script>

<div class="relative">
  <div class="relative">
    <input
      bind:this={inputEl}
      type="text"
      {placeholder}
      value={query}
      oninput={handleInput}
      onfocus={handleFocus}
      onblur={handleBlur}
      class="w-full pr-6 {className}"
    />
    <ChevronDown
      size={12}
      class="absolute right-2 top-1/2 -translate-y-1/2 text-zinc-500 pointer-events-none"
    />
  </div>

  {#if open}
    <div class="absolute z-50 mt-1 w-full max-h-48 overflow-y-auto bg-zinc-900 border border-zinc-700 rounded-md shadow-lg">
      {#if filtered.length === 0}
        <div class="px-3 py-2 text-xs text-zinc-500 italic">{noMatchText}</div>
      {:else}
        {#each filtered as item}
          <button
            type="button"
            onmousedown={() => selectItem(item)}
            class="w-full text-left px-3 py-1.5 text-xs font-mono text-zinc-300 hover:bg-zinc-800 hover:text-zinc-100 transition-colors truncate"
          >
            {item}
          </button>
        {/each}
      {/if}
    </div>
  {/if}
</div>
