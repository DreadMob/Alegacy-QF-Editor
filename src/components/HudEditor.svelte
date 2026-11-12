<script lang="ts">
  import { Plus, Trash2, ChevronUp, ChevronDown, GripVertical } from "@lucide/svelte";
  import HudPreview from "./HudPreview.svelte";
  import { t, type  Lang  } from "../lib/i18n";
  import { resolveDisplayName } from "../lib/displayNames";
  import { ENCOUNTER_ICONS, SHOW_IF_CONDITIONS, ELEMENT_FIELD_USE, type HudTheme, type EncounterLike } from "../lib/encounterHud";

  interface HudElement {
    type: string;
    enabled?: boolean;
    textKey?: string;
    textColor?: string;
    color?: string;
    fontScale?: number;
    position?: string;
    offsetY?: number;
    offsetX?: number;
    icon?: string;
    showIf?: string;
    showLimit?: boolean;
    showTimer?: boolean;
    showStatus?: boolean;
    showProgress?: boolean;
    showAbilityCode?: boolean;
    showOnlyDuringBossWave?: boolean;
    countdown?: boolean;
    format?: string;
    softResetKey?: string;
    softResetFallback?: string;
    statusKeys?: Record<string, string>;
    statusFallbacks?: Record<string, string>;
  }

  interface Props {
    hud: any;
    /** the whole encounter definition, for the preview's tier/boss/wave texts */
    encounter?: EncounterLike;
    packThemes?: Record<string, HudTheme>;
    mobNames?: Record<string, string>;
    encounterId: string;
    locPrefix: string;
    localizationData: Record<string, Record<string, string>>;
    lang: Lang;
    onChanged: () => void;
  }

  let { hud, encounter, packThemes = {}, mobNames = {}, encounterId, locPrefix, localizationData, lang, onChanged }: Props = $props();

  const ELEMENT_TYPES = $derived([
    { value: "title", label: t("hud.title", lang) },
    { value: "modifier", label: t("hud.modifier", lang) },
    { value: "tier-label", label: t("hud.tierLabel", lang) },
    { value: "boss-name", label: t("hud.bossName", lang) },
    { value: "fight-timer", label: t("hud.fightTimer", lang) },
    { value: "boss-health-bar", label: t("hud.bossHealthBar", lang) },
    { value: "challenge-list", label: t("hud.challengeList", lang) },
    { value: "wave-counter", label: t("hud.waveCounter", lang) },
    { value: "timer", label: t("hud.timer", lang) },
    { value: "alive-players", label: t("hud.alivePlayers", lang) },
    { value: "difficulty-badge", label: t("hud.difficultyBadge", lang) },
    { value: "mob-counter", label: t("hud.mobCounter", lang) },
    { value: "kill-counter", label: t("hud.killCounter", lang) },
    { value: "boss-phase", label: t("hud.bossPhase", lang) },
    { value: "custom-text", label: t("hud.customText", lang) },
  ]);

  const POSITIONS = ["top-left", "top-center", "top-right", "bottom-center"];
  const SHOW_IF_OPTIONS = SHOW_IF_CONDITIONS;
  // Vector icons the framework registers as "encounter:<name>"; any other name draws no icon.
  const ICON_OPTIONS = ["", ...Object.keys(ENCOUNTER_ICONS)];
  const uses = (field: string, type: string) => ELEMENT_FIELD_USE[field]?.includes(type) ?? false;

  let selectedIdx = $state(-1);
  let dragIdx = $state(-1);

  let selectedEl = $derived(selectedIdx >= 0 ? hud?.elements?.[selectedIdx] : null);

  function markChanged() { onChanged(); }

  function addElement(type: string) {
    if (!hud.elements) hud.elements = [];
    const el: HudElement = { type, enabled: true };
    if (type === "challenge-list") { el.showStatus = true; el.showProgress = true; el.showAbilityCode = true; }
    if (type === "title") el.textKey = "{difficulty}";
    hud.elements.push(el);
    selectedIdx = hud.elements.length - 1;
    markChanged();
  }

  function removeElement(idx: number) {
    if (!hud?.elements || idx < 0 || idx >= hud.elements.length) return;
    hud.elements.splice(idx, 1);
    if (selectedIdx === idx) selectedIdx = -1;
    else if (selectedIdx > idx) selectedIdx--;
    markChanged();
  }

  function moveElement(idx: number, dir: -1 | 1) {
    if (!hud?.elements) return;
    const ni = idx + dir;
    if (ni < 0 || ni >= hud.elements.length) return;
    [hud.elements[idx], hud.elements[ni]] = [hud.elements[ni], hud.elements[idx]];
    if (selectedIdx === idx) selectedIdx = ni;
    else if (selectedIdx === ni) selectedIdx = idx;
    markChanged();
  }

  function toggleShowIf(el: HudElement, cond: string) {
    if (!el.showIf) { el.showIf = cond; }
    else {
      const parts = el.showIf.split(",").map(s => s.trim()).filter(Boolean);
      if (parts.includes(cond)) { el.showIf = parts.filter(p => p !== cond).join(",") || undefined; }
      else { el.showIf = [...parts, cond].join(","); }
    }
    markChanged();
  }

  function isShowIfSet(el: HudElement, cond: string): boolean {
    return el.showIf?.split(",").map(s => s.trim().toLowerCase()).includes(cond.toLowerCase()) ?? false;
  }

  function onDragStart(idx: number) { dragIdx = idx; }
  function onDrop(idx: number) {
    if (dragIdx < 0 || dragIdx === idx) { dragIdx = -1; return; }
    if (!hud?.elements) { dragIdx = -1; return; }
    const [moved] = hud.elements.splice(dragIdx, 1);
    hud.elements.splice(idx, 0, moved);
    if (selectedIdx === dragIdx) selectedIdx = idx;
    else if (selectedIdx >= 0) {
      if (dragIdx < selectedIdx && idx >= selectedIdx) selectedIdx--;
      else if (dragIdx > selectedIdx && idx <= selectedIdx) selectedIdx++;
    }
    dragIdx = -1;
    markChanged();
  }

  function onAddSelect(e: Event) {
    const sel = e.currentTarget as HTMLSelectElement;
    const v = sel.value;
    if (v) addElement(v);
    sel.value = "";
  }

  function onPositionChange(e: Event) {
    if (!selectedEl) return;
    selectedEl.position = (e.currentTarget as HTMLSelectElement).value;
    markChanged();
  }

  function onIconChange(e: Event) {
    if (!selectedEl) return;
    selectedEl.icon = (e.currentTarget as HTMLSelectElement).value || undefined;
    markChanged();
  }
