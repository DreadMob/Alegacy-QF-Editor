<script lang="ts" module>
  export interface QualityTier {
    id: string; name: string; color: string; chance: number;
    minBonusPercent: number; maxBonusPercent: number;
    bonusMode: string; perAttribute: boolean; exclusive: boolean;
    applicableItems: string[];
  }
  export interface QualityConfig { qualities: QualityTier[]; }
</script>

<script lang="ts">
  // Quality tier editor (qualityconfig.json) — the "quality" view mode of ItemEditor.
  import { Plus, Trash2, X } from "@lucide/svelte";
  import { t, type Lang } from "../lib/i18n";
  import InfoTooltip from "./InfoTooltip.svelte";

  interface Props {
    qualityConfig: QualityConfig;
    selectedQuality: number;
    lang: Lang;
    /** parent marks the quality file dirty and records history */
    onChange: () => void;
  }

  let { qualityConfig = $bindable(), selectedQuality = $bindable(), lang, onChange }: Props = $props();

  let currentQuality = $derived.by(() => qualityConfig && selectedQuality >= 0 && selectedQuality < qualityConfig.qualities.length ? qualityConfig.qualities[selectedQuality] : null);

  function markQualityChanged() { onChange(); }

  function updateQualityField(field: string, value: string) {
    if (!currentQuality) return;
    if (["chance","minBonusPercent","maxBonusPercent"].includes(field)) {
      const n = parseFloat(value); if (!isNaN(n)) (currentQuality as any)[field] = n;
    } else if (["perAttribute","exclusive"].includes(field)) {
      (currentQuality as any)[field] = value === "true";
    } else { (currentQuality as any)[field] = value; }
    markQualityChanged();
  }

  function addQualityTier() {
    if (!qualityConfig) return;
    qualityConfig.qualities.push({ id: "new-tier", name: "NEW", color: "#FFFFFF", chance: 0.1, minBonusPercent: 5, maxBonusPercent: 25, bonusMode: "all", perAttribute: false, exclusive: true, applicableItems: [] });
    selectedQuality = qualityConfig.qualities.length - 1; markQualityChanged();
  }

  function removeQualityTier(idx: number) {
    if (!qualityConfig) return;
    qualityConfig.qualities.splice(idx, 1);
    if (selectedQuality >= qualityConfig.qualities.length) selectedQuality = qualityConfig.qualities.length - 1;
    markQualityChanged();
  }

  function addQualityItem() {
    if (!currentQuality) return;
    currentQuality.applicableItems.push("modid:item-id");
    markQualityChanged();
  }

  function removeQualityItem(idx: number) {
    if (!currentQuality) return;
    currentQuality.applicableItems.splice(idx, 1);
    markQualityChanged();
  }

  function updateQualityItem(idx: number, value: string) {
    if (!currentQuality) return;
    currentQuality.applicableItems[idx] = value;
    markQualityChanged();
  }

</script>

