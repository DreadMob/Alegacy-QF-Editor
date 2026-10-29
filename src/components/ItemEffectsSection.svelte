<script lang="ts">
  // Effects list of one action item (ItemEditor cards view).
  import { Plus, X, Zap } from "@lucide/svelte";
  import { EFFECT_TYPES, EFFECT_TYPE_CODES, EFFECT_TRIGGERS, EFFECT_TRIGGER_CODES, type ActionItem, type ItemEffect } from "../lib/types";
  import { t, type Lang } from "../lib/i18n";
  import BoolToggle from "./BoolToggle.svelte";

  interface Props {
    /** the edited item; mutated in place */
    item: ActionItem;
    lang: Lang;
    /** parent marks the item file dirty and records history */
    onChange: () => void;
  }

  let { item, lang, onChange }: Props = $props();

  let showEffectPicker = $state(false);
  let newEffectArgKey = $state<Record<number, { key: string; value: string }>>({});

  // ── Effects ──────────────────────────────────────────────────────────
  function addEffect(effectId: string) {
        if (!item.effects) item.effects = [];
    const schema = EFFECT_TYPES[effectId];
    const newEffect: ItemEffect = {
      trigger: "onUse",
      id: effectId,
      args: {},
    };
    if (schema) {
      for (const arg of schema.args) {
        newEffect.args![arg.key] = arg.default ?? (arg.type === "number" ? 0 : arg.type === "boolean" ? false : "");
      }
    }
    item.effects.push(newEffect);
    showEffectPicker = false;
    onChange();
  }

  function removeEffect(idx: number) {
    if (!item.effects) return;
    item.effects.splice(idx, 1);
    onChange();
  }

  function updateEffectField(idx: number, field: "trigger" | "id", value: string) {
    if (!item.effects) return;
    item.effects[idx][field] = value;
    if (field === "id") {
      // Reset args to schema defaults when effect type changes
      const schema = EFFECT_TYPES[value];
      if (schema) {
        const newArgs: Record<string, any> = {};
        for (const arg of schema.args) {
          newArgs[arg.key] = arg.default ?? (arg.type === "number" ? 0 : arg.type === "boolean" ? false : "");
        }
        item.effects[idx].args = newArgs;
      }
    }
    onChange();
  }

  function updateEffectArg(idx: number, argKey: string, value: string) {
    if (!item.effects) return;
    const effect = item.effects[idx];
    if (!effect.args) effect.args = {};
    const schema = EFFECT_TYPES[effect.id];
    const argSchema = schema?.args.find(a => a.key === argKey);
    if (argSchema?.type === "number") {
      const num = parseFloat(value);
      effect.args[argKey] = isNaN(num) ? 0 : num;
    } else if (argSchema?.type === "boolean") {
      effect.args[argKey] = value === "true";
    } else {
      effect.args[argKey] = value;
    }
    onChange();
  }

  function addEffectArg(idx: number, key: string, value: string) {
    if (!item.effects || !key.trim()) return;
    const effect = item.effects[idx];
    if (!effect.args) effect.args = {};
    const numVal = parseFloat(value);
    if (!isNaN(numVal) && value.trim() !== "" && /^-?\d+\.?\d*$/.test(value.trim())) {
      effect.args[key.trim()] = numVal;
    } else if (value === "true" || value === "false") {
      effect.args[key.trim()] = value === "true";
    } else {
      effect.args[key.trim()] = value;
    }
    onChange();
  }

  function removeEffectArg(idx: number, argKey: string) {
    if (!item.effects) return;
    const effect = item.effects[idx];
    if (!effect.args) return;
    delete effect.args[argKey];
    onChange();
  }
</script>

