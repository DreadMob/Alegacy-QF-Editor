<script lang="ts">
  import { RefreshCw, Save, Plus, X, AlertCircle, Users, ScrollText, MessageSquare, Bot, User, ArrowRight } from "@lucide/svelte";
  import { saveJsonFile, api } from "../lib/fileService";
  import { createNpcTemplate, createDialogueTemplate } from "../lib/templates";
  import { t, type Lang } from "../lib/i18n";
  import LangKeyInput from "./LangKeyInput.svelte";
  import ConfirmDialog from "./ConfirmDialog.svelte";
  import DialogueFlowchart from "./DialogueFlowchart.svelte";
  import BoolToggle from "./BoolToggle.svelte";

  interface Props { modPath: string; lang: Lang; }
  let { modPath, lang }: Props = $props();

  interface QuestGiverBehavior { code: string; quests?: string[]; alwaysquests?: string[]; priorityquests?: string[]; rotationpool?: string[]; reputationnpc?: string; singlequestatatime?: boolean; chaincooldowndays?: number; maxavailablequests?: number; bosshuntactiveonly?: boolean; trialactiveonly?: boolean; [key: string]: any; }
  interface NpcEntity { code: string; class?: string; server?: { behaviors: any[] }; client?: { behaviors: any[] }; [key: string]: any; }
  interface TextEntry { value: string; jumpTo?: string; trigger?: string; }
  interface DialogueComponent { code: string; owner: string; type: string; text: TextEntry[]; jumpTo?: string; trigger?: string; }
  interface DialogueFile { components: DialogueComponent[]; }

  let npcs = $state<{ path: string; data: NpcEntity; questGiver: QuestGiverBehavior | null }[]>([]);
  let dialogues = $state<{ path: string; name: string; data: DialogueFile }[]>([]);
  let loading = $state(false);
  let error = $state("");
  let selected = $state<number>(-1);
  let tab = $state<"config" | "dialogue" | "preview">("config");
  let selectedComp = $state<number>(0);
  let unsavedChanges = $state<Set<string>>(new Set());
  let saveStatus = $state("");
  let showCreateNpc = $state(false);
  let newNpcCode = $state("");
  let newNpcIsQuestGiver = $state(true);
  let createNpcError = $state("");
  let showDeleteNpc = $state(false);
  let localizationData = $state<Record<string, Record<string, string>>>({});

  let current = $derived.by(() => selected >= 0 && selected < npcs.length ? npcs[selected] : null);
  let currentDialogue = $derived.by(() => {
    if (!current) return null;
    return dialogues.find(d => d.name === current.data.code) || null;
  });
  let currentComp = $derived.by(() => currentDialogue && selectedComp >= 0 && selectedComp < currentDialogue.data.components.length ? currentDialogue.data.components[selectedComp] : null);

  async function load() {
    if (!modPath) return;
    loading = true; error = "";
    try {
      const [npcResult, dlgResult, langResult] = await Promise.all([
        api.loadNpcs(modPath),
        api.loadDialogues(modPath),
        api.loadLocalization(modPath),
      ]);
      npcs = npcResult.map(n => ({ path: n.path, data: n.data, questGiver: n.quest_giver }));
      dialogues = dlgResult;
      // Build localization lookup
      const langObj: Record<string, Record<string, string>> = {};
      for (const lf of langResult) {
        if (!langObj[lf.locale]) langObj[lf.locale] = {};
        Object.assign(langObj[lf.locale], lf.data);
      }
      localizationData = langObj;
      if (npcs.length > 0 && selected < 0) selected = 0;
      if (npcs.length === 0) error = lang === "ru" ? "NPC не найдены" : "No NPCs found";
    } catch (e: any) { error = e?.message || e; }
    loading = false;
  }

  async function handleCreateLangKey(key: string) {
    if (!modPath || !key) return;
    try {
      await api.addLocalizationKey(modPath, key, "");
      // Refresh localization data
      const langResult = await api.loadLocalization(modPath);
      const langObj: Record<string, Record<string, string>> = {};
      for (const lf of langResult) {
        if (!langObj[lf.locale]) langObj[lf.locale] = {};
        Object.assign(langObj[lf.locale], lf.data);
      }
      localizationData = langObj;
    } catch (e: any) {
      console.error("Failed to create lang key:", e);
    }
  }

  function markChanged(path?: string) {
    const p = path || current?.path;
    if (p) { unsavedChanges.add(p); unsavedChanges = new Set(unsavedChanges); }
    npcs = [...npcs];
  }

  function updateQuestList(field: string, value: string) {
    if (!current?.questGiver) return;
    (current.questGiver as any)[field] = value.split(",").map(s => s.trim()).filter(s => s);
    markChanged();
  }

  function updateQgField(field: string, value: string) {
    if (!current?.questGiver) return;
    if (["singlequestatatime","bosshuntactiveonly","trialactiveonly"].includes(field)) (current.questGiver as any)[field] = value === "true";
    else if (["chaincooldowndays","maxavailablequests"].includes(field)) { const n = parseInt(value); if (!isNaN(n)) (current.questGiver as any)[field] = n; }
    else { if (value) (current.questGiver as any)[field] = value; else delete (current.questGiver as any)[field]; }
    markChanged();
  }

  function updateDialogueComp(field: string, value: string) {
    if (!currentComp || !currentDialogue) return;
    if (value === "") delete (currentComp as any)[field]; else (currentComp as any)[field] = value;
    markChanged(currentDialogue.path);
  }

  function addDialogueComp() {
    if (!currentDialogue) return;
    currentDialogue.data.components.push({ code: "new-node", owner: "npc", type: "talk", text: [{ value: "langkey:text" }] });
    selectedComp = currentDialogue.data.components.length - 1;
    markChanged(currentDialogue.path);
  }

  function syncQuestGiverToData(npc: typeof npcs[number]) {
    if (!npc.questGiver || !npc.data.server?.behaviors) return;
    const behaviors = npc.data.server.behaviors as any[];
    const idx = behaviors.findIndex((b: any) => b.code === "questgiver");
    if (idx >= 0) {
      behaviors[idx] = npc.questGiver;
    } else {
      behaviors.push(npc.questGiver);
    }
  }

  async function save() {
    saveStatus = "...";
    try {
      for (const path of unsavedChanges) {
        const npc = npcs.find(n => n.path === path);
        if (npc) { syncQuestGiverToData(npc); await saveJsonFile(npc.path, npc.data); continue; }
        const dlg = dialogues.find(d => d.path === path);
        if (dlg) { await saveJsonFile(dlg.path, dlg.data); }
      }
      unsavedChanges = new Set(); saveStatus = t("bosses.saved", lang); setTimeout(() => saveStatus = "", 3000);
    } catch (e: any) { saveStatus = `Error: ${e?.message || e}`; }
  }

  async function createNpc() {
    createNpcError = "";
    const code = newNpcCode.trim();
    if (!code || code.length > 64) { createNpcError = "Code: 1-64 characters"; return; }
    if (!/^[a-z0-9\-]+$/.test(code)) { createNpcError = "Code: only lowercase letters, digits, dash"; return; }
    if (npcs.some(n => n.data.code === code)) { createNpcError = "NPC with this code already exists"; return; }

    try {
      const npcTemplate = createNpcTemplate(code, newNpcIsQuestGiver);
      await api.createNpcFiles(modPath, code, npcTemplate, newNpcIsQuestGiver ? createDialogueTemplate() : null);

      // Reload
      await load();
      const idx = npcs.findIndex(n => n.data.code === code);
      if (idx >= 0) selected = idx;

      showCreateNpc = false;
      newNpcCode = "";
      newNpcIsQuestGiver = true;
    } catch (e: any) { createNpcError = e?.message || String(e); }
  }

  async function deleteNpc() {
    if (!current) return;
    try {
      await api.deleteJsonFile(current.path);
      // Also try to delete associated dialogue file
      const dlg = dialogues.find(d => d.name === current.data.code);
      if (dlg) {
        try { await api.deleteJsonFile(dlg.path); } catch {}
      }
      showDeleteNpc = false;
      await load();
      if (selected >= npcs.length) selected = Math.max(0, npcs.length - 1);
    } catch (e: any) { error = e?.message || String(e); showDeleteNpc = false; }
  }

  $effect(() => { if (modPath) load(); });
