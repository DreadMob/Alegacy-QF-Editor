<script lang="ts">
  import { Plus, X, Gift } from "@lucide/svelte";
  import { t, type Lang } from "../lib/i18n";

  interface Reward {
    type?: string;
    value?: string;
    quantity?: number;
    label?: string;
  }

  interface Props {
    rewards: Reward[] | undefined;
    lang: Lang;
    onchange: () => void;
  }

  let { rewards, lang, onchange }: Props = $props();

  const REWARD_TYPES = [
    { value: "Item", label: "Item" },
    { value: "Command", label: "Command" },
    { value: "Title", label: "Title" },
    { value: "Experience", label: "Experience" },
    { value: "RuneCurrency", label: "Rune Currency" },
  ];

  function add() {
    if (!rewards) rewards = [];
    rewards.push({ type: "Item", value: "", quantity: 1, label: "" });
    onchange();
  }

  function remove(idx: number) {
    rewards!.splice(idx, 1);
    onchange();
  }

  function update(idx: number, field: string, value: any) {
    const r = rewards![idx] as Record<string, any>;
    r[field] = value;
    onchange();
  }

  function placeholderFor(type: string): string {
    switch (type) {
      case "Item": return "modid:item-code";
      case "Command": return "/give {player} modid:item 1";
      case "Title": return "title-id";
      case "Experience": return "100";
      case "RuneCurrency": return "equipped / all / core-id";
      default: return "";
    }
  }
</script>

<div class="space-y-1.5">
  <div class="flex items-center justify-between mb-1">
    <div class="flex items-center gap-1.5">
      <Gift size={12} class="text-amber-400" />
      <span class="text-[10px] text-zinc-500 uppercase font-semibold">{t("questgraph.rewards", lang)}</span>
    </div>
    <button onclick={add} class="flex items-center gap-0.5 text-[10px] text-emerald-400 hover:text-emerald-300"><Plus size={10} /> {t("reward.add", lang)}</button>
  </div>
  {#each rewards || [] as reward, idx}
    <div class="flex items-center gap-1.5 bg-zinc-900 border border-zinc-800 rounded px-2 py-1.5">
      <select value={reward.type || "Item"} onchange={(e) => update(idx, "type", (e.target as HTMLSelectElement).value)} class="text-[10px] font-mono bg-zinc-800 border border-zinc-700 rounded px-1.5 py-0.5 text-zinc-300 w-28">
        {#each REWARD_TYPES as rt}<option value={rt.value}>{rt.label}</option>{/each}
      </select>
      <input type="text" value={reward.value || ""} onchange={(e) => update(idx, "value", (e.target as HTMLInputElement).value)} class="flex-1 text-[10px] font-mono bg-zinc-800 border border-zinc-700 rounded px-1.5 py-0.5 text-zinc-300" placeholder={placeholderFor(reward.type || "Item")} />
      <input type="number" value={reward.quantity ?? 1} onchange={(e) => update(idx, "quantity", parseInt((e.target as HTMLInputElement).value) || 1)} class="w-14 text-[10px] text-center bg-zinc-800 border border-zinc-700 rounded px-1 py-0.5 text-zinc-300" title="Quantity" />
      <input type="text" value={reward.label || ""} onchange={(e) => update(idx, "label", (e.target as HTMLInputElement).value)} class="w-20 text-[10px] bg-zinc-800 border border-zinc-700 rounded px-1.5 py-0.5 text-zinc-400" placeholder="label" title="Optional label" />
      <button onclick={() => remove(idx)} class="p-0.5 text-zinc-600 hover:text-red-400"><X size={10} /></button>
    </div>
  {/each}
  {#if (rewards || []).length === 0}
    <div class="text-[10px] text-zinc-600 italic py-1 text-center">{t("reward.noRewards", lang)}</div>
  {/if}
</div>
