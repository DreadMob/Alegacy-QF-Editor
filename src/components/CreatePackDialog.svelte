<script lang="ts">
  import { Package, X } from "@lucide/svelte";
  import { t, type Lang } from "../lib/i18n";

  interface Props {
    open: boolean;
    questsRoot: string;
    existingPacks: string[];
    lang: Lang;
    oncreate: (name: string, domain: string) => void;
    oncancel: () => void;
  }

  let { open, questsRoot, existingPacks, lang, oncreate, oncancel }: Props = $props();

  let packName = $state("");
  let domain = $state("");
  let error = $state("");

  const FORBIDDEN_CHARS = /[\\/:*?"<>|]/;

  let isValid = $derived.by(() => {
    if (!packName || packName.length > 64) return false;
    if (FORBIDDEN_CHARS.test(packName)) return false;
    if (!domain || domain.length > 32) return false;
    if (!/^[a-z0-9]+$/.test(domain)) return false;
    if (existingPacks.includes(packName)) return false;
    return true;
  });

  function handleSubmit() {
    error = "";
    if (!packName || packName.length > 64) {
      error = lang === "ru" ? "Имя: 1-64 символа" : "Name: 1-64 characters";
      return;
    }
    if (FORBIDDEN_CHARS.test(packName)) {
      error = t("createPack.invalidName", lang);
      return;
    }
    if (existingPacks.includes(packName)) {
      error = t("createPack.exists", lang);
      return;
    }
    if (!domain || domain.length > 32 || !/^[a-z0-9]+$/.test(domain)) {
      error = t("createPack.invalidDomain", lang);
      return;
    }
    oncreate(packName, domain);
    packName = "";
    domain = "";
    error = "";
  }

  function handleCancel() {
    packName = "";
    domain = "";
    error = "";
    oncancel();
  }
</script>

{#if open}
  <!-- svelte-ignore a11y_no_static_element_interactions -->
  <!-- svelte-ignore a11y_click_events_have_key_events -->
  <div
    class="fixed inset-0 z-[100] flex items-center justify-center bg-black/60 backdrop-blur-sm"
    onclick={handleCancel}
  >
    <!-- svelte-ignore a11y_no_static_element_interactions -->
    <!-- svelte-ignore a11y_click_events_have_key_events -->
    <div
      class="bg-zinc-900 border border-zinc-700 rounded-lg shadow-2xl w-full max-w-md mx-4"
      onclick={(e) => e.stopPropagation()}
    >
      <div class="flex items-center gap-3 px-5 py-4 border-b border-zinc-800">
        <div class="bg-blue-500/10 p-2 rounded-md">
          <Package size={18} class="text-blue-400" />
        </div>
        <h3 class="text-sm font-semibold text-zinc-100 flex-1">{t("createPack.title", lang)}</h3>
        <button onclick={handleCancel} class="p-1 text-zinc-500 hover:text-zinc-300 rounded transition-colors">
          <X size={16} />
        </button>
      </div>

      <div class="px-5 py-4 space-y-4">
        <div>
          <label class="block text-xs text-zinc-400 mb-1.5" for="pack-name-input">{t("createPack.name", lang)}</label>
          <input id="pack-name-input" type="text" bind:value={packName} placeholder="my-questpack" class="w-full text-sm" maxlength={64} />
          <span class="text-[10px] text-zinc-600 mt-0.5 block">{t("createPack.nameHint", lang)}</span>
        </div>

        <div>
          <label class="block text-xs text-zinc-400 mb-1.5" for="domain-input">{t("createPack.domain", lang)}</label>
          <input id="domain-input" type="text" bind:value={domain} placeholder="mymod" class="w-full text-sm font-mono" maxlength={32} />
          <span class="text-[10px] text-zinc-600 mt-0.5 block">{t("createPack.domainHint", lang)}</span>
        </div>

        {#if error}
          <div class="text-xs text-red-400 bg-red-500/10 border border-red-500/20 rounded px-3 py-2">{error}</div>
        {/if}

        {#if questsRoot}
          <div class="text-[10px] text-zinc-600 font-mono truncate">
            → {questsRoot}\{packName || "..."}\assets\{domain || "..."}\
          </div>
        {/if}
      </div>

      <div class="flex items-center justify-end gap-2 px-5 py-3 border-t border-zinc-800">
        <button onclick={handleCancel} class="px-4 py-2 text-xs font-medium text-zinc-400 hover:text-zinc-200 bg-zinc-800 hover:bg-zinc-700 border border-zinc-700 rounded-md transition-colors">
          {t("common.cancel", lang)}
        </button>
        <button onclick={handleSubmit} disabled={!isValid} class="px-4 py-2 text-xs font-medium text-white bg-blue-600 hover:bg-blue-500 rounded-md transition-colors disabled:opacity-40 disabled:cursor-not-allowed">
          {t("common.create", lang)}
        </button>
      </div>
    </div>
  </div>
{/if}
