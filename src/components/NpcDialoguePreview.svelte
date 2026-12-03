<script lang="ts">
  // Read-only dialogue flow (NpcEditor "preview" tab).
  import { MessageSquare } from "@lucide/svelte";
  import { t, type Lang } from "../lib/i18n";

  import type { PreviewRow } from "../lib/npcDialogue";

  interface Props {
    rows: PreviewRow[];
    /** false when the NPC has no dialogue file */
    hasDialogue: boolean;
    npcCode: string;
    lang: Lang;
    translate: (value: string) => string;
  }

  let { rows, hasDialogue, npcCode, lang, translate }: Props = $props();
</script>

{#if hasDialogue}
  <div class="border border-zinc-800 rounded-lg overflow-hidden">
    <div class="px-4 py-2.5 bg-zinc-900/50 border-b border-zinc-800 flex items-center gap-2">
      <MessageSquare size={14} class="text-zinc-400" />
      <span class="text-xs font-semibold text-zinc-200">{t("npc.dialogueFlow", lang)}</span>
      <span class="text-[10px] text-zinc-600 ml-auto">{t("npc.messageAndChoiceFlow", lang)}</span>
    </div>
    <div class="p-4 max-h-[500px] overflow-y-auto bg-zinc-950/50">
      {#each rows as { component, depth, reference }}
        {@const lines = component.text ?? []}
        <div class="mb-2" style:margin-left={`${Math.min(depth, 8) * 14}px`}>
          {#if reference}
            <div class="text-[10px] text-zinc-500 font-mono">↪ {component.code}</div>
          {:else}
            <div class="text-[10px] text-zinc-500 mb-0.5">
              {component.owner === "player" ? t("npc.player", lang) : npcCode}
              <span class="font-mono">[{component.code}]</span>
            </div>
            {#each lines as entry, index}
              <div class="rounded-lg px-3 py-1.5 text-xs leading-relaxed mb-0.5 border {component.owner === "player" ? 'bg-amber-500/10 text-amber-200/90 border-amber-500/15' : 'bg-zinc-800 text-zinc-200 border-zinc-700'}">
                {#if component.owner === "player"}<span class="mr-1">{index + 1}.</span>{/if}
                {translate(entry.value ?? "")}
                {#if entry.jumpTo}<span class="text-[10px] text-zinc-500 ml-1">→ {entry.jumpTo}</span>{/if}
                {#if entry.trigger}<span class="text-[10px] text-amber-500/70 block">⚡ {entry.trigger}</span>{/if}
              </div>
            {/each}
            {#if component.trigger}
              <div class="text-[10px] text-amber-500/70">⚡ {component.trigger}</div>
            {/if}
            {#if component.jumpTo}
              <div class="text-[10px] text-zinc-500">→ {component.jumpTo}</div>
            {/if}
            {#if component.thenJumpTo || component.elseJumpTo}
              <div class="text-[10px] text-zinc-500">{[component.thenJumpTo, component.elseJumpTo].filter(Boolean).join(" / ")}</div>
            {/if}
          {/if}
        </div>
      {/each}
      {#if rows.length === 0}
        <div class="text-center text-sm text-zinc-500 italic">{t("npc.noDialogueComponents", lang)}</div>
      {/if}
    </div>
  </div>
{:else}
  <div class="text-sm text-zinc-500 italic">{t("npc.noDialogueFound", lang)}</div>
{/if}