<div class="flex-1 flex overflow-hidden">
  <div class="w-56 border-r border-zinc-800 bg-zinc-950 flex flex-col overflow-y-auto p-2 space-y-0.5">
    {#each qualityConfig.qualities as tier, idx}
      <button onclick={() => selectedQuality = idx} class="w-full flex items-center gap-2 px-3 py-2 rounded-md text-xs transition-colors {selectedQuality === idx ? 'bg-amber-500/10 text-amber-400 border border-amber-500/30' : 'text-zinc-400 hover:bg-zinc-900 hover:text-zinc-200 border border-transparent'}">
        <div class="w-3 h-3 rounded-full shrink-0" style="background-color: {tier.color}"></div>
        <span class="truncate font-medium">{tier.name}</span>
        <span class="text-[10px] text-zinc-600 ml-auto">{(tier.chance * 100).toFixed(0)}%</span>
      </button>
    {/each}
    <button onclick={addQualityTier} class="flex items-center gap-1.5 bg-emerald-500/10 hover:bg-emerald-500/20 border border-emerald-500/30 text-emerald-400 px-3 py-2 rounded-md text-xs font-medium transition-colors mt-2"><Plus size={13} />{t("common.add", lang)}</button>
  </div>

  <div class="flex-1 overflow-y-auto p-6">
    {#if currentQuality}
      <div class="max-w-3xl space-y-5">
        <div class="flex items-center justify-between">
          <div class="flex items-center gap-3">
            <div class="w-6 h-6 rounded-md border border-zinc-700" style="background-color: {currentQuality.color}"></div>
            <h3 class="text-lg font-bold" style="color: {currentQuality.color}">{currentQuality.name}</h3>
          </div>
          <button onclick={() => removeQualityTier(selectedQuality)} class="flex items-center gap-1.5 text-red-400 hover:bg-red-500/10 px-2 py-1 rounded text-xs"><Trash2 size={13} />{t("common.delete", lang)}</button>
        </div>

        <div class="grid grid-cols-2 gap-4">
          <div><span class="text-[10px] text-zinc-500 uppercase">ID</span><input type="text" value={currentQuality.id} onchange={(e) => updateQualityField("id", (e.target as HTMLInputElement).value)} class="w-full text-sm font-mono mt-0.5" /></div>
          <div><span class="text-[10px] text-zinc-500 uppercase">Name</span><input type="text" value={currentQuality.name} onchange={(e) => updateQualityField("name", (e.target as HTMLInputElement).value)} class="w-full text-sm mt-0.5" /></div>
          <div><span class="text-[10px] text-zinc-500 uppercase">Color</span><div class="flex gap-2 mt-0.5"><input type="color" value={currentQuality.color} oninput={(e) => updateQualityField("color", (e.target as HTMLInputElement).value)} class="w-10 h-8 rounded border border-zinc-700 cursor-pointer bg-transparent p-0.5" /><input type="text" value={currentQuality.color} onchange={(e) => updateQualityField("color", (e.target as HTMLInputElement).value)} class="flex-1 text-sm font-mono" /></div></div>
          <div><span class="text-[10px] text-zinc-500 uppercase flex items-center gap-1">Chance <InfoTooltip text={t("item.dropChanceForThisQuality", lang)} size={10} /></span><input type="number" step="0.01" value={currentQuality.chance} onchange={(e) => updateQualityField("chance", (e.target as HTMLInputElement).value)} class="w-full text-sm mt-0.5" /></div>
          <div><span class="text-[10px] text-zinc-500 uppercase">Min Bonus %</span><input type="number" value={currentQuality.minBonusPercent} onchange={(e) => updateQualityField("minBonusPercent", (e.target as HTMLInputElement).value)} class="w-full text-sm mt-0.5" /></div>
          <div><span class="text-[10px] text-zinc-500 uppercase">Max Bonus %</span><input type="number" value={currentQuality.maxBonusPercent} onchange={(e) => updateQualityField("maxBonusPercent", (e.target as HTMLInputElement).value)} class="w-full text-sm mt-0.5" /></div>
          <div><span class="text-[10px] text-zinc-500 uppercase flex items-center gap-1">Bonus Mode <InfoTooltip text={t("item.whichAttributesToAffectAll", lang)} size={10} /></span><select value={currentQuality.bonusMode} onchange={(e) => updateQualityField("bonusMode", (e.target as HTMLSelectElement).value)} class="w-full text-sm mt-0.5 bg-zinc-900 border border-zinc-800 rounded px-2 py-1 text-zinc-300"><option value="all">all</option><option value="buffs">buffs</option><option value="debuffs">debuffs</option></select></div>
          <div><span class="text-[10px] text-zinc-500 uppercase flex items-center gap-1">Per Attribute <InfoTooltip text={t("item.ifTrueEachAttributeGets", lang)} size={10} /></span><select value={currentQuality.perAttribute ? "true" : "false"} onchange={(e) => updateQualityField("perAttribute", (e.target as HTMLSelectElement).value)} class="w-full text-sm mt-0.5 bg-zinc-900 border border-zinc-800 rounded px-2 py-1 text-zinc-300"><option value="true">true</option><option value="false">false</option></select></div>
          <div><span class="text-[10px] text-zinc-500 uppercase flex items-center gap-1">Exclusive <InfoTooltip text={t("item.ifTrueOnlyOneQuality", lang)} size={10} /></span><select value={currentQuality.exclusive ? "true" : "false"} onchange={(e) => updateQualityField("exclusive", (e.target as HTMLSelectElement).value)} class="w-full text-sm mt-0.5 bg-zinc-900 border border-zinc-800 rounded px-2 py-1 text-zinc-300"><option value="true">true</option><option value="false">false</option></select></div>
        </div>

        <div class="border border-zinc-800 rounded-lg p-4">
          <div class="flex items-center justify-between mb-3">
            <h4 class="text-sm font-semibold text-zinc-100 flex items-center gap-1.5">Applicable Items <InfoTooltip text={t("item.listOfItemIdsAction", lang)} size={12} /> <span class="text-zinc-500 font-normal">({currentQuality.applicableItems.length})</span></h4>
            <button onclick={addQualityItem} class="flex items-center gap-1 bg-zinc-800 hover:bg-zinc-700 text-zinc-300 px-2 py-1 rounded text-xs"><Plus size={11} /></button>
          </div>
          <div class="space-y-1.5 max-h-60 overflow-y-auto">
            {#each currentQuality.applicableItems as item, idx}
              <div class="flex items-center gap-2">
                <input type="text" value={item} onchange={(e) => updateQualityItem(idx, (e.target as HTMLInputElement).value)} class="flex-1 text-xs font-mono" />
                <button onclick={() => removeQualityItem(idx)} class="p-1 text-zinc-500 hover:text-red-400 rounded"><X size={12} /></button>
              </div>
            {/each}
          </div>
        </div>
      </div>
    {:else}
      <div class="h-full flex items-center justify-center text-zinc-500 text-sm">{t("item.selectAQualityTier", lang)}</div>
    {/if}
  </div>
</div>
