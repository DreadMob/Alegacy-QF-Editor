<script lang="ts">
  // One field of the generic config form, drawn from its JSON schema; objects and lists recurse.
  // Edits go into `container[key]` in place, so untouched keys keep their order and the file its layout.
  import { untrack } from "svelte";
  import { Plus, X, ChevronRight } from "@lucide/svelte";
  import { t, type Lang } from "../lib/i18n";
  import { effective, kindOf, defaultFor, type Schema } from "../lib/schemaForm";
  import { parseJsonText } from "../lib/jsonText";
  import InfoTooltip from "./InfoTooltip.svelte";
  import SchemaField from "./SchemaField.svelte";

  interface Props {
    container: any;
    key: string | number;
    schema: Schema | undefined;
    root: Schema;
    lang: Lang;
    onchange: () => void;
    required?: boolean;
    depth?: number;
    onremove?: () => void;
  }
  let { container, key, schema, root, lang, onchange, required = false, depth = 0, onremove }: Props = $props();

  const value = $derived(container[key]);
  const s = $derived(effective(schema, root, value));
  const kind = $derived(kindOf(s, value));
  const label = $derived(typeof key === "number" ? `#${key + 1}` : key);
  const hint = $derived(s.default !== undefined ? `${t("schema.default", lang)}: ${JSON.stringify(s.default)}` : "");
  let open = $state(untrack(() => depth < 1));

  function set(v: any) {
    if (v === undefined) {
      if (Array.isArray(container)) container.splice(key as number, 1);
      else delete container[key];
    } else container[key] = v;
    onchange();
  }

  /** Empty input removes an optional key (the game then uses its default). */
  function setScalar(text: string) {
    if (text === "" && !required) return set(undefined);
    if (kind === "number" || kind === "integer") {
      const n = Number(text.replace(",", "."));
      if (!Number.isFinite(n)) return;
      set(kind === "integer" ? Math.trunc(n) : n);
    } else set(text);
  }

  // Keys of an object the schema does not name: shown as raw JSON so nothing is lost.
  const extraKeys = $derived(kind === "object" && value && typeof value === "object"
    ? Object.keys(value).filter((k) => !(k in (s.properties ?? {}))) : []);
  const objectChildCount = $derived(value && typeof value === "object" ? Object.keys(value).length : 0);

  let jsonText = $state("");
  let jsonBad = $state(false);
  $effect(() => { if (kind === "json") { jsonText = value === undefined ? "" : JSON.stringify(value, null, 2); jsonBad = false; } });
  function commitJson() {
    if (jsonText.trim() === "") { if (!required) set(undefined); return; }
    try { set(parseJsonText(jsonText)); jsonBad = false; } catch { jsonBad = true; }
  }

  let newKey = $state("");
  function addMapKey() {
    const k = newKey.trim();
    if (!k || (value && k in value)) return;
    if (!value) container[key] = {};
    container[key][k] = defaultFor(s.additionalProperties, root);
    newKey = "";
    onchange();
  }
  function renameMapKey(oldKey: string, nextKey: string) {
    nextKey = nextKey.trim();
    if (!nextKey || nextKey === oldKey || nextKey in value) return;
    container[key] = Object.fromEntries(Object.entries(value).map(([k, v]) => [k === oldKey ? nextKey : k, v]));
    onchange();
  }
  function move(i: number, dir: -1 | 1) {
    const j = i + dir;
    if (j < 0 || j >= value.length) return;
    [value[i], value[j]] = [value[j], value[i]];
    onchange();
  }
</script>

