<script lang="ts">
  import {
    ATTRIBUTE_NAMES,
    isSpecialAttribute, isValueBeneficial, isValueDebuff, formatAttributeValue,
  } from "../lib/types";
  import type { Lang } from "../lib/i18n";

  /**
   * ItemPreview — renders an item tooltip styled like Vintage Story's in-game UI.
   * Attributes are sorted into Special, Buffs, and Debuffs sections matching the framework.
   */

  interface Props {
    item: {
      id: string;
      itemCode: string;
      name?: string;
      description?: string;
      attributes?: Record<string, number>;
      showAttributes?: string[];
      actions?: any[];
    };
    lang: Lang;
    localizationData?: Record<string, Record<string, string>>;
  }

  let { item, lang, localizationData = {} }: Props = $props();

  // Strip HTML tags from name/description
  function stripHtml(s: string): string {
    return s.replace(/<[^>]*>/g, "");
  }

  function isLangKey(s: string): boolean {
    if (!s) return false;
    if (s.includes("<") || s.includes(">")) return false;
    return /^[a-z0-9_-]+:[a-z0-9_-]+/i.test(s);
  }

  function getLocalizedText(key: string): string {
    if (!key) return "";
    const bareKey = key.includes(":") ? key.substring(key.indexOf(":") + 1) : key;
    const keysToTry = [key, bareKey];
    for (const k of keysToTry) {
      const data = localizationData[lang];
      if (data && k in data) return data[k];
      const ru = localizationData["ru"];
      if (ru && k in ru) return ru[k];
      const en = localizationData["en"];
      if (en && k in en) return en[k];
    }
    return "";
  }

  function getDisplayText(field: string): string {
    if (!field) return "";
    if (isLangKey(field)) {
      const translated = getLocalizedText(field);
      if (translated) return stripHtml(translated);
      return field;
    }
    return stripHtml(field);
  }

  function getAttrName(attr: string): string {
    const entry = ATTRIBUTE_NAMES[attr];
    if (!entry) return attr;
    return entry[lang] || entry["en"] || attr;
  }

  // Sort attributes into special, buffs, debuffs
  let sortedAttrs = $derived.by(() => {
    if (!item.attributes) return { special: [], buffs: [], debuffs: [] };
    const special: { key: string; value: number }[] = [];
    const buffs: { key: string; value: number }[] = [];
    const debuffs: { key: string; value: number }[] = [];
    const showSet = item.showAttributes ? new Set(item.showAttributes) : null;

    for (const [key, value] of Object.entries(item.attributes)) {
      const shortKey = key.startsWith("alegacyvsquest:attr:") ? key.substring("alegacyvsquest:attr:".length) : key;
      if (showSet && !showSet.has(shortKey) && !showSet.has(key)) continue;

      if (isSpecialAttribute(shortKey)) {
        special.push({ key: shortKey, value });
      } else if (isValueBeneficial(shortKey, value)) {
        buffs.push({ key: shortKey, value });
      } else if (isValueDebuff(shortKey, value)) {
        debuffs.push({ key: shortKey, value });
      } else {
        special.push({ key: shortKey, value });
      }
    }
    return { special, buffs, debuffs };
  });
</script>

