<script lang="ts">
  // One positional arg of a quest action / action objective, as the input its framework name asks for
  // (number, toggle, select, pack-id picker, lang key). A value that does not fit stays a text box.
  import { X } from "@lucide/svelte";
  import { t, type Lang } from "../lib/i18n";
  import type { ArgSlot } from "../lib/argKinds";
  import type { PackIds } from "../lib/packIds";
  import AutocompleteInput from "./AutocompleteInput.svelte";
  import LangKeySelect from "./LangKeySelect.svelte";

  interface Props {
    slot: ArgSlot;
    value: string | undefined;
    ids: PackIds;
    objectiveIds?: string[];
    lang: Lang;
    onchange: (value: string) => void;
    onremove?: () => void;
  }
  let { slot, value, ids, objectiveIds = [], lang, onchange, onremove }: Props = $props();

  const v = $derived(value ?? "");
  const kind = $derived(slot.kind);
  const isNum = (s: string) => s.trim() !== "" && !isNaN(Number(s));
  // A value the typed input cannot hold (a {placeholder}, $quest in a number, another arg form) stays text.
  const fits = $derived(
    v === "" ||
    (/[{}]/.test(v) && kind.kind !== "text" && kind.kind !== "pick" ? false
      : kind.kind === "number" ? isNum(v)
      : kind.kind === "bool" ? v === "true" || v === "false"
      : true)
  );
  const suggestions = $derived.by(() => {
    if (kind.kind !== "pick") return [];
    const fromPack = kind.source === "objectives" ? objectiveIds : kind.source ? ids[kind.source] : [];
    return [...new Set([...(kind.extra ?? []), ...(kind.list ?? []), ...fromPack])];
  });
  const label = $derived(slot.name + (slot.def !== undefined ? ` = ${slot.def}` : slot.optional ? "?" : ""));
  const input = "text-[11px] font-mono px-1.5 py-0.5 bg-zinc-900 border border-zinc-800 rounded";
</script>

<div class="flex flex-col gap-0.5 {kind.kind === 'lang' ? 'w-56' : kind.kind === 'pick' ? 'w-44' : kind.kind === 'bool' ? '' : 'w-28'}">
  <span class="flex items-center gap-1 text-[9px] font-mono {slot.optional ? 'text-zinc-600' : 'text-zinc-500'}" title={slot.entry}>
    <span class="truncate">{label}</span>
    {#if onremove}<button onclick={onremove} title={t("args.removeValue", lang)} class="text-zinc-600 hover:text-red-400"><X size={9} /></button>{/if}
  </span>
  {#if !fits}
    <input type="text" value={v} title={t("args.notShown", lang)} onchange={(e) => onchange((e.target as HTMLInputElement).value)} class="{input} w-full border-amber-800/40" />
  {:else if kind.kind === "number"}
    <input type="number" step="any" value={v} placeholder={slot.def ?? ""} onchange={(e) => onchange((e.target as HTMLInputElement).value)} class="{input} w-full" />
  {:else if kind.kind === "bool"}
    {@const on = (v || slot.def) === "true"}
    <button type="button" onclick={() => onchange(on ? "false" : "true")} title={v === "" ? `${slot.def ?? ""}` : v}
      class="relative inline-flex h-5 w-9 items-center rounded-full transition-colors {on ? 'bg-emerald-500/80' : 'bg-zinc-700'} {v === '' ? 'opacity-60' : ''}">
      <span class="inline-block h-3.5 w-3.5 transform rounded-full bg-white transition-transform {on ? 'translate-x-4.5' : 'translate-x-0.5'}"></span>
    </button>
  {:else if kind.kind === "enum"}
    <select value={v} onchange={(e) => onchange((e.target as HTMLSelectElement).value)} class="{input} w-full text-zinc-300">
      {#if slot.optional || v === ""}<option value="">{slot.def ?? "—"}</option>{/if}
      {#each kind.options as o}<option value={o}>{o}</option>{/each}
      {#if v && !kind.options.includes(v)}<option value={v}>{v} (custom)</option>{/if}
    </select>
  {:else if kind.kind === "pick"}
    <AutocompleteInput value={v} {suggestions} placeholder={slot.def ?? slot.name} className={input} onchange={onchange} />
  {:else if kind.kind === "lang"}
    <LangKeySelect value={v} {lang} localizationData={ids.localization} placeholder={slot.name} className="!text-[11px] !py-0.5" onchange={onchange} />
  {:else}
    <input type="text" value={v} placeholder={slot.def ?? ""} onchange={(e) => onchange((e.target as HTMLInputElement).value)} class="{input} w-full" />
  {/if}
</div>
