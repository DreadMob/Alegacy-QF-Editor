<script lang="ts">
  // Read-only dialogue flow (NpcEditor "preview" tab).
  import { MessageSquare } from "@lucide/svelte";
  import { t, type Lang } from "../lib/i18n";

  interface PreviewTextEntry { value: string; jumpTo?: string; trigger?: string; }
  interface PreviewNode {
    comp: { code: string; owner: string; text: PreviewTextEntry[]; jumpTo?: string; [key: string]: any };
    children: PreviewNode[];
    depth: number;
    isChoice: boolean;
  }

  interface Props {
    tree: PreviewNode[];
    /** false when the NPC has no dialogue file */
    hasDialogue: boolean;
    npcCode: string;
    lang: Lang;
    /** lang key → translated text ("" when missing) */
    translate: (value: string) => string;
  }

  let { tree, hasDialogue, npcCode, lang, translate }: Props = $props();
</script>

{#if hasDialogue}
  <div class="border border-zinc-800 rounded-lg overflow-hidden">
    <div class="px-4 py-2.5 bg-zinc-900/50 border-b border-zinc-800 flex items-center gap-2">
      <MessageSquare size={14} class="text-zinc-400" />
      <span class="text-xs font-semibold text-zinc-200">{t("npc.dialogueFlow", lang)}</span>
      <span class="text-[10px] text-zinc-600 ml-auto">{t("npc.messageAndChoiceFlow", lang)}</span>
    </div>
    <div class="p-4 max-h-[500px] overflow-y-auto bg-zinc-950/50">
      {#snippet renderNode(node: PreviewNode)}
        <div class="mb-2" style="padding-left: {node.depth > 0 ? node.depth * 20 : 0}px">
          <!-- Speaker label -->
          <div class="text-[9px] text-zinc-600 mb-0.5 flex items-center gap-1">
            {#if node.depth > 0}
              <span class="text-zinc-700">↳</span>
            {/if}
            {#if node.comp.owner === "npc"}
              <span class="text-zinc-500">{npcCode}</span>
            {:else}
              <span class="text-amber-500/70">{t("npc.player", lang)}</span>
            {/if}
            <span class="text-zinc-700 font-mono">[{node.comp.code}]</span>
            {#if node.comp.owner === "player" && node.comp.text.length > 1}
              <span class="text-amber-500/50 text-[8px]">{node.comp.text.length} {t("npc.choices", lang)}</span>
            {/if}
          </div>
          <!-- Messages -->
          {#if node.comp.owner === "player"}
            <!-- Player: show all text entries as choices -->
            {#each node.comp.text as entry, tIdx}
              {@const translated = translate(entry.value)}
              <div class="rounded-lg px-3 py-1.5 text-xs leading-relaxed mb-0.5 bg-amber-500/10 text-amber-200/90 border border-amber-500/15 rounded-br-sm">
                <span class="text-[8px] text-amber-500/50 mr-1">{tIdx + 1}.</span>
                {#if translated}{translated}{:else}<span class="font-mono text-zinc-500 text-[10px]">{entry.value}</span>{/if}
                {#if entry.jumpTo}<span class="text-[8px] text-zinc-600 ml-1">→ {entry.jumpTo}</span>{/if}
                {#if entry.trigger}<span class="text-[8px] text-amber-500/70 block mt-0.5">⚡ {entry.trigger}</span>{/if}
              </div>
            {/each}
          {:else}
            <!-- NPC: show all text entries -->
            {#each node.comp.text as entry}
              {@const translated = translate(entry.value)}
              <div class="rounded-lg px-3 py-1.5 text-xs leading-relaxed mb-0.5 bg-zinc-800 text-zinc-200 border border-zinc-700 rounded-bl-sm">
                {#if translated}{translated}{:else}<span class="font-mono text-zinc-500 text-[10px]">{entry.value}</span>{/if}
                {#if entry.trigger}<span class="text-[8px] text-amber-500/70 block mt-0.5">⚡ {entry.trigger}</span>{/if}
              </div>
            {/each}
          {/if}
          {#if node.comp.jumpTo}
            <div class="text-[8px] text-zinc-700 mt-0.5 mb-1">→ {node.comp.jumpTo}</div>
          {/if}
          <!-- Children -->
          {#if node.children.length > 0}
            <div class="mt-1.5 border-l border-zinc-800/50 ml-2 pl-2">
              {#each node.children as child}
                {@render renderNode(child)}
              {/each}
            </div>
          {/if}
        </div>
      {/snippet}
      {#each tree as node}
        {@render renderNode(node)}
      {/each}
      {#if tree.length === 0}
        <div class="text-center text-sm text-zinc-500 italic">{t("npc.noDialogueComponents", lang)}</div>
      {/if}
    </div>
  </div>
{:else}
  <div class="text-sm text-zinc-500 italic">{t("npc.noDialogueFound", lang)}</div>
{/if}
