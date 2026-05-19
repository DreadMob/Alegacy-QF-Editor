<script lang="ts">
  import { ZoomIn, ZoomOut, Maximize2 } from "@lucide/svelte";
  import type { Lang } from "../lib/i18n";

  interface TextEntry { value: string; jumpTo?: string; trigger?: string; }
  interface DialogueComponent { code: string; owner: string; type: string; text: TextEntry[]; jumpTo?: string; trigger?: string; }

  interface Props {
    components: DialogueComponent[];
    lang: Lang;
    onSelectNode?: (code: string) => void;
  }

  let { components, lang, onSelectNode }: Props = $props();

  // Layout: position nodes in a tree
  interface NodePos { code: string; x: number; y: number; owner: string; textCount: number; }
  interface Edge { from: string; to: string; label?: string; }

  const NODE_W = 160;
  const NODE_H = 50;
  const GAP_X = 220;
  const GAP_Y = 80;

  let zoom = $state(0.8);
  let viewX = $state(50);
  let viewY = $state(50);
  let containerEl: HTMLDivElement | undefined = $state();

  let layout = $derived.by(() => {
    if (!components || components.length === 0) return { nodes: [], edges: [] };

    const nodes: NodePos[] = [];
    const edges: Edge[] = [];
    const codeSet = new Set(components.map(c => c.code));

    // Build adjacency
    const outgoing = new Map<string, string[]>();
    for (const comp of components) {
      const targets: string[] = [];
      if (comp.jumpTo && codeSet.has(comp.jumpTo)) targets.push(comp.jumpTo);
      for (const t of comp.text) {
        if (t.jumpTo && codeSet.has(t.jumpTo) && !targets.includes(t.jumpTo)) targets.push(t.jumpTo);
      }
      outgoing.set(comp.code, targets);
      for (const target of targets) {
        edges.push({ from: comp.code, to: target });
      }
    }

    // Assign layers (BFS from roots)
    const incoming = new Set<string>();
    for (const targets of outgoing.values()) {
      for (const t of targets) incoming.add(t);
    }
    const roots = components.filter(c => !incoming.has(c.code)).map(c => c.code);
    if (roots.length === 0 && components.length > 0) roots.push(components[0].code);

    const layers = new Map<string, number>();
    const queue = roots.map(r => ({ code: r, depth: 0 }));
    while (queue.length > 0) {
      const { code, depth } = queue.shift()!;
      if (layers.has(code)) continue;
      layers.set(code, depth);
      for (const target of outgoing.get(code) || []) {
        if (!layers.has(target)) queue.push({ code: target, depth: depth + 1 });
      }
    }
    // Orphans
    for (const comp of components) {
      if (!layers.has(comp.code)) layers.set(comp.code, 0);
    }

    // Group by layer
    const byLayer = new Map<number, string[]>();
    for (const [code, layer] of layers) {
      if (!byLayer.has(layer)) byLayer.set(layer, []);
      byLayer.get(layer)!.push(code);
    }

    // Position
    for (const [layer, codes] of byLayer) {
      const offsetY = -(codes.length - 1) * GAP_Y / 2;
      for (let i = 0; i < codes.length; i++) {
        const comp = components.find(c => c.code === codes[i]);
        if (!comp) continue;
        nodes.push({
          code: comp.code,
          x: layer * GAP_X,
          y: offsetY + i * GAP_Y,
          owner: comp.owner,
          textCount: comp.text.length,
        });
      }
    }

    return { nodes, edges };
  });

  function getNodePos(code: string): NodePos | undefined {
    return layout.nodes.find(n => n.code === code);
  }

  function getEdgePath(from: string, to: string): string {
    const a = getNodePos(from);
    const b = getNodePos(to);
    if (!a || !b) return "";
    const x1 = a.x + NODE_W;
    const y1 = a.y + NODE_H / 2;
    const x2 = b.x;
    const y2 = b.y + NODE_H / 2;
    const cp = Math.max(40, Math.abs(x2 - x1) * 0.4);
    return `M ${x1} ${y1} C ${x1 + cp} ${y1}, ${x2 - cp} ${y2}, ${x2} ${y2}`;
  }

  function fitView() {
    if (layout.nodes.length === 0) return;
    const pad = 80;
    const minX = Math.min(...layout.nodes.map(n => n.x)) - pad;
    const maxX = Math.max(...layout.nodes.map(n => n.x + NODE_W)) + pad;
    const minY = Math.min(...layout.nodes.map(n => n.y)) - pad;
    const maxY = Math.max(...layout.nodes.map(n => n.y + NODE_H)) + pad;
    const w = maxX - minX, h = maxY - minY;
    const cw = containerEl?.clientWidth || 600;
    const ch = containerEl?.clientHeight || 400;
    zoom = Math.min(1.5, Math.max(0.3, Math.min(cw / w, ch / h)));
    viewX = (cw / 2) - ((minX + maxX) / 2) * zoom;
    viewY = (ch / 2) - ((minY + maxY) / 2) * zoom;
  }

  $effect(() => { if (components.length > 0) setTimeout(fitView, 50); });
