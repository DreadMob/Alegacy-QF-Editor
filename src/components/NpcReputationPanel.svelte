<script lang="ts">
  // Reputation of one NPC (reputation.json "npcs" entry) — NpcEditor reputation tab.
  import { Plus, X, Star, TrendingUp } from "@lucide/svelte";
  import { t, type Lang } from "../lib/i18n";
  import LangKeyInput from "./LangKeyInput.svelte";

  import ActionStringEditor from "./ActionStringEditor.svelte";
  interface Props {
    /** reputation.json entry of the NPC; mutated in place */
    rep: { titleLangKey: string; ranks: { min: number; rankLangKey: string; rewardAction?: string }[]; [key: string]: any };
    npcCode: string;
    modPath: string;
    displayName: string;
    lang: Lang;
    localizationData: Record<string, Record<string, string>>;
    onChange: () => void;
    onAddRank: () => void;
    onRemoveRank: (idx: number) => void;
    onUpdateRank: (idx: number, field: string, value: string) => void;
    onCreateLangKey: (key: string) => void;
  }

  let { rep, npcCode, modPath, displayName, lang, localizationData, onChange, onAddRank, onRemoveRank, onUpdateRank, onCreateLangKey }: Props = $props();
</script>

<div class="max-w-3xl space-y-5">
  <div class="flex items-center gap-3">
    <Star size={20} class="text-amber-400" />
    <h3 class="text-lg font-semibold text-zinc-100">{displayName}</h3>
    <span class="text-[10px] font-mono text-zinc-500">{npcCode}</span>
    <span class="text-xs text-zinc-500">{rep.ranks.length} {t("npc.ranks", lang)}</span>
  </div>

  <div>
    <span class="text-[10px] text-zinc-500 uppercase font-semibold">Title Lang Key</span>
    <div class="mt-0.5">
      <LangKeyInput
        value={rep.titleLangKey}
        {lang}
        {localizationData}
        placeholder="npc-reputation-title"
        onchange={(v) => { rep.titleLangKey = v; onChange(); }}
        oncreatekey={onCreateLangKey}
      />
    </div>
  </div>

  <!-- Reputation progress visualization -->
  <div class="bg-zinc-900 rounded-lg p-4">
    <div class="text-[10px] text-zinc-500 uppercase mb-2">Progression</div>
    <div class="relative h-8 bg-zinc-800 rounded overflow-hidden">
      {#each rep.ranks as rank, idx}
        {@const maxRep = rep.ranks[rep.ranks.length - 1]?.min || 1}
        <div class="absolute top-0 bottom-0 border-l border-amber-500/50" style="left: {(rank.min / maxRep) * 100}%" title="{rank.min}: {rank.rankLangKey}">
          <div class="absolute -top-0.5 -left-1 w-2 h-2 bg-amber-400 rounded-full"></div>
        </div>
      {/each}
      <div class="absolute inset-0 bg-gradient-to-r from-zinc-700/50 to-amber-500/20 rounded"></div>
    </div>
    <div class="flex justify-between text-[10px] text-zinc-600 mt-1">
      <span>0</span>
      <span>{rep.ranks[rep.ranks.length - 1]?.min || 0}</span>
    </div>
  </div>

  <!-- Ranks -->
  <div class="border border-zinc-800 rounded-lg p-4">
    <div class="flex items-center justify-between mb-3">
      <h4 class="text-sm font-semibold text-zinc-100">Ranks ({rep.ranks.length})</h4>
      <button onclick={onAddRank} class="flex items-center gap-1 bg-zinc-800 hover:bg-zinc-700 text-zinc-300 px-2 py-1 rounded text-xs"><Plus size={11} /></button>
    </div>
    <div class="space-y-2">
      {#each rep.ranks as rank, idx}
        <div class="bg-zinc-900 border border-zinc-800 rounded-md p-3">
          <div class="flex items-center gap-3">
            <div class="flex items-center gap-2 shrink-0">
              <TrendingUp size={12} class="text-amber-400" />
              <input type="number" value={rank.min} onchange={(e) => onUpdateRank(idx, "min", (e.target as HTMLInputElement).value)} class="w-16 text-xs text-center" />
            </div>
            <div class="flex-1">
              <LangKeyInput
                value={rank.rankLangKey}
                {lang}
                {localizationData}
                placeholder="rank-lang-key"
                onchange={(v) => onUpdateRank(idx, "rankLangKey", v)}
                oncreatekey={onCreateLangKey}
              />
            </div>
            <button onclick={() => onRemoveRank(idx)} class="p-1 text-zinc-500 hover:text-red-400 rounded"><X size={12} /></button>
          </div>
          {#if rank.rewardAction !== undefined || idx > 0}
            <div class="mt-2">
              <ActionStringEditor value={rank.rewardAction || ""} {lang} {modPath} placeholder="reward action..." onchange={(v) => onUpdateRank(idx, "rewardAction", v)} />
            </div>
          {/if}
        </div>
      {/each}
    </div>
  </div>
</div>
