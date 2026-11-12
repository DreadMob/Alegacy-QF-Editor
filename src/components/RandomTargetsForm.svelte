<script lang="ts">
  // Form for the actions that roll random quest targets on accept:
  //   randomkill / rollkillobjectives: count, min, max, notify lang key, [onProgress, onComplete], mob codes…
  //   randomitem:                      count, minAmount, maxAmount, item codes… (* wildcard)
  // Mirrors RandomKillQuestUtils.ParseRollArgsMulti: the two action strings are optional and are told
  // apart from mob codes by containing a space or ';' (an empty string counts as "none").
  import { t, type Lang } from "../lib/i18n";
  import AutocompleteInput from "./AutocompleteInput.svelte";
  import ItemPicker from "./ItemPicker.svelte";

  interface Props {
    action: { id: string; args?: string[] };
    lang: Lang;
    modPath: string;
    entityCodes: string[];
    onchange: () => void;
  }
  let { action, lang, modPath, entityCodes, onchange }: Props = $props();

  const isKill = $derived(action.id !== "randomitem");
  const looksLikeActions = (v?: string) => v != null && (v.trim() === "" || /[ ;\t]/.test(v));

  let parsed = $derived.by(() => {
    const a = action.args ?? [];
    if (!isKill) return { count: a[0] ?? "1", min: a[1] ?? "1", max: a[2] ?? "1", template: "", progress: "", complete: "", codes: a.slice(3) };
    const pair = a.length >= 7 && looksLikeActions(a[4]) && looksLikeActions(a[5]);
    return {
      count: a[0] ?? "1", min: a[1] ?? "1", max: a[2] ?? "1", template: a[3] ?? "",
      progress: pair ? a[4] : "", complete: pair ? a[5] : "",
      codes: a.slice(pair ? 6 : 4),
    };
  });

  /** An action string the framework would take for a mob code ("completequest") gets a trailing ';'. */
  const asActionString = (v: string) => (v.trim() === "" || /[ ;\t]/.test(v) ? v.trim() : `${v.trim()};`);

  function write(patch: Partial<typeof parsed>) {
    const p = { ...parsed, ...patch };
    const codes = p.codes.map(c => c.trim()).filter(Boolean);
    if (!isKill) {
      action.args = [p.count, p.min, p.max, ...codes];
    } else {
      const progress = asActionString(p.progress), complete = asActionString(p.complete);
      action.args = progress || complete
        ? [p.count, p.min, p.max, p.template, progress, complete, ...codes]
        : [p.count, p.min, p.max, p.template, ...codes];
    }
    onchange();
  }

  const splitCodes = (v: string) => v.split(",").map(s => s.trim()).filter(Boolean);
  const num = "w-14 text-[11px] font-mono px-1.5 py-0.5 bg-zinc-900 border border-zinc-800 rounded text-center";
  const text = "w-full text-[11px] font-mono px-1.5 py-0.5 bg-zinc-900 border border-zinc-800 rounded";
</script>

<div class="space-y-1.5">
  <div class="flex flex-wrap items-center gap-2 text-[10px] text-zinc-500">
    <label class="flex items-center gap-1">{isKill ? t("randomTargets.mobCount", lang) : t("randomTargets.itemCount", lang)}
      <input type="number" min="1" value={parsed.count} onchange={(e) => write({ count: (e.target as HTMLInputElement).value })} class={num} /></label>
    <label class="flex items-center gap-1">{t("randomTargets.amount", lang)}
      <input type="number" min="1" value={parsed.min} onchange={(e) => write({ min: (e.target as HTMLInputElement).value })} class={num} />
      –
      <input type="number" min="1" value={parsed.max} onchange={(e) => write({ max: (e.target as HTMLInputElement).value })} class={num} /></label>
  </div>
  {#if isKill}
    <input type="text" value={parsed.template} placeholder={t("randomTargets.template", lang)} onchange={(e) => write({ template: (e.target as HTMLInputElement).value })} class={text} />
    <div class="grid grid-cols-2 gap-1">
      <input type="text" value={parsed.progress} placeholder={t("randomTargets.onProgress", lang)} onchange={(e) => write({ progress: (e.target as HTMLInputElement).value })} class="{text} text-emerald-400/70" />
      <input type="text" value={parsed.complete} placeholder={t("randomTargets.onComplete", lang)} onchange={(e) => write({ complete: (e.target as HTMLInputElement).value })} class="{text} text-emerald-400/70" />
    </div>
    <AutocompleteInput value={parsed.codes.join(", ")} suggestions={entityCodes} placeholder={t("randomTargets.mobCodes", lang)} className="w-full text-[11px] font-mono" onchange={(v) => write({ codes: splitCodes(v) })} />
  {:else}
    <ItemPicker value={parsed.codes.join(", ")} {modPath} {lang} placeholder={t("randomTargets.itemCodes", lang)} className="w-full text-[11px] font-mono" onchange={(v) => write({ codes: splitCodes(v) })} />
  {/if}
  {#if Number(parsed.count) > parsed.codes.length}
    <div class="text-[10px] text-yellow-400/80">{t("randomTargets.fewCodes", lang)}</div>
  {/if}
  <div class="text-[10px] text-zinc-600">{isKill ? t("randomTargets.killHint", lang) : t("randomTargets.itemHint", lang)}</div>
</div>
