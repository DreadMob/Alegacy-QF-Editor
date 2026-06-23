<script lang="ts">
  import { api } from "../lib/fileService";
  import { type Lang } from "../lib/i18n";
  import { RefreshCw, ZoomIn, ZoomOut, Maximize2, Layout } from "@lucide/svelte";
  import { QUEST_OBJECTIVES, QUEST_ACTIONS } from "../lib/types";

  interface Props { modPath: string; lang: Lang; onSelectQuest?: (id: string) => void; }
  let { modPath, lang, onSelectQuest }: Props = $props();

  interface QuestNode {
    id: string; category: string; predecessor?: string;
    hasStages: boolean; stageCount: number;
    objectiveCount: number; rewardCount: number;
    x: number; y: number;
    vx: number; vy: number; // velocity for force simulation
  }
  interface Edge { from: string; to: string; }

  let nodes = $state<QuestNode[]>([]);
  let edges = $state<Edge[]>([]);
  let questDataMap = $state<Map<string, any>>(new Map());
  let loading = $state(false);
  let hoveredNode = $state<string | null>(null);
  let selectedNode = $state<string | null>(null);
  let selectedQuestData = $state<any>(null);
  let dragNode = $state<string | null>(null);
  let dragOffset = $state({ x: 0, y: 0 });
  let hasDragged = $state(false);
  let tooltip = $state<{ x: number; y: number; node: QuestNode } | null>(null);

  // Pan & zoom
  let viewX = $state(0);
  let viewY = $state(0);
  let zoom = $state(0.7);
  let isPanning = $state(false);
  let panStart = $state({ x: 0, y: 0 });
  let containerEl: HTMLDivElement | undefined = $state();

  const NODE_W = 200;
  const NODE_H = 64;

  const PALETTE = ["#3b82f6","#10b981","#f59e0b","#ef4444","#8b5cf6","#ec4899","#06b6d4","#84cc16","#f97316","#14b8a6"];
  const catColors: Record<string, string> = {};
  function getCatColor(cat: string): string {
    if (!catColors[cat]) { let h = 0; for (let i = 0; i < cat.length; i++) h = cat.charCodeAt(i) + ((h << 5) - h); catColors[cat] = PALETTE[Math.abs(h) % PALETTE.length]; }
    return catColors[cat];
  }

  async function loadGraph() {
    if (!modPath) return;
    loading = true;
    try { const quests = await api.loadQuests(modPath); buildGraph(quests); } catch {}
    loading = false;
  }

  function buildGraph(quests: { data: any; category: string }[]) {
    const questMap = new Map<string, any>();
    for (const q of quests) questMap.set(q.data.id, q);

    const newEdges: Edge[] = [];
    for (const q of quests) {
      if (q.data.predecessor && questMap.has(q.data.predecessor)) {
        newEdges.push({ from: q.data.predecessor, to: q.data.id });
      }
    }

    // Initial layout: dagre-like layered approach
    const hasIncoming = new Set(newEdges.map(e => e.to));
    const successorMap = new Map<string, string[]>();
    for (const e of newEdges) {
      if (!successorMap.has(e.from)) successorMap.set(e.from, []);
      successorMap.get(e.from)!.push(e.to);
    }

    // Assign layers (depth from roots)
    const layers = new Map<string, number>();
    function assignLayer(id: string, depth: number) {
      if (layers.has(id) && layers.get(id)! >= depth) return;
      layers.set(id, depth);
      for (const s of successorMap.get(id) || []) assignLayer(s, depth + 1);
    }
    for (const q of quests) { if (!hasIncoming.has(q.data.id)) assignLayer(q.data.id, 0); }
    // Orphans
    for (const q of quests) { if (!layers.has(q.data.id)) layers.set(q.data.id, 0); }

    // Group by layer
    const byLayer = new Map<number, string[]>();
    for (const [id, layer] of layers) {
      if (!byLayer.has(layer)) byLayer.set(layer, []);
      byLayer.get(layer)!.push(id);
    }

    // Position: x by layer, y spread within layer
    const GAP_X = 300;
    const GAP_Y = 100;
    const newNodes: QuestNode[] = [];
    for (const [layer, ids] of byLayer) {
      // Sort by category for grouping
      ids.sort((a, b) => {
        const ca = questMap.get(a)?.category || "";
        const cb = questMap.get(b)?.category || "";
        return ca.localeCompare(cb) || a.localeCompare(b);
      });
      const offsetY = -(ids.length - 1) * GAP_Y / 2;
      for (let i = 0; i < ids.length; i++) {
        const q = questMap.get(ids[i]);
        if (!q) continue;
        const objCount = (q.data.killObjectives?.length||0) + (q.data.actionObjectives?.length||0) + (q.data.gatherObjectives?.length||0) + (q.data.stages||[]).reduce((s: number, st: any) => s + (st.killObjectives?.length||0) + (st.actionObjectives?.length||0) + (st.gatherObjectives?.length||0), 0);
        const rwdCount = (q.data.itemRewards?.length||0) + (q.data.actionRewards?.length||0) + (q.data.randomItemRewards?.items?.length||0);
        newNodes.push({
          id: q.data.id, category: q.category, predecessor: q.data.predecessor,
          hasStages: (q.data.stages?.length||0) > 0, stageCount: q.data.stages?.length||0,
          objectiveCount: objCount, rewardCount: rwdCount,
          x: layer * GAP_X, y: offsetY + i * GAP_Y, vx: 0, vy: 0,
        });
      }
    }
    nodes = newNodes;
    edges = newEdges;
    questDataMap = questMap;
    // Run force simulation to untangle
    runForceSimulation(60);
    fitView();
  }

  function runForceSimulation(iterations: number) {
    const nodeMap = new Map(nodes.map(n => [n.id, n]));
    for (let iter = 0; iter < iterations; iter++) {
      const alpha = 1 - iter / iterations;
      // Repulsion between all nodes
      for (let i = 0; i < nodes.length; i++) {
        for (let j = i + 1; j < nodes.length; j++) {
          const a = nodes[i], b = nodes[j];
          let dx = b.x - a.x, dy = b.y - a.y;
          const dist = Math.sqrt(dx * dx + dy * dy) || 1;
          const minDist = 250;
          if (dist < minDist) {
            const force = (minDist - dist) / dist * 0.3 * alpha;
            const fx = dx * force, fy = dy * force;
            a.x -= fx; a.y -= fy; b.x += fx; b.y += fy;
          }
        }
      }
      // Attraction along edges
      for (const e of edges) {
        const a = nodeMap.get(e.from), b = nodeMap.get(e.to);
        if (!a || !b) continue;
        let dx = b.x - a.x, dy = b.y - a.y;
        const dist = Math.sqrt(dx * dx + dy * dy) || 1;
        const idealDist = 300;
        const force = (dist - idealDist) / dist * 0.05 * alpha;
        const fx = dx * force, fy = dy * force;
        a.x += fx; a.y += fy; b.x -= fx; b.y -= fy;
      }
      // Keep layers roughly aligned (x constraint)
      for (const n of nodes) {
        const layerX = (nodeMap.get(n.predecessor || "")?.x ?? n.x - 300) + 300;
        if (n.predecessor && nodeMap.has(n.predecessor)) {
          n.x += (layerX - n.x) * 0.1 * alpha;
        }
      }
    }
    nodes = [...nodes];
  }

  function autoLayout() { loadGraph(); }

  function fitView() {
    if (nodes.length === 0) return;
    const pad = 100;
    const minX = Math.min(...nodes.map(n => n.x)) - pad;
    const maxX = Math.max(...nodes.map(n => n.x + NODE_W)) + pad;
    const minY = Math.min(...nodes.map(n => n.y)) - pad;
    const maxY = Math.max(...nodes.map(n => n.y + NODE_H)) + pad;
    const w = maxX - minX, h = maxY - minY;
    const cw = containerEl?.clientWidth || 900;
    const ch = containerEl?.clientHeight || 600;
    zoom = Math.min(1.5, Math.max(0.2, Math.min(cw / w, ch / h)));
    viewX = (cw / 2) - ((minX + maxX) / 2) * zoom;
    viewY = (ch / 2) - ((minY + maxY) / 2) * zoom;
  }

  function getEdgePath(fromId: string, toId: string): string {
    const a = nodes.find(n => n.id === fromId);
    const b = nodes.find(n => n.id === toId);
    if (!a || !b) return "";
    const x1 = a.x + NODE_W, y1 = a.y + NODE_H / 2;
    const x2 = b.x, y2 = b.y + NODE_H / 2;
    const cp = Math.max(50, Math.abs(x2 - x1) * 0.4);
    return `M ${x1} ${y1} C ${x1 + cp} ${y1}, ${x2 - cp} ${y2}, ${x2} ${y2}`;
  }

  function screenToWorld(sx: number, sy: number): { x: number; y: number } {
    const rect = containerEl?.getBoundingClientRect();
    if (!rect) return { x: 0, y: 0 };
    return { x: (sx - rect.left - viewX) / zoom, y: (sy - rect.top - viewY) / zoom };
  }

  function hitTest(wx: number, wy: number): QuestNode | null {
    return nodes.find(n => wx >= n.x && wx <= n.x + NODE_W && wy >= n.y && wy <= n.y + NODE_H) || null;
  }

  function onMouseDown(e: MouseEvent) {
    hasDragged = false;
    const pt = screenToWorld(e.clientX, e.clientY);
    const hit = hitTest(pt.x, pt.y);
    if (e.button === 0 && hit) {
      dragNode = hit.id;
      dragOffset = { x: pt.x - hit.x, y: pt.y - hit.y };
      e.preventDefault(); return;
    }
    if (e.button === 0 || e.button === 1) {
      isPanning = true;
      panStart = { x: e.clientX - viewX, y: e.clientY - viewY };
      e.preventDefault();
    }
  }
  function onMouseMove(e: MouseEvent) {
    if (dragNode) {
      hasDragged = true;
      const pt = screenToWorld(e.clientX, e.clientY);
      const node = nodes.find(n => n.id === dragNode);
      if (node) { node.x = pt.x - dragOffset.x; node.y = pt.y - dragOffset.y; nodes = [...nodes]; }
      return;
    }
    if (isPanning) { hasDragged = true; viewX = e.clientX - panStart.x; viewY = e.clientY - panStart.y; return; }
    const pt = screenToWorld(e.clientX, e.clientY);
    const hit = hitTest(pt.x, pt.y);
    hoveredNode = hit?.id || null;
    tooltip = hit ? { x: e.clientX, y: e.clientY, node: hit } : null;
  }
  function onMouseUp() { dragNode = null; isPanning = false; }
  function onClick(e: MouseEvent) {
    if (hasDragged) return;
    const pt = screenToWorld(e.clientX, e.clientY);
    const hit = hitTest(pt.x, pt.y);
    selectedNode = hit?.id || null;
    selectedQuestData = hit ? questDataMap.get(hit.id)?.data || null : null;
  }
  function onDblClick(e: MouseEvent) {
    const pt = screenToWorld(e.clientX, e.clientY);
    const hit = hitTest(pt.x, pt.y);
    if (hit) onSelectQuest?.(hit.id);
  }
  function onWheel(e: WheelEvent) {
    e.preventDefault();
    const rect = containerEl?.getBoundingClientRect();
    if (!rect) return;
    const mx = e.clientX - rect.left, my = e.clientY - rect.top;
    const oldZoom = zoom;
    zoom = Math.max(0.15, Math.min(4, zoom * (e.deltaY > 0 ? 0.88 : 1.12)));
    viewX = mx - (mx - viewX) * (zoom / oldZoom);
    viewY = my - (my - viewY) * (zoom / oldZoom);
  }

  $effect(() => { if (modPath) loadGraph(); });
