<script lang="ts">
  // An action string ("id arg 'arg with spaces'; id2 ...") as a list of action cards with typed args.
  // The editor writes the string back itself; "as text" shows it raw for anything the cards cannot hold.
  import { t, type Lang } from "../lib/i18n";
  import { QUEST_ACTIONS, QUEST_ACTION_PICKER_CODES, ACTION_DEFAULT_ARGS } from "../lib/types";
  import { parseActionString, serializeActionString, type ActionLike } from "../lib/questNormalize";
  import { loadPackIds } from "../lib/packIds";
  import QuestActionCard from "./QuestActionCard.svelte";

  interface Props {
    value: string;
    lang: Lang;
    modPath: string;
    color?: string;
    placeholder?: string;
    objectiveIds?: string[];
    /** More ids for the add list (e.g. vanilla dialogue triggers that are not quest actions). */
    extraIds?: readonly string[];
    onchange: (value: string) => void;
  }
  let { value, lang, modPath, color = "#34d399", placeholder = "", objectiveIds = [], extraIds = [], onchange }: Props = $props();

  // svelte-ignore state_referenced_locally
  let actions = $state<ActionLike[]>(parseActionString(value ?? ""));
  // svelte-ignore state_referenced_locally
  let written = value ?? "";
  let raw = $state(false);
  let entityCodes = $state<string[]>([]);
  $effect(() => { loadPackIds(modPath).then((r) => (entityCodes = r.entities)); });

  // Re-parse only when the value changed from outside (another field, undo), not after our own write.
  $effect(() => {
    const v = value ?? "";
    if (v !== written) { written = v; actions = parseActionString(v); }
  });

  function commit() {
    written = serializeActionString(actions as { id: string; args?: string[] }[]);
    onchange(written);
  }
  function add(id: string) {
    actions.push({ id, args: [...(ACTION_DEFAULT_ARGS[id] ?? [])] });
    commit();
  }
</script>

<div class="space-y-1">
  {#if raw}
    <input type="text" value={value ?? ""} {placeholder} onchange={(e) => onchange((e.target as HTMLInputElement).value)} class="w-full text-[11px] font-mono px-1.5 py-0.5 bg-zinc-900 border border-zinc-800 rounded" style="color: {color}" />
  {:else}
    {#each actions as action, idx (idx)}
      <QuestActionCard action={action as { id: string; args?: string[] }} {color} {lang} {modPath} {entityCodes} {objectiveIds} onchange={commit} onremove={() => { actions.splice(idx, 1); commit(); }} />
    {/each}
  {/if}
  <div class="flex items-center gap-2">
    {#if !raw}
      <select onchange={(e) => { const v = (e.target as HTMLSelectElement).value; if (v) { add(v); (e.target as HTMLSelectElement).value = ""; } }} class="text-[10px] bg-zinc-800 border border-zinc-700 text-zinc-400 rounded px-1.5 py-0.5">
        <option value="">{t("actions.add", lang)}</option>
        {#each QUEST_ACTION_PICKER_CODES as c}<option value={c}>{QUEST_ACTIONS[c]?.[lang] || QUEST_ACTIONS[c]?.["en"] || c}</option>{/each}
        {#if extraIds.length}<optgroup label="—">{#each extraIds as c}<option value={c}>{c}</option>{/each}</optgroup>{/if}
      </select>
    {/if}
    <button onclick={() => (raw = !raw)} title={t("args.rawHint", lang)} class="ml-auto text-[9px] text-zinc-600 hover:text-zinc-400 underline">{raw ? t("args.form", lang) : t("args.raw", lang)}</button>
  </div>
</div>
