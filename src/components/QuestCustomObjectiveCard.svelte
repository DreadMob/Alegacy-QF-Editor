<script lang="ts">
  // A customObjectives[] entry: tracker type, demand, validCodes.
  import { X, Puzzle } from "@lucide/svelte";
  import { QUEST_TRACKER_TYPES } from "../lib/types";
  import type { CustomObjective as SchemaCustomObjective } from "../lib/generated/questSchema";

  type CustomObjective = SchemaCustomObjective & { demand: number; type: string; [key: string]: any };
  interface Props {
    obj: CustomObjective;
    onchange: () => void;
    onremove: () => void;
  }
  let { obj, onchange, onremove }: Props = $props();
</script>

  <div class="bg-zinc-950 border border-zinc-800 rounded-md p-2 space-y-1">
    <div class="flex items-center gap-2">
      <Puzzle size={14} class="text-zinc-500 shrink-0" />
      <select value={obj.type} onchange={(e) => { obj.type = (e.target as HTMLSelectElement).value; onchange(); }} class="text-xs font-mono bg-zinc-900 border border-zinc-800 rounded px-1.5 py-0.5 text-emerald-400">
        {#each QUEST_TRACKER_TYPES as tt}<option value={tt}>{tt}</option>{/each}
        {#if obj.type && !QUEST_TRACKER_TYPES.includes(obj.type)}<option value={obj.type}>{obj.type} (custom)</option>{/if}
      </select>
      <span class="text-[10px] text-zinc-500">×</span>
      <input type="number" value={obj.demand} onchange={(e) => { const n = parseInt((e.target as HTMLInputElement).value); if (!isNaN(n)) obj.demand = n; onchange(); }} class="w-12 text-xs text-center" />
      <button onclick={onremove} class="p-1 text-zinc-500 hover:text-red-400 rounded"><X size={11} /></button>
    </div>
    <input type="text" value={(obj.validCodes ?? []).join(", ")} placeholder="validCodes / args (tracker-specific)" onchange={(e) => { const v = (e.target as HTMLInputElement).value; obj.validCodes = v ? v.split(",").map(s => s.trim()).filter(s => s) : undefined; onchange(); }} class="w-full text-[10px] font-mono px-1.5 py-0.5 bg-zinc-900 border border-zinc-800 rounded text-zinc-400" />
  </div>
