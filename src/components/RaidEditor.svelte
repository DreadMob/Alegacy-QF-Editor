<script lang="ts">
  import { invoke } from "@tauri-apps/api/core";
  import { Shield, Plus, Trash2, Copy, Save, ChevronDown, ChevronUp, GripVertical, ArrowLeft, AlertTriangle } from "@lucide/svelte";
  import type { Lang } from "../lib/i18n";
  import ItemPicker from "./ItemPicker.svelte";
  import AutocompleteInput from "./AutocompleteInput.svelte";
  import { api } from "../lib/fileService";

  interface Props { modPath: string; lang: Lang; }
  let { modPath, lang }: Props = $props();

  interface RaidEntry { path: string; raid_id: string; title: string; data: any; }
  interface RaidAnalytics { raid_count: number; total_stages: number; stage_types: Record<string, number>; puzzle_mechanics_used: Record<string, number>; min_players_range: [number, number]; max_players_range: [number, number]; cooldown_range: [number, number]; raids_with_loot: number; raids_with_boss: number; }
  interface ValidationResult { raid_id: string; errors: string[]; warnings: string[]; }

  let raids = $state<RaidEntry[]>([]);
  let analytics = $state<RaidAnalytics | null>(null);
  let selectedRaid = $state<RaidEntry | null>(null);
  let editingStageIdx = $state<number | null>(null);
  let validation = $state<ValidationResult | null>(null);
  let loading = $state(false);
  let error = $state("");
  let saveStatus = $state("");
  let puzzleMechanics = $state<string[]>([]);
  let stageTypes = $state<string[]>([]);
  let bossEntityCodes = $state<string[]>([]);

  async function loadData() {
    if (!modPath) { raids = []; analytics = null; return; }
    loading = true; error = "";
    try {
      raids = await invoke("load_raids", { modPath });
      analytics = await invoke("load_raid_analytics", { modPath });
      puzzleMechanics = await invoke("get_puzzle_mechanics");
      stageTypes = await invoke("get_stage_types");
      const bosses = await api.loadBosses(modPath).catch(() => []);
      bossEntityCodes = [...new Set(bosses.map((b: any) => b.data?.entityCode).filter((c: any): c is string => typeof c === "string" && c.length > 0))].sort();
    } catch (e: any) { error = e?.message || String(e); }
    loading = false;
  }

  async function createNewRaid() {
    if (!modPath) { error = lang === "ru" ? "Выберите рейд-пак" : "Select a raid pack"; return; }
    const domain = modPath.split(/[\\/]/).pop() || "myraid";
    const raidId = `${domain}:raid_${Date.now().toString(36)}`;
    const title = lang === "ru" ? "Новый рейд" : "New Raid";
    try {
      const template: any = await invoke("generate_raid_template", { raidId, title });
      const path: string = await invoke("create_raid_file", { modPath, raidId, data: template });
      await loadData();
      const found = raids.find(r => r.path === path);
      if (found) selectedRaid = found;
    } catch (e: any) { error = e?.message || String(e); }
  }

  async function duplicateRaid(raid: RaidEntry) {
    const newId = raid.data.raidId + "_copy";
    const newData = JSON.parse(JSON.stringify(raid.data));
    newData.raidId = newId;
    newData.title = (newData.title || "") + " (Copy)";
    try {
      await invoke("create_raid_file", { modPath, raidId: newId, data: newData });
      await loadData();
    } catch (e: any) { error = e?.message || String(e); }
  }

  async function deleteRaid(raid: RaidEntry) {
    if (!confirm(lang === "ru" ? `Удалить рейд "${raid.title}"?` : `Delete raid "${raid.title}"?`)) return;
    try {
      await invoke("delete_json_file", { filePath: raid.path });
      if (selectedRaid?.raid_id === raid.raid_id) selectedRaid = null;
      await loadData();
    } catch (e: any) { error = e?.message || String(e); }
  }

  async function saveRaid() {
    if (!selectedRaid) return;
    try {
      await invoke("save_json_file", { filePath: selectedRaid.path, data: selectedRaid.data, createBackup: true });
      saveStatus = lang === "ru" ? "Сохранено ✓" : "Saved ✓";
      setTimeout(() => saveStatus = "", 2000);
      validation = await invoke("validate_raid", { data: selectedRaid.data });
      await loadData();
      // Re-select
      const found = raids.find(r => r.path === selectedRaid!.path);
      if (found) selectedRaid = found;
    } catch (e: any) { error = e?.message || String(e); }
  }

  async function validateCurrent() {
    if (!selectedRaid) return;
    validation = await invoke("validate_raid", { data: selectedRaid.data });
  }

  function addStage(type: string = "puzzle") {
    if (!selectedRaid) return;
    if (!selectedRaid.data.stages) selectedRaid.data.stages = [];
    const idx = selectedRaid.data.stages.length + 1;
    const stage: any = { stageId: `stage_${idx}`, type, title: "" };
    if (type === "puzzle") stage.puzzleMechanic = "simultaneous_levers";
    if (type === "combat") stage.bossKey = "";
    if (type === "transition") stage.targetAnchor = "";
    if (type === "hybrid") { stage.bossKey = ""; stage.puzzleMechanic = ""; }
    selectedRaid.data.stages.push(stage);
    selectedRaid.data = { ...selectedRaid.data };
    editingStageIdx = selectedRaid.data.stages.length - 1;
  }

  function removeStage(idx: number) {
    if (!selectedRaid?.data.stages) return;
    selectedRaid.data.stages.splice(idx, 1);
    selectedRaid.data = { ...selectedRaid.data };
    if (editingStageIdx === idx) editingStageIdx = null;
    else if (editingStageIdx !== null && editingStageIdx > idx) editingStageIdx--;
  }

  function moveStage(idx: number, dir: -1 | 1) {
    if (!selectedRaid?.data.stages) return;
    const newIdx = idx + dir;
    if (newIdx < 0 || newIdx >= selectedRaid.data.stages.length) return;
    const stages = selectedRaid.data.stages;
    [stages[idx], stages[newIdx]] = [stages[newIdx], stages[idx]];
    selectedRaid.data = { ...selectedRaid.data };
    if (editingStageIdx === idx) editingStageIdx = newIdx;
    else if (editingStageIdx === newIdx) editingStageIdx = idx;
  }

  $effect(() => { loadData(); });