<!-- VS-style item tooltip -->
<div class="vs-tooltip">
  <!-- Item name -->
  {#if item.name}
    <div class="vs-name">{getDisplayText(item.name)}</div>
  {/if}

  <!-- Item code -->
  <div class="vs-code">{item.itemCode}</div>

  <!-- Description -->
  {#if item.description}
    <div class="vs-desc">{getDisplayText(item.description)}</div>
  {/if}

  <!-- Attributes: sorted by Special, Buffs, Debuffs -->
  {#if item.attributes && Object.keys(item.attributes).length > 0}
    {#if sortedAttrs.special.length > 0 || sortedAttrs.buffs.length > 0 || sortedAttrs.debuffs.length > 0}
      <div class="vs-divider"></div>

      <!-- Special (charges, timers) -->
      {#if sortedAttrs.special.length > 0}
        <div class="vs-attrs">
          {#each sortedAttrs.special as attr}
            <div class="vs-attr">
              <span class="vs-attr-name vs-special">{getAttrName(attr.key)}</span>
              <span class="vs-attr-value vs-special-val">{formatAttributeValue(attr.key, attr.value)}</span>
            </div>
          {/each}
        </div>
      {/if}

      <!-- Buffs -->
      {#if sortedAttrs.buffs.length > 0}
        <div class="vs-section-header vs-buffs-header">
          ▲▲ {lang === "ru" ? "Бонусы" : "Buffs"} ▲▲
        </div>
        <div class="vs-attrs">
          {#each sortedAttrs.buffs as attr}
            <div class="vs-attr">
              <span class="vs-attr-name">{getAttrName(attr.key)}</span>
              <span class="vs-attr-value vs-buff">{formatAttributeValue(attr.key, attr.value)}</span>
            </div>
          {/each}
        </div>
      {/if}

      <!-- Debuffs -->
      {#if sortedAttrs.debuffs.length > 0}
        <div class="vs-section-header vs-debuffs-header">
          ▼▼ {lang === "ru" ? "Штрафы" : "Debuffs"} ▼▼
        </div>
        <div class="vs-attrs">
          {#each sortedAttrs.debuffs as attr}
            <div class="vs-attr">
              <span class="vs-attr-name">{getAttrName(attr.key)}</span>
              <span class="vs-attr-value vs-debuff">{formatAttributeValue(attr.key, attr.value)}</span>
            </div>
          {/each}
        </div>
      {/if}
    {/if}
  {/if}

  <!-- Actions count -->
  {#if item.actions && item.actions.length > 0}
    <div class="vs-divider"></div>
    <div class="vs-actions">{item.actions.length} {lang === "ru" ? "действий" : "actions"}</div>
  {/if}

  <!-- ID -->
  <div class="vs-id">{item.id}</div>
</div>

<style>
  .vs-tooltip {
    background: linear-gradient(180deg, #1a1a2e 0%, #16162a 100%);
    border: 1px solid #3a3a5c;
    border-radius: 4px;
    padding: 10px 14px;
    font-family: "Segoe UI", sans-serif;
    min-width: 200px;
    max-width: 320px;
    box-shadow: 0 4px 20px rgba(0, 0, 0, 0.6);
  }

  .vs-name {
    font-size: 14px;
    font-weight: 600;
    color: #e8c87a;
    margin-bottom: 2px;
  }

  .vs-code {
    font-size: 10px;
    color: #6a6a8a;
    font-family: monospace;
    margin-bottom: 6px;
  }

  .vs-desc {
    font-size: 11px;
    color: #a8a8c8;
    line-height: 1.4;
    margin-bottom: 4px;
    font-style: italic;
  }

  .vs-divider {
    height: 1px;
    background: #3a3a5c;
    margin: 8px 0;
  }

  .vs-attrs {
    display: flex;
    flex-direction: column;
    gap: 3px;
  }

  .vs-attr {
    display: flex;
    justify-content: space-between;
    font-size: 12px;
  }

  .vs-section-header {
    font-size: 11px;
    font-weight: 600;
    text-align: center;
    margin: 6px 0 4px 0;
    letter-spacing: 0.5px;
  }

  .vs-buffs-header {
    color: #4ade80;
  }

  .vs-debuffs-header {
    color: #f87171;
  }

  .vs-attr-name {
    color: #d1d5db;
  }

  .vs-attr-value {
    font-weight: 600;
    font-family: monospace;
  }

  .vs-buff {
    color: #4ade80;
  }

  .vs-debuff {
    color: #f87171;
  }

  .vs-special {
    color: #d1d5db;
  }

  .vs-special-val {
    color: #fbbf24;
  }

  .vs-actions {
    font-size: 10px;
    color: #7a9acc;
  }

  .vs-id {
    font-size: 9px;
    color: #4a4a6a;
    font-family: monospace;
    margin-top: 8px;
    text-align: right;
  }
</style>
