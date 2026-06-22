<script lang="ts">
  import { ATTRIBUTE_NAMES, PERCENT_ATTRIBUTES, attrToDisplay, attrSuffix } from "../lib/types";
  import type { Lang } from "../lib/i18n";

  /**
   * ItemPreview — renders an item tooltip styled like Vintage Story's in-game UI.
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
    const data = localizationData[lang];
    if (data && bareKey in data) return data[bareKey];
    const ru = localizationData["ru"];
    if (ru && bareKey in ru) return ru[bareKey];
    const en = localizationData["en"];
    if (en && bareKey in en) return en[bareKey];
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

  // Get color for attribute value
  function getAttrColor(value: number): string {
    if (value > 0) return "#7dcc7d"; // green
    if (value < 0) return "#cc7d7d"; // red
    return "#b8b8b8";
  }

  function getAttrName(attr: string): string {
    const entry = ATTRIBUTE_NAMES[attr];
    if (!entry) return attr;
    return entry[lang] || entry["en"] || attr;
  }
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

  <!-- Attributes -->
  {#if item.attributes && Object.keys(item.attributes).length > 0}
    <div class="vs-divider"></div>
    <div class="vs-attrs">
      {#each Object.entries(item.attributes) as [attr, value]}
        {@const displayVal = attrToDisplay(attr, value)}
        {@const suffix = attrSuffix(attr)}
        {@const color = getAttrColor(value)}
        <div class="vs-attr" style="color: {color}">
          <span class="vs-attr-name">{getAttrName(attr)}</span>
          <span class="vs-attr-value">{displayVal > 0 ? "+" : ""}{displayVal.toFixed(suffix ? 1 : 0)}{suffix}</span>
        </div>
      {/each}
    </div>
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

  .vs-attr-name {
    color: #b8b8d8;
  }

  .vs-attr-value {
    font-weight: 600;
    font-family: monospace;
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
