<script lang="ts">
  import { Search, ChevronDown, Plus, X, Languages, AlertTriangle } from "@lucide/svelte";
  import type { Lang } from "../lib/i18n";

  /**
   * LangKeySelect — searchable dropdown for selecting localization keys.
   * Shows translated text instead of raw keys. Allows creating new keys.
   */

  interface Props {
    value: string;
    lang: Lang;
    localizationData: Record<string, Record<string, string>>;
    placeholder?: string;
    className?: string;
    onchange: (value: string) => void;
    oncreatekey?: (key: string) => void;
    /** Filter keys by prefix (e.g. "albase:ach-" to show only achievement keys) */
    keyFilter?: string;
  }

  let { value, lang, localizationData, placeholder = "Select or type a key...", className = "", onchange, oncreatekey, keyFilter = "" }: Props = $props();

  let open = $state(false);
  let search = $state("");

  // All available keys from localization data
  let allKeys = $derived.by(() => {
    const keys = new Set<string>();
    for (const locale of Object.keys(localizationData || {})) {
      const data = localizationData[locale];
      if (!data) continue;
      for (const k of Object.keys(data)) {
        if (keyFilter && !k.startsWith(keyFilter)) continue;
        keys.add(k);
      }
    }
    return [...keys].sort();
  });

  // Filtered keys based on search
  let filteredKeys = $derived.by(() => {
    if (!search) return allKeys.slice(0, 200);
    const s = search.toLowerCase();
    return allKeys.filter(k => {
      const translated = getTranslation(k);
      return k.toLowerCase().includes(s) || (translated && translated.toLowerCase().includes(s));
    }).slice(0, 200);
  });

  // Get translated text for a key
  function getTranslation(key: string): string {
    if (!localizationData) return "";
    const data = localizationData[lang];
    if (data && key in data) return data[key];
    const ru = localizationData["ru"];
    if (ru && key in ru) return ru[key];
    const en = localizationData["en"];
    if (en && key in en) return en[key];
    return "";
  }

  // Current display value: translated text if available, otherwise raw key
  let displayValue = $derived.by(() => {
    if (!value) return "";
    const translated = getTranslation(value.includes(":") ? value.substring(value.indexOf(":") + 1) : value);
    if (translated) return translated;
    return value;
  });

  let keyExists = $derived.by(() => {
    if (!value) return false;
    const bareKey = value.includes(":") ? value.substring(value.indexOf(":") + 1) : value;
    for (const locale of Object.keys(localizationData || {})) {
      const data = localizationData[locale];
      if (data && (bareKey in data || value in data)) return true;
    }
    return false;
  });

  function selectKey(key: string) {
    onchange(key);
    open = false;
    search = "";
  }

  function handleCreateKey() {
    if (oncreatekey && value) {
      const bareKey = value.includes(":") ? value.substring(value.indexOf(":") + 1) : value;
      oncreatekey(bareKey);
    }
  }

  let inputMode = $state(false);

  function toggleMode() {
    inputMode = !inputMode;
    if (!inputMode) open = false;
  }
</script>

