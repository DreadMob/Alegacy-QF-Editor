<script lang="ts">
  // One action objective (actionObjectives[]): id, objectiveId, positional args named from the framework signature.
  import { X } from "@lucide/svelte";
  import type { Lang } from "../lib/i18n";
  import { QUEST_OBJECTIVES } from "../lib/types";
  import { objectiveIcon as getObjIcon } from "../lib/questEditorHelpers";
  import ActionArgsForm from "./ActionArgsForm.svelte";
  import ActionStringEditor from "./ActionStringEditor.svelte";

  interface Props {
    obj: { id: string; objectiveId?: string; args: string[]; onCompleteActions?: string };
    lang: Lang;
    modPath: string;
    /** Objective ids of the quest, offered for objectiveId args. */
    objectiveIds?: string[];
    onchange: () => void;
    onremove: () => void;
  }
  let { obj, lang, modPath, objectiveIds = [], onchange, onremove }: Props = $props();
</script>

  <div class="bg-zinc-950 border border-zinc-800 rounded-md p-2.5">
    <div class="flex items-center gap-2 mb-1.5">
      <span class="text-sm">{getObjIcon(obj.id)}</span>
      <span class="font-mono text-xs text-amber-400 font-semibold">{obj.id}</span>
      <span class="text-[10px] text-zinc-500 truncate flex-1">{QUEST_OBJECTIVES[obj.id]?.[lang] || QUEST_OBJECTIVES[obj.id]?.["en"] || ""}</span>
      <button onclick={onremove} class="p-0.5 text-zinc-600 hover:text-red-400 rounded"><X size={11} /></button>
    </div>
    {#if obj.objectiveId !== undefined}
      <div class="mb-1.5"><input type="text" value={obj.objectiveId || ""} onchange={(e) => { obj.objectiveId = (e.target as HTMLInputElement).value; onchange(); }} class="text-[11px] font-mono w-full px-1.5 py-0.5 bg-zinc-900 border border-zinc-800 rounded" placeholder="objectiveId" /></div>
    {/if}
    <ActionArgsForm id={obj.id} args={obj.args} objective {modPath} {lang} {objectiveIds} onchange={(next) => { obj.args = next; onchange(); }} />
    {#if obj.onCompleteActions !== undefined}
      <div class="mt-1.5 border-l border-emerald-800/30 pl-2"><ActionStringEditor value={obj.onCompleteActions || ""} {lang} {modPath} {objectiveIds} placeholder="onCompleteActions..." onchange={(v) => { obj.onCompleteActions = v; onchange(); }} /></div>
    {/if}
  </div>
