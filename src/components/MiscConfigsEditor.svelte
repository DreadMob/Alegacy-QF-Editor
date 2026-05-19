<script lang="ts">
  import { RefreshCw, Save, Plus, X, AlertCircle, Shuffle, Ticket, Map, HelpCircle, Trash2, Gift } from "@lucide/svelte";
  import { saveJsonFile } from "../lib/fileService";
  import { t, type Lang } from "../lib/i18n";

  interface Props { modPath: string; lang: Lang; }
  let { modPath, lang }: Props = $props();

  let tab = $state<"reroll" | "promo" | "questland" | "quiz">("reroll");
  let loading = $state(false);
  let error = $state("");
  let unsaved = $state(false);
  let saveStatus = $state("");
  let selectedPromo = $state<number>(-1);

  let rerollConfig = $state<any>(null);
  let rerollPath = $state("");
  let promoConfig = $state<any>(null);
  let promoPath = $state("");
  let questlandConfigs = $state<{ path: string; data: any }[]>([]);
  let selectedQuestland = $state<number>(0);
  let quizConfigs = $state<{ path: string; data: any }[]>([]);

  async function load() {
    if (!modPath) return; loading = true; error = "";
    try {
      const { api } = await import("../lib/fileService");
      const result = await api.loadMiscConfigs(modPath);
      if (result.reroll) { rerollConfig = result.reroll[1]; rerollPath = result.reroll[0]; }
      if (result.promo) { promoConfig = result.promo[1]; promoPath = result.promo[0]; }
      questlandConfigs = result.questlands.map(([path, data]: [string, any]) => ({ path, data }));
      quizConfigs = result.quizzes.map(([path, data]: [string, any]) => ({ path, data }));
    } catch (e: any) { error = e?.message || e; }
    loading = false;
  }

  function markChanged() { unsaved = true; }

  async function save() {
    saveStatus = "...";
    try {
      if (rerollConfig && rerollPath) await saveJsonFile(rerollPath, rerollConfig, false);
      if (promoConfig && promoPath) await saveJsonFile(promoPath, promoConfig, false);
      for (const ql of questlandConfigs) await saveJsonFile(ql.path, ql.data, false);
      for (const q of quizConfigs) await saveJsonFile(q.path, q.data, false);
      unsaved = false; saveStatus = lang === "ru" ? "Сохранено" : "Saved";
      setTimeout(() => saveStatus = "", 3000);
    } catch (e: any) { saveStatus = `Error: ${e?.message || e}`; }
  }

  // Reroll
  function addRerollGroup() { if (!rerollConfig) return; rerollConfig.rerollGroups.push({ id: "new-group", name: "New", itemsRequired: 2, rewardItems: [] }); markChanged(); rerollConfig = { ...rerollConfig }; }
  function removeRerollGroup(idx: number) { if (!rerollConfig) return; rerollConfig.rerollGroups.splice(idx, 1); markChanged(); rerollConfig = { ...rerollConfig }; }
  function addRerollReward(groupIdx: number) { rerollConfig.rerollGroups[groupIdx].rewardItems.push("game:item-code"); markChanged(); rerollConfig = { ...rerollConfig }; }
  function removeRerollReward(groupIdx: number, rewardIdx: number) { rerollConfig.rerollGroups[groupIdx].rewardItems.splice(rewardIdx, 1); markChanged(); rerollConfig = { ...rerollConfig }; }

  // Promo
  function addPromoCode() { if (!promoConfig) return; promoConfig.codes.push({ code: "NEW_CODE", type: "personal", rewards: [], message: "", enabled: true }); markChanged(); promoConfig = { ...promoConfig }; selectedPromo = promoConfig.codes.length - 1; }
  function removePromoCode(idx: number) { if (!promoConfig) return; promoConfig.codes.splice(idx, 1); markChanged(); promoConfig = { ...promoConfig }; if (selectedPromo >= promoConfig.codes.length) selectedPromo = promoConfig.codes.length - 1; }
  function addPromoReward(codeIdx: number) { promoConfig.codes[codeIdx].rewards.push({ type: "item", itemCode: "game:item", amount: 1 }); markChanged(); promoConfig = { ...promoConfig }; }
  function removePromoReward(codeIdx: number, rewardIdx: number) { promoConfig.codes[codeIdx].rewards.splice(rewardIdx, 1); markChanged(); promoConfig = { ...promoConfig }; }

  // QuestLand
  function addQuestlandMessage(qlIdx: number, key: string) {
    const ql = questlandConfigs[qlIdx];
    if (!ql) return;
    if (!ql.data.enterMessages) ql.data.enterMessages = {};
    ql.data.enterMessages[key || "new-zone"] = "";
    markChanged(); questlandConfigs = [...questlandConfigs];
  }
  function removeQuestlandMessage(qlIdx: number, key: string) {
    const ql = questlandConfigs[qlIdx];
    if (!ql) return;
    delete ql.data.enterMessages[key];
    markChanged(); questlandConfigs = [...questlandConfigs];
  }

  // Action string parser: "discover '{message}'; playsound sounds/x 0.5" -> [{type, args}]
  function parseActions(str: string): { type: string; args: string }[] {
    if (!str.trim()) return [];
    return str.split(";").map(s => s.trim()).filter(s => s).map(s => {
      const spaceIdx = s.indexOf(" ");
      if (spaceIdx < 0) return { type: s, args: "" };
      const type = s.slice(0, spaceIdx);
      const args = s.slice(spaceIdx + 1);
      const knownTypes = ["discover", "playsound", "addplayerattribute", "removeplayerattribute", "setplayerattribute", "startquest", "completequest"];
      return { type: knownTypes.includes(type) ? type : "custom", args: knownTypes.includes(type) ? args : s };
    });
  }

  function serializeActions(actions: { type: string; args: string }[]): string {
    return actions.map(a => a.type === "custom" ? a.args : `${a.type} ${a.args}`).join("; ");
  }

  function getActionPlaceholder(type: string): string {
    switch (type) {
      case "discover": return "'{message}' or langkey";
      case "playsound": return "sounds/effect/name 0.5";
      case "addplayerattribute": return "domain:attribute-key";
      case "removeplayerattribute": return "domain:attribute-key";
      case "setplayerattribute": return "domain:key value";
      case "startquest": return "domain:quest-id";
      case "completequest": return "domain:quest-id";
      default: return "raw action string";
    }
  }

  // QuestLand creation
  async function createNewQuestland() {
    const newQl = { allowedQuestPrefixes: [], enterAction: "", exitAction: "", defaultExitMessage: "", enterMessages: {} };
    try {
      const path = await api.createQuestlandFile(modPath, questlandConfigs.length > 0 ? questlandConfigs.length + 1 : 0, newQl);
      questlandConfigs = [...questlandConfigs, { path, data: newQl }];
      selectedQuestland = questlandConfigs.length - 1;
    } catch (e: any) {
      error = e?.message || String(e);
    }
  }

  function deleteQuestland(idx: number) {
    questlandConfigs.splice(idx, 1);
    questlandConfigs = [...questlandConfigs];
    if (selectedQuestland >= questlandConfigs.length) selectedQuestland = Math.max(0, questlandConfigs.length - 1);
    markChanged();
  }

  $effect(() => { if (modPath) load(); });
