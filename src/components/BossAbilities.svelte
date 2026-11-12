<script lang="ts">
  // Boss ability behaviors ("boss*" server behaviors) with stages (BossEditor detail panel).
  import { Plus, ChevronRight, ChevronDown, X } from "@lucide/svelte";
  import { t, type Lang } from "../lib/i18n";
  import { BOSS_ABILITIES, BOSS_ABILITY_CODES, type BossEntity, type BossBehavior, type BossStage } from "../lib/types";
  import { getStageFields, getFlatFields, isStagedAbility, getFieldTooltip, type AbilityFieldDef } from "../lib/abilitySchemas";
  import BoolToggle from "./BoolToggle.svelte";
  import InfoTooltip from "./InfoTooltip.svelte";
  import DebuffHudPreview from "./DebuffHudPreview.svelte";
  import BossNameTagPreview from "./BossNameTagPreview.svelte";

  interface Props {
    /** the edited boss entity; mutated in place */
    boss: BossEntity;
    /** boss* server behaviors of `boss` (derived in the parent, also used by the HP bar) */
    bossAbilities: BossBehavior[];
    lang: Lang;
    /** parent marks the boss dirty and records history */
    onChange: () => void;
  }

  let { boss, bossAbilities, lang, onChange }: Props = $props();

  let expandedAbilities = $state<Set<string>>(new Set());
  let newStageFieldPicker = $state<Record<string, string>>({});
  let newAbilityFieldPicker = $state<Record<number, string>>({});

  function toggleAbility(id: string) {
    if (expandedAbilities.has(id)) expandedAbilities.delete(id);
    else expandedAbilities.add(id);
    expandedAbilities = new Set(expandedAbilities);
  }

  function updateStageValue(abilityIdx: number, stageIdx: number, key: string, value: any) {
    const abilities = (boss.server?.behaviors ?? []).filter(
      (b) => b.code.startsWith("boss") && b.code !== "emotionstates"
    );
    const ability = abilities[abilityIdx];
    if (!ability?.stages?.[stageIdx]) return;
    ability.stages[stageIdx][key] = value;
    onChange();
  }

  function addStageField(abilityIdx: number, stageIdx: number, field: AbilityFieldDef) {
    const abilities = (boss.server?.behaviors ?? []).filter(
      (b) => b.code.startsWith("boss") && b.code !== "emotionstates"
    );
    const ability = abilities[abilityIdx];
    if (!ability?.stages?.[stageIdx]) return;
    if (!(field.key in ability.stages[stageIdx])) {
      ability.stages[stageIdx][field.key] = field.default !== undefined ? field.default : (field.type === "number" ? 0 : field.type === "boolean" ? false : field.type === "color" ? "#000000" : "");
      onChange();
    }
  }

  function removeStageKey(abilityIdx: number, stageIdx: number, key: string) {
    const abilities = (boss.server?.behaviors ?? []).filter(
      (b) => b.code.startsWith("boss") && b.code !== "emotionstates"
    );
    const ability = abilities[abilityIdx];
    if (!ability?.stages?.[stageIdx]) return;
    delete ability.stages[stageIdx][key];
    onChange();
  }

  function updateAbilityProperty(abilityIdx: number, key: string, value: any) {
    const abilities = (boss.server?.behaviors ?? []).filter(
      (b) => b.code.startsWith("boss") && b.code !== "emotionstates"
    );
    const ability = abilities[abilityIdx];
    if (!ability) return;
    ability[key] = value;
    onChange();
  }

  function addAbilityField(abilityIdx: number, field: AbilityFieldDef) {
    const abilities = (boss.server?.behaviors ?? []).filter(
      (b) => b.code.startsWith("boss") && b.code !== "emotionstates"
    );
    const ability = abilities[abilityIdx];
    if (!ability) return;
    if (!(field.key in ability)) {
      ability[field.key] = field.default !== undefined ? field.default : (field.type === "number" ? 0 : field.type === "boolean" ? false : field.type === "color" ? "#000000" : "");
      onChange();
    }
  }

  function removeAbilityProperty(abilityIdx: number, key: string) {
    const abilities = (boss.server?.behaviors ?? []).filter(
      (b) => b.code.startsWith("boss") && b.code !== "emotionstates"
    );
    const ability = abilities[abilityIdx];
    if (!ability) return;
    delete ability[key];
    onChange();
  }

  function addStage(abilityIdx: number) {
    const abilities = (boss.server?.behaviors ?? []).filter(
      (b) => b.code.startsWith("boss") && b.code !== "emotionstates"
    );
    const ability = abilities[abilityIdx];
    if (!ability) return;
    if (!ability.stages) ability.stages = [];
    const lastStage = ability.stages[ability.stages.length - 1];
    const newStage: BossStage = lastStage
      ? { ...JSON.parse(JSON.stringify(lastStage)), whenHealthRelBelow: Math.max(0.1, (lastStage.whenHealthRelBelow ?? 1) - 0.2) }
      : { whenHealthRelBelow: 0.5, cooldownSeconds: 10 };
    ability.stages.push(newStage);
    onChange();
  }

  function removeStage(abilityIdx: number, stageIdx: number) {
    const abilities = (boss.server?.behaviors ?? []).filter(
      (b) => b.code.startsWith("boss") && b.code !== "emotionstates"
    );
    const ability = abilities[abilityIdx];
    if (!ability?.stages) return;
    ability.stages.splice(stageIdx, 1);
    onChange();
  }

  let showAbilityPicker = $state(false);

  function addAbility(code: string) {
    if (!boss.server) boss.server = { behaviors: [] };
    const hasStages = isStagedAbility(code);
    const newBehavior: BossBehavior = { code };
    if (hasStages) {
      newBehavior.stages = [{ whenHealthRelBelow: 0.8, cooldownSeconds: 10 }];
    }
    boss.server.behaviors.push(newBehavior);
    onChange();
    showAbilityPicker = false;
  }

  function removeAbility(abilityIdx: number) {
    if (!confirm(t("bosses.deleteAbility", lang))) return;
    const abilities = (boss.server?.behaviors ?? []).filter(
      (b) => b.code.startsWith("boss") && b.code !== "emotionstates"
    );
    const target = abilities[abilityIdx];
    const all = boss.server!.behaviors;
    const idx = all.indexOf(target);
    if (idx >= 0) {
      all.splice(idx, 1);
      onChange();
    }
  }

  function getAbilityDescription(code: string): string {
    const entry = BOSS_ABILITIES[code];
    if (!entry) return code;
    return entry[lang] || entry["en"] || code;
  }