</script>

<div class="h-full flex flex-col bg-[#0d1117] rounded-lg border border-zinc-800 overflow-hidden">
  <div class="flex items-center gap-2 px-3 py-2 border-b border-zinc-800/50 shrink-0">
    <span class="text-xs font-semibold text-zinc-300">{lang === "ru" ? "Дерево диалога" : "Dialogue Tree"}</span>
    <span class="text-[10px] text-zinc-600">{layout.nodes.length} {lang === "ru" ? "нод" : "nodes"} · {layout.edges.length} {lang === "ru" ? "связей" : "edges"}</span>
    <div class="ml-auto flex items-center gap-1">
      <button onclick={() => zoom = Math.max(0.3, zoom * 0.8)} class="p-1 bg-zinc-900/80 hover:bg-zinc-800 border border-zinc-800/50 rounded text-zinc-400"><ZoomOut size={12} /></button>
      <span class="text-[10px] text-zinc-600 w-8 text-center">{Math.round(zoom*100)}%</span>
      <button onclick={() => zoom = Math.min(2, zoom * 1.2)} class="p-1 bg-zinc-900/80 hover:bg-zinc-800 border border-zinc-800/50 rounded text-zinc-400"><ZoomIn size={12} /></button>
      <button onclick={fitView} class="p-1 bg-zinc-900/80 hover:bg-zinc-800 border border-zinc-800/50 rounded text-zinc-400"><Maximize2 size={12} /></button>
    </div>
  </div>

  <div bind:this={containerEl} class="flex-1 overflow-hidden relative">
    <svg class="absolute inset-0 w-full h-full">
      <g transform="translate({viewX},{viewY}) scale({zoom})">
        <!-- Edges -->
        {#each layout.edges as edge}
          {@const path = getEdgePath(edge.from, edge.to)}
          {#if path}
            <path d={path} fill="none" stroke="#334155" stroke-width="1.5" />
            {@const target = getNodePos(edge.to)}
            {#if target}
              <circle cx={target.x} cy={target.y + NODE_H/2} r="3" fill="#334155" />
            {/if}
          {/if}
        {/each}

        <!-- Nodes -->
        {#each layout.nodes as node}
          {@const isNpc = node.owner === "npc"}
          <!-- svelte-ignore a11y_no_static_element_interactions -->
          <!-- svelte-ignore a11y_click_events_have_key_events -->
          <g onclick={() => onSelectNode?.(node.code)} style="cursor:pointer">
            <rect
              x={node.x} y={node.y} width={NODE_W} height={NODE_H} rx="6"
              fill={isNpc ? "#1a2332" : "#1a1a2e"}
              stroke={isNpc ? "#f59e0b40" : "#3b82f640"}
              stroke-width="1.5"
            />
            <!-- Owner indicator -->
            <rect x={node.x} y={node.y} width="3" height={NODE_H} rx="1.5"
              fill={isNpc ? "#f59e0b" : "#3b82f6"} opacity="0.7"
            />
            <!-- Code -->
            <text x={node.x + 12} y={node.y + 20} font-size="11" font-family="monospace" font-weight="600"
              fill={isNpc ? "#fbbf24" : "#93c5fd"}>
              {node.code.length > 16 ? node.code.slice(0, 16) + "…" : node.code}
            </text>
            <!-- Meta -->
            <text x={node.x + 12} y={node.y + 36} font-size="9" fill="#64748b">
              {isNpc ? "NPC" : "Player"} · {node.textCount} text
            </text>
          </g>
        {/each}
      </g>
    </svg>
  </div>
</div>