</script>

<div class="h-full flex overflow-hidden">
  <!-- Raid List Panel -->
  <div class="w-72 border-r border-zinc-800 flex flex-col bg-zinc-950/50 shrink-0">
    <div class="p-3 border-b border-zinc-800 flex items-center justify-between">
      <span class="text-xs font-semibold text-zinc-400 uppercase tracking-wider">{lang === "ru" ? "Рейды" : "Raids"} ({raids.length})</span>
      <button onclick={createNewRaid} class="p-1.5 rounded-md bg-purple-500/10 text-purple-400 hover:bg-purple-500/20 transition-colors" title={lang === "ru" ? "Создать рейд" : "Create Raid"}>
        <Plus size={14} />
      </button>
    </div>
    <div class="flex-1 overflow-y-auto p-2 space-y-1">
      {#each raids as raid}
        <div class="group relative">
          <button
            onclick={() => { selectedRaid = raid; editingStageIdx = null; validation = null; }}
            class="w-full text-left px-3 py-2.5 rounded-lg transition-colors {selectedRaid?.raid_id === raid.raid_id ? 'bg-purple-500/10 border border-purple-500/30 text-purple-300' : 'text-zinc-400 hover:bg-zinc-800/50 hover:text-zinc-200 border border-transparent'}"
          >
            <div class="text-sm font-medium truncate">{raid.title || raid.raid_id}</div>
            <div class="text-[10px] text-zinc-600 font-mono mt-0.5 truncate">{raid.raid_id}</div>
            <div class="flex gap-2 mt-1 text-[10px] text-zinc-500">
              <span>{raid.data.stages?.length || 0} {lang === "ru" ? "эт." : "stg."}</span>
              <span>{raid.data.minPlayers || 0}-{raid.data.maxPlayers || 0} {lang === "ru" ? "игр." : "pl."}</span>
              <span>{raid.data.cooldownYears || 0}{lang === "ru" ? "л" : "y"}</span>
            </div>
          </button>
          <!-- Context actions on hover -->
          <div class="absolute top-1 right-1 hidden group-hover:flex gap-0.5">
            <button onclick={() => duplicateRaid(raid)} class="p-1 rounded bg-zinc-800 text-zinc-500 hover:text-zinc-200" title="Duplicate">
              <Copy size={11} />
            </button>
            <button onclick={() => deleteRaid(raid)} class="p-1 rounded bg-zinc-800 text-zinc-500 hover:text-red-400" title="Delete">
              <Trash2 size={11} />
            </button>
          </div>
        </div>
      {/each}
      {#if raids.length === 0 && !loading}
        <div class="text-center py-8 text-zinc-600 text-xs">
          {#if !modPath}
            {lang === "ru" ? "Выберите рейд-пак в сайдбаре" : "Select a raid pack in sidebar"}
          {:else}
            {lang === "ru" ? "Нет рейдов. Нажмите + чтобы создать." : "No raids. Click + to create."}
          {/if}
        </div>
      {/if}
    </div>
  </div>

  <!-- Main Content -->
  <div class="flex-1 overflow-y-auto p-6">
    {#if error}
      <div class="mb-4 px-4 py-2 bg-red-500/10 border border-red-500/30 rounded-lg text-red-400 text-sm">{error}
        <button onclick={() => error = ""} class="ml-2 text-red-500 hover:text-red-300">✕</button>
      </div>
    {/if}

    {#if !selectedRaid}
      <!-- Analytics Overview when no raid selected -->
      {#if analytics && analytics.raid_count > 0}
        <div class="max-w-4xl">
          <h2 class="text-lg font-semibold text-zinc-100 mb-4 flex items-center gap-2">
            <Shield size={20} class="text-purple-400" />
            {lang === "ru" ? "Обзор" : "Overview"}
          </h2>
          <div class="grid grid-cols-2 md:grid-cols-4 gap-3 mb-6">
            <div class="bg-zinc-900 border border-zinc-800 rounded-lg p-4">
              <div class="text-2xl font-bold text-purple-400">{analytics.raid_count}</div>
              <div class="text-xs text-zinc-500 mt-1">{lang === "ru" ? "Рейдов" : "Raids"}</div>
            </div>
            <div class="bg-zinc-900 border border-zinc-800 rounded-lg p-4">
              <div class="text-2xl font-bold text-blue-400">{analytics.total_stages}</div>
              <div class="text-xs text-zinc-500 mt-1">{lang === "ru" ? "Этапов" : "Stages"}</div>
            </div>
            <div class="bg-zinc-900 border border-zinc-800 rounded-lg p-4">
              <div class="text-2xl font-bold text-emerald-400">{Object.keys(analytics.puzzle_mechanics_used).length}</div>
              <div class="text-xs text-zinc-500 mt-1">{lang === "ru" ? "Механик" : "Mechanics"}</div>
            </div>
            <div class="bg-zinc-900 border border-zinc-800 rounded-lg p-4">
              <div class="text-2xl font-bold text-amber-400">{analytics.raids_with_boss}</div>
              <div class="text-xs text-zinc-500 mt-1">{lang === "ru" ? "С боссами" : "With Bosses"}</div>
            </div>
          </div>
          {#if Object.keys(analytics.stage_types).length > 0}
            <div class="bg-zinc-900 border border-zinc-800 rounded-lg p-4 mb-4">
              <h3 class="text-sm font-medium text-zinc-300 mb-3">{lang === "ru" ? "Типы этапов" : "Stage Types"}</h3>
              <div class="flex gap-3 flex-wrap">
                {#each Object.entries(analytics.stage_types) as [type, count]}
                  <div class="flex items-center gap-2 bg-zinc-800 rounded-md px-3 py-1.5">
                    <span class="text-xs font-medium text-zinc-300">{type}</span>
                    <span class="text-xs text-purple-400 font-bold">{count}</span>
                  </div>
                {/each}
              </div>
            </div>
          {/if}
          {#if Object.keys(analytics.puzzle_mechanics_used).length > 0}
            <div class="bg-zinc-900 border border-zinc-800 rounded-lg p-4">
              <h3 class="text-sm font-medium text-zinc-300 mb-3">{lang === "ru" ? "Механики" : "Mechanics"}</h3>
              <div class="flex gap-2 flex-wrap">
                {#each Object.entries(analytics.puzzle_mechanics_used).sort((a, b) => b[1] - a[1]) as [m, c]}
                  <span class="text-[11px] bg-zinc-800 text-zinc-400 px-2 py-1 rounded font-mono">{m} <span class="text-emerald-400">×{c}</span></span>
                {/each}
              </div>
            </div>
          {/if}
        </div>
      {:else if !loading && modPath}
        <div class="text-center py-16 text-zinc-600">
          <Shield size={48} class="mx-auto mb-4 text-zinc-700" />
          <p class="text-sm">{lang === "ru" ? "Нет рейдов в этом паке. Создайте первый!" : "No raids in this pack. Create your first!"}</p>
        </div>
      {:else if !modPath}
        <div class="text-center py-16 text-zinc-600">
          <Shield size={48} class="mx-auto mb-4 text-zinc-700" />
          <p class="text-sm">{lang === "ru" ? "Выберите рейд-пак в сайдбаре слева." : "Select a raid pack in the sidebar."}</p>
        </div>
      {/if}

    {:else}
      <!-- ═══ RAID DETAIL EDITOR ═══ -->
      <div class="max-w-5xl">
        <!-- Header -->
        <div class="flex items-center justify-between mb-5">
          <div class="flex items-center gap-3">
            <button onclick={() => { selectedRaid = null; editingStageIdx = null; }} class="p-1.5 rounded-md text-zinc-500 hover:text-zinc-200 hover:bg-zinc-800 transition-colors">
              <ArrowLeft size={16} />
            </button>
            <div>
              <h2 class="text-lg font-semibold text-zinc-100">{selectedRaid.data.title || selectedRaid.raid_id}</h2>
              <span class="text-[11px] text-zinc-600 font-mono">{selectedRaid.data.raidId}</span>
            </div>
          </div>
          <div class="flex items-center gap-2">
            {#if saveStatus}
              <span class="text-xs text-emerald-400 animate-pulse">{saveStatus}</span>
            {/if}
            <button onclick={validateCurrent} class="px-2.5 py-1.5 bg-zinc-800 text-zinc-400 hover:text-zinc-200 border border-zinc-700 rounded-md text-xs transition-colors">
              {lang === "ru" ? "Проверить" : "Validate"}
            </button>
            <button onclick={saveRaid} class="px-3 py-1.5 bg-purple-500/20 text-purple-400 hover:bg-purple-500/30 border border-purple-500/30 rounded-md text-xs font-medium transition-colors">
              <span class="flex items-center gap-1.5"><Save size={12} /> {lang === "ru" ? "Сохранить" : "Save"}</span>
            </button>
          </div>
        </div>

        <!-- Validation warnings -->
        {#if validation && (validation.errors.length > 0 || validation.warnings.length > 0)}
          <div class="mb-4 bg-zinc-900 border {validation.errors.length > 0 ? 'border-red-500/30' : 'border-amber-500/30'} rounded-lg p-3">
            {#each validation.errors as err}
              <div class="text-sm text-red-400 flex items-start gap-2"><span>✗</span><span>{err}</span></div>
            {/each}
            {#each validation.warnings as warn}
              <div class="text-sm text-amber-400/80 flex items-start gap-2"><AlertTriangle size={12} class="mt-0.5 shrink-0" /><span>{warn}</span></div>
            {/each}
          </div>
        {/if}

        <!-- Basic Info Section -->
        <section class="bg-zinc-900 border border-zinc-800 rounded-lg p-4 mb-4">
          <h3 class="text-sm font-medium text-zinc-300 mb-3">{lang === "ru" ? "Основное" : "Basic Info"}</h3>
          <div class="grid grid-cols-2 lg:grid-cols-3 gap-3">
            <div>
              <label class="text-[11px] text-zinc-500 block mb-1">Raid ID</label>
              <input type="text" bind:value={selectedRaid.data.raidId} class="w-full bg-zinc-800 border border-zinc-700 rounded-md px-3 py-1.5 text-sm text-zinc-200 font-mono focus:border-purple-500/50 focus:outline-none" />
            </div>
            <div>
              <label class="text-[11px] text-zinc-500 block mb-1">{lang === "ru" ? "Название" : "Title"}</label>
              <input type="text" bind:value={selectedRaid.data.title} class="w-full bg-zinc-800 border border-zinc-700 rounded-md px-3 py-1.5 text-sm text-zinc-200 focus:border-purple-500/50 focus:outline-none" />
            </div>
            <div>
              <label class="text-[11px] text-zinc-500 block mb-1">Start Anchor</label>
              <input type="text" bind:value={selectedRaid.data.startAnchor} placeholder="anchor_name" class="w-full bg-zinc-800 border border-zinc-700 rounded-md px-3 py-1.5 text-sm text-zinc-200 focus:border-purple-500/50 focus:outline-none" />
            </div>
            <div>
              <label class="text-[11px] text-zinc-500 block mb-1">Min Players</label>
              <input type="number" bind:value={selectedRaid.data.minPlayers} min="1" max="20" class="w-full bg-zinc-800 border border-zinc-700 rounded-md px-3 py-1.5 text-sm text-zinc-200 focus:border-purple-500/50 focus:outline-none" />
            </div>
            <div>
              <label class="text-[11px] text-zinc-500 block mb-1">Max Players</label>
              <input type="number" bind:value={selectedRaid.data.maxPlayers} min="1" max="20" class="w-full bg-zinc-800 border border-zinc-700 rounded-md px-3 py-1.5 text-sm text-zinc-200 focus:border-purple-500/50 focus:outline-none" />
            </div>
            <div>
              <label class="text-[11px] text-zinc-500 block mb-1">{lang === "ru" ? "Кулдаун (лет)" : "Cooldown (years)"}</label>
              <input type="number" bind:value={selectedRaid.data.cooldownYears} min="0" step="0.5" class="w-full bg-zinc-800 border border-zinc-700 rounded-md px-3 py-1.5 text-sm text-zinc-200 focus:border-purple-500/50 focus:outline-none" />
            </div>
          </div>
        </section>

        <!-- Stages Section -->
        <section class="bg-zinc-900 border border-zinc-800 rounded-lg p-4 mb-4">
          <div class="flex items-center justify-between mb-3">
            <h3 class="text-sm font-medium text-zinc-300">{lang === "ru" ? "Этапы" : "Stages"} ({selectedRaid.data.stages?.length || 0})</h3>
            <div class="flex gap-1">
              {#each stageTypes as st}
                <button onclick={() => addStage(st)} class="px-2 py-1 rounded text-[10px] font-medium bg-zinc-800 hover:bg-zinc-700 transition-colors {st === 'combat' ? 'text-red-400' : st === 'puzzle' ? 'text-emerald-400' : st === 'hybrid' ? 'text-amber-400' : 'text-blue-400'}" title={`Add ${st} stage`}>
                  +{st}
                </button>
              {/each}
            </div>
          </div>

          <div class="space-y-1">
            {#each (selectedRaid.data.stages || []) as stage, i}
              <div class="rounded-lg border transition-colors {editingStageIdx === i ? 'border-purple-500/40 bg-zinc-800/80' : 'border-zinc-700/50 bg-zinc-800/30 hover:border-zinc-600/50'}">
                <!-- Stage row -->
                <div class="flex items-center gap-2 px-3 py-2 cursor-pointer" onclick={() => editingStageIdx = editingStageIdx === i ? null : i}>
                  <span class="text-[10px] font-mono text-zinc-600 w-4 text-center">{i + 1}</span>
                  <span class="text-[10px] px-1.5 py-0.5 rounded font-bold uppercase {stage.type === 'combat' ? 'bg-red-500/15 text-red-400' : stage.type === 'puzzle' ? 'bg-emerald-500/15 text-emerald-400' : stage.type === 'hybrid' ? 'bg-amber-500/15 text-amber-400' : 'bg-blue-500/15 text-blue-400'}">{stage.type}</span>
                  <span class="text-sm text-zinc-300 flex-1 truncate">{stage.title || stage.stageId}</span>
                  {#if stage.puzzleMechanic}
                    <span class="text-[10px] text-emerald-400/60 font-mono">{stage.puzzleMechanic}</span>
                  {/if}
                  {#if stage.bossKey}
                    <span class="text-[10px] text-red-400/60 font-mono">{stage.bossKey}</span>
                  {/if}
                  <div class="flex gap-0.5 ml-1" onclick={(e) => e.stopPropagation()}>
                    <button onclick={() => moveStage(i, -1)} disabled={i === 0} class="p-0.5 text-zinc-600 hover:text-zinc-300 disabled:opacity-20"><ChevronUp size={12} /></button>
                    <button onclick={() => moveStage(i, 1)} disabled={i === (selectedRaid?.data.stages?.length || 0) - 1} class="p-0.5 text-zinc-600 hover:text-zinc-300 disabled:opacity-20"><ChevronDown size={12} /></button>
                    <button onclick={() => removeStage(i)} class="p-0.5 text-zinc-600 hover:text-red-400"><Trash2 size={12} /></button>
                  </div>
                </div>

                <!-- Expanded stage editor -->
                {#if editingStageIdx === i}
                  <div class="px-4 pb-3 pt-1 border-t border-zinc-700/30 space-y-3">
                    <div class="grid grid-cols-2 lg:grid-cols-3 gap-3">
                      <div>
                        <label class="text-[10px] text-zinc-500 block mb-1">Stage ID</label>
                        <input type="text" bind:value={stage.stageId} class="w-full bg-zinc-900 border border-zinc-700 rounded px-2.5 py-1 text-xs text-zinc-200 font-mono focus:border-purple-500/50 focus:outline-none" />
                      </div>
                      <div>
                        <label class="text-[10px] text-zinc-500 block mb-1">{lang === "ru" ? "Название" : "Title"}</label>
                        <input type="text" bind:value={stage.title} class="w-full bg-zinc-900 border border-zinc-700 rounded px-2.5 py-1 text-xs text-zinc-200 focus:border-purple-500/50 focus:outline-none" />
                      </div>
                      <div>
                        <label class="text-[10px] text-zinc-500 block mb-1">{lang === "ru" ? "Тип" : "Type"}</label>
                        <select bind:value={stage.type} class="w-full bg-zinc-900 border border-zinc-700 rounded px-2.5 py-1 text-xs text-zinc-200 focus:border-purple-500/50 focus:outline-none">
                          {#each stageTypes as st}
                            <option value={st}>{st}</option>
                          {/each}
                        </select>
                      </div>
                    </div>

                    <!-- Type-specific fields -->
                    {#if stage.type === "combat" || stage.type === "hybrid"}
                      <div>
                        <label class="text-[10px] text-zinc-500 block mb-1">Boss Key <span class="text-zinc-600">(entity code)</span></label>
                        <AutocompleteInput value={stage.bossKey || ""} suggestions={bossEntityCodes} placeholder="alegacyvsquest:boss_name" className="w-full bg-zinc-900 border border-zinc-700 rounded px-2.5 py-1 text-xs text-zinc-200 font-mono focus:border-purple-500/50 focus:outline-none" onchange={(v) => { stage.bossKey = v; selectedRaid.data = {...selectedRaid.data}; }} />
                      </div>
                    {/if}

                    {#if stage.type === "puzzle" || stage.type === "hybrid"}
                      <div>
                        <label class="text-[10px] text-zinc-500 block mb-1">{lang === "ru" ? "Механика" : "Puzzle Mechanic"}</label>
                        <select bind:value={stage.puzzleMechanic} class="w-full bg-zinc-900 border border-zinc-700 rounded px-2.5 py-1 text-xs text-zinc-200 focus:border-purple-500/50 focus:outline-none">
                          <option value="">{lang === "ru" ? "— выбрать —" : "— select —"}</option>
                          {#each puzzleMechanics as m}
                            <option value={m}>{m}</option>
                          {/each}
                        </select>
                      </div>
                    {/if}

                    {#if stage.type === "transition"}
                      <div>
                        <label class="text-[10px] text-zinc-500 block mb-1">Target Anchor</label>
                        <input type="text" bind:value={stage.targetAnchor} placeholder="floor2_entrance" class="w-full bg-zinc-900 border border-zinc-700 rounded px-2.5 py-1 text-xs text-zinc-200 font-mono focus:border-purple-500/50 focus:outline-none" />
                      </div>
                    {/if}

                    <!-- Messages -->
                    <details class="group">
                      <summary class="text-[10px] text-zinc-500 cursor-pointer hover:text-zinc-300 select-none">{lang === "ru" ? "▸ Сообщения (атмосфера)" : "▸ Messages (atmosphere)"}</summary>
                      <div class="mt-2 grid grid-cols-1 gap-2">
                        <div>
                          <label class="text-[10px] text-zinc-600 block mb-0.5">onStart</label>
                          <input type="text" value={stage.messages?.onStart || ""} oninput={(e) => { if (!stage.messages) stage.messages = {}; stage.messages.onStart = e.currentTarget.value; }} placeholder={lang === "ru" ? "Тьма сгущается..." : "Darkness gathers..."} class="w-full bg-zinc-900 border border-zinc-700 rounded px-2.5 py-1 text-xs text-zinc-300 focus:border-purple-500/50 focus:outline-none" />
                        </div>
                        <div>
                          <label class="text-[10px] text-zinc-600 block mb-0.5">onFail</label>
                          <input type="text" value={stage.messages?.onFail || ""} oninput={(e) => { if (!stage.messages) stage.messages = {}; stage.messages.onFail = e.currentTarget.value; }} placeholder={lang === "ru" ? "Вы не справились..." : "You have failed..."} class="w-full bg-zinc-900 border border-zinc-700 rounded px-2.5 py-1 text-xs text-zinc-300 focus:border-purple-500/50 focus:outline-none" />
                        </div>
                      </div>
                    </details>

                    <!-- TransitionOnDeath -->
                    {#if stage.type === "combat" || stage.type === "hybrid"}
                      <details class="group">
                        <summary class="text-[10px] text-zinc-500 cursor-pointer hover:text-zinc-300 select-none">{lang === "ru" ? "▸ Переход при смерти босса (мульти-фаза)" : "▸ Transition on Death (multi-phase)"}</summary>
                        <div class="mt-2">
                          <label class="text-[10px] text-zinc-600 block mb-0.5">{lang === "ru" ? "Следующий этап (stageId)" : "Next Stage (stageId)"}</label>
                          <input type="text" value={stage.transitionOnDeath?.nextStage || ""} oninput={(e) => { if (!stage.transitionOnDeath) stage.transitionOnDeath = {}; stage.transitionOnDeath.nextStage = e.currentTarget.value; }} placeholder="stage_2b" class="w-full bg-zinc-900 border border-zinc-700 rounded px-2.5 py-1 text-xs text-zinc-200 font-mono focus:border-purple-500/50 focus:outline-none" />
                        </div>
                      </details>
                    {/if}

                    <!-- Relic Assignment -->
                    <details class="group">
                      <summary class="text-[10px] text-zinc-500 cursor-pointer hover:text-zinc-300 select-none">{lang === "ru" ? "▸ Реликвия этапа" : "▸ Stage Relic"}</summary>
                      <div class="mt-2 grid grid-cols-3 gap-2">
                        <div>
                          <label class="text-[10px] text-zinc-600 block mb-0.5">Relic ID</label>
                          <input type="text" value={stage.relicAssignment?.relicId || ""} oninput={(e) => { if (!stage.relicAssignment) stage.relicAssignment = {}; stage.relicAssignment.relicId = e.currentTarget.value; }} placeholder="alegacyvsraid:eye_of_the_overseer" class="w-full bg-zinc-900 border border-zinc-700 rounded px-2.5 py-1 text-xs text-zinc-200 font-mono focus:border-purple-500/50 focus:outline-none" />
                        </div>
                        <div>
                          <label class="text-[10px] text-zinc-600 block mb-0.5">Mode</label>
                          <select value={stage.relicAssignment?.assignMode || "single"} onchange={(e) => { if (!stage.relicAssignment) stage.relicAssignment = {}; stage.relicAssignment.assignMode = e.currentTarget.value; }} class="w-full bg-zinc-900 border border-zinc-700 rounded px-2.5 py-1 text-xs text-zinc-200 focus:border-purple-500/50 focus:outline-none">
                            <option value="single">single</option>
                            <option value="all">all</option>
                            <option value="random">random</option>
                          </select>
                        </div>
                        <div>
                          <label class="text-[10px] text-zinc-600 block mb-0.5">Count</label>
                          <input type="number" value={stage.relicAssignment?.count || 1} oninput={(e) => { if (!stage.relicAssignment) stage.relicAssignment = {}; stage.relicAssignment.count = parseInt(e.currentTarget.value) || 1; }} min="1" class="w-full bg-zinc-900 border border-zinc-700 rounded px-2.5 py-1 text-xs text-zinc-200 focus:border-purple-500/50 focus:outline-none" />
                        </div>
                      </div>
                    </details>
                  </div>
                {/if}
              </div>
            {/each}
          </div>
        </section>

        <!-- Loot Section -->
        <section class="bg-zinc-900 border border-zinc-800 rounded-lg p-4 mb-4">
          <h3 class="text-sm font-medium text-zinc-300 mb-3">{lang === "ru" ? "Лут" : "Loot"}</h3>
          <div class="space-y-3">
            <!-- Guaranteed -->
            <div>
              <div class="flex items-center justify-between mb-2">
                <label class="text-[10px] text-zinc-500 uppercase tracking-wider">{lang === "ru" ? "Гарантированный" : "Guaranteed"}</label>
                <button onclick={() => { if (!selectedRaid.data.loot) selectedRaid.data.loot = { guaranteed: [], randomPool: [] }; if (!selectedRaid.data.loot.guaranteed) selectedRaid.data.loot.guaranteed = []; selectedRaid.data.loot.guaranteed.push({ itemCode: "", quantity: 1 }); selectedRaid.data = {...selectedRaid.data}; }} class="text-[10px] text-purple-400 hover:text-purple-300">+ {lang === "ru" ? "добавить" : "add"}</button>
              </div>
              {#each (selectedRaid.data.loot?.guaranteed || []) as item, i}
                <div class="flex gap-2 items-center mb-1">
                  <ItemPicker value={item.itemCode} {modPath} {lang} onchange={(v) => { item.itemCode = v; selectedRaid.data = {...selectedRaid.data}; }} className="flex-1 bg-zinc-800 border border-zinc-700 rounded px-2 py-1 text-xs text-zinc-200 font-mono focus:border-purple-500/50 focus:outline-none" />
                  <input type="number" bind:value={item.quantity} min="1" class="w-16 bg-zinc-800 border border-zinc-700 rounded px-2 py-1 text-xs text-zinc-200 focus:border-purple-500/50 focus:outline-none" />
                  <button onclick={() => { selectedRaid.data.loot.guaranteed.splice(i, 1); selectedRaid.data = {...selectedRaid.data}; }} class="text-zinc-600 hover:text-red-400"><Trash2 size={12} /></button>
                </div>
              {/each}
            </div>
            <!-- Random Pool -->
            <div>
              <div class="flex items-center justify-between mb-2">
                <label class="text-[10px] text-zinc-500 uppercase tracking-wider">{lang === "ru" ? "Случайный пул" : "Random Pool"}</label>
                <button onclick={() => { if (!selectedRaid.data.loot) selectedRaid.data.loot = { guaranteed: [], randomPool: [] }; if (!selectedRaid.data.loot.randomPool) selectedRaid.data.loot.randomPool = []; selectedRaid.data.loot.randomPool.push({ itemCode: "", weight: 1, quantity: 1 }); selectedRaid.data = {...selectedRaid.data}; }} class="text-[10px] text-purple-400 hover:text-purple-300">+ {lang === "ru" ? "добавить" : "add"}</button>
              </div>
              {#each (selectedRaid.data.loot?.randomPool || []) as item, i}
                <div class="flex gap-2 items-center mb-1">
                  <ItemPicker value={item.itemCode} {modPath} {lang} onchange={(v) => { item.itemCode = v; selectedRaid.data = {...selectedRaid.data}; }} className="flex-1 bg-zinc-800 border border-zinc-700 rounded px-2 py-1 text-xs text-zinc-200 font-mono focus:border-purple-500/50 focus:outline-none" />
                  <input type="number" bind:value={item.weight} min="1" placeholder="wt" class="w-14 bg-zinc-800 border border-zinc-700 rounded px-2 py-1 text-xs text-zinc-200 focus:border-purple-500/50 focus:outline-none" title="Weight" />
                  <input type="number" bind:value={item.quantity} min="1" placeholder="qty" class="w-14 bg-zinc-800 border border-zinc-700 rounded px-2 py-1 text-xs text-zinc-200 focus:border-purple-500/50 focus:outline-none" title="Quantity" />
                  <button onclick={() => { selectedRaid.data.loot.randomPool.splice(i, 1); selectedRaid.data = {...selectedRaid.data}; }} class="text-zinc-600 hover:text-red-400"><Trash2 size={12} /></button>
                </div>
              {/each}
            </div>
          </div>
        </section>

        <!-- Raw JSON (collapsible) -->
        <details class="bg-zinc-900 border border-zinc-800 rounded-lg p-4">
          <summary class="text-sm font-medium text-zinc-400 cursor-pointer hover:text-zinc-200 select-none">{lang === "ru" ? "Сырой JSON" : "Raw JSON"}</summary>
          <pre class="mt-3 text-[11px] text-zinc-500 font-mono overflow-x-auto max-h-96 overflow-y-auto bg-zinc-950 rounded p-3 border border-zinc-800">{JSON.stringify(selectedRaid.data, null, 2)}</pre>
        </details>
      </div>
    {/if}
  </div>
</div>
