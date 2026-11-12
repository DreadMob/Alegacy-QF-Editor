<script lang="ts">
  // One action of a quest action list (rewards, on accept, on stage complete): id, args, hints.
  import { X } from "@lucide/svelte";
  import { t, type Lang } from "../lib/i18n";
  import { QUEST_ACTIONS, DEPRECATED_ACTION_ALIASES, RANDOM_TARGET_ACTIONS } from "../lib/types";
  import { ACTION_MIN_ARGS } from "../lib/generated/frameworkCatalog";
  import { actionSignature, actionArgPlaceholder } from "../lib/questEditorHelpers";
  import RandomTargetsForm from "./RandomTargetsForm.svelte";

  interface Props {
    action: { id: string; args?: string[] };
    color: string;
    lang: Lang;
    modPath: string;
    entityCodes: string[];
    onchange: () => void;
    onremove: () => void;
  }
  let { action, color, lang, modPath, entityCodes, onchange, onremove }: Props = $props();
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
      <div class="flex flex-wrap gap-1 items-center">
        {#each (action.args ?? []) as arg, argIdx}
          <input type="text" value={arg} placeholder={actionArgPlaceholder(action.id, argIdx)} title={actionArgPlaceholder(action.id, argIdx)} onchange={(e) => { if (!action.args) action.args = []; action.args[argIdx] = (e.target as HTMLInputElement).value; onchange(); }} class="text-[11px] font-mono w-28 px-1.5 py-0.5 bg-zinc-900 border border-zinc-800 rounded" />
        {/each}
        <button onclick={() => { if (!action.args) action.args = []; action.args.push(""); onchange(); }} title={actionArgPlaceholder(action.id, action.args?.length ?? 0)} class="text-[10px] text-zinc-600 hover:text-zinc-300 border border-dashed border-zinc-700 rounded px-1.5 py-0.5">+{actionArgPlaceholder(action.id, action.args?.length ?? 0) ? " " + actionArgPlaceholder(action.id, action.args?.length ?? 0) : ""}</button>
      </div>
      {#if signature}
        <div class="mt-1 text-[10px] text-zinc-600 font-mono">{signature.length ? signature.join(", ") : t("action.noArgs", lang)}</div>
      {/if}
    {/if}
    {#if (ACTION_MIN_ARGS[action.id] ?? 0) > (action.args?.length ?? 0)}
      <div class="mt-1 text-[10px] text-red-400/80">{t("action.minArgs", lang, [ACTION_MIN_ARGS[action.id], action.args?.length ?? 0])}</div>
    {/if}
  </div>