</script>

<!-- Abilities -->
<div class="space-y-2">
  <div class="flex items-center justify-between mb-3">
    <h4 class="text-sm font-semibold text-zinc-100">{t("bosses.abilities", lang)} <span class="text-zinc-500 font-normal">({bossAbilities.length})</span></h4>
    <button
      onclick={() => showAbilityPicker = !showAbilityPicker}
      class="flex items-center gap-1.5 bg-zinc-900 hover:bg-zinc-800 border border-zinc-800 text-zinc-300 px-3 py-1.5 rounded-md text-xs font-medium transition-colors"
    >
      <Plus size={13} />
      {t("bosses.addAbility", lang)}
    </button>
  </div>

  {#if showAbilityPicker}
    <div class="border border-zinc-700 bg-zinc-900 rounded-lg p-2 mb-3 max-h-48 overflow-y-auto space-y-0.5">
      {#each BOSS_ABILITY_CODES as code}
        <button
          onclick={() => addAbility(code)}
          class="w-full flex items-center gap-3 px-3 py-2 rounded-md text-xs text-left hover:bg-zinc-800 transition-colors text-zinc-300 hover:text-zinc-100"
        >
          <span class="font-mono text-amber-400 font-semibold w-44 shrink-0">{code}</span>
          <span class="text-zinc-500 truncate">{BOSS_ABILITIES[code]?.[lang] || BOSS_ABILITIES[code]?.["en"] || ""}</span>
        </button>
      {/each}
    </div>
  {/if}

  {#each bossAbilities as ability, abilityIdx}
    <div class="border border-zinc-800 rounded-lg overflow-hidden {expandedAbilities.has(`${abilityIdx}`) ? 'border-zinc-700' : ''}">
      <!-- svelte-ignore a11y_no_static_element_interactions -->
      <!-- svelte-ignore a11y_click_events_have_key_events -->
      <div
        onclick={() => toggleAbility(`${abilityIdx}`)}
        class="flex items-center gap-2 px-3 py-2.5 bg-zinc-900/50 hover:bg-zinc-900 cursor-pointer transition-colors"
      >
        {#if expandedAbilities.has(`${abilityIdx}`)}
          <ChevronDown size={13} class="text-zinc-500" />
        {:else}
          <ChevronRight size={13} class="text-zinc-500" />
        {/if}
        <span class="font-mono text-xs text-amber-400 font-semibold">{ability.code}</span>
        <span class="text-xs text-zinc-500 flex-1 truncate">{getAbilityDescription(ability.code)}</span>
        <span class="text-[10px] text-zinc-600">{ability.stages ? `${ability.stages.length} ${t("bosses.stages", lang)}` : t("bosses.noStages", lang)}</span>
        <button
          onclick={(e) => { e.stopPropagation(); removeAbility(abilityIdx); }}
          class="p-1 text-zinc-500 hover:text-red-400 hover:bg-red-500/10 rounded transition-colors"
          title="�������"
        >
          <X size={13} />
        </button>
      </div>

      {#if expandedAbilities.has(`${abilityIdx}`)}
        <div class="p-3 space-y-2 bg-zinc-950/50">
          {#if ability.stages}
            {#each ability.stages as stage, stageIdx}
              {@const stageFields = getStageFields(ability.code)}
              <div class="bg-zinc-900 border border-zinc-800 rounded-md p-3">
                <div class="flex items-center gap-2 mb-2">
          <span class="text-xs font-medium text-zinc-300">{t("bosses.stage", lang)} {stageIdx + 1}</span>
                  {#if stage.whenHealthRelBelow !== undefined}
                    <span class="text-[10px] bg-amber-500/10 text-amber-400 px-1.5 py-0.5 rounded border border-amber-500/20 font-mono">
                      HP &lt; {(stage.whenHealthRelBelow * 100).toFixed(0)}%
                    </span>
                  {/if}
                  <button
                    onclick={() => removeStage(abilityIdx, stageIdx)}
                    class="ml-auto p-1 text-zinc-500 hover:text-red-400 hover:bg-red-500/10 rounded transition-colors"
                  >
                    <X size={12} />
                  </button>
                </div>
                <div class="grid grid-cols-2 md:grid-cols-3 gap-2">
                  {#each Object.keys(stage) as key}
                    {@const fieldDef = stageFields.find((f) => f.key === key)}
                    {@const tip = getFieldTooltip(key)}
                    <div class="flex flex-col gap-0.5">
                      <div class="flex items-center gap-1">
                        <span class="text-[10px] text-zinc-400 font-medium flex-1 truncate" title={key}>{fieldDef ? fieldDef.label[lang] : key}</span>
                        {#if !fieldDef}
                          <span class="text-[8px] text-amber-500/60 font-mono" title={t("boss.unknownField", lang)}>?</span>
                        {/if}
                        {#if tip}
                          <InfoTooltip text={tip[lang]} size={11} />
                        {/if}
                        <button
                          onclick={() => removeStageKey(abilityIdx, stageIdx, key)}
                          class="text-zinc-600 hover:text-red-400 shrink-0"
                          title={t("boss.removeField", lang)}
                        ><X size={9} /></button>
                      </div>
                      {#if fieldDef?.type === "number"}
                        <input
                          type="number"
                          class="text-xs bg-zinc-950 border border-zinc-800 rounded px-2 py-1 text-zinc-200"
                          value={stage[key]}
                          min={fieldDef.min}
                          max={fieldDef.max}
                          step={fieldDef.step ?? 1}
                          onchange={(e) => updateStageValue(abilityIdx, stageIdx, key, parseFloat((e.target as HTMLInputElement).value) || 0)}
                        />
                      {:else if fieldDef?.type === "boolean"}
                        <BoolToggle value={stage[key]} onchange={(v: boolean) => updateStageValue(abilityIdx, stageIdx, key, v)} />
                      {:else if fieldDef?.type === "select"}
                        <div class="flex items-center gap-1">
                          <select
                            class="text-xs bg-zinc-950 border border-zinc-800 rounded px-2 py-1 text-zinc-200 {key === 'particleEffect' ? 'flex-1' : 'w-full'}"
                            value={stage[key]}
                            onchange={(e) => updateStageValue(abilityIdx, stageIdx, key, (e.target as HTMLSelectElement).value)}
                          >
                            {#each fieldDef.options ?? [] as opt}
                              <option value={opt}>{opt}</option>
                            {/each}
                          </select>
                          {#if key === "particleEffect" && stage[key]}
                            <span class="text-[9px] px-1.5 py-0.5 rounded font-mono whitespace-nowrap" style="background: rgba(168,85,247,0.15); color: rgb(192,132,252); border: 1px solid rgba(168,85,247,0.3);" title="Particle effect preview">
                              {stage[key]}
                            </span>
                          {/if}
                        </div>
                      {:else if fieldDef?.type === "color"}
                        <div class="flex items-center gap-1">
                          <input
                            type="color"
                            class="h-7 w-7 rounded border border-zinc-800 bg-zinc-950 cursor-pointer"
                            value={stage[key] || "#000000"}
                            oninput={(e) => updateStageValue(abilityIdx, stageIdx, key, (e.target as HTMLInputElement).value)}
                          />
                          <input
                            type="text"
                            class="text-xs font-mono bg-zinc-950 border border-zinc-800 rounded px-2 py-1 text-zinc-200"
                            value={stage[key]}
                            onchange={(e) => updateStageValue(abilityIdx, stageIdx, key, (e.target as HTMLInputElement).value)}
                          />
                        </div>
                      {:else if typeof stage[key] === "object"}
                        <textarea
                          class="text-[10px] font-mono min-h-[40px] resize-y bg-zinc-950 border border-zinc-800 rounded px-2 py-1 text-zinc-200"
                          value={JSON.stringify(stage[key], null, 1)}
                          onchange={(e) => {
                            try {
                              const parsed = JSON.parse((e.target as HTMLTextAreaElement).value);
                              updateStageValue(abilityIdx, stageIdx, key, parsed);
                            } catch {}
                          }}
                        ></textarea>
                      {:else}
                        <input
                          type="text"
                          class="text-xs bg-zinc-950 border border-zinc-800 rounded px-2 py-1 text-zinc-200"
                          value={stage[key]}
                          onchange={(e) => updateStageValue(abilityIdx, stageIdx, key, (e.target as HTMLInputElement).value)}
                        />
                      {/if}
                    </div>
                  {/each}
                </div>
                <!-- Debuff HUD Preview -->
                {#if "hudColor" in stage || "hudIcon" in stage || "hudName" in stage || "debuffNameKey" in stage || "hideFromHud" in stage}
                  <div class="mt-2 pt-2 border-t border-zinc-800 flex justify-center">
                    <DebuffHudPreview
                      hudColor={stage.hudColor}
                      hudIcon={stage.hudIcon}
                      hudName={stage.hudName}
                      debuffNameKey={stage.debuffNameKey}
                      hudDurationSec={stage.hudDurationSec}
                      hideFromHud={stage.hideFromHud}
                      abilityCode={ability.code}
                      {lang}
                    />
                  </div>
                {/if}
                <!-- Add field to stage via dropdown picker -->
                {#if stageFields.filter((f) => !(f.key in stage)).length > 0}
                  {@const availableStageFields = stageFields.filter((f) => !(f.key in stage))}
                  <div class="flex items-center gap-1.5 mt-2 pt-2 border-t border-zinc-800">
                    <select
                      class="flex-1 text-[10px] bg-zinc-950 border border-zinc-800 rounded px-2 py-1 text-zinc-300"
                      value={newStageFieldPicker[`${abilityIdx}.${stageIdx}`] ?? ""}
                      onchange={(e) => {
                        const k = `${abilityIdx}.${stageIdx}`;
                        newStageFieldPicker[k] = (e.target as HTMLSelectElement).value;
                        newStageFieldPicker = { ...newStageFieldPicker };
                      }}
                    >
                      <option value="">{t("boss.addField", lang)}</option>
                      {#each availableStageFields as f}
                        <option value={f.key}>{f.label[lang]} ({f.key})</option>
                      {/each}
                    </select>
                    <button
                      onclick={() => {
                        const k = `${abilityIdx}.${stageIdx}`;
                        const selectedKey = newStageFieldPicker[k];
                        if (selectedKey) {
                          const field = stageFields.find((f) => f.key === selectedKey);
                          if (field) addStageField(abilityIdx, stageIdx, field);
                          newStageFieldPicker[k] = "";
                          newStageFieldPicker = { ...newStageFieldPicker };
                        }
                      }}
                      class="text-[10px] text-emerald-400 hover:text-emerald-300 px-2 py-1 border border-emerald-500/30 rounded hover:bg-emerald-500/10"
                    ><Plus size={10} /></button>
                  </div>
                {/if}
              </div>
            {/each}
            <button
              onclick={() => addStage(abilityIdx)}
              class="w-full flex items-center justify-center gap-1.5 bg-zinc-900/50 hover:bg-zinc-900 border border-dashed border-zinc-800 hover:border-zinc-700 text-zinc-400 px-3 py-2 rounded-md text-xs transition-colors"
            >
              <Plus size={12} />
              {t("bosses.addStage", lang)}
            </button>
          {:else}
            {@const flatFields = getFlatFields(ability.code)}
            <!-- Non-staged ability: typed editable properties -->
            <div class="grid grid-cols-2 md:grid-cols-3 gap-2">
              {#each Object.entries(ability).filter(([k]) => k !== "code" && k !== "stages") as [key, value]}
                {@const fieldDef = flatFields.find((f) => f.key === key)}
                {@const tip = getFieldTooltip(key)}
                <div class="flex flex-col gap-0.5">
                  <div class="flex items-center gap-1">
                    <span class="text-[10px] text-zinc-400 font-medium flex-1 truncate" title={key}>{fieldDef ? fieldDef.label[lang] : key}</span>
                    {#if !fieldDef}
                      <span class="text-[8px] text-amber-500/60 font-mono" title={t("boss.unknownField", lang)}>?</span>
                    {/if}
                    {#if tip}
                      <InfoTooltip text={tip[lang]} size={11} />
                    {/if}
                    <button
                      onclick={() => removeAbilityProperty(abilityIdx, key)}
                      class="text-zinc-600 hover:text-red-400 shrink-0"
                      title={t("boss.removeField", lang)}
                    ><X size={9} /></button>
                  </div>
                  {#if fieldDef?.type === "number"}
                    <input
                      type="number"
                      class="text-xs bg-zinc-950 border border-zinc-800 rounded px-2 py-1 text-zinc-200"
                      value={value}
                      min={fieldDef.min}
                      max={fieldDef.max}
                      step={fieldDef.step ?? 1}
                      onchange={(e) => updateAbilityProperty(abilityIdx, key, parseFloat((e.target as HTMLInputElement).value) || 0)}
                    />
                  {:else if fieldDef?.type === "boolean"}
                    <BoolToggle value={value} onchange={(v: boolean) => updateAbilityProperty(abilityIdx, key, v)} />
                  {:else if fieldDef?.type === "select"}
                    <select
                      class="text-xs bg-zinc-950 border border-zinc-800 rounded px-2 py-1 text-zinc-200"
                      value={value}
                      onchange={(e) => updateAbilityProperty(abilityIdx, key, (e.target as HTMLSelectElement).value)}
                    >
                      {#each fieldDef.options ?? [] as opt}
                        <option value={opt}>{opt}</option>
                      {/each}
                    </select>
                  {:else if fieldDef?.type === "color"}
                    <div class="flex items-center gap-1">
                      <input
                        type="color"
                        class="h-7 w-7 rounded border border-zinc-800 bg-zinc-950 cursor-pointer"
                        value={value || "#000000"}
                        oninput={(e) => updateAbilityProperty(abilityIdx, key, (e.target as HTMLInputElement).value)}
                      />
                      <input
                        type="text"
                        class="text-xs font-mono bg-zinc-950 border border-zinc-800 rounded px-2 py-1 text-zinc-200"
                        value={value}
                        onchange={(e) => updateAbilityProperty(abilityIdx, key, (e.target as HTMLInputElement).value)}
                      />
                    </div>
                  {:else if typeof value === "object"}
                    <textarea
                      class="text-[10px] font-mono min-h-[40px] resize-y bg-zinc-950 border border-zinc-800 rounded px-2 py-1 text-zinc-200"
                      value={JSON.stringify(value, null, 1)}
                      onchange={(e) => {
                        try {
                          const parsed = JSON.parse((e.target as HTMLTextAreaElement).value);
                          updateAbilityProperty(abilityIdx, key, parsed);
                        } catch {}
                      }}
                    ></textarea>
                  {:else}
                    <input
                      type="text"
                      class="text-xs bg-zinc-950 border border-zinc-800 rounded px-2 py-1 text-zinc-200"
                      value={value}
                      onchange={(e) => updateAbilityProperty(abilityIdx, key, (e.target as HTMLInputElement).value)}
                    />
                  {/if}
                </div>
              {/each}
            </div>
            <!-- Boss Name Tag Preview -->
            {#if ability.code === "bossnametag"}
              <div class="mt-2 pt-2 border-t border-zinc-800 flex justify-center">
                <BossNameTagPreview
                  color={ability.color}
                  backgroundColor={ability.backgroundColor}
                  backgroundOpacity={ability.backgroundOpacity}
                  nameLangKey={ability.nameLangKey}
                  name={ability.name}
                  renderRange={ability.renderRange}
                  showOnlyWhenTargeted={ability.showOnlyWhenTargeted}
                  {lang}
                />
              </div>
            {/if}
            <!-- Add field via dropdown picker -->
            {#if flatFields.filter((f) => !(f.key in ability)).length > 0}
              {@const availableFlatFields = flatFields.filter((f) => !(f.key in ability))}
              <div class="flex items-center gap-1.5 mt-2 pt-2 border-t border-zinc-800">
                <select
                  class="flex-1 text-[10px] bg-zinc-950 border border-zinc-800 rounded px-2 py-1 text-zinc-300"
                  value={newAbilityFieldPicker[abilityIdx] ?? ""}
                  onchange={(e) => {
                    newAbilityFieldPicker[abilityIdx] = (e.target as HTMLSelectElement).value;
                    newAbilityFieldPicker = { ...newAbilityFieldPicker };
                  }}
                >
                  <option value="">{t("boss.addField", lang)}</option>
                  {#each availableFlatFields as f}
                    <option value={f.key}>{f.label[lang]} ({f.key})</option>
                  {/each}
                </select>
                <button
                  onclick={() => {
                    const selectedKey = newAbilityFieldPicker[abilityIdx];
                    if (selectedKey) {
                      const field = flatFields.find((f) => f.key === selectedKey);
                      if (field) addAbilityField(abilityIdx, field);
                      newAbilityFieldPicker[abilityIdx] = "";
                      newAbilityFieldPicker = { ...newAbilityFieldPicker };
                    }
                  }}
                  class="text-[10px] text-emerald-400 hover:text-emerald-300 px-2 py-1 border border-emerald-500/30 rounded hover:bg-emerald-500/10"
                ><Plus size={10} /></button>
              </div>
            {/if}
          {/if}
        </div>
      {/if}
    </div>
  {/each}
</div>
