import { invoke } from "@tauri-apps/api/core";
import { open } from "@tauri-apps/plugin-dialog";
import { createNpcTemplate, createQuestTemplate } from "./templates";
import type { DialogueEntry } from "./npcDialogue";
import { normalizeQuest } from "./questNormalize";
import type { ItemConfigFile } from "./types";

// ─── Thin wrapper over Rust backend ─────────────────────────────────────────
// All business logic lives in Rust. Frontend only calls invoke().

export const api = {
  loadPackReadErrors: (modPath: string) =>
    invoke<{ path: string; message: string }[]>("load_pack_read_errors", { modPath }),
  getDefaultQuestsRoot: () => invoke<string | null>("get_default_quests_root"),

  openFolder: async () => {
    const result = await open({ directory: true, title: "Select quest pack folder" });
    return result as string | null;
  },

  loadQuestPacks: (questsRoot: string) =>
    invoke<{ name: string; path: string }[]>("load_quest_packs", { questsRoot }),

  /** Whatever folder the user picked → the folder holding the packs (+ the pack it was inside), or why not. */
  resolvePackFolder: (selected: string) =>
    invoke<{ root: string | null; pack: string | null; problem: "zips" | "nopacks" | null }>("resolve_pack_folder", { selected }),

  backupFolder: () => invoke<string>("backup_folder"),

  loadItems: (modPath: string) =>
    invoke<{ path: string; folder: string; item: any }[]>("load_items", { modPath }),

  loadBosses: (modPath: string) =>
    invoke<{ path: string; folder: string; data: any }[]>("load_bosses", { modPath }),

  /** Quests come back in the long form (action strings / named args expanded, see questNormalize). */
  loadQuests: (modPath: string) =>
    invoke<{ path: string; category: string; data: any }[]>("load_quests", { modPath })
      .then((list) => list.map((q) => ({ ...q, data: normalizeQuest(q.data) }))),

  loadNpcs: (modPath: string) =>
    invoke<{ path: string; domain: string; code: string; quest_giver: any | null; data: any }[]>("load_npcs", { modPath }),

  /** All pack asset codes (domain:code) from itemtypes/, blocktypes/, entities/. */
  listAssetCodes: (modPath: string) =>
    invoke<string[]>("list_asset_codes", { modPath }),

  loadDialogues: (modPath: string) =>
    invoke<DialogueEntry[]>("load_dialogues", { modPath }),

  loadReputation: (modPath: string) =>
    invoke<[string, any] | null>("load_reputation", { modPath }),

  loadQuality: (modPath: string) =>
    invoke<[string, any] | null>("load_quality", { modPath }),

  loadLocalization: (modPath: string) =>
    invoke<{ path: string; domain: string; relative_path: string; locale: string; data: any }[]>("load_localization", { modPath }),

  loadMiscConfigs: (modPath: string) =>
    invoke<{ reroll: [string, any] | null; promo: [string, any] | null; questlands: [string, any][]; quizzes: [string, any][] }>("load_misc_configs", { modPath }),

  loadAchievements: (modPath: string) =>
    invoke<{ path: string; data: any }[]>("load_achievements", { modPath }),

  loadShops: (modPath: string) =>
    invoke<{ path: string; data: any }[]>("load_shops", { modPath }),

  loadPrivateShops: (modPath: string) =>
    invoke<{ path: string; data: any }[]>("load_private_shops", { modPath }),

  loadProgression: (modPath: string) =>
    invoke<{ path: string; data: any }[]>("load_progression", { modPath }),


  loadModifiers: (modPath: string) =>
    invoke<{ path: string; data: any }[]>("load_modifiers", { modPath }),

  loadTitles: (modPath: string) =>
    invoke<{ path: string; data: any }[]>("load_titles", { modPath }),

  loadChallenges: (modPath: string) =>
    invoke<{ path: string; data: any }[]>("load_challenges", { modPath }),

  loadRunes: (modPath: string) =>
    invoke<{ path: string; data: any }[]>("load_runes", { modPath }),

  loadSeasonPass: (modPath: string) =>
    invoke<{ path: string; data: any }[]>("load_seasonpass", { modPath }),

  loadAltars: (modPath: string) =>
    invoke<{ blocks: { path: string; data: any }[]; books: { path: string; data: any }[] }>("load_altars", { modPath }),

  loadEncounters: (modPath: string) =>
    invoke<{ path: string; data: any }[]>("load_encounters", { modPath }),

  loadGuiConfigs: (modPath: string) =>
    invoke<{ path: string; data: any }[]>("load_gui_configs", { modPath }),

  loadMobDisplayNames: (modPath: string) =>
    invoke<{ path: string; data: any } | null>("load_mob_display_names", { modPath }),

  loadCustomIcons: (modPath: string) =>
    invoke<{ path: string; data: any } | null>("load_custom_icons", { modPath }),

  loadInfogui: (modPath: string) =>
    invoke<{ path: string; data: any } | null>("load_infogui", { modPath }),

  loadAnalytics: (modPath: string) =>
    invoke<{
      item_count: number; boss_count: number; quest_count: number;
      boss_hp_values: number[]; quests_by_category: Record<string, number>;
      items_by_folder: Record<string, number>; attribute_usage: Record<string, number>;
      attribute_ranges: Record<string, [number, number, number]>;
    }>("load_analytics", { modPath }),

  saveJsonFile: (filePath: string, data: any, createBackup = true) =>
    invoke<void>("save_json_file", { filePath, data, createBackup }),

  loadFrameworkConfigs: (frameworkPath: string) =>
    invoke<{ path: string; relative_path: string; data: any; shipped_default: boolean }[]>("load_framework_configs", { frameworkPath }),

  loadCoreConfig: (frameworkPath: string) =>
    invoke<{ path: string; data: any } | null>("load_core_config", { frameworkPath }),

  readTextFile: (filePath: string) =>
    invoke<string>("read_text_file", { filePath }),


  // Snapshots & Patchnotes
  createSnapshot: (modPath: string, label: string) =>
    invoke<{ id: string; label: string; timestamp: string; item_count: number; boss_count: number; quest_count: number }>("create_snapshot", { modPath, label }),

  listSnapshots: (modPath: string) =>
    invoke<{ id: string; label: string; timestamp: string; item_count: number; boss_count: number; quest_count: number }[]>("list_snapshots", { modPath }),

  deleteSnapshot: (modPath: string, snapshotId: string) =>
    invoke<void>("delete_snapshot", { modPath, snapshotId }),

  generatePatchnote: (modPath: string, fromSnapshot: string, toSnapshot: string | null, lang: string) =>
    invoke<string>("generate_patchnote", { modPath, fromSnapshot, toSnapshot, lang }),

  generatePatchnoteFromZip: (modPath: string, zipPath: string, lang: string) =>
    invoke<string>("generate_patchnote_from_zip", { modPath, zipPath, lang }),

  // ─── Quest Pack Builder ─────────────────────────────────────────────────────

  createQuestPack: (questsRoot: string, packName: string, domain: string) =>
    invoke<string>("create_quest_pack", { questsRoot, packName, domain }),

  createTemplateQuestPack: async (questsRoot: string, packName: string, domain: string, npcCode: string, npcName: string, questId: string, questTitle: string) => {
    const modPath = await api.createQuestPack(questsRoot, packName, domain);
    const fullQuestId = `${domain}:${questId}`;
    const npc = createNpcTemplate(npcCode, "questgiver", { name: npcName, withDialogue: true });
    npc.server.behaviors.find((b: { code: string }) => b.code === "questgiver").quests = [fullQuestId];

    const greeting = `dialogue-${npcCode}-greeting`;
    const work = `dialogue-${npcCode}-work`;
    const dialogue = { components: [
      { code: "greeting", owner: "npc", type: "talk", text: [{ value: `${domain}:${greeting}` }], jumpTo: "options" },
      { code: "options", owner: "player", type: "talk", text: [{ value: `${domain}:${work}`, jumpTo: "quests" }] },
      { code: "quests", owner: "npc", type: "talk", trigger: "openquests", text: [] },
    ] };
    await api.createNpcFiles(modPath, npcCode, npc, dialogue);

    const quest = createQuestTemplate(fullQuestId, "gather");
    quest.gatherObjectives = [{ validCodes: ["game:stick"], demand: 5 }];
    quest.itemRewards = [{ itemCode: "game:flint", amount: 1 }];
    await api.createQuestFile(modPath, "main", questId, quest);

    const langPath = `${modPath}/assets/${domain}/lang`;
    await Promise.all([
      api.createJsonFile(`${langPath}/en.json`, {
        [greeting]: "Hello, traveler! Could you bring me five sticks?",
        [work]: "What work do you have?",
        [`${questId}-title`]: questTitle,
        [`${questId}-desc`]: "Bring five sticks to the quest giver.",
      }),
      api.createJsonFile(`${langPath}/ru.json`, {
        [greeting]: "Привет, путник! Принесёшь мне пять палок?",
        [work]: "Какая у тебя есть работа?",
        [`${questId}-title`]: questTitle,
        [`${questId}-desc`]: "Принесите квестодателю пять палок.",
      }),
    ]);
    return modPath;
  },

  createJsonFile: (filePath: string, data: any) =>
    invoke<void>("create_json_file", { filePath, data }),

  deleteJsonFile: (filePath: string) =>
    invoke<void>("delete_json_file", { filePath }),


  checkFileExists: (filePath: string) =>
    invoke<boolean>("check_file_exists", { filePath }),

  addLocalizationKey: (modPath: string, key: string, defaultValue = "") =>
    invoke<number>("add_localization_key", { modPath, key, defaultValue }),

  exportQuestPack: (modPath: string, outputPath: string) =>
    invoke<string>("export_quest_pack", { modPath, outputPath }),

  createQuestFile: (modPath: string, category: string, id: string, data: any) =>
    invoke<string>("create_quest_file", { modPath, category, id, data }),

  createEncounterFile: (modPath: string, id: string, data: any) =>
    invoke<string>("create_encounter_file", { modPath, id, data }),

  createBossFile: (modPath: string, code: string, data: any) =>
    invoke<string>("create_boss_file", { modPath, code, data }),

  createNpcFiles: (modPath: string, code: string, npcData: any, dialogueData: any | null) =>
    invoke<{ npc_path: string; dialogue_path: string | null }>("create_npc_files", {
      modPath,
      code,
      npcData,
      dialogueData,
    }),

  createRunesFile: (modPath: string, data: any, name?: string) =>
    invoke<string>("create_runes_file", { modPath, data, name }),

  createSeasonPassFile: (modPath: string, data: any) =>
    invoke<string>("create_seasonpass_file", { modPath, data }),

  createQuestlandFile: (modPath: string, suggestedIndex: number, data: any) =>
    invoke<string>("create_questland_file", { modPath, suggestedIndex, data }),

  getDefaultItemConfigPath: (modPath: string) =>
    invoke<string>("get_default_item_config_path", { modPath }),

  savePatchnoteFile: (modPath: string, dateIso: string, content: string) =>
    invoke<string>("save_patchnote_file", { modPath, dateIso, content }),

  importJsonIntoMod: (modPath: string, sourceFilePath: string) =>
    invoke<string>("import_json_into_mod", { modPath, sourceFilePath }),

  createLangFile: (modPath: string, mode: string, fileName: string, locales: string[]) =>
    invoke<string[]>("create_lang_file", { modPath, mode, fileName, locales }),

  scanShapes: (rootPath: string) =>
    invoke<{ domain: string; path: string; category: string; name: string }[]>("scan_shapes", { rootPath }),

  findVsGamePath: () =>
    invoke<string | null>("find_vs_game_path"),
};

// No more window.electronAPI — all components use api directly

// Re-export for components that import from here
export async function openFolderDialog(): Promise<string | null> {
  return api.openFolder();
}

// Legacy functions — now just call Rust
export async function loadItemConfigs(modPath: string) {
  const { files } = await invoke<{ files: { path: string; data: ItemConfigFile }[] }>(
    "load_config_set", { modPath, name: "itemconfig" },
  );
  return files.filter(file => Array.isArray(file.data?.actionItems));
}

export async function loadBossEntities(modPath: string) {
  return api.loadBosses(modPath);
}

export async function loadQuestConfigs(modPath: string) {
  return api.loadQuests(modPath);
}

export async function saveJsonFile(filePath: string, data: any, createBackup = true) {
  return api.saveJsonFile(filePath, data, createBackup);
}

export { parseJsonText, relaxJson } from "./jsonText";