</script>

<div class="h-full flex flex-col">
  <div class="flex items-center gap-3 px-6 py-3 border-b border-zinc-800 bg-zinc-950">
    <h2 class="text-sm font-semibold text-zinc-100">NPCs</h2>
    <span class="text-xs text-zinc-500">{npcs.length}</span>
    <div class="ml-auto flex items-center gap-2">
      <button onclick={() => showCreateNpc = !showCreateNpc} class="flex items-center gap-1.5 bg-emerald-500/10 hover:bg-emerald-500/20 border border-emerald-500/30 text-emerald-400 px-3 py-1.5 rounded-md text-xs font-medium transition-colors"><Plus size={13} />{t("create.npc", lang)}</button>
      <button onclick={load} disabled={loading} class="flex items-center gap-1.5 bg-zinc-900 hover:bg-zinc-800 border border-zinc-800 text-zinc-300 px-3 py-1.5 rounded-md text-xs font-medium transition-colors disabled:opacity-50"><RefreshCw size={13} class={loading ? "animate-spin" : ""} /></button>
      {#if current}<button onclick={() => showDeleteNpc = true} class="flex items-center gap-1.5 bg-red-500/10 hover:bg-red-500/20 border border-red-500/30 text-red-400 px-3 py-1.5 rounded-md text-xs font-medium transition-colors"><X size={13} /></button>{/if}
      {#if unsavedChanges.size > 0}<button onclick={save} class="flex items-center gap-1.5 bg-blue-500/10 hover:bg-blue-500/20 border border-blue-500/30 text-blue-400 px-3 py-1.5 rounded-md text-xs font-medium transition-colors"><Save size={13} />{t("quests.save", lang)}</button>{/if}
    </div>
  </div>
  {#if showCreateNpc}
    <div class="px-6 py-3 border-b border-zinc-800 bg-zinc-900/50 space-y-2">
      <div class="flex items-center gap-3">
        <div class="flex-1">
          <label class="text-[10px] text-zinc-500 uppercase font-semibold">{t("form.npcCode", lang)}</label>
          <input type="text" bind:value={newNpcCode} placeholder="my-npc-name" class="w-full mt-0.5 text-sm font-mono bg-zinc-900 border border-zinc-700 rounded px-2 py-1.5 text-zinc-200 placeholder:text-zinc-600 focus:border-emerald-500/50 focus:outline-none" />
        </div>
        <label class="flex items-center gap-2 cursor-pointer mt-3">
          <input type="checkbox" bind:checked={newNpcIsQuestGiver} class="w-4 h-4 rounded border-zinc-700 bg-zinc-900 text-emerald-500 focus:ring-emerald-500/30" />
          <span class="text-xs text-zinc-300">{t("form.questGiver", lang)}</span>
        </label>
        <button onclick={createNpc} class="mt-3 flex items-center gap-1.5 bg-emerald-500/10 hover:bg-emerald-500/20 border border-emerald-500/30 text-emerald-400 px-4 py-1.5 rounded-md text-xs font-medium transition-colors"><Plus size={13} />{t("common.create", lang)}</button>
        <button onclick={() => { showCreateNpc = false; createNpcError = ""; newNpcCode = ""; }} class="mt-3 p-1.5 text-zinc-500 hover:text-zinc-300 rounded"><X size={14} /></button>
      </div>
      {#if createNpcError}<div class="flex items-center gap-1.5 text-xs text-red-400"><AlertCircle size={12} />{createNpcError}</div>{/if}
    </div>
  {/if}
  {#if saveStatus}<div class="px-6 py-1.5 text-xs text-emerald-400 bg-emerald-500/5 border-b border-emerald-500/20">{saveStatus}</div>{/if}
  {#if error}<div class="mx-6 mt-3 flex items-start gap-2 bg-red-500/10 border border-red-500/30 rounded-md p-3 text-sm text-red-400"><AlertCircle size={16} class="shrink-0 mt-0.5" /><span>{error}</span></div>{/if}

  {#if loading}
    <div class="flex-1 flex items-center justify-center text-zinc-500 text-sm"><RefreshCw size={16} class="animate-spin mr-2" /></div>
  {:else if npcs.length > 0}
    <div class="flex-1 flex overflow-hidden">
      <!-- NPC list -->
      <div class="w-48 border-r border-zinc-800 bg-zinc-950 flex flex-col overflow-y-auto p-2 space-y-0.5">
        {#each npcs as npc, idx}
          <button onclick={() => { selected = idx; selectedComp = 0; }} class="w-full flex items-center gap-2 px-3 py-2 rounded-md text-xs transition-colors {selected === idx ? 'bg-blue-500/10 text-blue-400 border border-blue-500/30' : 'text-zinc-400 hover:bg-zinc-900 hover:text-zinc-200 border border-transparent'}">
            <Users size={13} class="shrink-0 {npc.questGiver ? 'text-emerald-400' : 'text-zinc-600'}" />
            <span class="truncate font-mono text-[11px]">{npc.data.code}</span>
          </button>
        {/each}
      </div>

      <!-- NPC detail -->
      <div class="flex-1 overflow-y-auto p-6">
        {#if current}
          <div class="max-w-4xl space-y-4">
            <div class="flex items-center gap-3 pb-3 border-b border-zinc-800">
              <Users size={20} class="text-emerald-400" />
              <h3 class="text-lg font-semibold text-zinc-100 font-mono">{current.data.code}</h3>
              {#if current.questGiver?.bosshuntactiveonly}<span class="text-[10px] bg-amber-500/10 text-amber-400 px-2 py-0.5 rounded border border-amber-500/20">Boss Hunt</span>{/if}
              {#if current.questGiver?.trialactiveonly}<span class="text-[10px] bg-purple-500/10 text-purple-400 px-2 py-0.5 rounded border border-purple-500/20">Trial</span>{/if}
            </div>

            <!-- Tabs -->
            <div class="flex items-center gap-1 bg-zinc-900 border border-zinc-800 rounded-md p-0.5 w-fit">
              <button onclick={() => tab = "config"} class="px-3 py-1.5 rounded text-xs font-medium transition-colors {tab === 'config' ? 'bg-zinc-700 text-zinc-100' : 'text-zinc-500 hover:text-zinc-300'}"><ScrollText size={12} class="inline mr-1.5" />Quest Giver</button>
              <button onclick={() => tab = "dialogue"} class="px-3 py-1.5 rounded text-xs font-medium transition-colors {tab === 'dialogue' ? 'bg-zinc-700 text-zinc-100' : 'text-zinc-500 hover:text-zinc-300'}"><MessageSquare size={12} class="inline mr-1.5" />Dialogue {currentDialogue ? `(${currentDialogue.data.components.length})` : ""}</button>
              <button onclick={() => tab = "preview"} class="px-3 py-1.5 rounded text-xs font-medium transition-colors {tab === 'preview' ? 'bg-zinc-700 text-zinc-100' : 'text-zinc-500 hover:text-zinc-300'}"><MessageSquare size={12} class="inline mr-1.5" />{lang === "ru" ? "Превью" : "Preview"}</button>
            </div>

            {#if tab === "config" && current.questGiver}
              <!-- Quest Giver Config -->
              <div class="border border-emerald-500/20 bg-emerald-500/5 rounded-lg p-4 space-y-4">
                <div class="grid grid-cols-2 gap-3">
                  <div class="flex flex-col gap-0.5">
                    <span class="text-[10px] text-zinc-500 uppercase font-semibold">Reputation NPC</span>
                    <span class="text-[9px] text-zinc-600 mb-0.5">{lang === "ru" ? "ID NPC для репутации" : "NPC ID for reputation"}</span>
                    <input type="text" value={current.questGiver.reputationnpc || ""} onchange={(e) => updateQgField("reputationnpc", (e.target as HTMLInputElement).value)} class="w-full text-sm font-mono mt-0.5" placeholder="none" />
                  </div>
                  <div class="flex flex-col gap-0.5">
                    <span class="text-[10px] text-zinc-500 uppercase font-semibold">Max Available</span>
                    <span class="text-[9px] text-zinc-600 mb-0.5">{lang === "ru" ? "Макс. одновременных квестов" : "Max simultaneous quests"}</span>
                    <input type="number" value={current.questGiver.maxavailablequests ?? 1} onchange={(e) => updateQgField("maxavailablequests", (e.target as HTMLInputElement).value)} class="w-full text-sm mt-0.5" />
                  </div>
                  <div class="flex flex-col gap-0.5">
                    <span class="text-[10px] text-zinc-500 uppercase font-semibold">Chain Cooldown (days)</span>
                    <span class="text-[9px] text-zinc-600 mb-0.5">{lang === "ru" ? "Кулдаун цепочки (дни)" : "Chain cooldown (days)"}</span>
                    <input type="number" value={current.questGiver.chaincooldowndays ?? 0} onchange={(e) => updateQgField("chaincooldowndays", (e.target as HTMLInputElement).value)} class="w-full text-sm mt-0.5" />
                  </div>
                  <div class="flex items-end pb-1">
                    <BoolToggle value={current.questGiver.singlequestatatime ?? false} onchange={(v) => updateQgField("singlequestatatime", v ? "true" : "false")} label="Single Quest at a Time" description={lang === "ru" ? "Только один квест одновременно" : "Only one quest at a time"} />
                  </div>
                </div>
                <div class="flex flex-col gap-0.5">
                  <span class="text-[10px] text-zinc-500 uppercase font-semibold">Always Quests</span>
                  <span class="text-[9px] text-zinc-600 mb-0.5">{lang === "ru" ? "Квесты, всегда доступные (через запятую)" : "Always-available quests (comma-separated)"}</span>
                  <input type="text" value={(current.questGiver.alwaysquests || []).join(", ")} onchange={(e) => updateQuestList("alwaysquests", (e.target as HTMLInputElement).value)} class="w-full text-xs font-mono mt-0.5" />
                </div>
                <div class="flex flex-col gap-0.5">
                  <span class="text-[10px] text-zinc-500 uppercase font-semibold">Priority Quests</span>
                  <span class="text-[9px] text-zinc-600 mb-0.5">{lang === "ru" ? "Приоритетные квесты (через запятую)" : "Priority quests (comma-separated)"}</span>
                  <input type="text" value={(current.questGiver.priorityquests || []).join(", ")} onchange={(e) => updateQuestList("priorityquests", (e.target as HTMLInputElement).value)} class="w-full text-xs font-mono mt-0.5" />
                </div>
                <div class="flex flex-col gap-0.5">
                  <span class="text-[10px] text-zinc-500 uppercase font-semibold">Rotation Pool</span>
                  <span class="text-[9px] text-zinc-600 mb-0.5">{lang === "ru" ? "Пул ротации (по одному в строку)" : "Rotation pool (one per line)"}</span>
                  <textarea value={(current.questGiver.rotationpool || []).join("\n")} onchange={(e) => { if (current?.questGiver) { current.questGiver.rotationpool = (e.target as HTMLTextAreaElement).value.split("\n").map(s => s.trim()).filter(s => s); markChanged(); } }} class="w-full text-xs font-mono mt-0.5 min-h-[60px] resize-y" placeholder="one quest per line"></textarea>
                </div>
                <div class="flex flex-col gap-0.5">
                  <span class="text-[10px] text-zinc-500 uppercase font-semibold">Fixed Quests</span>
                  <span class="text-[9px] text-zinc-600 mb-0.5">{lang === "ru" ? "Фиксированные квесты (через запятую)" : "Fixed quests (comma-separated)"}</span>
                  <input type="text" value={(current.questGiver.quests || []).join(", ")} onchange={(e) => updateQuestList("quests", (e.target as HTMLInputElement).value)} class="w-full text-xs font-mono mt-0.5" />
                </div>
                <div class="flex gap-6 pt-2">
                  <BoolToggle value={current.questGiver.bosshuntactiveonly ?? false} onchange={(v) => updateQgField("bosshuntactiveonly", v ? "true" : "false")} label="Boss Hunt Only" description={lang === "ru" ? "Активен только во время охоты на босса" : "Active only during boss hunt"} />
                  <BoolToggle value={current.questGiver.trialactiveonly ?? false} onchange={(v) => updateQgField("trialactiveonly", v ? "true" : "false")} label="Trial Only" description={lang === "ru" ? "Активен только во время испытания" : "Active only during trial"} />
                </div>
              </div>
            {:else if tab === "config" && !current.questGiver}
              <div class="text-sm text-zinc-500 italic">{lang === "ru" ? "Этот NPC не является квестгивером" : "Not a quest giver"}</div>
            {/if}

            {#if tab === "dialogue"}
              {#if currentDialogue}
                <!-- Flowchart view -->
                <div class="h-64 mb-4">
                  <DialogueFlowchart
                    components={currentDialogue.data.components}
                    {lang}
                    onSelectNode={(code) => { const idx = currentDialogue.data.components.findIndex(c => c.code === code); if (idx >= 0) selectedComp = idx; }}
                  />
                </div>
                <div class="flex gap-4">
                  <!-- Dialogue nodes -->
                  <div class="w-48 space-y-0.5 shrink-0">
                    <div class="flex items-center justify-between mb-2"><span class="text-[10px] text-zinc-500 uppercase font-semibold">Nodes</span><button onclick={addDialogueComp} class="p-1 text-zinc-500 hover:text-emerald-400 rounded"><Plus size={12} /></button></div>
                    {#each currentDialogue.data.components as comp, idx}
                      <button onclick={() => selectedComp = idx} class="w-full flex items-center gap-1.5 px-2 py-1.5 rounded text-[11px] transition-colors {selectedComp === idx ? 'bg-blue-500/10 text-blue-400 border border-blue-500/30' : 'text-zinc-400 hover:bg-zinc-900 border border-transparent'}">
                        {#if comp.owner === "npc"}<Bot size={10} class="text-amber-400 shrink-0" />{:else}<User size={10} class="text-blue-400 shrink-0" />{/if}
                        <span class="truncate font-mono">{comp.code}</span>
                        {#if comp.jumpTo}<ArrowRight size={8} class="text-zinc-600 shrink-0" />{/if}
                      </button>
                    {/each}
                  </div>
                  <!-- Node editor -->
                  {#if currentComp}
                    <div class="flex-1 space-y-3">
                      <div class="grid grid-cols-3 gap-2">
                        <div><span class="text-[10px] text-zinc-500 uppercase">Code</span><input type="text" value={currentComp.code} onchange={(e) => updateDialogueComp("code", (e.target as HTMLInputElement).value)} class="w-full text-xs font-mono mt-0.5" /></div>
                        <div><span class="text-[10px] text-zinc-500 uppercase">Owner</span><select value={currentComp.owner} onchange={(e) => updateDialogueComp("owner", (e.target as HTMLSelectElement).value)} class="w-full text-xs mt-0.5 bg-zinc-900 border border-zinc-800 rounded px-2 py-1 text-zinc-300"><option value="npc">NPC</option><option value="player">Player</option></select></div>
                        <div><span class="text-[10px] text-zinc-500 uppercase">Jump To</span>
                          <select value={currentComp.jumpTo || ""} onchange={(e) => updateDialogueComp("jumpTo", (e.target as HTMLSelectElement).value)} class="w-full text-xs mt-0.5 bg-zinc-900 border border-zinc-800 rounded px-2 py-1 text-zinc-300">
                            <option value="">— none —</option>
                            {#each currentDialogue.data.components as comp}
                              {#if comp.code !== currentComp.code}<option value={comp.code}>{comp.code}</option>{/if}
                            {/each}
                          </select>
                        </div>
                      </div>
                      <div><span class="text-[10px] text-zinc-500 uppercase">Trigger (action on this node)</span>
                        <select value={currentComp.trigger || ""} onchange={(e) => updateDialogueComp("trigger", (e.target as HTMLSelectElement).value)} class="w-full text-xs mt-0.5 bg-zinc-900 border border-zinc-800 rounded px-2 py-1 text-zinc-300">
                          <option value="">— none —</option>
                          <option value="openquests">openquests — Open quest selection</option>
                          <option value="closedialogue">closedialogue — Close dialogue</option>
                          <option value="openui">openui — Open custom UI</option>
                          <option value="playsound">playsound — Play sound</option>
                          <option value="startquest">startquest — Start quest</option>
                          <option value="completequest">completequest — Complete quest</option>
                          <option value="discover">discover — Show discovery message</option>
                          <option value="addjournal">addjournal — Add journal entry</option>
                          <option value="teleport">teleport — Teleport player</option>
                          <option value="giveitem">giveitem — Give item to player</option>
                          <option value="setplayerattribute">setplayerattribute — Set attribute</option>
                          <option value="addplayerattribute">addplayerattribute — Add attribute</option>
                          <option value="opentrade">opentrade — Open trade window</option>
                          <option value="openreroll">openreroll — Open reroll UI</option>
                        </select>
                      </div>
                      <div class="space-y-1.5">
                        <div class="flex items-center justify-between"><span class="text-[10px] text-zinc-500 uppercase font-semibold">Text ({currentComp.text.length})</span><button onclick={() => { currentComp.text.push({ value: "langkey:new" }); markChanged(currentDialogue.path); }} class="text-[10px] text-zinc-600 hover:text-emerald-400">+add</button></div>
                        {#each currentComp.text as entry, idx}
                          <div class="bg-zinc-900 border border-zinc-800 rounded p-2 space-y-1">
                            <div class="flex gap-1.5 items-start">
                              <div class="flex-1">
                                <LangKeyInput
                                  value={entry.value}
                                  {lang}
                                  {localizationData}
                                  placeholder="langkey:text"
                                  onchange={(v) => { entry.value = v; markChanged(currentDialogue.path); }}
                                  oncreatekey={handleCreateLangKey}
                                />
                              </div>
                              <button onclick={() => { currentComp.text.splice(idx, 1); markChanged(currentDialogue.path); }} class="text-zinc-600 hover:text-red-400 mt-1"><X size={10} /></button>
                            </div>
                            <div class="flex gap-1.5">
                              <select value={entry.jumpTo || ""} onchange={(e) => { if ((e.target as HTMLSelectElement).value) entry.jumpTo = (e.target as HTMLSelectElement).value; else delete entry.jumpTo; markChanged(currentDialogue.path); }} class="flex-1 text-[10px] bg-zinc-800 border border-zinc-700 rounded px-1.5 py-0.5 text-zinc-400">
                                <option value="">jumpTo: none</option>
                                {#each currentDialogue.data.components as comp}
                                  {#if comp.code !== currentComp.code}<option value={comp.code}>{comp.code}</option>{/if}
                                {/each}
                              </select>
                              <select value={entry.trigger || ""} onchange={(e) => { if ((e.target as HTMLSelectElement).value) entry.trigger = (e.target as HTMLSelectElement).value; else delete entry.trigger; markChanged(currentDialogue.path); }} class="flex-1 text-[10px] bg-zinc-800 border border-zinc-700 rounded px-1.5 py-0.5 text-zinc-400">
                                <option value="">trigger: none</option>
                                <option value="openquests">openquests</option>
                                <option value="closedialogue">closedialogue</option>
                                <option value="openui">openui</option>
                                <option value="playsound">playsound</option>
                                <option value="startquest">startquest</option>
                                <option value="completequest">completequest</option>
                                <option value="discover">discover</option>
                                <option value="addjournal">addjournal</option>
                                <option value="giveitem">giveitem</option>
                                <option value="opentrade">opentrade</option>
                                <option value="openreroll">openreroll</option>
                              </select>
                            </div>
                          </div>
                        {/each}
                      </div>
                    </div>
                  {/if}
                </div>
              {:else}
                <div class="text-sm text-zinc-500 italic">{lang === "ru" ? "Р”РёР°Р»РѕРі РЅРµ РЅР°Р№РґРµРЅ РґР»СЏ СЌС‚РѕРіРѕ NPC" : "No dialogue found for this NPC"}</div>
              {/if}
            {/if}

            {#if tab === "preview"}
              {#if currentDialogue}
                <div class="border border-zinc-800 rounded-lg overflow-hidden">
                  <div class="px-4 py-2.5 bg-zinc-900/50 border-b border-zinc-800 flex items-center gap-2">
                    <MessageSquare size={14} class="text-zinc-400" />
                    <span class="text-xs font-semibold text-zinc-200">{lang === "ru" ? "Превью диалога" : "Dialogue Preview"}</span>
                    <span class="text-[10px] text-zinc-600 ml-auto">{lang === "ru" ? "Как будет выглядеть в игре" : "How it looks in-game"}</span>
                  </div>
                  <div class="p-4 space-y-3 max-h-[500px] overflow-y-auto bg-zinc-950/50">
                    {#each currentDialogue.data.components as comp}
                      <div class="flex {comp.owner === 'player' ? 'justify-end' : 'justify-start'}">
                        <div class="max-w-[75%]">
                          <div class="text-[9px] text-zinc-600 mb-0.5 {comp.owner === 'player' ? 'text-right' : ''}">
                            {comp.owner === "npc" ? current.data.code : (lang === "ru" ? "Игрок" : "Player")}
                            <span class="text-zinc-700 ml-1">[{comp.code}]</span>
                          </div>
                          {#each comp.text as entry}
                            {@const bareKey = entry.value.includes(":") ? entry.value.split(":").slice(1).join(":") : entry.value}
                            {@const translated = localizationData[lang]?.[bareKey] || localizationData["ru"]?.[bareKey] || localizationData["en"]?.[bareKey] || ""}
                            <div class="rounded-lg px-3 py-2 text-xs leading-relaxed mb-1 {comp.owner === 'player' ? 'bg-blue-500/15 text-blue-200 border border-blue-500/20 rounded-br-sm' : 'bg-zinc-800 text-zinc-200 border border-zinc-700 rounded-bl-sm'}">
                              {#if translated}
                                {translated}
                              {:else}
                                <span class="font-mono text-zinc-500 text-[10px]">{entry.value}</span>
                              {/if}
                              {#if entry.jumpTo}
                                <span class="text-[9px] text-zinc-600 block mt-1">→ {entry.jumpTo}</span>
                              {/if}
                              {#if entry.trigger}
                                <span class="text-[9px] text-amber-500/70 block mt-0.5">⚡ {entry.trigger}</span>
                              {/if}
                            </div>
                          {/each}
                          {#if comp.jumpTo}
                            <div class="text-[9px] text-zinc-600 mt-0.5 {comp.owner === 'player' ? 'text-right' : ''}">→ {comp.jumpTo}</div>
                          {/if}
                        </div>
                      </div>
                    {/each}
                  </div>
                </div>
              {:else}
                <div class="text-sm text-zinc-500 italic">{lang === "ru" ? "Диалог не найден" : "No dialogue found"}</div>
              {/if}
            {/if}

            <div class="text-[10px] text-zinc-600 font-mono border-t border-zinc-800 pt-3">{current.path}</div>
          </div>
        {/if}
      </div>
    </div>
  {/if}
<ConfirmDialog
  open={showDeleteNpc}
  title={lang === "ru" ? "Удалить NPC" : "Delete NPC"}
  message={lang === "ru" ? `Удалить NPC "${current?.data.code}" и его диалог?` : `Delete NPC "${current?.data.code}" and its dialogue?`}
  {lang}
  onconfirm={deleteNpc}
  oncancel={() => showDeleteNpc = false}
/>
</div>