<!-- Effects -->
<div>
  <div class="flex items-center justify-between mb-3">
    <h4 class="text-sm font-semibold text-zinc-100 flex items-center gap-1.5">
      <Zap size={13} class="text-amber-400" />
      {t("item.effects", lang)}
      <span class="text-zinc-500 font-normal">({item.effects?.length || 0})</span>
    </h4>
    <button
      onclick={() => showEffectPicker = !showEffectPicker}
      class="flex items-center gap-1.5 bg-zinc-900 hover:bg-zinc-800 border border-zinc-800 text-zinc-300 px-3 py-1.5 rounded-md text-xs font-medium transition-colors"
    >
      <Plus size={13} />
      {t("item.addEffect", lang)}
    </button>
  </div>

  {#if showEffectPicker}
    <div class="border border-zinc-700 bg-zinc-900 rounded-lg p-2 mb-3 max-h-56 overflow-y-auto space-y-0.5">
      {#each EFFECT_TYPE_CODES as code}
        <button
          onclick={() => addEffect(code)}
          class="w-full flex items-center gap-3 px-3 py-2 rounded-md text-xs text-left hover:bg-zinc-800 transition-colors text-zinc-300 hover:text-zinc-100"
        >
          <span class="font-mono text-amber-400 font-semibold w-40 shrink-0">{code}</span>
          <span class="text-zinc-500 truncate">{EFFECT_TYPES[code]?.desc?.[lang] || EFFECT_TYPES[code]?.desc?.["en"] || ""}</span>
        </button>
      {/each}
    </div>
  {/if}

  <div class="space-y-2">
    {#each item.effects || [] as effect, effIdx}
      <div class="border border-zinc-800 rounded-lg overflow-hidden bg-zinc-900/50">
        <!-- Effect header -->
        <div class="flex items-center gap-2 px-3 py-2 bg-zinc-900/50">
          <span class="font-mono text-xs text-amber-400 font-semibold flex-1 truncate">{effect.id}</span>
          <span class="text-[10px] text-zinc-500">{EFFECT_TYPES[effect.id]?.desc?.[lang] || EFFECT_TYPES[effect.id]?.desc?.["en"] || ""}</span>
          <button
            onclick={() => removeEffect(effIdx)}
            class="p-1 text-zinc-500 hover:text-red-400 hover:bg-red-500/10 rounded transition-colors"
          >
            <X size={12} />
          </button>
        </div>
        <!-- Effect body -->
        <div class="p-3 space-y-3">
          <!-- Trigger & ID selectors -->
          <div class="grid grid-cols-2 gap-2">
            <div class="flex flex-col gap-0.5">
              <span class="text-[9px] text-zinc-500 uppercase font-semibold">Trigger</span>
              <select
                value={effect.trigger}
                onchange={(e) => updateEffectField(effIdx, "trigger", (e.target as HTMLSelectElement).value)}
                class="w-full text-xs bg-zinc-950 border border-zinc-800 rounded px-2 py-1 text-zinc-200"
              >
                {#each EFFECT_TRIGGER_CODES as tr}
                  <option value={tr}>{EFFECT_TRIGGERS[tr]?.[lang] || EFFECT_TRIGGERS[tr]?.["en"] || tr}</option>
                {/each}
                {#if !EFFECT_TRIGGER_CODES.includes(effect.trigger)}
                  <option value={effect.trigger}>{effect.trigger}</option>
                {/if}
              </select>
            </div>
            <div class="flex flex-col gap-0.5">
              <span class="text-[9px] text-zinc-500 uppercase font-semibold">Effect ID</span>
              <select
                value={effect.id}
                onchange={(e) => updateEffectField(effIdx, "id", (e.target as HTMLSelectElement).value)}
                class="w-full text-xs bg-zinc-950 border border-zinc-800 rounded px-2 py-1 text-zinc-200"
              >
                {#each EFFECT_TYPE_CODES as code}
                  <option value={code}>{code}</option>
                {/each}
                {#if !EFFECT_TYPE_CODES.includes(effect.id)}
                  <option value={effect.id}>{effect.id}</option>
                {/if}
              </select>
            </div>
          </div>

          <!-- Args -->
          {#if effect.args && Object.keys(effect.args).length > 0}
            <div class="grid grid-cols-2 md:grid-cols-3 gap-2">
              {#each Object.keys(effect.args) as argKey}
                {@const schema = EFFECT_TYPES[effect.id]?.args.find(a => a.key === argKey)}
                <div class="flex flex-col gap-0.5">
                  <div class="flex items-center gap-1">
                    <span class="text-[10px] text-zinc-500 font-mono flex-1 truncate" title={schema?.label?.[lang] || argKey}>
                      {schema?.label?.[lang] || schema?.label?.["en"] || argKey}
                    </span>
                    <button
                      onclick={() => removeEffectArg(effIdx, argKey)}
                      class="text-zinc-600 hover:text-red-400 shrink-0"
                      title={t("item.remove", lang)}
                    ><X size={9} /></button>
                  </div>
                  {#if schema?.type === "boolean" || typeof effect.args[argKey] === "boolean"}
                    <BoolToggle value={effect.args[argKey]} onchange={(v: boolean) => updateEffectArg(effIdx, argKey, String(v))} />
                  {:else if typeof effect.args[argKey] === "object"}
                    <textarea
                      class="text-[10px] font-mono min-h-[36px] resize-y bg-zinc-950 border border-zinc-800 rounded px-2 py-1 text-zinc-200"
                      value={JSON.stringify(effect.args[argKey], null, 1)}
                      onchange={(e) => {
                        try {
                          if (effect.args) {
                            effect.args[argKey] = JSON.parse((e.target as HTMLTextAreaElement).value);
                            onChange();
                          }
                        } catch {}
                      }}
                    ></textarea>
                  {:else}
                    <input
                      type="text"
                      class="text-xs bg-zinc-950 border border-zinc-800 rounded px-2 py-1 text-zinc-200"
                      value={effect.args[argKey]}
                      onchange={(e) => updateEffectArg(effIdx, argKey, (e.target as HTMLInputElement).value)}
                    />
                  {/if}
                </div>
              {/each}
            </div>
          {/if}

          <!-- Add new arg -->
          <div class="flex items-center gap-1.5 pt-2 border-t border-zinc-800">
            <input
              type="text"
              placeholder={t("item.key", lang)}
              class="flex-1 text-[10px] font-mono bg-zinc-950 border border-zinc-800 rounded px-2 py-1"
              value={newEffectArgKey[effIdx]?.key ?? ""}
              oninput={(e) => {
                newEffectArgKey[effIdx] = { key: (e.target as HTMLInputElement).value, value: newEffectArgKey[effIdx]?.value ?? "" };
                newEffectArgKey = { ...newEffectArgKey };
              }}
            />
            <input
              type="text"
              placeholder={t("item.value", lang)}
              class="flex-1 text-[10px] bg-zinc-950 border border-zinc-800 rounded px-2 py-1"
              value={newEffectArgKey[effIdx]?.value ?? ""}
              oninput={(e) => {
                newEffectArgKey[effIdx] = { key: newEffectArgKey[effIdx]?.key ?? "", value: (e.target as HTMLInputElement).value };
                newEffectArgKey = { ...newEffectArgKey };
              }}
              onkeydown={(e) => {
                if (e.key === "Enter") {
                  const na = newEffectArgKey[effIdx];
                  if (na && na.key.trim()) {
                    addEffectArg(effIdx, na.key.trim(), na.value);
                    newEffectArgKey[effIdx] = { key: "", value: "" };
                    newEffectArgKey = { ...newEffectArgKey };
                  }
                }
              }}
            />
            <button
              onclick={() => {
                const na = newEffectArgKey[effIdx];
                if (na && na.key.trim()) {
                  addEffectArg(effIdx, na.key.trim(), na.value);
                  newEffectArgKey[effIdx] = { key: "", value: "" };
                  newEffectArgKey = { ...newEffectArgKey };
                }
              }}
              class="text-[10px] text-emerald-400 hover:text-emerald-300 px-2 py-1 border border-emerald-500/30 rounded hover:bg-emerald-500/10"
            ><Plus size={10} /></button>
          </div>
        </div>
      </div>
    {/each}
    {#if !item.effects || item.effects.length === 0}
      <div class="text-xs text-zinc-600 italic py-2 text-center">{t("item.noEffects", lang)}</div>
    {/if}
  </div>
</div>
