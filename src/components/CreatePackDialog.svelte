<script lang="ts">
  import { Package, X, Sparkles } from "@lucide/svelte";
  import { t, type Lang } from "../lib/i18n";

  interface Props {
    open: boolean;
    questsRoot: string;
    existingPacks: string[];
    lang: Lang;
    oncreate: (name: string, domain: string, withTemplate: boolean, npcCode: string, npcName: string, questId: string, questTitle: string) => void;
    oncancel: () => void;
  }

  let { open, questsRoot, existingPacks, lang, oncreate, oncancel }: Props = $props();

  let packName = $state("");
  let domain = $state("");
  let error = $state("");
  let withTemplate = $state(false);
  let npcCode = $state("questgiver");
  let npcName = $state("");
  let questId = $state("first-quest");
  let questTitle = $state("");

  const FORBIDDEN_CHARS = /[\\\/:*?"<>|]/;

  let isValid = $derived.by(() => {
    if (!packName || packName.length > 64) return false;
    if (FORBIDDEN_CHARS.test(packName)) return false;
    if (!domain || domain.length > 32) return false;
    if (!/^[a-z0-9]+$/.test(domain)) return false;
    if (existingPacks.includes(packName)) return false;
    if (withTemplate) {
      if (!npcCode || !/^[a-z0-9\-]+$/.test(npcCode)) return false;
      if (!questId || !/^[a-z0-9\-]+$/.test(questId)) return false;
    }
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
    oncreate(packName, domain, withTemplate, npcCode, npcName || npcCode, questId, questTitle || questId);
    packName = "";
    domain = "";
    error = "";
    withTemplate = false;
    npcCode = "questgiver";
    npcName = "";
    questId = "first-quest";
    questTitle = "";
  }

  function handleCancel() {
    packName = "";
    domain = "";
    error = "";
    withTemplate = false;
    npcCode = "questgiver";
    npcName = "";
    questId = "first-quest";
    questTitle = "";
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

      <div class="px-5 py-4 space-y-4 max-h-[70vh] overflow-y-auto">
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

        <!-- Template option -->
        <div class="border border-zinc-700/50 rounded-lg p-3 space-y-3">
          <label class="flex items-center gap-2 cursor-pointer">
            <input type="checkbox" bind:checked={withTemplate} class="w-4 h-4 rounded border-zinc-700 bg-zinc-900 text-emerald-500 focus:ring-emerald-500/30" />
            <div class="flex items-center gap-1.5">
              <Sparkles size={12} class="text-emerald-400" />
              <span class="text-xs font-medium text-zinc-200">{lang === "ru" ? "Создать с шаблонным контентом" : "Create with template content"}</span>
            </div>
          </label>
          <span class="text-[10px] text-zinc-600 block">{lang === "ru" ? "Создаст квестгивера с диалогом и базовый квест — всё готово к работе" : "Will create a quest giver with dialogue and a basic quest — ready to go"}</span>

          {#if withTemplate}
            <div class="space-y-2 pt-1">
              <div>
                <label class="block text-[10px] text-zinc-500 uppercase font-semibold mb-0.5" for="npc-code-input">{lang === "ru" ? "Код NPC" : "NPC Code"}</label>
                <input id="npc-code-input" type="text" bind:value={npcCode} placeholder="questgiver" class="w-full text-xs font-mono" maxlength={64} />
              </div>
              <div>
                <label class="block text-[10px] text-zinc-500 uppercase font-semibold mb-0.5" for="npc-name-input">{lang === "ru" ? "Имя NPC" : "NPC Name"}</label>
                <input id="npc-name-input" type="text" bind:value={npcName} placeholder={lang === "ru" ? "Гид" : "Guide"} class="w-full text-xs" />
              </div>
              <div>
                <label class="block text-[10px] text-zinc-500 uppercase font-semibold mb-0.5" for="quest-id-input">{lang === "ru" ? "ID квеста" : "Quest ID"}</label>
                <input id="quest-id-input" type="text" bind:value={questId} placeholder="first-quest" class="w-full text-xs font-mono" maxlength={64} />
              </div>
              <div>
                <label class="block text-[10px] text-zinc-500 uppercase font-semibold mb-0.5" for="quest-title-input">{lang === "ru" ? "Название квеста" : "Quest Title"}</label>
                <input id="quest-title-input" type="text" bind:value={questTitle} placeholder={lang === "ru" ? "Первый квест" : "First Quest"} class="w-full text-xs" />
              </div>
            </div>
          {/if}
        </div>

        {#if error}
          <div class="text-xs text-red-400 bg-red-500/10 border border-red-500/20 rounded px-3 py-2">{error}</div>
        {/if}

        {#if questsRoot}
          <div class="text-[10px] text-zinc-600 font-mono truncate">
            → {questsRoot}/{packName || "..."}/assets/{domain || "..."}/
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
