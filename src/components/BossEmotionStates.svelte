<script lang="ts">
  // "emotionstates" server behavior of a boss (BossEditor detail panel).
  import { Plus, X, Zap } from "@lucide/svelte";
  import { t, type Lang } from "../lib/i18n";
  import type { BossEntity } from "../lib/types";

  interface Props {
    /** the edited boss entity; mutated in place */
    boss: BossEntity;
    lang: Lang;
    /** parent marks the boss dirty and records history */
    onChange: () => void;
    /** parent marks the boss dirty without recording history (HP threshold field, as before) */
    onMarkDirty: () => void;
  }

  let { boss, lang, onChange, onMarkDirty }: Props = $props();

  let emotionStatesBehavior = $derived.by(() => {
    return (boss.server?.behaviors ?? []).find(b => b.code === "emotionstates") ?? null;
  });

  function addEmotionStatesBehavior() {
    if (!boss.server) boss.server = { behaviors: [] };
    if (!boss.server.behaviors) boss.server.behaviors = [];
    if (boss.server.behaviors.some(b => b.code === "emotionstates")) return;
    boss.server.behaviors.push({ code: "emotionstates", states: [] });
    onChange();
  }

  function addEmotionState() {
    if (!emotionStatesBehavior) return;
    if (!emotionStatesBehavior.states) emotionStatesBehavior.states = [];
    emotionStatesBehavior.states.push({ code: "new-state", duration: 30, chance: 1, slot: 0, priority: 0.5, accumType: "noaccum" });
    onChange();
  }

  function removeEmotionState(idx: number) {
    if (!emotionStatesBehavior) return;
    emotionStatesBehavior.states.splice(idx, 1);
    onChange();
  }

  function updateEmotionState(idx: number, key: string, value: string) {
    if (!emotionStatesBehavior) return;
    const state = emotionStatesBehavior.states[idx];
    if (!state) return;
    if (["duration", "slot"].includes(key)) {
      state[key] = parseInt(value) || 0;
    } else if (["chance", "priority", "whenHealthRelBelow"].includes(key)) {
      state[key] = parseFloat(value) || 0;
    } else {
      state[key] = value;
    }
    onChange();
  }

  const accumTypes = ["noaccum", "add", "max", "replace"];
</script>

