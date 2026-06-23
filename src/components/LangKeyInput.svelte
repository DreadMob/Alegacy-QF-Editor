<script lang="ts">
  import { Languages, Plus, AlertTriangle } from "@lucide/svelte";
  import { t, type Lang } from "../lib/i18n";

  /**
   * LangKeyInput — smart input for localization keys.
   * Shows preview of translated text, indicates missing keys,
   * and offers one-click key creation in all locales.
   */

  interface Props {
    value: string;
    lang: Lang;
    /** All localization data: Record<locale, Record<key, value>> */
    localizationData: Record<string, Record<string, string>>;
    placeholder?: string;
    className?: string;
    onchange: (value: string) => void;
    oncreatekey?: (key: string) => void;
  }

  let { value, lang, localizationData, placeholder = "langkey...", className = "", onchange, oncreatekey }: Props = $props();

  // Strip namespace prefix (e.g. "albase:dialogue-x" -> "dialogue-x")
  let bareKey = $derived.by(() => {
    if (!value) return "";
    const colonIdx = value.indexOf(":");
    return colonIdx >= 0 ? value.substring(colonIdx + 1) : value;
  });

  // Check if key exists in any locale — try both bare key and full value
  let keyStatus = $derived.by(() => {
    if (!bareKey && !value) return { exists: false, translations: new Map<string, string>() };
    const translations = new Map<string, string>();
    let exists = false;

    const keysToTry = [bareKey, value].filter(Boolean);

    for (const locale of Object.keys(localizationData || {})) {
      const data = localizationData[locale];
      if (!data) continue;
      for (const k of keysToTry) {
        if (k in data) {
          translations.set(locale, data[k]);
          exists = true;
          break; // found in this locale, move to next
        }
      }
    }
    return { exists, translations };
  });

  // Preview text (prefer current UI lang, fallback to any)
  let preview = $derived.by(() => {
    if (!keyStatus.exists) return "";
    return keyStatus.translations.get(lang) || keyStatus.translations.get("ru") || keyStatus.translations.get("en") || [...keyStatus.translations.values()][0] || "";
  });

  let showDetails = $state(false);
  let previewExpanded = $state(false);

  function handleCreateKey() {
    if (oncreatekey && bareKey) {
      oncreatekey(bareKey);
    }
  }
</script>

<div class="space-y-1">
  <div class="flex items-center gap-1.5">
    <input
      type="text"
      {value}
      {placeholder}
      onchange={(e) => onchange((e.target as HTMLInputElement).value)}
      class="flex-1 text-xs font-mono {className}"
    />
    {#if value}
      {#if keyStatus.exists}
        <button
          onclick={() => showDetails = !showDetails}
          class="p-1 rounded transition-colors text-emerald-400 hover:bg-emerald-500/10"
          title={lang === "ru" ? "Ключ найден — нажми для деталей" : "Key found — click for details"}
        >
          <Languages size={12} />
        </button>
      {:else}
        <button
          onclick={() => showDetails = !showDetails}
          class="p-1 rounded transition-colors text-amber-400 hover:bg-amber-500/10"
          title={lang === "ru" ? "Ключ не найден в локализации" : "Key not found in localization"}
        >
          <AlertTriangle size={12} />
        </button>
        {#if oncreatekey}
          <button
            onclick={handleCreateKey}
            class="p-1 rounded transition-colors text-blue-400 hover:bg-blue-500/10"
            title={lang === "ru" ? "Создать ключ во всех локалях" : "Create key in all locales"}
          >
            <Plus size={12} />
          </button>
        {/if}
      {/if}
    {/if}
  </div>

  <!-- Preview / Details -->
  {#if value && showDetails}
    <div class="bg-zinc-900/80 border border-zinc-800 rounded-md p-2 space-y-1">
      {#if keyStatus.exists}
        {#each [...keyStatus.translations.entries()] as [locale, text]}
          <div class="flex items-start gap-2">
            <span class="text-[9px] font-semibold text-zinc-500 uppercase w-6 shrink-0 mt-0.5">{locale}</span>
            <span class="text-[11px] text-zinc-300 leading-tight">{text.length > 120 ? text.slice(0, 120) + "..." : text}</span>
          </div>
        {/each}
      {:else}
        <div class="text-[11px] text-amber-400/80">
          {lang === "ru" ? `Ключ "${bareKey}" не найден ни в одной локали` : `Key "${bareKey}" not found in any locale`}
        </div>
        {#if oncreatekey}
          <button
            onclick={handleCreateKey}
            class="flex items-center gap-1.5 text-[11px] text-blue-400 hover:text-blue-300 transition-colors"
          >
            <Plus size={11} />
            {lang === "ru" ? "Создать ключ во всех локалях" : "Create key in all locales"}
          </button>
        {/if}
      {/if}
    </div>
  {/if}

  <!-- Inline preview (always visible if key exists) -->
  {#if value && keyStatus.exists && !showDetails && preview}
    <div class="pl-0.5">
      {#if preview.length > 80}
        {#if previewExpanded}
          <div class="text-[10px] text-zinc-500 italic whitespace-pre-wrap break-words leading-relaxed bg-zinc-900/50 border border-zinc-800 rounded px-2 py-1.5 max-h-32 overflow-y-auto">{preview}</div>
          <button onclick={() => previewExpanded = false} class="text-[9px] text-zinc-600 hover:text-zinc-400 mt-0.5">{lang === "ru" ? "Свернуть ▲" : "Collapse ▲"}</button>
        {:else}
          <div class="text-[10px] text-zinc-500 italic truncate cursor-pointer" onclick={() => previewExpanded = true} title={lang === "ru" ? "Нажми чтобы развернуть" : "Click to expand"}>
            {preview.slice(0, 80)}... <span class="text-zinc-600">({preview.length} {lang === "ru" ? "символов" : "chars"}) ▼</span>
          </div>
        {/if}
      {:else}
        <div class="text-[10px] text-zinc-500 italic truncate">{preview}</div>
      {/if}
    </div>
  {/if}
</div>
