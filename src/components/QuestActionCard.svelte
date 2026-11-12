<script lang="ts">
  // One action of a quest action list (rewards, on accept, on stage complete): id, args, hints.
  import { X } from "@lucide/svelte";
  import { t, type Lang } from "../lib/i18n";
  import { QUEST_ACTIONS, DEPRECATED_ACTION_ALIASES, RANDOM_TARGET_ACTIONS } from "../lib/types";
  import { ACTION_MIN_ARGS } from "../lib/generated/frameworkCatalog";
  import { actionSignature } from "../lib/questEditorHelpers";
  import RandomTargetsForm from "./RandomTargetsForm.svelte";
  import ActionArgsForm from "./ActionArgsForm.svelte";

  interface Props {
    action: { id: string; args?: string[] };
    color: string;
    lang: Lang;
    modPath: string;
    entityCodes: string[];
    /** Objective ids of the quest, offered for objectiveId args. */
    objectiveIds?: string[];
    onchange: () => void;
    onremove: () => void;
  }
  let { action, color, lang, modPath, entityCodes, objectiveIds = [], onchange, onremove }: Props = $props();
  const signature = $derived(actionSignature(action.id));
</script>

  <div class="bg-zinc-950 border border-zinc-800 rounded-md p-2.5">
    <div class="flex items-center gap-2 mb-1.5">
      <span class="font-mono text-xs font-semibold" style="color: {color}">{action.id}</span>
      <span class="text-[10px] text-zinc-500 truncate flex-1">{QUEST_ACTIONS[action.id]?.[lang] || QUEST_ACTIONS[action.id]?.["en"] || ""}</span>
      <button onclick={onremove} class="p-0.5 text-zinc-600 hover:text-red-400 rounded"><X size={11} /></button>
    </div>
    {#if DEPRECATED_ACTION_ALIASES[action.id]}
      <div class="flex items-center gap-2 mb-1.5 text-[10px] text-yellow-400/80">
        <span>{t("action.deprecated", lang, [DEPRECATED_ACTION_ALIASES[action.id]])}</span>
        <button onclick={() => { action.id = DEPRECATED_ACTION_ALIASES[action.id]; onchange(); }} class="underline hover:text-yellow-300">{t("action.switchTo", lang, [DEPRECATED_ACTION_ALIASES[action.id]])}</button>
      </div>
    {/if}
    {#if RANDOM_TARGET_ACTIONS.has(action.id)}
      <RandomTargetsForm {action} {lang} {modPath} {entityCodes} onchange={onchange} />
    {:else}
      {#if action.id === "takerandomitems"}<div class="text-[10px] text-zinc-600 mb-1">{t("action.takeRandomItemsHint", lang)}</div>{/if}
      {#if signature && signature.length === 0 && !(action.args?.length)}
        <div class="text-[10px] text-zinc-600 font-mono">{t("action.noArgs", lang)}</div>
      {:else}
        <ActionArgsForm id={action.id} args={action.args} {modPath} {lang} {objectiveIds} onchange={(next) => { action.args = next; onchange(); }} />
      {/if}
    {/if}
    {#if (ACTION_MIN_ARGS[action.id] ?? 0) > (action.args?.length ?? 0)}
      <div class="mt-1 text-[10px] text-red-400/80">{t("action.minArgs", lang, [ACTION_MIN_ARGS[action.id], action.args?.length ?? 0])}</div>
    {/if}
  </div>