</script>

<div class="h-full flex flex-col bg-[#0d1117]">
  <div class="flex items-center gap-3 px-4 py-2 border-b border-zinc-800/50 shrink-0">
    <span class="text-xs font-semibold text-zinc-300">{lang === "ru" ? "Граф квестов" : "Quest Graph"}</span>
    <span class="text-[10px] text-zinc-600">{nodes.length} · {edges.length} {lang === "ru" ? "связей" : "edges"}</span>
    <div class="flex items-center gap-2 ml-3">
      {#each [...new Set(nodes.map(n => n.category))].slice(0, 8) as cat}
        <span class="flex items-center gap-1 text-[9px] text-zinc-500"><span class="w-2 h-2 rounded-sm" style="background:{getCatColor(cat)}"></span>{cat}</span>
      {/each}
    </div>
    <div class="ml-auto flex items-center gap-1">
      <button onclick={autoLayout} class="p-1.5 bg-zinc-900/80 hover:bg-zinc-800 border border-zinc-800/50 rounded text-zinc-400 transition-colors" title="Auto Layout"><Layout size={13} /></button>
      <button onclick={() => zoom = Math.max(0.15, zoom * 0.7)} class="p-1.5 bg-zinc-900/80 hover:bg-zinc-800 border border-zinc-800/50 rounded text-zinc-400"><ZoomOut size={13} /></button>
      <span class="text-[10px] text-zinc-600 w-9 text-center">{Math.round(zoom*100)}%</span>
      <button onclick={() => zoom = Math.min(4, zoom * 1.3)} class="p-1.5 bg-zinc-900/80 hover:bg-zinc-800 border border-zinc-800/50 rounded text-zinc-400"><ZoomIn size={13} /></button>
      <button onclick={fitView} class="p-1.5 bg-zinc-900/80 hover:bg-zinc-800 border border-zinc-800/50 rounded text-zinc-400"><Maximize2 size={13} /></button>
      <button onclick={loadGraph} disabled={loading} class="p-1.5 bg-zinc-900/80 hover:bg-zinc-800 border border-zinc-800/50 rounded text-zinc-400"><RefreshCw size={13} class={loading?"animate-spin":""} /></button>
    </div>
  </div>

  <!-- svelte-ignore a11y_no_static_element_interactions -->
  <!-- svelte-ignore a11y_click_events_have_key_events -->
  <div bind:this={containerEl} class="flex-1 overflow-hidden relative select-none"
    style="cursor:{dragNode?'grabbing':isPanning?'grabbing':'default'}"
    onmousedown={onMouseDown} onmousemove={onMouseMove} onmouseup={onMouseUp}
    onmouseleave={() => { isPanning=false; dragNode=null; tooltip=null; }}
    onclick={onClick} ondblclick={onDblClick} onwheel={onWheel}
  >
    <div class="absolute inset-0" style="background-image:radial-gradient(circle,rgba(56,56,70,0.35) 1px,transparent 1px);background-size:{20*zoom}px {20*zoom}px;background-position:{viewX%(20*zoom)}px {viewY%(20*zoom)}px"></div>
    <svg class="absolute inset-0 w-full h-full" style="pointer-events:none">
      <g transform="translate({viewX},{viewY}) scale({zoom})">
        {#each edges as edge}
          {@const path = getEdgePath(edge.from, edge.to)}
          {@const active = hoveredNode === edge.from || hoveredNode === edge.to || selectedNode === edge.from || selectedNode === edge.to}
          {#if path}
            <path d={path} fill="none" stroke="rgba(0,0,0,0.3)" stroke-width="5" />
            <path d={path} fill="none" stroke={active ? "#60a5fa" : "#2d3748"} stroke-width={active ? 2.5 : 1.5} opacity={hoveredNode && !active ? 0.2 : 1} />
            {@const b = nodes.find(n => n.id === edge.to)}
            {#if b}<circle cx={b.x} cy={b.y + NODE_H/2} r="4" fill={active ? "#60a5fa" : "#2d3748"} opacity={hoveredNode && !active ? 0.2 : 1} />{/if}
          {/if}
        {/each}

        {#each nodes as node}
          {@const color = getCatColor(node.category)}
          {@const hov = hoveredNode === node.id}
          {@const sel = selectedNode === node.id}
          {@const conn = edges.some(e => (e.from === node.id || e.to === node.id) && (e.from === hoveredNode || e.to === hoveredNode))}
          {@const dim = hoveredNode !== null && !hov && !conn}
          <g opacity={dim ? 0.25 : 1}>
            <rect x={node.x+2} y={node.y+3} width={NODE_W} height={NODE_H} rx="8" fill="rgba(0,0,0,0.5)" />
            <rect x={node.x} y={node.y} width={NODE_W} height={NODE_H} rx="8"
              fill={sel ? "#172554" : hov ? "#1a1f2e" : "#111827"}
              stroke={sel ? "#3b82f6" : hov ? "#475569" : "#1f2937"}
              stroke-width={sel ? 2.5 : 1} />
            <rect x={node.x} y={node.y} width="4" height={NODE_H} rx="2" fill={color} opacity={hov||sel?1:0.7} />
            <circle cx={node.x + NODE_W} cy={node.y + NODE_H/2} r="5" fill="#111827" stroke={color} stroke-width="1.5" />
            {#if node.predecessor}<circle cx={node.x} cy={node.y + NODE_H/2} r="5" fill={color} stroke="#111827" stroke-width="1.5" />{/if}
            <text x={node.x+14} y={node.y+24} font-size="11.5" font-family="monospace" font-weight="600" fill={sel?"#93c5fd":"#e2e8f0"}>
              {node.id.length > 22 ? node.id.slice(0,22)+"…" : node.id}
            </text>
            <text x={node.x+14} y={node.y+40} font-size="9" fill="#64748b">{node.category}</text>
            {#if node.objectiveCount > 0}<rect x={node.x+14} y={node.y+48} width="18" height="12" rx="3" fill="rgba(59,130,246,0.15)" /><text x={node.x+23} y={node.y+57} font-size="8" fill="#60a5fa" text-anchor="middle">{node.objectiveCount}</text>{/if}
            {#if node.rewardCount > 0}<rect x={node.x+36} y={node.y+48} width="18" height="12" rx="3" fill="rgba(16,185,129,0.15)" /><text x={node.x+45} y={node.y+57} font-size="8" fill="#34d399" text-anchor="middle">{node.rewardCount}</text>{/if}
            {#if node.hasStages}<rect x={node.x+58} y={node.y+48} width="22" height="12" rx="3" fill="rgba(139,92,246,0.15)" /><text x={node.x+69} y={node.y+57} font-size="8" fill="#a78bfa" text-anchor="middle">{node.stageCount}s</text>{/if}
          </g>
        {/each}
      </g>
    </svg>

    {#if tooltip}
      <div class="absolute pointer-events-none bg-zinc-900/95 border border-zinc-700 rounded-lg px-3 py-2 shadow-xl text-xs z-50 max-w-64" style="left:{tooltip.x+16}px;top:{tooltip.y-70}px">
        <div class="font-mono text-zinc-200 font-semibold text-[11px]">{tooltip.node.id}</div>
        <div class="text-zinc-500 mt-0.5">{tooltip.node.category}</div>
        <div class="flex gap-3 mt-1 text-[10px]">
          <span class="text-blue-400">{tooltip.node.objectiveCount} obj</span>
          <span class="text-emerald-400">{tooltip.node.rewardCount} rwd</span>
          {#if tooltip.node.hasStages}<span class="text-purple-400">{tooltip.node.stageCount} stages</span>{/if}
        </div>
        {#if tooltip.node.predecessor}<div class="text-blue-400/60 mt-1 text-[10px]">← {tooltip.node.predecessor}</div>{/if}
      </div>
    {/if}

    {#if selectedNode}
      {@const sn = nodes.find(n => n.id === selectedNode)}
      {#if sn}
        <div class="absolute top-2 right-2 bottom-12 w-80 bg-[#0f1219]/95 border border-zinc-700/60 rounded-lg shadow-2xl z-40 flex flex-col overflow-hidden backdrop-blur-sm">
          <!-- Header -->
          <div class="px-4 py-3 border-b border-zinc-800/60">
            <div class="font-mono text-zinc-100 font-semibold text-sm truncate">{sn.id}</div>
            <div class="flex items-center gap-2 mt-1">
              <span class="text-[10px] px-1.5 py-0.5 rounded" style="background:{getCatColor(sn.category)}20;color:{getCatColor(sn.category)}">{sn.category}</span>
              {#if sn.predecessor}<span class="text-[10px] text-blue-400/70">← {sn.predecessor}</span>{/if}
            </div>
          </div>
          <!-- Quest details -->
          <div class="flex-1 overflow-y-auto px-4 py-3 space-y-3 text-xs">
            {#if selectedQuestData}
              <!-- Objectives -->
              {#if selectedQuestData.killObjectives?.length || selectedQuestData.actionObjectives?.length || selectedQuestData.gatherObjectives?.length}
                <div>
                  <div class="text-[10px] text-zinc-500 uppercase font-semibold mb-1.5">{lang === "ru" ? "Цели" : "Objectives"}</div>
                  {#each selectedQuestData.killObjectives || [] as obj}
                    <div class="flex items-center gap-2 py-1 text-zinc-300"><span class="text-red-400">⚔</span><span class="font-mono">{obj.validCodes?.join(", ")}</span><span class="text-zinc-600">×{obj.demand}</span></div>
                  {/each}
                  {#each selectedQuestData.gatherObjectives || [] as obj}
                    <div class="flex items-center gap-2 py-1 text-zinc-300"><span class="text-amber-400">📦</span><span class="font-mono">{obj.validCodes?.join(", ")}</span><span class="text-zinc-600">×{obj.demand}</span></div>
                  {/each}
                  {#each selectedQuestData.actionObjectives || [] as obj}
                    <div class="flex items-center gap-2 py-1 text-zinc-300"><span class="text-blue-400">⚡</span><span class="font-mono text-[10px]">{obj.id}</span><span class="text-zinc-500 text-[10px] truncate flex-1">{QUEST_OBJECTIVES[obj.id]?.[lang] || QUEST_OBJECTIVES[obj.id]?.["en"] || ""}</span></div>
                  {/each}
                </div>
              {/if}
              <!-- Stages -->
              {#if selectedQuestData.stages?.length}
                <div>
                  <div class="text-[10px] text-zinc-500 uppercase font-semibold mb-1.5">{lang === "ru" ? `Стадии (${selectedQuestData.stages.length})` : `Stages (${selectedQuestData.stages.length})`}</div>
                  {#each selectedQuestData.stages as stage, idx}
                    <div class="border-l-2 border-purple-500/40 pl-2 py-1 mb-1">
                      <div class="text-[10px] text-purple-400">{lang === "ru" ? `Стадия ${idx + 1}` : `Stage ${idx + 1}`}</div>
                      {#each stage.killObjectives || [] as obj}<div class="text-zinc-400 text-[10px]">⚔ {obj.validCodes?.join(",")} ×{obj.demand}</div>{/each}
                      {#each stage.actionObjectives || [] as obj}<div class="text-zinc-400 text-[10px]">⚡ {obj.id} <span class="text-zinc-600">{QUEST_OBJECTIVES[obj.id]?.[lang] || QUEST_OBJECTIVES[obj.id]?.["en"] || ""}</span></div>{/each}
                      {#each stage.gatherObjectives || [] as obj}<div class="text-zinc-400 text-[10px]">📦 {obj.validCodes?.join(",")} ×{obj.demand}</div>{/each}
                    </div>
                  {/each}
                </div>
              {/if}
              <!-- Rewards -->
              {#if selectedQuestData.itemRewards?.length || selectedQuestData.actionRewards?.length || selectedQuestData.randomItemRewards}
                <div>
                  <div class="text-[10px] text-zinc-500 uppercase font-semibold mb-1.5">{lang === "ru" ? "Награды" : "Rewards"}</div>
                  {#each selectedQuestData.itemRewards || [] as rwd}
                    <div class="flex items-center gap-2 py-0.5 text-zinc-300"><span class="text-emerald-400">🎁</span><span class="font-mono">{rwd.itemCode}</span><span class="text-zinc-600">×{rwd.amount}</span></div>
                  {/each}
                  {#each selectedQuestData.actionRewards || [] as rwd}
                    <div class="flex items-center gap-2 py-0.5 text-zinc-300"><span class="text-amber-400">⚙</span><span class="font-mono text-[10px]">{rwd.id}</span><span class="text-zinc-500 text-[10px] truncate flex-1">{QUEST_ACTIONS[rwd.id]?.[lang] || QUEST_ACTIONS[rwd.id]?.["en"] || ""}</span><span class="text-zinc-600 text-[10px] truncate">{rwd.args?.join(" ")}</span></div>
                  {/each}
                  {#if selectedQuestData.randomItemRewards?.items}
                    <div class="text-zinc-500 text-[10px] mt-1">🎲 {selectedQuestData.randomItemRewards.items.length} {lang === "ru" ? "случайных" : "random"} ({lang === "ru" ? "выбрать" : "pick"} {selectedQuestData.randomItemRewards.selectAmount})</div>
                  {/if}
                </div>
              {/if}
              <!-- Actions -->
              {#if selectedQuestData.onAcceptedActions?.length}
                <div>
                  <div class="text-[10px] text-zinc-500 uppercase font-semibold mb-1.5">{lang === "ru" ? "При принятии" : "On Accepted"}</div>
                  {#each selectedQuestData.onAcceptedActions as act}
                    <div class="text-zinc-400 text-[10px] font-mono">▶ {act.id} <span class="text-zinc-600 not-italic">{QUEST_ACTIONS[act.id]?.[lang] || QUEST_ACTIONS[act.id]?.["en"] || ""}</span> {act.args?.join(" ") || ""}</div>
                  {/each}
                </div>
              {/if}
              <!-- Meta -->
              <div class="border-t border-zinc-800/50 pt-2 space-y-1">
                {#if selectedQuestData.cooldown}<div class="text-[10px] text-zinc-500">{lang === "ru" ? "Кулдаун" : "Cooldown"}: {selectedQuestData.cooldown}s</div>{/if}
                {#if selectedQuestData.perPlayer !== undefined}<div class="text-[10px] text-zinc-500">{lang === "ru" ? "На игрока" : "Per player"}: {selectedQuestData.perPlayer}</div>{/if}
              </div>
            {:else}
              <div class="text-zinc-600 italic">{lang === "ru" ? "Нет данных" : "No data"}</div>
            {/if}
          </div>
          <!-- Footer -->
          <div class="px-4 py-2 border-t border-zinc-800/60">
            <button onclick={() => onSelectQuest?.(sn.id)} class="w-full text-center bg-blue-500/10 hover:bg-blue-500/20 border border-blue-500/30 text-blue-400 px-3 py-1.5 rounded text-xs font-medium transition-colors">
              {lang === "ru" ? "Редактировать" : "Edit Quest"}
            </button>
          </div>
        </div>
      {/if}
    {/if}
  </div>

  <div class="flex items-center gap-4 px-4 py-1.5 border-t border-zinc-800/50 text-[10px] text-zinc-600">
    <span>LMB: {lang === "ru" ? "перетащить / панорама" : "drag / pan"}</span>
    <span>{lang === "ru" ? "Колёсико: масштаб" : "Scroll: zoom"}</span>
    <span>{lang === "ru" ? "Двойной клик: открыть" : "Dbl-click: open"}</span>
  </div>
</div>
