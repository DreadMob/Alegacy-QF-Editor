<script lang="ts">
  import { ChevronDown, Search } from "@lucide/svelte";
  import { api } from "../lib/fileService";
  import type { Lang } from "../lib/i18n";

  interface Props {
    value: string;
    modPath: string;
    lang: Lang;
    placeholder?: string;
    className?: string;
    onchange: (value: string) => void;
  }

  let { value, modPath, lang, placeholder = "game:item-code", className = "", onchange }: Props = $props();

  let open = $state(false);
  let search = $state("");
  let itemCodes = $state<string[]>([]);
  let loaded = $state(false);

  async function loadItems() {
    if (loaded || !modPath) return;
    try {
      const items = await api.loadItems(modPath);
      itemCodes = [...new Set(items.map((i: any) => i.item?.itemCode).filter((c: any): c is string => typeof c === "string" && c.length > 0))].sort();
      loaded = true;
    } catch {}
  }

  let filtered = $derived.by(() => {
    if (!search) return itemCodes.slice(0, 100);
    const s = search.toLowerCase();
    return itemCodes.filter((c) => c.toLowerCase().includes(s)).slice(0, 100);
  });

  function handleFocus() {
    loadItems();
    open = true;
    search = "";
  }

  function handleBlur() {
    setTimeout(() => { open = false; }, 150);
  }

  function select(code: string) {
    onchange(code);
    open = false;
    search = "";
  }

  function handleInput(e: Event) {
    const val = (e.target as HTMLInputElement).value;
    search = val;
    onchange(val);
    open = true;
  }
</script>

<div class="relative">
  <div class="relative">
    <input
      type="text"
      {value}
      {placeholder}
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
    <!-- svelte-ignore a11y_no_static_element_interactions -->
    <!-- svelte-ignore a11y_click_events_have_key_events -->
    <div class="fixed inset-0 z-40" onclick={() => { open = false; search = ""; }}></div>
    <div class="absolute z-50 mt-1 w-full max-h-56 overflow-hidden flex flex-col bg-zinc-900 border border-zinc-700 rounded-md shadow-xl">
      <div class="p-1.5 border-b border-zinc-800">
        <div class="relative">
          <Search size={11} class="absolute left-2 top-1/2 -translate-y-1/2 text-zinc-500" />
          <input
            type="text"
            bind:value={search}
            placeholder={lang === "ru" ? "Поиск предмета..." : "Search item..."}
            class="w-full pl-6 pr-2 py-1 text-xs bg-zinc-800 border border-zinc-700 rounded text-zinc-200 placeholder:text-zinc-600 focus:outline-none focus:border-zinc-600"
          />
        </div>
      </div>
      <div class="overflow-y-auto flex-1">
        {#if !loaded}
          <div class="px-3 py-3 text-xs text-zinc-600 text-center">{lang === "ru" ? "Загрузка..." : "Loading..."}</div>
        {:else if filtered.length === 0}
          <div class="px-3 py-3 text-xs text-zinc-600 text-center">
            {lang === "ru" ? "Ничего не найдено — введите вручную" : "No results — type manually"}
          </div>
        {:else}
          {#each filtered as code}
            <button
              type="button"
              onmousedown={() => select(code)}
              class="w-full text-left px-3 py-1.5 text-xs font-mono text-zinc-300 hover:bg-zinc-800 hover:text-zinc-100 transition-colors truncate {value === code ? 'bg-blue-500/10 text-blue-400' : ''}"
            >
              {code}
            </button>
          {/each}
          {#if itemCodes.length > 100 && !search}
            <div class="px-3 py-1.5 text-[10px] text-zinc-600 text-center border-t border-zinc-800">
              {lang === "ru" ? `Показано 100 из ${itemCodes.length}` : `Showing 100 of ${itemCodes.length}`}
            </div>
          {/if}
        {/if}
      </div>
    </div>
  {/if}
</div>