</script>

<div class="grid grid-cols-1 lg:grid-cols-2 gap-3">
  <!-- Left: Live Preview -->
  <div class="bg-zinc-950 border border-zinc-800 rounded-lg p-3">
    <div class="text-[10px] text-zinc-500 uppercase font-semibold mb-2 flex items-center gap-2">
      {t("hud.hudPreview", lang)}
      <span class="text-zinc-600 normal-case font-normal">{t("hud.clickElementToSelect", lang)}</span>
    </div>
    <HudPreview
      {hud}
      {encounter}
      {packThemes}
      {mobNames}
      {encounterId}
      {locPrefix}
      {localizationData}
      {lang}
      {selectedIdx}
      onSelect={(idx) => selectedIdx = idx}
    />
  </div>

  <!-- Right: Element List + Properties -->
  <div class="space-y-3">
    <!-- HUD-level settings -->
    <div class="bg-zinc-900 border border-zinc-800 rounded-lg p-3 space-y-2">
      <div class="text-[10px] text-zinc-500 uppercase font-semibold">{t("hud.hudSettings", lang)}</div>
      <div class="grid grid-cols-2 gap-2">
        <label class="flex items-center gap-2 text-xs text-zinc-300">
          <input type="checkbox" checked={hud?.enabled ?? true} onchange={(e) => { hud.enabled = (e.target as HTMLInputElement).checked; markChanged(); }} />
          {t("hud.enabled", lang)}
        </label>
        <label class="flex items-center gap-2 text-xs text-zinc-300">
          <input type="checkbox" checked={hud?.showPlayerBoard ?? false} onchange={(e) => { hud.showPlayerBoard = (e.target as HTMLInputElement).checked; markChanged(); }} />
          {t("hud.playerBoard", lang)}
        </label>
      </div>
      <div>
        <span class="text-[10px] text-zinc-500 uppercase block mb-0.5">{t("hud.theme", lang)}</span>
        <input type="text" value={hud?.theme || ""} placeholder="void-trials" onchange={(e) => { hud.theme = (e.target as HTMLInputElement).value || undefined; markChanged(); }} class="w-full text-xs font-mono bg-zinc-950 border border-zinc-800 rounded px-2 py-1.5 text-zinc-200" />
      </div>
    </div>

    <!-- Element list -->
    <div class="bg-zinc-900 border border-zinc-800 rounded-lg p-3">
      <div class="flex items-center gap-2 mb-2">
        <span class="text-[10px] text-zinc-500 uppercase font-semibold">{t("hud.elements", lang)} ({hud?.elements?.length ?? 0})</span>
        <div class="ml-auto flex items-center gap-1">
          <select onchange={onAddSelect} class="text-[10px] bg-zinc-950 border border-zinc-800 rounded px-1.5 py-1 text-zinc-200">
            <option value="">+ {t("hud.add", lang)}</option>
            {#each ELEMENT_TYPES as et}
              <option value={et.value}>{et.label}</option>
            {/each}
          </select>
        </div>
      </div>

      <div class="space-y-1">
        {#each hud?.elements || [] as el, i (i)}
          <div
            class="flex items-center gap-1.5 rounded px-2 py-1.5 cursor-pointer transition-colors"
            class:bg-amber-950={selectedIdx === i}
            class:ring-1={selectedIdx === i}
            class:ring-amber-700={selectedIdx === i}
            draggable="true"
            ondragstart={() => onDragStart(i)}
            ondragover={(e) => e.preventDefault()}
            ondrop={() => onDrop(i)}
            onclick={() => selectedIdx = i}
            role="button"
            tabindex="0"
            onkeydown={(e) => { if (e.key === 'Enter') selectedIdx = i; }}
          >
            <GripVertical size={10} class="text-zinc-600 flex-shrink-0" />
            <span class="text-[10px] font-mono {el.enabled === false ? 'text-zinc-600 line-through' : 'text-zinc-300'}">{el.type}</span>
            {#if el.textKey}
              {@const resolved = resolveDisplayName("generic", el.textKey, localizationData, lang)}
              <span class="text-[10px] text-zinc-200 truncate" title={el.textKey}>{resolved || el.textKey}</span>
            {/if}
            <button onclick={(e) => { e.stopPropagation(); moveElement(i, -1); }} class="ml-auto text-zinc-500 hover:text-zinc-300" title="Up">
              <ChevronUp size={10} />
            </button>
            <button onclick={(e) => { e.stopPropagation(); moveElement(i, 1); }} class="text-zinc-500 hover:text-zinc-300" title="Down">
              <ChevronDown size={10} />
            </button>
            <button onclick={(e) => { e.stopPropagation(); removeElement(i); }} class="text-red-400/50 hover:text-red-400" title="Delete">
              <Trash2 size={10} />
            </button>
          </div>
        {/each}
        {#if !hud?.elements?.length}
          <div class="text-[10px] text-zinc-600 italic text-center py-3">{t("hud.noElements", lang)}</div>
        {/if}
      </div>
    </div>

    <!-- Properties panel -->
    {#if selectedEl}
      <div class="bg-zinc-900 border border-zinc-800 rounded-lg p-3 space-y-2.5">
        <div class="text-[10px] text-zinc-500 uppercase font-semibold flex items-center gap-2">
          {t("hud.properties", lang)}
          <span class="text-amber-400 font-mono normal-case">{selectedEl.type}</span>
        </div>

        <!-- Common properties -->
        <div class="grid grid-cols-2 gap-2">
          <label class="flex items-center gap-2 text-xs text-zinc-300">
            <input type="checkbox" checked={selectedEl.enabled ?? true} onchange={(e) => { selectedEl.enabled = (e.target as HTMLInputElement).checked; markChanged(); }} />
            {t("hud.enabled", lang)}
          </label>
          <div class="opacity-50" title={t("hud.ignoredByGame", lang)}>
            <span class="text-[10px] text-zinc-500 uppercase block mb-0.5">{t("hud.position", lang)} · {t("hud.ignoredByGame", lang)}</span>
            <select value={selectedEl.position || "top-left"} onchange={onPositionChange} class="w-full text-[10px] bg-zinc-950 border border-zinc-800 rounded px-1.5 py-1 text-zinc-200">
              {#each POSITIONS as p}<option value={p}>{p}</option>{/each}
            </select>
          </div>
        </div>

        <div class="grid grid-cols-3 gap-2">
          <div>
            <span class="text-[10px] text-zinc-500 uppercase block mb-0.5">fontScale{#if !uses("fontScale", selectedEl.type)} · {t("hud.notReadForType", lang)}{/if}</span>
            <input type="number" value={selectedEl.fontScale ?? 1.0} step="0.1" min="0.5" max="3" onchange={(e) => { selectedEl.fontScale = parseFloat((e.target as HTMLInputElement).value) || 1.0; markChanged(); }} class="w-full text-[10px] bg-zinc-950 border border-zinc-800 rounded px-1.5 py-1 text-zinc-200" />
          </div>
          <div class="opacity-50" title={t("hud.ignoredByGame", lang)}>
            <span class="text-[10px] text-zinc-500 uppercase block mb-0.5">offsetY · {t("hud.ignoredByGame", lang)}</span>
            <input type="number" value={selectedEl.offsetY ?? 0} onchange={(e) => { selectedEl.offsetY = parseInt((e.target as HTMLInputElement).value) || 0; markChanged(); }} class="w-full text-[10px] bg-zinc-950 border border-zinc-800 rounded px-1.5 py-1 text-zinc-200" />
          </div>
          <div class="opacity-50" title={t("hud.ignoredByGame", lang)}>
            <span class="text-[10px] text-zinc-500 uppercase block mb-0.5">offsetX · {t("hud.ignoredByGame", lang)}</span>
            <input type="number" value={selectedEl.offsetX ?? 0} onchange={(e) => { selectedEl.offsetX = parseInt((e.target as HTMLInputElement).value) || 0; markChanged(); }} class="w-full text-[10px] bg-zinc-950 border border-zinc-800 rounded px-1.5 py-1 text-zinc-200" />
          </div>
        </div>

        <div class="grid grid-cols-2 gap-2">
          <div>
            <span class="text-[10px] text-zinc-500 uppercase block mb-0.5">textColor{#if !uses("textColor", selectedEl.type)} · {t("hud.notReadForType", lang)}{/if}</span>
            <div class="flex gap-1">
              <input type="color" value={selectedEl.textColor || selectedEl.color || "#FFFFFF"} onchange={(e) => { selectedEl.textColor = (e.target as HTMLInputElement).value; selectedEl.color = undefined; markChanged(); }} class="w-8 h-7 bg-zinc-950 border border-zinc-800 rounded cursor-pointer" />
              <input type="text" value={selectedEl.textColor || selectedEl.color || ""} placeholder="#F0C86A" onchange={(e) => { selectedEl.textColor = (e.target as HTMLInputElement).value || undefined; markChanged(); }} class="flex-1 text-[10px] font-mono bg-zinc-950 border border-zinc-800 rounded px-1.5 py-1 text-zinc-200" />
            </div>
          </div>
          <div>
            <span class="text-[10px] text-zinc-500 uppercase block mb-0.5">icon{#if !uses("icon", selectedEl.type)} · {t("hud.notReadForType", lang)}{/if}</span>
            <select value={selectedEl.icon || ""} onchange={onIconChange} class="w-full text-[10px] bg-zinc-950 border border-zinc-800 rounded px-1.5 py-1 text-zinc-200">
              {#each ICON_OPTIONS as ic}<option value={ic}>{ic || "—"}</option>{/each}
            </select>
          </div>
        </div>

        <!-- showIf conditions -->
        <div>
          <span class="text-[10px] text-zinc-500 uppercase block mb-0.5">{t("hud.showIf", lang)}</span>
          <div class="flex flex-wrap gap-1.5">
            {#each SHOW_IF_OPTIONS as cond}
              <button
                onclick={() => toggleShowIf(selectedEl, cond)}
                class="text-[10px] px-2 py-0.5 rounded border transition-colors"
                class:bg-amber-500={isShowIfSet(selectedEl, cond)}
                class:text-white={isShowIfSet(selectedEl, cond)}
                class:border-amber-500={isShowIfSet(selectedEl, cond)}
                class:bg-zinc-950={!isShowIfSet(selectedEl, cond)}
                class:text-zinc-400={!isShowIfSet(selectedEl, cond)}
                class:border-zinc-700={!isShowIfSet(selectedEl, cond)}
              >{cond}</button>
            {/each}
          </div>
        </div>

        <!-- Type-specific properties -->
        {#if uses("textKey", selectedEl.type)}
          <div>
            <span class="text-[10px] text-zinc-500 uppercase block mb-0.5">textKey</span>
            <input type="text" value={selectedEl.textKey || ""} placeholder={'albase:encounter-title or {difficulty}'} onchange={(e) => { selectedEl.textKey = (e.target as HTMLInputElement).value || undefined; markChanged(); }} class="w-full text-[10px] font-mono bg-zinc-950 border border-zinc-800 rounded px-2 py-1 text-zinc-200" />
          </div>
        {/if}

        {#if uses("format", selectedEl.type)}
          <div>
            <span class="text-[10px] text-zinc-500 uppercase block mb-0.5">format</span>
            <input type="text" value={selectedEl.format || ""} placeholder={"{0}/{1}"} onchange={(e) => { selectedEl.format = (e.target as HTMLInputElement).value || undefined; markChanged(); }} class="w-full text-[10px] font-mono bg-zinc-950 border border-zinc-800 rounded px-2 py-1 text-zinc-200" />
          </div>
        {/if}

        {#if selectedEl.type === "fight-timer"}
          <div class="space-y-2 border-t border-zinc-800 pt-2">
            <label class="flex items-center gap-2 text-xs text-zinc-300">
              <input type="checkbox" checked={selectedEl.showLimit ?? false} onchange={(e) => { selectedEl.showLimit = (e.target as HTMLInputElement).checked; markChanged(); }} />
              {t("hud.showLimit", lang)}
            </label>
            <div>
              <span class="text-[10px] text-zinc-500 uppercase block mb-0.5">softResetKey</span>
              <input type="text" value={selectedEl.softResetKey || ""} onchange={(e) => { selectedEl.softResetKey = (e.target as HTMLInputElement).value || undefined; markChanged(); }} class="w-full text-[10px] font-mono bg-zinc-950 border border-zinc-800 rounded px-2 py-1 text-zinc-200" />
            </div>
            <div>
              <span class="text-[10px] text-zinc-500 uppercase block mb-0.5">softResetFallback</span>
              <input type="text" value={selectedEl.softResetFallback || ""} onchange={(e) => { selectedEl.softResetFallback = (e.target as HTMLInputElement).value || undefined; markChanged(); }} class="w-full text-[10px] font-mono bg-zinc-950 border border-zinc-800 rounded px-2 py-1 text-zinc-200" />
            </div>
          </div>
        {/if}

        {#if selectedEl.type === "boss-name"}
          <label class="flex items-center gap-2 text-xs text-zinc-300 border-t border-zinc-800 pt-2">
            <input type="checkbox" checked={selectedEl.showTimer ?? false} onchange={(e) => { selectedEl.showTimer = (e.target as HTMLInputElement).checked; markChanged(); }} />
            {t("hud.showTimer", lang)}
          </label>
        {/if}

        {#if selectedEl.type === "timer"}
          <label class="flex items-center gap-2 text-xs text-zinc-300 border-t border-zinc-800 pt-2">
            <input type="checkbox" checked={selectedEl.countdown ?? false} onchange={(e) => { selectedEl.countdown = (e.target as HTMLInputElement).checked; markChanged(); }} />
            {t("hud.countdown", lang)}
          </label>
        {/if}

        {#if selectedEl.type === "boss-health-bar"}
          <label class="flex items-center gap-2 text-xs text-zinc-300 border-t border-zinc-800 pt-2">
            <input type="checkbox" checked={selectedEl.showOnlyDuringBossWave ?? false} onchange={(e) => { selectedEl.showOnlyDuringBossWave = (e.target as HTMLInputElement).checked; markChanged(); }} />
            {t("hud.onlyDuringBossWave", lang)}
          </label>
        {/if}

        {#if selectedEl.type === "challenge-list"}
          <div class="space-y-2 border-t border-zinc-800 pt-2">
            <div class="flex gap-4">
              <label class="flex items-center gap-2 text-xs text-zinc-300">
                <input type="checkbox" checked={selectedEl.showStatus ?? true} onchange={(e) => { selectedEl.showStatus = (e.target as HTMLInputElement).checked; markChanged(); }} />
                {t("hud.status", lang)}
              </label>
              <label class="flex items-center gap-2 text-xs text-zinc-300">
                <input type="checkbox" checked={selectedEl.showProgress ?? true} onchange={(e) => { selectedEl.showProgress = (e.target as HTMLInputElement).checked; markChanged(); }} />
                {t("hud.progress", lang)}
              </label>
              <label class="flex items-center gap-2 text-xs text-zinc-300">
                <input type="checkbox" checked={selectedEl.showAbilityCode ?? true} onchange={(e) => { selectedEl.showAbilityCode = (e.target as HTMLInputElement).checked; markChanged(); }} />
                {t("hud.abilityCode", lang)}
              </label>
            </div>
            <details class="text-[10px]">
              <summary class="text-zinc-500 cursor-pointer hover:text-zinc-300">{t("hud.statusKeys", lang)}</summary>
              <div class="grid grid-cols-2 gap-1.5 mt-1.5">
                {#each ["active", "passed", "failed", "pending"] as status}
                  <div>
                    <span class="text-zinc-500 block">{status}</span>
                    <input type="text" value={selectedEl.statusKeys?.[status] || ""} placeholder="albase:key" onchange={(e) => { if (!selectedEl.statusKeys) selectedEl.statusKeys = {}; selectedEl.statusKeys[status] = (e.target as HTMLInputElement).value || undefined; markChanged(); }} class="w-full text-[9px] font-mono bg-zinc-950 border border-zinc-800 rounded px-1.5 py-1 text-zinc-200" />
                  </div>
                {/each}
              </div>
            </details>
            <details class="text-[10px]">
              <summary class="text-zinc-500 cursor-pointer hover:text-zinc-300">{t("hud.statusFallbacks", lang)}</summary>
              <div class="grid grid-cols-2 gap-1.5 mt-1.5">
                {#each ["active", "passed", "failed", "pending"] as status}
                  <div>
                    <span class="text-zinc-500 block">{status}</span>
                    <input type="text" value={selectedEl.statusFallbacks?.[status] || ""} placeholder="fallback text" onchange={(e) => { if (!selectedEl.statusFallbacks) selectedEl.statusFallbacks = {}; selectedEl.statusFallbacks[status] = (e.target as HTMLInputElement).value || undefined; markChanged(); }} class="w-full text-[9px] bg-zinc-950 border border-zinc-800 rounded px-1.5 py-1 text-zinc-200" />
                  </div>
                {/each}
              </div>
            </details>
          </div>
        {/if}
      </div>
    {:else}
      <div class="bg-zinc-900 border border-zinc-800 rounded-lg p-4 text-center">
        <span class="text-[10px] text-zinc-600">{t("hud.selectAnElementToEdit", lang)}</span>
      </div>
    {/if}
  </div>
</div>