{#snippet head(collapsible: boolean)}
  <div class="flex items-center gap-1.5 min-w-0">
    {#if collapsible}
      <button onclick={() => (open = !open)} class="text-zinc-500 hover:text-zinc-200"><ChevronRight size={12} class="transition-transform {open ? 'rotate-90' : ''}" /></button>
    {/if}
    <span class="font-mono text-[11px] text-zinc-300 truncate" title={String(label)}>{label}</span>
    {#if required}<span class="text-red-400 text-[10px]">*</span>{/if}
    {#if s.description}<InfoTooltip text={s.description} size={11} />{/if}
    {#if collapsible && !open}<span class="text-[10px] text-zinc-600">{kind === "array" ? `[${value?.length ?? 0}]` : `{${objectChildCount}}`}</span>{/if}
    <span class="flex-1"></span>
    {#if onremove}
      <button onclick={onremove} title={t("common.delete", lang)} class="p-0.5 text-zinc-600 hover:text-red-400"><X size={11} /></button>
    {:else if value !== undefined && !required && typeof key === "string"}
      <button onclick={() => set(undefined)} title={t("schema.removeField", lang)} class="p-0.5 text-zinc-700 hover:text-red-400"><X size={11} /></button>
    {/if}
  </div>
{/snippet}

{#if (kind === "object" || kind === "map" || kind === "array") && value === undefined}
  <div class="flex items-center gap-2 py-0.5">
    {@render head(false)}
    <button onclick={() => set(defaultFor(s, root))} class="text-[10px] text-zinc-500 hover:text-zinc-200 border border-dashed border-zinc-700 rounded px-1.5 py-0.5 flex items-center gap-1"><Plus size={10} />{t("schema.addField", lang)}</button>
  </div>
{:else if kind === "object"}
  <div class="border-l border-zinc-800 pl-2 py-0.5 {depth === 0 ? 'border-l-0 pl-0' : ''}">
    {#if depth > 0}{@render head(true)}{/if}
    {#if open || depth === 0}
      <div class="space-y-1 {depth > 0 ? 'mt-1 ml-2' : ''}">
        {#each Object.keys(s.properties ?? {}) as prop (prop)}
          <SchemaField container={value} key={prop} schema={s.properties[prop]} {root} {lang} {onchange} required={(s.required ?? []).includes(prop)} depth={depth + 1} />
        {/each}
        {#each extraKeys as prop (prop)}
          <SchemaField container={value} key={prop} schema={typeof s.additionalProperties === "object" ? s.additionalProperties : {}} {root} {lang} {onchange} depth={depth + 1} />
        {/each}
      </div>
    {/if}
  </div>
{:else if kind === "map"}
  <div class="border-l border-zinc-800 pl-2 py-0.5">
    {@render head(true)}
    {#if open}
      <div class="space-y-1 mt-1 ml-2">
        {#each Object.keys(value) as entryKey (entryKey)}
          <div class="flex gap-1.5 items-start">
            <input value={entryKey} onchange={(e) => renameMapKey(entryKey, (e.target as HTMLInputElement).value)} class="w-40 shrink-0 text-[11px] font-mono px-1.5 py-0.5 bg-zinc-900 border border-zinc-800 rounded" />
            <div class="flex-1 min-w-0">
              <SchemaField container={value} key={entryKey} schema={s.additionalProperties} {root} {lang} {onchange} depth={depth + 1} onremove={() => { delete value[entryKey]; onchange(); }} />
            </div>
          </div>
        {/each}
        <div class="flex gap-1.5">
          <input bind:value={newKey} placeholder={t("schema.newKey", lang)} onkeydown={(e) => e.key === "Enter" && addMapKey()} class="w-40 text-[11px] font-mono px-1.5 py-0.5 bg-zinc-900 border border-dashed border-zinc-700 rounded" />
          <button onclick={addMapKey} class="text-[10px] text-zinc-500 hover:text-zinc-200"><Plus size={11} /></button>
        </div>
      </div>
    {/if}
  </div>
{:else if kind === "array"}
  <div class="border-l border-zinc-800 pl-2 py-0.5">
    {@render head(true)}
    {#if open}
      <div class="space-y-1 mt-1 ml-2">
        {#each value as _, i (i)}
          <div class="flex gap-1 items-start">
            <div class="flex flex-col pt-0.5">
              <button onclick={() => move(i, -1)} class="text-[9px] leading-none text-zinc-700 hover:text-zinc-300">▲</button>
              <button onclick={() => move(i, 1)} class="text-[9px] leading-none text-zinc-700 hover:text-zinc-300">▼</button>
            </div>
            <div class="flex-1 min-w-0">
              <SchemaField container={value} key={i} schema={Array.isArray(s.items) ? s.items[i] : s.items} {root} {lang} {onchange} depth={depth + 1} onremove={() => { value.splice(i, 1); onchange(); }} />
            </div>
          </div>
        {/each}
        <button onclick={() => { value.push(defaultFor(Array.isArray(s.items) ? s.items[value.length] : s.items, root)); onchange(); }} class="text-[10px] text-zinc-500 hover:text-zinc-200 border border-dashed border-zinc-700 rounded px-1.5 py-0.5 flex items-center gap-1"><Plus size={10} />{t("schema.addItem", lang)}</button>
      </div>
    {/if}
  </div>
{:else}
  <div class="flex items-center gap-2">
    <div class="w-48 shrink-0">{@render head(false)}</div>
    <div class="flex-1 min-w-0">
      {#if kind === "enum"}
        <select value={value === undefined ? "" : String(s.enum.indexOf(value))} onchange={(e) => { const v = (e.target as HTMLSelectElement).value; set(v === "" ? undefined : s.enum[Number(v)]); }} class="text-[11px] font-mono px-1.5 py-0.5 bg-zinc-900 border border-zinc-800 rounded">
          <option value="">{hint || "—"}</option>
          {#each s.enum as option, i}<option value={String(i)}>{String(option)}</option>{/each}
        </select>
      {:else if kind === "boolean"}
        <select value={value === undefined ? "" : String(value)} onchange={(e) => { const v = (e.target as HTMLSelectElement).value; set(v === "" ? undefined : v === "true"); }} class="text-[11px] font-mono px-1.5 py-0.5 bg-zinc-900 border border-zinc-800 rounded">
          <option value="">{hint || "—"}</option>
          <option value="true">true</option>
          <option value="false">false</option>
        </select>
      {:else if kind === "string" || kind === "number" || kind === "integer"}
        <input value={value ?? ""} placeholder={hint} inputmode={kind === "string" ? "text" : "decimal"} onchange={(e) => setScalar((e.target as HTMLInputElement).value)} class="w-full text-[11px] font-mono px-1.5 py-0.5 bg-zinc-900 border border-zinc-800 rounded {kind !== 'string' ? 'max-w-40' : ''}" />
      {:else}
        <textarea bind:value={jsonText} onblur={commitJson} rows={Math.min(8, Math.max(1, jsonText.split("\n").length))} placeholder={hint || "JSON"} class="w-full text-[11px] font-mono px-1.5 py-0.5 bg-zinc-900 border rounded {jsonBad ? 'border-red-500/70' : 'border-zinc-800'}"></textarea>
      {/if}
    </div>
  </div>
{/if}
