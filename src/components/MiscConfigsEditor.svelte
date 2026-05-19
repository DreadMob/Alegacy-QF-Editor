<script lang="ts">
  import { RefreshCw, Save, Plus, X, AlertCircle, Settings, Shuffle, Ticket, Map, HelpCircle, Trash2 } from "@lucide/svelte";
  import { saveJsonFile } from "../lib/fileService";
  import { t, type Lang } from "../lib/i18n";

  interface Props { modPath: string; lang: Lang; }
  let { modPath, lang }: Props = $props();

  let tab = $state<"reroll" | "promo" | "questland" | "quiz">("reroll");
  let loading = $state(false);
  let error = $state("");
  let unsaved = $state(false);
  let saveStatus = $state("");

  // Reroll
  let rerollConfig = $state<any>(null);
  let rerollPath = $state("");
  // Promo
  let promoConfig = $state<any>(null);
  let promoPath = $state("");
  // QuestLand
  let questlandConfig = $state<any>(null);
  let questlandPath = $state("");
  // Quiz
  let quizConfigs = $state<{ path: string; data: any }[]>([]);
  let selectedQuiz = $state<number>(0);

  async function load() {
    if (!modPath) return;
    loading = true; error = "";
    try {
      const api = window.electronAPI;
      const assetsPath = await api.joinPath(modPath, "assets");
      const dirs = await api.readDir(assetsPath);
      for (const d of dirs.entries.filter((e: any) => e.isDirectory)) {
        const base = await api.joinPath(assetsPath, d.name, "config");
        // Reroll
        const rp = await api.joinPath(base, "rerollconfig.json");
        if (await api.exists(rp)) { rerollConfig = JSON.parse((await api.readTextFile(rp)).replace(/^\uFEFF/, "")); rerollPath = rp; }
        // Promo
        const pp = await api.joinPath(base, "promocodes.json");
        if (await api.exists(pp)) { promoConfig = JSON.parse((await api.readTextFile(pp)).replace(/^\uFEFF/, "")); promoPath = pp; }
        // QuestLand
        const ql = await api.joinPath(base, "questland.json");
        if (await api.exists(ql)) { questlandConfig = JSON.parse((await api.readTextFile(ql)).replace(/^\uFEFF/, "")); questlandPath = ql; }
        // Quizzes
        const qzPath = await api.joinPath(base, "quizzes");
        if (await api.exists(qzPath)) {
          const files = await api.findJsonFiles(qzPath);
          const parsed = await api.readJsonFiles(files);
          for (const { path, data, error: err } of parsed) { if (!err && data?.id) quizConfigs.push({ path, data }); }
        }
      }
    } catch (e: any) { error = e?.message || e; }
    loading = false;
  }

  function markChanged() { unsaved = true; }

  async function save() {
    saveStatus = "...";
    try {
      if (rerollConfig && rerollPath) await saveJsonFile(rerollPath, rerollConfig, false);
      if (promoConfig && promoPath) await saveJsonFile(promoPath, promoConfig, false);
      if (questlandConfig && questlandPath) await saveJsonFile(questlandPath, questlandConfig, false);
      for (const q of quizConfigs) await saveJsonFile(q.path, q.data, false);
      unsaved = false; saveStatus = t("bosses.saved", lang); setTimeout(() => saveStatus = "", 3000);
    } catch (e: any) { saveStatus = `Error: ${e?.message || e}`; }
  }

  // Reroll helpers
  function addRerollGroup() { if (!rerollConfig) return; rerollConfig.rerollGroups.push({ id: "new-group", name: "New", itemsRequired: 2, applyQuality: false, rewardItems: [] }); markChanged(); rerollConfig = { ...rerollConfig }; }
  function removeRerollGroup(idx: number) { if (!rerollConfig) return; rerollConfig.rerollGroups.splice(idx, 1); markChanged(); rerollConfig = { ...rerollConfig }; }

  // Promo helpers
  function addPromoCode() { if (!promoConfig) return; promoConfig.codes.push({ code: "new_code", type: "personal", rewards: [], message: "", enabled: true }); markChanged(); promoConfig = { ...promoConfig }; }
  function removePromoCode(idx: number) { if (!promoConfig) return; promoConfig.codes.splice(idx, 1); markChanged(); promoConfig = { ...promoConfig }; }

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
      {#if unsaved}<button onclick={save} class="flex items-center gap-1.5 bg-blue-500/10 hover:bg-blue-500/20 border border-blue-500/30 text-blue-400 px-3 py-1.5 rounded-md text-xs font-medium transition-colors"><Save size={13} /></button>{/if}
    </div>
  </div>
  {#if saveStatus}<div class="px-6 py-1.5 text-xs text-emerald-400 bg-emerald-500/5 border-b border-emerald-500/20">{saveStatus}</div>{/if}
  {#if error}<div class="mx-6 mt-3 flex items-start gap-2 bg-red-500/10 border border-red-500/30 rounded-md p-3 text-sm text-red-400"><AlertCircle size={16} class="shrink-0 mt-0.5" /><span>{error}</span></div>{/if}

  <div class="flex-1 overflow-y-auto p-6">
    {#if tab === "reroll" && rerollConfig}
      <div class="max-w-3xl space-y-4">
        <div class="flex items-center justify-between"><h3 class="text-base font-semibold text-zinc-100 flex items-center gap-2"><Shuffle size={18} class="text-amber-400" />Reroll Groups ({rerollConfig.rerollGroups.length})</h3><button onclick={addRerollGroup} class="flex items-center gap-1 bg-emerald-500/10 hover:bg-emerald-500/20 border border-emerald-500/30 text-emerald-400 px-2.5 py-1 rounded text-xs"><Plus size={12} /></button></div>
        {#each rerollConfig.rerollGroups as group, idx}
          <div class="border border-zinc-800 rounded-lg p-4 space-y-3">
            <div class="flex items-center justify-between"><span class="font-mono text-sm text-zinc-200">{group.id}</span><button onclick={() => removeRerollGroup(idx)} class="text-zinc-500 hover:text-red-400"><Trash2 size={13} /></button></div>
            <div class="grid grid-cols-3 gap-3">
              <div><label class="text-[10px] text-zinc-500 uppercase">ID</label><input type="text" value={group.id} onchange={(e) => { group.id = (e.target as HTMLInputElement).value; markChanged(); }} class="w-full text-xs font-mono mt-0.5" /></div>
              <div><label class="text-[10px] text-zinc-500 uppercase">Name</label><input type="text" value={group.name} onchange={(e) => { group.name = (e.target as HTMLInputElement).value; markChanged(); }} class="w-full text-xs mt-0.5" /></div>
              <div><label class="text-[10px] text-zinc-500 uppercase">Items Required</label><input type="number" value={group.itemsRequired} onchange={(e) => { group.itemsRequired = parseInt((e.target as HTMLInputElement).value) || 2; markChanged(); }} class="w-full text-xs mt-0.5" /></div>
            </div>
            <div><label class="text-[10px] text-zinc-500 uppercase">Reward Items</label><textarea value={(group.rewardItems || []).join("\n")} onchange={(e) => { group.rewardItems = (e.target as HTMLTextAreaElement).value.split("\n").filter(s => s.trim()); markChanged(); }} class="w-full text-xs font-mono mt-0.5 min-h-[50px] resize-y" placeholder="one item per line"></textarea></div>
          </div>
        {/each}
        {#if rerollConfig.questToGroupMapping}
          <div class="border border-zinc-800 rounded-lg p-4">
            <h4 class="text-sm font-semibold text-zinc-100 mb-2">Quest → Group Mapping</h4>
            <textarea value={JSON.stringify(rerollConfig.questToGroupMapping, null, 2)} onchange={(e) => { try { rerollConfig.questToGroupMapping = JSON.parse((e.target as HTMLTextAreaElement).value); markChanged(); } catch {} }} class="w-full text-xs font-mono min-h-[80px] resize-y"></textarea>
          </div>
        {/if}
      </div>

    {:else if tab === "promo" && promoConfig}
      <div class="max-w-3xl space-y-4">
        <div class="flex items-center justify-between"><h3 class="text-base font-semibold text-zinc-100 flex items-center gap-2"><Ticket size={18} class="text-purple-400" />Promo Codes ({promoConfig.codes.length})</h3><button onclick={addPromoCode} class="flex items-center gap-1 bg-emerald-500/10 hover:bg-emerald-500/20 border border-emerald-500/30 text-emerald-400 px-2.5 py-1 rounded text-xs"><Plus size={12} /></button></div>
        {#each promoConfig.codes as code, idx}
          <div class="border border-zinc-800 rounded-lg p-4 space-y-3 {code.enabled ? '' : 'opacity-50'}">
            <div class="flex items-center justify-between">
              <span class="font-mono text-sm text-purple-400 font-semibold">{code.code}</span>
              <div class="flex items-center gap-2">
                <label class="flex items-center gap-1.5 text-xs text-zinc-400"><input type="checkbox" checked={code.enabled} onchange={(e) => { code.enabled = (e.target as HTMLInputElement).checked; markChanged(); }} />enabled</label>
                <button onclick={() => removePromoCode(idx)} class="text-zinc-500 hover:text-red-400"><Trash2 size={13} /></button>
              </div>
            </div>
            <div class="grid grid-cols-3 gap-3">
              <div><label class="text-[10px] text-zinc-500 uppercase">Code</label><input type="text" value={code.code} onchange={(e) => { code.code = (e.target as HTMLInputElement).value; markChanged(); }} class="w-full text-xs font-mono mt-0.5" /></div>
              <div><label class="text-[10px] text-zinc-500 uppercase">Type</label><select value={code.type} onchange={(e) => { code.type = (e.target as HTMLSelectElement).value; markChanged(); }} class="w-full text-xs mt-0.5 bg-zinc-900 border border-zinc-800 rounded px-2 py-1 text-zinc-300"><option value="personal">personal</option><option value="global">global</option><option value="single">single</option></select></div>
              <div><label class="text-[10px] text-zinc-500 uppercase">Message</label><input type="text" value={code.message || ""} onchange={(e) => { code.message = (e.target as HTMLInputElement).value; markChanged(); }} class="w-full text-xs font-mono mt-0.5" /></div>
            </div>
            <div><label class="text-[10px] text-zinc-500 uppercase">Rewards (JSON)</label><textarea value={JSON.stringify(code.rewards || [], null, 1)} onchange={(e) => { try { code.rewards = JSON.parse((e.target as HTMLTextAreaElement).value); markChanged(); } catch {} }} class="w-full text-xs font-mono mt-0.5 min-h-[40px] resize-y"></textarea></div>
          </div>
        {/each}
      </div>

    {:else if tab === "questland" && questlandConfig}
      <div class="max-w-3xl space-y-4">
        <h3 class="text-base font-semibold text-zinc-100 flex items-center gap-2"><Map size={18} class="text-emerald-400" />Quest Land</h3>
        <div><label class="text-[10px] text-zinc-500 uppercase">Allowed Quest Prefixes</label><input type="text" value={(questlandConfig.allowedQuestPrefixes || []).join(", ")} onchange={(e) => { questlandConfig.allowedQuestPrefixes = (e.target as HTMLInputElement).value.split(",").map((s: string) => s.trim()).filter((s: string) => s); markChanged(); }} class="w-full text-xs font-mono mt-0.5" /></div>
        <div><label class="text-[10px] text-zinc-500 uppercase">Enter Action</label><textarea value={questlandConfig.enterAction || ""} onchange={(e) => { questlandConfig.enterAction = (e.target as HTMLTextAreaElement).value; markChanged(); }} class="w-full text-xs font-mono mt-0.5 min-h-[50px] resize-y"></textarea></div>
        <div><label class="text-[10px] text-zinc-500 uppercase">Exit Action</label><textarea value={questlandConfig.exitAction || ""} onchange={(e) => { questlandConfig.exitAction = (e.target as HTMLTextAreaElement).value; markChanged(); }} class="w-full text-xs font-mono mt-0.5 min-h-[50px] resize-y"></textarea></div>
        <div><label class="text-[10px] text-zinc-500 uppercase">Default Exit Message</label><input type="text" value={questlandConfig.defaultExitMessage || ""} onchange={(e) => { questlandConfig.defaultExitMessage = (e.target as HTMLInputElement).value; markChanged(); }} class="w-full text-xs font-mono mt-0.5" /></div>
        <div><label class="text-[10px] text-zinc-500 uppercase">Enter Messages (JSON)</label><textarea value={JSON.stringify(questlandConfig.enterMessages || {}, null, 2)} onchange={(e) => { try { questlandConfig.enterMessages = JSON.parse((e.target as HTMLTextAreaElement).value); markChanged(); } catch {} }} class="w-full text-xs font-mono mt-0.5 min-h-[60px] resize-y"></textarea></div>
      </div>

    {:else if tab === "quiz" && quizConfigs.length > 0}
      <div class="max-w-3xl space-y-4">
        <h3 class="text-base font-semibold text-zinc-100 flex items-center gap-2"><HelpCircle size={18} class="text-blue-400" />Quizzes ({quizConfigs.length})</h3>
        {#each quizConfigs as quiz, idx}
          <div class="border border-zinc-800 rounded-lg p-4 space-y-3">
            <div class="font-mono text-sm text-blue-400">{quiz.data.id}</div>
            <div class="grid grid-cols-3 gap-3">
              <div><label class="text-[10px] text-zinc-500 uppercase">Questions</label><input type="number" value={quiz.data.questionCount} onchange={(e) => { quiz.data.questionCount = parseInt((e.target as HTMLInputElement).value) || 1; markChanged(); }} class="w-full text-xs mt-0.5" /></div>
              <div><label class="text-[10px] text-zinc-500 uppercase">Needed Correct</label><input type="number" value={quiz.data.neededCorrect} onchange={(e) => { quiz.data.neededCorrect = parseInt((e.target as HTMLInputElement).value) || 1; markChanged(); }} class="w-full text-xs mt-0.5" /></div>
              <div><label class="text-[10px] text-zinc-500 uppercase">Score Key</label><input type="text" value={quiz.data.scoreAttributeKey || ""} onchange={(e) => { quiz.data.scoreAttributeKey = (e.target as HTMLInputElement).value; markChanged(); }} class="w-full text-xs font-mono mt-0.5" /></div>
            </div>
            <div><label class="text-[10px] text-zinc-500 uppercase">Correct Options (comma-separated)</label><input type="text" value={(quiz.data.correctOptions || []).join(", ")} onchange={(e) => { quiz.data.correctOptions = (e.target as HTMLInputElement).value.split(",").map((s: string) => parseInt(s.trim())).filter((n: number) => !isNaN(n)); markChanged(); }} class="w-full text-xs font-mono mt-0.5" /></div>
            <div><label class="text-[10px] text-zinc-500 uppercase">Score Thresholds</label><input type="text" value={(quiz.data.resultBodyScoreThresholds || []).join(", ")} onchange={(e) => { quiz.data.resultBodyScoreThresholds = (e.target as HTMLInputElement).value.split(",").map((s: string) => parseInt(s.trim())).filter((n: number) => !isNaN(n)); markChanged(); }} class="w-full text-xs font-mono mt-0.5" /></div>
          </div>
        {/each}
      </div>

    {:else}
      <div class="text-sm text-zinc-500 italic">{lang === "ru" ? "Конфиг не найден" : "Config not found"}</div>
    {/if}
  </div>
</div>