<!-- Emotion States -->
<div class="space-y-2 mt-6 pt-4 border-t border-zinc-800">
  <div class="flex items-center justify-between mb-3">
    <h4 class="text-sm font-semibold text-zinc-100 flex items-center gap-2"><Zap size={14} class="text-amber-400" /> {t("boss.emotionStates", lang)} <span class="text-zinc-500 font-normal">({emotionStatesBehavior?.states?.length || 0})</span></h4>
    {#if emotionStatesBehavior}
      <button onclick={addEmotionState} class="flex items-center gap-1.5 bg-zinc-900 hover:bg-zinc-800 border border-zinc-800 text-zinc-300 px-3 py-1.5 rounded-md text-xs font-medium transition-colors"><Plus size={13} /> {t("boss.addState", lang)}</button>
    {:else}
      <button onclick={addEmotionStatesBehavior} class="flex items-center gap-1.5 bg-amber-500/10 hover:bg-amber-500/20 border border-amber-500/30 text-amber-400 px-3 py-1.5 rounded-md text-xs font-medium transition-colors"><Plus size={13} /> {t("boss.addSection", lang)}</button>
    {/if}
  </div>
  {#if emotionStatesBehavior}
    <div class="space-y-2">
      {#each emotionStatesBehavior.states || [] as state, idx}
        <div class="border border-zinc-800 rounded-lg p-3 bg-zinc-950/50">
          <div class="flex items-center gap-2 mb-2">
            <span class="font-mono text-xs text-amber-400 font-semibold flex-1">{state.code}</span>
            {#if state.whenHealthRelBelow !== undefined}
              <span class="text-[10px] bg-amber-500/10 text-amber-400 px-1.5 py-0.5 rounded border border-amber-500/20 font-mono">HP &lt; {(state.whenHealthRelBelow * 100).toFixed(0)}%</span>
            {/if}
            <button onclick={() => removeEmotionState(idx)} class="p-1 text-zinc-500 hover:text-red-400 hover:bg-red-500/10 rounded"><X size={12} /></button>
          </div>
          <div class="grid grid-cols-2 md:grid-cols-4 gap-2">
            <div class="flex flex-col gap-0.5">
              <span class="text-[10px] text-zinc-500 uppercase font-semibold">Code</span>
              <span class="text-[9px] text-zinc-600 mb-0.5">{t("boss.stateId", lang)}</span>
              <input type="text" value={state.code} onchange={(e) => updateEmotionState(idx, "code", (e.target as HTMLInputElement).value)} class="w-full text-xs font-mono" />
            </div>
            <div class="flex flex-col gap-0.5">
              <span class="text-[10px] text-zinc-500 uppercase font-semibold">Duration</span>
              <span class="text-[9px] text-zinc-600 mb-0.5">{t("boss.durationSeconds", lang)}</span>
              <input type="number" value={state.duration ?? 30} onchange={(e) => updateEmotionState(idx, "duration", (e.target as HTMLInputElement).value)} class="w-full text-xs" />
            </div>
            <div class="flex flex-col gap-0.5">
              <span class="text-[10px] text-zinc-500 uppercase font-semibold">Chance</span>
              <span class="text-[9px] text-zinc-600 mb-0.5">{t("boss.chance01", lang)}</span>
              <input type="number" step="0.1" value={state.chance ?? 1} onchange={(e) => updateEmotionState(idx, "chance", (e.target as HTMLInputElement).value)} class="w-full text-xs" />
            </div>
            <div class="flex flex-col gap-0.5">
              <span class="text-[10px] text-zinc-500 uppercase font-semibold">Slot</span>
              <span class="text-[9px] text-zinc-600 mb-0.5">{t("boss.stateSlot", lang)}</span>
              <input type="number" value={state.slot ?? 0} onchange={(e) => updateEmotionState(idx, "slot", (e.target as HTMLInputElement).value)} class="w-full text-xs" />
            </div>
            <div class="flex flex-col gap-0.5">
              <span class="text-[10px] text-zinc-500 uppercase font-semibold">Priority</span>
              <span class="text-[9px] text-zinc-600 mb-0.5">{t("boss.priority", lang)}</span>
              <input type="number" step="0.1" value={state.priority ?? 0.5} onchange={(e) => updateEmotionState(idx, "priority", (e.target as HTMLInputElement).value)} class="w-full text-xs" />
            </div>
            <div class="flex flex-col gap-0.5">
              <span class="text-[10px] text-zinc-500 uppercase font-semibold">Accum Type</span>
              <span class="text-[9px] text-zinc-600 mb-0.5">{t("boss.accumulationType", lang)}</span>
              <select value={state.accumType || "noaccum"} onchange={(e) => updateEmotionState(idx, "accumType", (e.target as HTMLSelectElement).value)} class="w-full text-xs bg-zinc-900 border border-zinc-800 rounded px-2 py-1 text-zinc-300">
                {#each accumTypes as at}<option value={at}>{at}</option>{/each}
              </select>
            </div>
            <div class="flex flex-col gap-0.5">
              <span class="text-[10px] text-zinc-500 uppercase font-semibold">HP Threshold</span>
              <span class="text-[9px] text-zinc-600 mb-0.5">{t("boss.activateWhenHp", lang)}</span>
              <input type="number" step="0.05" min="0" max="1" value={state.whenHealthRelBelow ?? ""} onchange={(e) => { const v = (e.target as HTMLInputElement).value; if (v) state.whenHealthRelBelow = parseFloat(v); else delete state.whenHealthRelBelow; onMarkDirty(); }} class="w-full text-xs" placeholder="—" />
            </div>
          </div>
        </div>
      {/each}
      {#if (emotionStatesBehavior.states || []).length === 0}
        <div class="text-xs text-zinc-600 italic py-2 text-center">{t("boss.noStatesDefined", lang)}</div>
      {/if}
    </div>
  {:else}
    <div class="text-xs text-zinc-600 italic py-2 text-center">{t("boss.emotionStatesSectionNotCreated", lang)}</div>
  {/if}
</div>