<div class="relative">
  {#if inputMode}
    <!-- Raw key input mode (for creating new keys) -->
    <div class="flex items-center gap-1">
      <input
        type="text"
        {value}
        {placeholder}
        onchange={(e) => onchange((e.target as HTMLInputElement).value)}
        class="flex-1 text-xs font-mono {className}"
      />
      {#if value && !keyExists && oncreatekey}
        <button
          onclick={handleCreateKey}
          class="p-1 rounded text-blue-400 hover:bg-blue-500/10 shrink-0"
          title={lang === "ru" ? "Создать ключ" : "Create key"}
        >
          <Plus size={12} />
        </button>
      {/if}
      <button
        onclick={toggleMode}
        class="p-1 rounded text-zinc-500 hover:text-zinc-300 hover:bg-zinc-800 shrink-0"
        title={lang === "ru" ? "Переключить на выбор" : "Switch to select"}
      >
        <Languages size={12} />
      </button>
    </div>
    {#if value && keyExists}
      <div class="text-[10px] text-emerald-400/70 truncate mt-0.5 italic">{displayValue}</div>
    {:else if value && !keyExists}
      <div class="text-[10px] text-amber-400/70 truncate mt-0.5 italic">
        {lang === "ru" ? "Ключ не найден" : "Key not found"}
        {#if oncreatekey}
          <button onclick={handleCreateKey} class="text-blue-400 hover:text-blue-300 ml-1 underline">
            {lang === "ru" ? "создать" : "create"}
          </button>
        {/if}
      </div>
    {/if}
  {:else}
    <!-- Select mode (dropdown with translated text) -->
    <div class="flex items-center gap-1">
      <button
        type="button"
        onclick={() => open = !open}
        class="flex-1 flex items-center justify-between gap-2 text-xs px-2 py-1.5 bg-zinc-900 border border-zinc-800 rounded hover:border-zinc-700 transition-colors {className}"
      >
        <span class="truncate {value ? (keyExists ? 'text-zinc-200' : 'text-amber-400') : 'text-zinc-600'}">
          {value ? displayValue : placeholder}
        </span>
        <ChevronDown size={12} class="text-zinc-500 shrink-0 {open ? 'rotate-180' : ''} transition-transform" />
      </button>
      <button
        onclick={toggleMode}
        class="p-1 rounded text-zinc-500 hover:text-zinc-300 hover:bg-zinc-800 shrink-0"
        title={lang === "ru" ? "Ввести новый ключ" : "Type new key"}
      >
        <Plus size={12} />
      </button>
    </div>
    {#if value}
      <div class="flex items-center gap-1.5 mt-0.5">
        {#if keyExists}
          {#if getTranslation(value.includes(":") ? value.substring(value.indexOf(":") + 1) : value)}
            <div class="text-[10px] text-emerald-400/60 font-mono truncate flex-1">{value}</div>
          {/if}
        {:else}
          <div class="text-[10px] text-amber-400/70 truncate flex-1 italic">
            {lang === "ru" ? "Ключ не найден" : "Key not found"}
            {#if oncreatekey}
              <button onclick={handleCreateKey} class="text-blue-400 hover:text-blue-300 ml-1 underline">{lang === "ru" ? "создать" : "create"}</button>
            {/if}
          </div>
        {/if}
      </div>
    {/if}

    {#if open}
      <!-- svelte-ignore a11y_no_static_element_interactions -->
      <!-- svelte-ignore a11y_click_events_have_key_events -->
      <div class="fixed inset-0 z-40" onclick={() => { open = false; search = ""; }}></div>
      <div class="absolute z-50 mt-1 w-full bg-zinc-900 border border-zinc-700 rounded-md shadow-xl max-h-64 overflow-hidden flex flex-col">
        <div class="p-2 border-b border-zinc-800">
          <div class="relative">
            <Search size={12} class="absolute left-2 top-1/2 -translate-y-1/2 text-zinc-500" />
            <input
              type="text"
              bind:value={search}
              placeholder={lang === "ru" ? "Поиск по ключу или тексту..." : "Search key or text..."}
              class="w-full pl-7 pr-2 py-1 text-xs bg-zinc-800 border border-zinc-700 rounded text-zinc-200 placeholder:text-zinc-600 focus:outline-none focus:border-zinc-600"
            />
          </div>
        </div>
        <div class="overflow-y-auto flex-1">
          {#if filteredKeys.length === 0}
            <div class="px-3 py-4 text-xs text-zinc-600 text-center">
              {lang === "ru" ? "Ничего не найдено" : "No results"}
            </div>
          {:else}
            {#each filteredKeys as k}
              <button
                type="button"
                onclick={() => selectKey(k)}
                class="w-full flex items-start gap-2 px-3 py-1.5 text-left hover:bg-zinc-800 transition-colors {value === k || value === k.substring(k.indexOf(':') + 1) ? 'bg-blue-500/10' : ''}"
              >
                <div class="flex-1 min-w-0">
                  {#if getTranslation(k)}
                    <div class="text-xs text-zinc-200 truncate">{getTranslation(k)}</div>
                  {:else}
                    <div class="text-xs text-zinc-600 italic truncate">no translation</div>
                  {/if}
                  <div class="text-[9px] text-zinc-500 font-mono truncate">{k}</div>
                </div>
              </button>
            {/each}
          {/if}
          {#if filteredKeys.length >= 200}
            <div class="px-3 py-1.5 text-[10px] text-zinc-600 text-center border-t border-zinc-800">
              {lang === "ru" ? "Показано первые 200 — уточните поиск" : "Showing first 200 — refine search"}
            </div>
          {/if}
        </div>
        {#if oncreatekey}
          <div class="p-2 border-t border-zinc-800">
            <button
              type="button"
              onclick={() => { toggleMode(); open = false; }}
              class="w-full flex items-center justify-center gap-1.5 text-xs text-blue-400 hover:text-blue-300 py-1"
            >
              <Plus size={11} />
              {lang === "ru" ? "Создать новый ключ" : "Create new key"}
            </button>
          </div>
        {/if}
      </div>
    {/if}
  {/if}
</div>
