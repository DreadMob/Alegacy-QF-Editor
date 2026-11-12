<script lang="ts">
  // Positional args of a quest action or action objective as typed fields from the framework signature,
  // with a "as text" switch back to the plain arg boxes (unknown ids always get those).
  import { t, type Lang } from "../lib/i18n";
  import { argSlots, restIndex, setArg, removeArg, signatureFor } from "../lib/argKinds";
  import { loadPackIds, type PackIds } from "../lib/packIds";
  import { actionArgPlaceholder, objectiveArgName } from "../lib/questEditorHelpers";
  import ActionArgField from "./ActionArgField.svelte";

  interface Props {
    id: string;
    args: string[] | undefined;
    objective?: boolean;
    modPath: string;
    lang: Lang;
    objectiveIds?: string[];
    onchange: (args: string[]) => void;
  }
  let { id, args, objective = false, modPath, lang, objectiveIds = [], onchange }: Props = $props();

  let ids = $state<PackIds>({ quests: [], entities: [], items: [], actionItems: [], shops: [], privateShops: [], achievements: [], achievementEvents: [], runes: [], quizzes: [], encounters: [], reputation: [], currencies: [], musicKeys: [], localization: {} });
  $effect(() => { const p = modPath; loadPackIds(p).then((r) => { if (p === modPath) ids = r; }); });

  let raw = $state(false);
  const list = $derived(Array.isArray(args) ? args : []);
  const slots = $derived(argSlots(id, list, objective));
  const rest = $derived(restIndex(id, list, objective));
  const restSlot = $derived.by(() => {
    const sig = signatureFor(id, objective);
    const e = sig?.find((x) => x.startsWith("..."));
    return e ? e.replace(/^\.\.\./, "").replace(/\?$/, "") : "";
  });
  const placeholder = (i: number) => (objective ? objectiveArgName(id, i) : actionArgPlaceholder(id, i));

  function set(i: number, v: string) { onchange(setArg(id, list, i, v, objective)); }
</script>

{#if args != null && !Array.isArray(args)}
  <div class="text-[10px] text-amber-400/80">{t("args.notArray", lang)} <span class="font-mono text-zinc-500">{JSON.stringify(args)}</span></div>
{:else if slots && !raw}
  <div class="flex flex-wrap gap-1.5 items-end">
    {#each slots as s (s.idx)}
      <ActionArgField slot={s} value={list[s.idx]} {ids} {objectiveIds} {lang}
        onchange={(v) => set(s.idx, v)}
        onremove={s.rest ? () => onchange(removeArg(list, s.idx)) : undefined} />
    {/each}
    {#if rest !== null}
      <button onclick={() => onchange([...list, ...Array(Math.max(0, rest - list.length)).fill(""), ""])} class="text-[10px] text-zinc-600 hover:text-zinc-300 border border-dashed border-zinc-700 rounded px-1.5 py-0.5">{t("args.addValue", lang, [restSlot])}</button>
    {/if}
    <button onclick={() => (raw = true)} title={t("args.rawHint", lang)} class="ml-auto text-[9px] text-zinc-600 hover:text-zinc-400 underline">{t("args.raw", lang)}</button>
  </div>
{:else}
  <div class="flex flex-wrap gap-1 items-center">
    {#each list as arg, argIdx}
      <input type="text" value={arg} placeholder={placeholder(argIdx)} title={placeholder(argIdx)} onchange={(e) => { const next = [...list]; next[argIdx] = (e.target as HTMLInputElement).value; onchange(next); }} class="text-[11px] font-mono w-28 px-1.5 py-0.5 bg-zinc-900 border border-zinc-800 rounded" />
    {/each}
    <button onclick={() => onchange([...list, ""])} title={placeholder(list.length)} class="text-[10px] text-zinc-600 hover:text-zinc-300 border border-dashed border-zinc-700 rounded px-1.5 py-0.5">+{placeholder(list.length) ? " " + placeholder(list.length) : ""}</button>
    {#if slots}<button onclick={() => (raw = false)} class="ml-auto text-[9px] text-zinc-600 hover:text-zinc-400 underline">{t("args.form", lang)}</button>{/if}
  </div>
{/if}
