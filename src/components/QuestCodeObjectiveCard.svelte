<script lang="ts">
  // A kill / gather / block / interact objective: valid codes, demand, tags and the advanced options.
  import { X, Swords, Package, Pickaxe, BrickWall, Hand, Pin } from "@lucide/svelte";
  import { t, type Lang } from "../lib/i18n";
  import { QUEST_ACTION_PICKER_CODES, QUEST_ACTIONS, ACTION_DEFAULT_ARGS } from "../lib/types";
  import { loadPackIds } from "../lib/packIds";
  import LangKeySelect from "./LangKeySelect.svelte";
  import QuestActionCard from "./QuestActionCard.svelte";
  import type { Objective as SchemaObjective } from "../lib/generated/questSchema";
  import AutocompleteInput from "./AutocompleteInput.svelte";
  import ItemPicker from "./ItemPicker.svelte";

  type Objective = SchemaObjective & { demand: number; [key: string]: any };
  interface Props {
    obj: Objective;
    type: string;
    lang: Lang;
    modPath: string;
    entityCodes: string[];
    onchange: () => void;
    onremove: () => void;
  }
  let { obj, type, lang, modPath, entityCodes, onchange, onremove }: Props = $props();
  let TypeIcon = $derived(type === "kill" ? Swords : type === "gather" ? Package : type === "break" ? Pickaxe : type === "place" ? BrickWall : type === "interact" ? Hand : Pin);
  let localization = $state<Record<string, Record<string, string>>>({});
  $effect(() => { loadPackIds(modPath).then((r) => (localization = r.localization)); });
</script>

  <div class="bg-zinc-950 border border-zinc-800 rounded-md p-2 space-y-1">
    <div class="flex items-center gap-2">
      <TypeIcon size={14} class="text-zinc-500 shrink-0" />
      {#if type === "kill" || type === "interact"}
        <AutocompleteInput value={(obj.validCodes ?? []).join(", ")} suggestions={entityCodes} placeholder="entity-code" className="flex-1 text-xs font-mono" onchange={(v) => { obj.validCodes = v.split(",").map(s => s.trim()).filter(s => s); onchange(); }} />
      {:else}
        <ItemPicker value={(obj.validCodes ?? []).join(", ")} {modPath} {lang} placeholder="item/block-code" className="flex-1 text-xs font-mono" onchange={(v) => { obj.validCodes = v.split(",").map(s => s.trim()).filter(s => s); onchange(); }} />
      {/if}
      <span class="text-[10px] text-zinc-500">×</span>
      <input type="number" value={obj.demand} onchange={(e) => { const n = parseInt((e.target as HTMLInputElement).value); if (!isNaN(n)) obj.demand = n; onchange(); }} class="w-12 text-xs text-center" />
      <button onclick={onremove} class="p-1 text-zinc-500 hover:text-red-400 rounded"><X size={11} /></button>
    </div>
    <div class="flex items-center gap-2">
      <input type="text" value={(obj.validTags ?? []).join(", ")} placeholder="validTags (optional)" onchange={(e) => { const v = (e.target as HTMLInputElement).value; obj.validTags = v ? v.split(",").map(s => s.trim()).filter(s => s) : undefined; onchange(); }} class="flex-1 text-[10px] font-mono px-1.5 py-0.5 bg-zinc-900 border border-zinc-800 rounded text-zinc-400" />
      <div class="flex-1"><LangKeySelect value={obj.nameKey ?? ""} {lang} localizationData={localization} placeholder="nameKey (display override)" className="!text-[10px] !py-0.5" onchange={(v) => { obj.nameKey = v || undefined; onchange(); }} /></div>
    </div>
    <details class="group">
      <summary class="text-[9px] text-zinc-600 cursor-pointer hover:text-zinc-400 select-none">{t("objective.advanced", lang)}</summary>
      <div class="mt-1 space-y-1.5 border-l border-zinc-800 pl-2">
        <input type="text" value={(obj.positions ?? []).join("; ")} placeholder={t("objective.positionsHint", lang)} onchange={(e) => { const v = (e.target as HTMLInputElement).value; obj.positions = v ? v.split(/[;|\n]/).map(s => s.replace(/\s+/g, "")).filter(s => s) : undefined; onchange(); }} class="w-full text-[10px] font-mono px-1.5 py-0.5 bg-zinc-900 border border-zinc-800 rounded text-zinc-400" />
        <div class="flex items-center gap-2">
          <input type="text" value={obj.completeSound ?? ""} placeholder={t("objective.completeSoundHint", lang)} onchange={(e) => { obj.completeSound = (e.target as HTMLInputElement).value || undefined; onchange(); }} class="flex-1 text-[10px] font-mono px-1.5 py-0.5 bg-zinc-900 border border-zinc-800 rounded text-zinc-400" />
          <input type="number" step="0.1" value={obj.completePitch ?? ""} placeholder="pitch" onchange={(e) => { const v = (e.target as HTMLInputElement).value; obj.completePitch = v === "" ? undefined : parseFloat(v); onchange(); }} class="w-14 text-[10px] px-1.5 py-0.5 bg-zinc-900 border border-zinc-800 rounded text-zinc-400" />
          <input type="number" step="0.1" value={obj.completeVolume ?? ""} placeholder="vol" onchange={(e) => { const v = (e.target as HTMLInputElement).value; obj.completeVolume = v === "" ? undefined : parseFloat(v); onchange(); }} class="w-14 text-[10px] px-1.5 py-0.5 bg-zinc-900 border border-zinc-800 rounded text-zinc-400" />
          <label class="flex items-center gap-1 text-[9px] text-zinc-500 cursor-pointer whitespace-nowrap">
            <input type="checkbox" checked={obj.removeAfterFinished ?? false} onchange={(e) => { obj.removeAfterFinished = (e.target as HTMLInputElement).checked || undefined; onchange(); }} />
            {t("objective.removeAfter", lang)}
          </label>
        </div>
        <!-- per-objective action rewards -->
        <div class="space-y-1">
          <div class="flex items-center gap-1">
            <span class="text-[9px] text-zinc-600 uppercase">{t("objective.actionRewards", lang)}</span>
            <select onchange={(e) => { const v = (e.target as HTMLSelectElement).value; if (v) { (obj.actionRewards ??= []).push({ id: v, args: [...(ACTION_DEFAULT_ARGS[v] ?? [])] }); onchange(); (e.target as HTMLSelectElement).value = ""; } }} class="text-[9px] bg-zinc-800 border border-zinc-700 text-zinc-400 rounded px-1 py-0">
              <option value="">{t("actions.add", lang)}</option>
              {#each QUEST_ACTION_PICKER_CODES as c}<option value={c}>{QUEST_ACTIONS[c]?.[lang] || QUEST_ACTIONS[c]?.["en"] || c}</option>{/each}
            </select>
          </div>
          {#each (obj.actionRewards ?? []) as ar, arIdx}
            <QuestActionCard action={ar} color="#34d399" {lang} {modPath} {entityCodes} onchange={onchange} onremove={() => { obj.actionRewards?.splice(arIdx, 1); onchange(); }} />
          {/each}
        </div>
      </div>
    </details>
  </div>