</script>

<div class="h-full flex flex-col">
  <div class="flex items-center gap-3 px-6 py-3 border-b border-zinc-800 bg-zinc-950">
    <h2 class="text-sm font-semibold text-zinc-100">{lang === "ru" ? "Конфиги" : "Configs"}</h2>
    <div class="flex items-center gap-0.5 bg-zinc-900 border border-zinc-800 rounded-md p-0.5 ml-3">
      <button onclick={() => tab = "reroll"} class="flex items-center gap-1.5 px-2.5 py-1 rounded text-xs font-medium transition-colors {tab === 'reroll' ? 'bg-zinc-700 text-zinc-100' : 'text-zinc-500 hover:text-zinc-300'}"><Shuffle size={12} />Reroll</button>
      <button onclick={() => tab = "promo"} class="flex items-center gap-1.5 px-2.5 py-1 rounded text-xs font-medium transition-colors {tab === 'promo' ? 'bg-zinc-700 text-zinc-100' : 'text-zinc-500 hover:text-zinc-300'}"><Ticket size={12} />Promo</button>
      <button onclick={() => tab = "questland"} class="flex items-center gap-1.5 px-2.5 py-1 rounded text-xs font-medium transition-colors {tab === 'questland' ? 'bg-zinc-700 text-zinc-100' : 'text-zinc-500 hover:text-zinc-300'}"><Map size={12} />QuestLand</button>
      <button onclick={() => tab = "quiz"} class="flex items-center gap-1.5 px-2.5 py-1 rounded text-xs font-medium transition-colors {tab === 'quiz' ? 'bg-zinc-700 text-zinc-100' : 'text-zinc-500 hover:text-zinc-300'}"><HelpCircle size={12} />Quiz</button>
    </div>
    <div class="ml-auto flex items-center gap-2">
      <button onclick={load} disabled={loading} class="flex items-center gap-1.5 bg-zinc-900 hover:bg-zinc-800 border border-zinc-800 text-zinc-300 px-3 py-1.5 rounded-md text-xs font-medium transition-colors disabled:opacity-50"><RefreshCw size={13} class={loading ? "animate-spin" : ""} /></button>
      {#if unsaved}<button onclick={save} class="flex items-center gap-1.5 bg-blue-500/10 hover:bg-blue-500/20 border border-blue-500/30 text-blue-400 px-3 py-1.5 rounded-md text-xs font-medium transition-colors"><Save size={13} />{lang === "ru" ? "Сохранить" : "Save"}</button>{/if}
    </div>
  </div>
  {#if saveStatus}<div class="px-6 py-1.5 text-xs text-emerald-400 bg-emerald-500/5 border-b border-emerald-500/20">{saveStatus}</div>{/if}
  {#if error}<div class="mx-6 mt-3 flex items-start gap-2 bg-red-500/10 border border-red-500/30 rounded-md p-3 text-sm text-red-400"><AlertCircle size={16} class="shrink-0 mt-0.5" /><span>{error}</span></div>{/if}

  <div class="flex-1 overflow-y-auto p-6">

    <!-- REROLL -->
    {#if tab === "reroll" && rerollConfig}
      <div class="max-w-3xl space-y-4">
        <div class="flex items-center justify-between">
          <h3 class="text-base font-semibold text-zinc-100 flex items-center gap-2"><Shuffle size={18} class="text-amber-400" />Reroll Groups ({rerollConfig.rerollGroups.length})</h3>
          <button onclick={addRerollGroup} class="flex items-center gap-1 bg-emerald-500/10 hover:bg-emerald-500/20 border border-emerald-500/30 text-emerald-400 px-2.5 py-1 rounded text-xs"><Plus size={12} /> Add</button>
        </div>
        {#each rerollConfig.rerollGroups as group, gIdx}
          <div class="border border-zinc-800 rounded-lg p-4 space-y-3">
            <div class="flex items-center justify-between">
              <span class="font-mono text-sm text-zinc-200">{group.id}</span>
              <button onclick={() => removeRerollGroup(gIdx)} class="text-zinc-500 hover:text-red-400"><Trash2 size={13} /></button>
            </div>
            <div class="grid grid-cols-3 gap-3">
              <div><span class="text-[10px] text-zinc-500 uppercase block mb-0.5">ID</span><input type="text" value={group.id} onchange={(e) => { group.id = (e.target as HTMLInputElement).value; markChanged(); }} class="w-full text-xs font-mono" /></div>
              <div><span class="text-[10px] text-zinc-500 uppercase block mb-0.5">Name</span><input type="text" value={group.name} onchange={(e) => { group.name = (e.target as HTMLInputElement).value; markChanged(); }} class="w-full text-xs" /></div>
              <div><span class="text-[10px] text-zinc-500 uppercase block mb-0.5">Items Required</span><input type="number" value={group.itemsRequired} onchange={(e) => { group.itemsRequired = parseInt((e.target as HTMLInputElement).value) || 2; markChanged(); }} class="w-full text-xs" /></div>
            </div>
            <!-- Reward items as list -->
            <div>
              <div class="flex items-center justify-between mb-1.5">
                <span class="text-[10px] text-zinc-500 uppercase">Reward Items ({(group.rewardItems||[]).length})</span>
                <button onclick={() => addRerollReward(gIdx)} class="text-[10px] text-emerald-400 hover:text-emerald-300">+ add</button>
              </div>
              <div class="space-y-1">
                {#each group.rewardItems || [] as item, rIdx}
                  <div class="flex items-center gap-2">
                    <input type="text" value={item} onchange={(e) => { group.rewardItems[rIdx] = (e.target as HTMLInputElement).value; markChanged(); }} class="flex-1 text-xs font-mono" placeholder="game:item-code" />
                    <button onclick={() => removeRerollReward(gIdx, rIdx)} class="text-zinc-600 hover:text-red-400"><X size={12} /></button>
                  </div>
                {/each}
              </div>
            </div>
          </div>
        {/each}
      </div>

    <!-- PROMO CODES -->
    {:else if tab === "promo" && promoConfig}
      <div class="max-w-4xl">
        <div class="flex items-center justify-between mb-4">
          <h3 class="text-base font-semibold text-zinc-100 flex items-center gap-2"><Ticket size={18} class="text-purple-400" />Promo Codes ({promoConfig.codes.length})</h3>
          <button onclick={addPromoCode} class="flex items-center gap-1 bg-emerald-500/10 hover:bg-emerald-500/20 border border-emerald-500/30 text-emerald-400 px-2.5 py-1 rounded text-xs"><Plus size={12} /> Add</button>
        </div>

        <div class="flex gap-4">
          <!-- Code list (left) -->
          <div class="w-56 space-y-1 shrink-0">
            {#each promoConfig.codes as code, idx}
              <button onclick={() => selectedPromo = idx} class="w-full text-left px-3 py-2 rounded-md text-xs transition-colors {selectedPromo === idx ? 'bg-purple-500/10 text-purple-400 border border-purple-500/30' : 'text-zinc-400 hover:bg-zinc-900 border border-transparent'} {!code.enabled ? 'opacity-40' : ''}">
                <div class="font-mono font-semibold truncate">{code.code}</div>
                <div class="text-[10px] text-zinc-600 mt-0.5">{code.type} · {(code.rewards||[]).length} rewards</div>
              </button>
            {/each}
          </div>

          <!-- Code detail (right) -->
          {#if selectedPromo >= 0 && selectedPromo < promoConfig.codes.length}
            {@const code = promoConfig.codes[selectedPromo]}
            <div class="flex-1 border border-zinc-800 rounded-lg p-4 space-y-4">
              <div class="flex items-center justify-between">
                <span class="font-mono text-lg text-purple-400 font-bold">{code.code}</span>
                <button onclick={() => removePromoCode(selectedPromo)} class="text-zinc-500 hover:text-red-400 text-xs flex items-center gap-1"><Trash2 size={12} /> Delete</button>
              </div>

              <div class="grid grid-cols-2 gap-3">
                <div><span class="text-[10px] text-zinc-500 uppercase block mb-0.5">Code</span><input type="text" value={code.code} onchange={(e) => { code.code = (e.target as HTMLInputElement).value; markChanged(); promoConfig = {...promoConfig}; }} class="w-full text-xs font-mono" /></div>
                <div><span class="text-[10px] text-zinc-500 uppercase block mb-0.5">Type</span><select value={code.type} onchange={(e) => { code.type = (e.target as HTMLSelectElement).value; markChanged(); }} class="w-full text-xs bg-zinc-900 border border-zinc-800 rounded px-2 py-1 text-zinc-300"><option value="personal">personal</option><option value="global">global</option><option value="single">single</option></select></div>
                <div><span class="text-[10px] text-zinc-500 uppercase block mb-0.5">Message</span><input type="text" value={code.message || ""} onchange={(e) => { code.message = (e.target as HTMLInputElement).value; markChanged(); }} class="w-full text-xs" placeholder="Message shown to player" /></div>
                <div><span class="text-[10px] text-zinc-500 uppercase block mb-0.5">Enabled</span><select value={code.enabled ? "true" : "false"} onchange={(e) => { code.enabled = (e.target as HTMLSelectElement).value === "true"; markChanged(); promoConfig = {...promoConfig}; }} class="w-full text-xs bg-zinc-900 border border-zinc-800 rounded px-2 py-1 text-zinc-300"><option value="true">Yes</option><option value="false">No</option></select></div>
              </div>

              <!-- Rewards editor -->
              <div>
                <div class="flex items-center justify-between mb-2">
                  <span class="text-sm font-semibold text-zinc-200 flex items-center gap-2"><Gift size={14} class="text-emerald-400" /> Rewards ({(code.rewards||[]).length})</span>
                  <button onclick={() => addPromoReward(selectedPromo)} class="text-[10px] text-emerald-400 hover:text-emerald-300 flex items-center gap-1"><Plus size={11} /> Add reward</button>
                </div>
                <div class="space-y-2">
                  {#each code.rewards || [] as reward, rIdx}
                    <div class="flex items-center gap-2 bg-zinc-900 border border-zinc-800 rounded-md px-3 py-2">
                      <select value={reward.type || "item"} onchange={(e) => { reward.type = (e.target as HTMLSelectElement).value; markChanged(); }} class="text-xs bg-zinc-800 border border-zinc-700 rounded px-1.5 py-0.5 text-zinc-300 w-20">
                        <option value="item">Item</option>
                        <option value="action">Action</option>
                      </select>
                      {#if reward.type === "action"}
                        <input type="text" value={reward.actionId || ""} onchange={(e) => { reward.actionId = (e.target as HTMLInputElement).value; markChanged(); }} class="flex-1 text-xs font-mono" placeholder="action id" />
                        <input type="text" value={(reward.args || []).join(", ")} onchange={(e) => { reward.args = (e.target as HTMLInputElement).value.split(",").map((s: string) => s.trim()).filter((s: string) => s); markChanged(); }} class="w-32 text-xs font-mono" placeholder="args..." />
                      {:else}
                        <input type="text" value={reward.itemCode || ""} onchange={(e) => { reward.itemCode = (e.target as HTMLInputElement).value; markChanged(); }} class="flex-1 text-xs font-mono" placeholder="game:item-code" />
                        <span class="text-[10px] text-zinc-600">x</span>
                        <input type="number" value={reward.amount || 1} onchange={(e) => { reward.amount = parseInt((e.target as HTMLInputElement).value) || 1; markChanged(); }} class="w-14 text-xs text-center" />
                      {/if}
                      <button onclick={() => removePromoReward(selectedPromo, rIdx)} class="text-zinc-600 hover:text-red-400"><X size={12} /></button>
                    </div>
                  {/each}
                  {#if (code.rewards||[]).length === 0}
                    <div class="text-xs text-zinc-600 italic py-2">{lang === "ru" ? "Нет наград. Нажмите + чтобы добавить." : "No rewards. Click + to add."}</div>
                  {/if}
                </div>
              </div>
            </div>
          {:else}
            <div class="flex-1 flex items-center justify-center text-zinc-600 text-sm">{lang === "ru" ? "Выберите промокод слева" : "Select a promo code"}</div>
          {/if}
        </div>
      </div>

    <!-- QUESTLAND -->
    {:else if tab === "questland"}
      <div class="max-w-3xl space-y-4">
        <div class="flex items-center justify-between">
          <h3 class="text-base font-semibold text-zinc-100 flex items-center gap-2"><Map size={18} class="text-emerald-400" />Quest Lands ({questlandConfigs.length})</h3>
          <button onclick={createNewQuestland} class="flex items-center gap-1 bg-emerald-500/10 hover:bg-emerald-500/20 border border-emerald-500/30 text-emerald-400 px-2.5 py-1 rounded text-xs"><Plus size={12} /> {lang === "ru" ? "Новый регион" : "New Region"}</button>
        </div>

        {#if questlandConfigs.length > 1}
          <div class="flex gap-1 flex-wrap">
            {#each questlandConfigs as ql, idx}
              <button onclick={() => selectedQuestland = idx} class="px-3 py-1.5 rounded-md text-xs font-medium transition-colors {selectedQuestland === idx ? 'bg-emerald-500/10 text-emerald-400 border border-emerald-500/30' : 'bg-zinc-900 text-zinc-400 border border-zinc-800 hover:text-zinc-200'}">
                {ql.path.split(/[\\/]/).pop()?.replace(".json", "") || `Region ${idx + 1}`}
              </button>
            {/each}
          </div>
        {/if}

        {#if questlandConfigs.length > 0}
          {@const ql = questlandConfigs[selectedQuestland]}
          {#if ql}
            <div class="border border-zinc-800 rounded-lg p-4 space-y-4">
              <div class="flex items-center justify-between">
                <span class="text-xs font-mono text-zinc-500">{ql.path.split(/[\\/]/).pop()}</span>
                <button onclick={() => deleteQuestland(selectedQuestland)} class="text-xs text-zinc-600 hover:text-red-400 flex items-center gap-1"><Trash2 size={12} />{lang === "ru" ? "Удалить" : "Delete"}</button>
              </div>

              <div>
                <span class="text-[10px] text-zinc-500 uppercase block mb-1">Allowed Quest Prefixes</span>
                <div class="flex flex-wrap gap-1.5">
                  {#each ql.data.allowedQuestPrefixes || [] as prefix, idx}
                    <div class="flex items-center gap-1 bg-zinc-900 border border-zinc-800 rounded px-2 py-1">
                      <input type="text" value={prefix} onchange={(e) => { ql.data.allowedQuestPrefixes[idx] = (e.target as HTMLInputElement).value; markChanged(); }} class="w-24 text-xs font-mono bg-transparent border-none p-0 focus:ring-0" />
                      <button onclick={() => { ql.data.allowedQuestPrefixes.splice(idx, 1); markChanged(); questlandConfigs = [...questlandConfigs]; }} class="text-zinc-600 hover:text-red-400"><X size={10} /></button>
                    </div>
                  {/each}
                  <button onclick={() => { if (!ql.data.allowedQuestPrefixes) ql.data.allowedQuestPrefixes = []; ql.data.allowedQuestPrefixes.push("prefix"); markChanged(); questlandConfigs = [...questlandConfigs]; }} class="text-[10px] text-emerald-400 border border-dashed border-emerald-500/30 rounded px-2 py-1 hover:bg-emerald-500/10">+ add</button>
                </div>
              </div>

              <div><span class="text-[10px] text-zinc-500 uppercase block mb-1">Enter Actions</span>
                <div class="space-y-1.5 mb-2">
                  {#each parseActions(ql.data.enterAction || "") as action, aIdx}
                    <div class="flex items-center gap-2 bg-zinc-900 border border-zinc-800 rounded px-2.5 py-1.5">
                      <select value={action.type} onchange={(e) => { const acts = parseActions(ql.data.enterAction || ""); acts[aIdx].type = (e.target as HTMLSelectElement).value; ql.data.enterAction = serializeActions(acts); markChanged(); questlandConfigs = [...questlandConfigs]; }} class="text-xs bg-zinc-800 border border-zinc-700 rounded px-1.5 py-0.5 text-zinc-300 w-36">
                        <option value="discover">discover</option><option value="playsound">playsound</option><option value="addplayerattribute">addplayerattribute</option><option value="removeplayerattribute">removeplayerattribute</option><option value="setplayerattribute">setplayerattribute</option><option value="startquest">startquest</option><option value="completequest">completequest</option><option value="custom">custom</option>
                      </select>
                      <input type="text" value={action.args} onchange={(e) => { const acts = parseActions(ql.data.enterAction || ""); acts[aIdx].args = (e.target as HTMLInputElement).value; ql.data.enterAction = serializeActions(acts); markChanged(); questlandConfigs = [...questlandConfigs]; }} class="flex-1 text-xs font-mono" placeholder={getActionPlaceholder(action.type)} />
                      <button onclick={() => { const acts = parseActions(ql.data.enterAction || ""); acts.splice(aIdx, 1); ql.data.enterAction = serializeActions(acts); markChanged(); questlandConfigs = [...questlandConfigs]; }} class="text-zinc-600 hover:text-red-400"><X size={12} /></button>
                    </div>
                  {/each}
                </div>
                <button onclick={() => { ql.data.enterAction = (ql.data.enterAction || "") + (ql.data.enterAction ? "; " : "") + "discover '{message}'"; markChanged(); questlandConfigs = [...questlandConfigs]; }} class="text-[10px] text-emerald-400 border border-dashed border-emerald-500/30 rounded px-2 py-1 hover:bg-emerald-500/10">+ add action</button>
              </div>

              <div><span class="text-[10px] text-zinc-500 uppercase block mb-1">Exit Actions</span>
                <div class="space-y-1.5 mb-2">
                  {#each parseActions(ql.data.exitAction || "") as action, aIdx}
                    <div class="flex items-center gap-2 bg-zinc-900 border border-zinc-800 rounded px-2.5 py-1.5">
                      <select value={action.type} onchange={(e) => { const acts = parseActions(ql.data.exitAction || ""); acts[aIdx].type = (e.target as HTMLSelectElement).value; ql.data.exitAction = serializeActions(acts); markChanged(); questlandConfigs = [...questlandConfigs]; }} class="text-xs bg-zinc-800 border border-zinc-700 rounded px-1.5 py-0.5 text-zinc-300 w-36">
                        <option value="discover">discover</option><option value="playsound">playsound</option><option value="addplayerattribute">addplayerattribute</option><option value="removeplayerattribute">removeplayerattribute</option><option value="setplayerattribute">setplayerattribute</option><option value="startquest">startquest</option><option value="completequest">completequest</option><option value="custom">custom</option>
                      </select>
                      <input type="text" value={action.args} onchange={(e) => { const acts = parseActions(ql.data.exitAction || ""); acts[aIdx].args = (e.target as HTMLInputElement).value; ql.data.exitAction = serializeActions(acts); markChanged(); questlandConfigs = [...questlandConfigs]; }} class="flex-1 text-xs font-mono" placeholder={getActionPlaceholder(action.type)} />
                      <button onclick={() => { const acts = parseActions(ql.data.exitAction || ""); acts.splice(aIdx, 1); ql.data.exitAction = serializeActions(acts); markChanged(); questlandConfigs = [...questlandConfigs]; }} class="text-zinc-600 hover:text-red-400"><X size={12} /></button>
                    </div>
                  {/each}
                </div>
                <button onclick={() => { ql.data.exitAction = (ql.data.exitAction || "") + (ql.data.exitAction ? "; " : "") + "discover '{message}'"; markChanged(); questlandConfigs = [...questlandConfigs]; }} class="text-[10px] text-emerald-400 border border-dashed border-emerald-500/30 rounded px-2 py-1 hover:bg-emerald-500/10">+ add action</button>
              </div>

              <div><span class="text-[10px] text-zinc-500 uppercase block mb-1">Default Exit Message</span><input type="text" value={ql.data.defaultExitMessage || ""} onchange={(e) => { ql.data.defaultExitMessage = (e.target as HTMLInputElement).value; markChanged(); }} class="w-full text-xs" placeholder="lang:key or text" /></div>

              <div>
                <div class="flex items-center justify-between mb-1.5">
                  <span class="text-[10px] text-zinc-500 uppercase">Enter Messages</span>
                  <button onclick={() => addQuestlandMessage(selectedQuestland, "")} class="text-[10px] text-emerald-400 hover:text-emerald-300">+ add zone</button>
                </div>
                <div class="space-y-1.5">
                  {#each Object.entries(ql.data.enterMessages || {}) as [zone, msg]}
                    <div class="flex items-center gap-2">
                      <input type="text" value={zone} onchange={(e) => { const newKey = (e.target as HTMLInputElement).value; const val = ql.data.enterMessages[zone]; delete ql.data.enterMessages[zone]; ql.data.enterMessages[newKey] = val; markChanged(); questlandConfigs = [...questlandConfigs]; }} class="w-32 text-xs font-mono" placeholder="zone-id" />
                      <span class="text-zinc-600 text-[10px]">=</span>
                      <input type="text" value={msg} onchange={(e) => { ql.data.enterMessages[zone] = (e.target as HTMLInputElement).value; markChanged(); }} class="flex-1 text-xs" placeholder="Enter message key" />
                      <button onclick={() => removeQuestlandMessage(selectedQuestland, zone)} class="text-zinc-600 hover:text-red-400"><X size={12} /></button>
                    </div>
                  {/each}
                </div>
              </div>
            </div>
          {/if}
        {:else}
          <p class="text-sm text-zinc-500">{lang === "ru" ? "Нет конфигов QuestLand. Создайте первый регион." : "No QuestLand configs. Create your first region."}</p>
        {/if}
      </div>

    <!-- QUIZ -->
    {:else if tab === "quiz" && quizConfigs.length > 0}
      <div class="max-w-3xl space-y-4">
        <h3 class="text-base font-semibold text-zinc-100 flex items-center gap-2"><HelpCircle size={18} class="text-blue-400" />Quizzes ({quizConfigs.length})</h3>
        {#each quizConfigs as quiz, qIdx}
          <div class="border border-zinc-800 rounded-lg p-4 space-y-4">
            <div class="flex items-center justify-between">
              <span class="font-mono text-sm text-blue-400 font-semibold">{quiz.data.id}</span>
              <span class="text-[10px] text-zinc-600">{quiz.path.split(/[\\/]/).pop()}</span>
            </div>

            <div class="grid grid-cols-2 lg:grid-cols-4 gap-3">
              <div><span class="text-[10px] text-zinc-500 uppercase block mb-0.5">ID</span><input type="text" value={quiz.data.id} onchange={(e) => { quiz.data.id = (e.target as HTMLInputElement).value; markChanged(); }} class="w-full text-xs font-mono" /></div>
              <div><span class="text-[10px] text-zinc-500 uppercase block mb-0.5">Questions</span><input type="number" value={quiz.data.questionCount} onchange={(e) => { quiz.data.questionCount = parseInt((e.target as HTMLInputElement).value) || 1; markChanged(); }} class="w-full text-xs" /></div>
              <div><span class="text-[10px] text-zinc-500 uppercase block mb-0.5">Needed Correct</span><input type="number" value={quiz.data.neededCorrect} onchange={(e) => { quiz.data.neededCorrect = parseInt((e.target as HTMLInputElement).value) || 1; markChanged(); }} class="w-full text-xs" /></div>
              <div><span class="text-[10px] text-zinc-500 uppercase block mb-0.5">Score Attribute</span><input type="text" value={quiz.data.scoreAttributeKey || ""} onchange={(e) => { quiz.data.scoreAttributeKey = (e.target as HTMLInputElement).value; markChanged(); }} class="w-full text-xs font-mono" placeholder="domain:key" /></div>
            </div>

            <!-- Correct Options as visual buttons -->
            <div>
              <span class="text-[10px] text-zinc-500 uppercase block mb-1.5">{lang === "ru" ? "Правильные ответы (по вопросам)" : "Correct Answers (per question)"}</span>
              <div class="flex flex-wrap gap-1.5">
                {#each quiz.data.correctOptions || [] as opt, oIdx}
                  <div class="flex items-center gap-1 bg-blue-500/10 border border-blue-500/30 rounded px-2 py-1">
                    <span class="text-[10px] text-zinc-500">Q{oIdx + 1}:</span>
                    <input type="number" value={opt} onchange={(e) => { quiz.data.correctOptions[oIdx] = parseInt((e.target as HTMLInputElement).value) || 0; markChanged(); }} class="w-8 text-xs text-center bg-transparent border-none p-0 text-blue-400 font-semibold focus:ring-0" />
                    <button onclick={() => { quiz.data.correctOptions.splice(oIdx, 1); markChanged(); quizConfigs = [...quizConfigs]; }} class="text-zinc-600 hover:text-red-400"><X size={10} /></button>
                  </div>
                {/each}
                <button onclick={() => { if (!quiz.data.correctOptions) quiz.data.correctOptions = []; quiz.data.correctOptions.push(1); markChanged(); quizConfigs = [...quizConfigs]; }} class="text-[10px] text-emerald-400 border border-dashed border-emerald-500/30 rounded px-2 py-1 hover:bg-emerald-500/10">+ Q{(quiz.data.correctOptions||[]).length + 1}</button>
              </div>
            </div>

            <!-- Score Thresholds as visual -->
            <div>
              <span class="text-[10px] text-zinc-500 uppercase block mb-1.5">{lang === "ru" ? "Пороги результатов (очки)" : "Result Thresholds (score)"}</span>
              <div class="flex flex-wrap gap-1.5">
                {#each quiz.data.resultBodyScoreThresholds || [] as thr, tIdx}
                  <div class="flex items-center gap-1 bg-amber-500/10 border border-amber-500/30 rounded px-2 py-1">
                    <span class="text-[10px] text-zinc-500">{lang === "ru" ? "Ур" : "Lv"}{tIdx + 1}:</span>
                    <input type="number" value={thr} onchange={(e) => { quiz.data.resultBodyScoreThresholds[tIdx] = parseInt((e.target as HTMLInputElement).value) || 0; markChanged(); }} class="w-10 text-xs text-center bg-transparent border-none p-0 text-amber-400 font-semibold focus:ring-0" />
                    <button onclick={() => { quiz.data.resultBodyScoreThresholds.splice(tIdx, 1); markChanged(); quizConfigs = [...quizConfigs]; }} class="text-zinc-600 hover:text-red-400"><X size={10} /></button>
                  </div>
                {/each}
                <button onclick={() => { if (!quiz.data.resultBodyScoreThresholds) quiz.data.resultBodyScoreThresholds = []; const last = quiz.data.resultBodyScoreThresholds[quiz.data.resultBodyScoreThresholds.length - 1] || 0; quiz.data.resultBodyScoreThresholds.push(last + 3); markChanged(); quizConfigs = [...quizConfigs]; }} class="text-[10px] text-emerald-400 border border-dashed border-emerald-500/30 rounded px-2 py-1 hover:bg-emerald-500/10">+ threshold</button>
              </div>
              <div class="text-[10px] text-zinc-600 mt-1">{lang === "ru" ? "Игрок получает уровень результата если набрал >= порога очков" : "Player gets result level if score >= threshold"}</div>
            </div>
          </div>
        {/each}
      </div>

    {:else}
      <div class="text-sm text-zinc-500 italic">{lang === "ru" ? "Конфиг не найден" : "Config not found"}</div>
    {/if}
  </div>
</div>
