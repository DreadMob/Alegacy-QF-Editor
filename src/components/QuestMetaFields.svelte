<script lang="ts">
  // Quest meta fields + localization/sound fields (QuestEditor detail panel).
  import { Layers } from "@lucide/svelte";
  import { t, type Lang } from "../lib/i18n";
  import LangKeyInput from "./LangKeyInput.svelte";
  import AutocompleteInput from "./AutocompleteInput.svelte";

  interface Props {
    /** quest data of the selected quest (read-only here; edits go through onUpdate) */
    quest: Record<string, any>;
    hasStages: boolean;
    allQuestIds: string[];
    entityCodes: string[];
    localizationData: Record<string, Record<string, string>>;
    lang: Lang;
    onUpdate: (field: string, value: string) => void;
    onConvertToStaged: () => void;
    onCreateLangKey: (key: string) => void;
  }

  let { quest, hasStages, allQuestIds, entityCodes, localizationData, lang, onUpdate, onConvertToStaged, onCreateLangKey }: Props = $props();
</script>

<!-- Meta -->
<div class="grid grid-cols-4 gap-3">
  <div><span class="text-[10px] text-zinc-500 uppercase">Cooldown</span><input type="number" value={quest.cooldown ?? -1} onchange={(e) => onUpdate("cooldown", (e.target as HTMLInputElement).value)} class="w-full text-xs mt-0.5" /></div>
  <div><span class="text-[10px] text-zinc-500 uppercase">Max Charges</span><input type="number" min="1" value={quest.maxCharges ?? 1} onchange={(e) => onUpdate("maxCharges", (e.target as HTMLInputElement).value)} class="w-full text-xs mt-0.5" /></div>
  <div><span class="text-[10px] text-zinc-500 uppercase">Charge Cooldown</span><input type="number" value={quest.chargeCooldown ?? 0} onchange={(e) => onUpdate("chargeCooldown", (e.target as HTMLInputElement).value)} class="w-full text-xs mt-0.5" /></div>
  <div><span class="text-[10px] text-zinc-500 uppercase">Per Player</span><select value={quest.perPlayer ? "true" : "false"} onchange={(e) => onUpdate("perPlayer", (e.target as HTMLSelectElement).value)} class="w-full text-xs mt-0.5 bg-zinc-900 border border-zinc-800 rounded px-2 py-1 text-zinc-300"><option value="true">true</option><option value="false">false</option></select></div>
  <div><span class="text-[10px] text-zinc-500 uppercase">Predecessor</span>
    <AutocompleteInput
      value={quest.predecessor || ""}
      suggestions={allQuestIds}
      placeholder="none"
      className="w-full text-xs mt-0.5 font-mono"
      onchange={(v) => onUpdate("predecessor", v)}
    />
  </div>
  <div><span class="text-[10px] text-zinc-500 uppercase">Predecessors</span>
    <AutocompleteInput
      value={(quest.predecessors ?? []).join(", ")}
      suggestions={allQuestIds}
      placeholder="quest-a, quest-b"
      className="w-full text-xs mt-0.5 font-mono"
      onchange={(v) => onUpdate("predecessors", v)}
    />
  </div>
  <div><span class="text-[10px] text-zinc-500 uppercase">Notify On Complete</span>
    <select value={quest.notifyOnComplete === undefined ? "" : String(quest.notifyOnComplete)} onchange={(e) => onUpdate("notifyOnComplete", (e.target as HTMLSelectElement).value)} class="w-full text-xs mt-0.5 bg-zinc-900 border border-zinc-800 rounded px-2 py-1 text-zinc-300">
      <option value="">default</option><option value="true">true</option><option value="false">false</option>
    </select>
  </div>
  <div><span class="text-[10px] text-zinc-500 uppercase">Ambient Active Boss</span>
    <AutocompleteInput value={quest.ambientActiveBoss ?? ""} suggestions={entityCodes} placeholder="bossKey (gate by rotation)" className="w-full text-xs mt-0.5 font-mono" onchange={(v) => onUpdate("ambientActiveBoss", v)} />
  </div>
  <div><span class="text-[10px] text-zinc-500 uppercase">Event Id</span>
    <input type="text" value={quest.eventId ?? ""} placeholder="seasonal event id (config/seasonalevents)" onchange={(e) => onUpdate("eventId", (e.target as HTMLInputElement).value)} class="w-full text-xs mt-0.5 font-mono bg-zinc-900 border border-zinc-800 rounded px-2 py-1 text-zinc-300" />
  </div>
  <div class="flex items-end">
    {#if !hasStages}<button onclick={onConvertToStaged} class="w-full flex items-center justify-center gap-1.5 bg-purple-500/10 hover:bg-purple-500/20 border border-purple-500/30 text-purple-400 px-2 py-1.5 rounded text-xs transition-colors"><Layers size={12} />{t("quest.stages", lang)}</button>{/if}
  </div>
</div>

<!-- Localization & sounds -->
<div class="grid grid-cols-4 gap-3">
  <div><span class="text-[10px] text-zinc-500 uppercase">Description Lang Key</span>
    <LangKeyInput
      value={quest.descriptionLangKey ?? ""}
      {lang}
      {localizationData}
      placeholder="questId-desc (default)"
      onchange={(v) => onUpdate("descriptionLangKey", v)}
      oncreatekey={onCreateLangKey}
    />
  </div>
  <div><span class="text-[10px] text-zinc-500 uppercase">Kill Obj. Complete Sound</span>
    <input type="text" value={quest.killObjectiveCompleteSound ?? ""} placeholder="sounds/..." onchange={(e) => onUpdate("killObjectiveCompleteSound", (e.target as HTMLInputElement).value)} class="w-full text-xs mt-0.5 font-mono" />
  </div>
  <div><span class="text-[10px] text-zinc-500 uppercase">Sound Pitch</span>
    <input type="number" step="0.05" value={quest.killObjectiveCompleteSoundPitch ?? ""} placeholder="1.0" onchange={(e) => onUpdate("killObjectiveCompleteSoundPitch", (e.target as HTMLInputElement).value)} class="w-full text-xs mt-0.5" />
  </div>
  <div><span class="text-[10px] text-zinc-500 uppercase">Sound Volume</span>
    <input type="number" step="0.05" value={quest.killObjectiveCompleteSoundVolume ?? ""} placeholder="1.0" onchange={(e) => onUpdate("killObjectiveCompleteSoundVolume", (e.target as HTMLInputElement).value)} class="w-full text-xs mt-0.5" />
  </div>
</div>
