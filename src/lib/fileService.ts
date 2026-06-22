import { invoke } from "@tauri-apps/api/core";
import { open } from "@tauri-apps/plugin-dialog";

// ─── Thin wrapper over Rust backend ─────────────────────────────────────────
// All business logic lives in Rust. Frontend only calls invoke().

export const api = {
  getDefaultQuestsRoot: () => invoke<string | null>("get_default_quests_root"),

  openFolder: async () => {
    const result = await open({ directory: true, title: "Select quest pack folder" });
    return result as string | null;
  },

  loadQuestPacks: (questsRoot: string) =>
    invoke<{ name: string; path: string }[]>("load_quest_packs", { questsRoot }),

  loadItems: (modPath: string) =>
    invoke<{ path: string; folder: string; item: any }[]>("load_items", { modPath }),

  loadBosses: (modPath: string) =>
    invoke<{ path: string; folder: string; data: any }[]>("load_bosses", { modPath }),

  loadQuests: (modPath: string) =>
    invoke<{ path: string; category: string; data: any }[]>("load_quests", { modPath }),

  loadBossHunts: (modPath: string) =>
    invoke<{ path: string; data: any }[]>("load_boss_hunts", { modPath }),

  loadNpcs: (modPath: string) =>
    invoke<{ path: string; code: string; quest_giver: any | null; data: any }[]>("load_npcs", { modPath }),

  loadDialogues: (modPath: string) =>
    invoke<{ path: string; name: string; data: any }[]>("load_dialogues", { modPath }),

  loadHollowTrials: (modPath: string) =>
    invoke<{ path: string; data: any }[]>("load_hollow_trials", { modPath }),

  loadReputation: (modPath: string) =>
    invoke<[string, any] | null>("load_reputation", { modPath }),

  loadQuality: (modPath: string) =>
    invoke<[string, any] | null>("load_quality", { modPath }),

  loadLocalization: (modPath: string) =>
    invoke<{ path: string; relative_path: string; locale: string; data: any }[]>("load_localization", { modPath }),

  loadMiscConfigs: (modPath: string) =>
    invoke<{ reroll: [string, any] | null; promo: [string, any] | null; questlands: [string, any][]; quizzes: [string, any][] }>("load_misc_configs", { modPath }),

  loadAchievements: (modPath: string) =>
    invoke<{ path: string; data: any }[]>("load_achievements", { modPath }),

  loadShops: (modPath: string) =>
    invoke<{ path: string; data: any }[]>("load_shops", { modPath }),

  loadPrivateShops: (modPath: string) =>
    invoke<{ path: string; data: any }[]>("load_private_shops", { modPath }),

  loadWorldEvents: (modPath: string) =>
    invoke<{ path: string; data: any }[]>("load_world_events", { modPath }),

  loadProgression: (modPath: string) =>
    invoke<{ path: string; data: any }[]>("load_progression", { modPath }),

  loadRanks: (modPath: string) =>
    invoke<{ path: string; data: any }[]>("load_ranks", { modPath }),

  loadModifiers: (modPath: string) =>
    invoke<{ path: string; data: any }[]>("load_modifiers", { modPath }),

  loadTitles: (modPath: string) =>
    invoke<{ path: string; data: any }[]>("load_titles", { modPath }),

  loadChallenges: (modPath: string) =>
    invoke<{ path: string; data: any }[]>("load_challenges", { modPath }),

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
      item_count: number; boss_count: number; quest_count: number; boss_hunt_count: number;
      boss_hp_values: number[]; quests_by_category: Record<string, number>;
      items_by_folder: Record<string, number>; attribute_usage: Record<string, number>;
      attribute_ranges: Record<string, [number, number, number]>;
    }>("load_analytics", { modPath }),

  saveJsonFile: (filePath: string, data: any, createBackup = true) =>
    invoke<void>("save_json_file", { filePath, data, createBackup }),

  readTextFile: (filePath: string) =>
    invoke<string>("read_text_file", { filePath }),

  writeTextFile: (filePath: string, content: string) =>
    invoke<void>("write_text_file", { filePath, content }),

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

  createJsonFile: (filePath: string, data: any) =>
    invoke<void>("create_json_file", { filePath, data }),

  deleteJsonFile: (filePath: string) =>
    invoke<void>("delete_json_file", { filePath }),

  createDirectory: (dirPath: string) =>
    invoke<void>("create_directory", { dirPath }),

  checkFileExists: (filePath: string) =>
    invoke<boolean>("check_file_exists", { filePath }),

  addLocalizationKey: (modPath: string, key: string, defaultValue = "") =>
    invoke<number>("add_localization_key", { modPath, key, defaultValue }),

  exportQuestPack: (modPath: string, outputPath: string) =>
    invoke<string>("export_quest_pack", { modPath, outputPath }),

  createQuestFile: (modPath: string, category: string, id: string, data: any) =>
    invoke<string>("create_quest_file", { modPath, category, id, data }),

  createBossFile: (modPath: string, code: string, data: any) =>
    invoke<string>("create_boss_file", { modPath, code, data }),

  createNpcFiles: (modPath: string, code: string, npcData: any, dialogueData: any | null) =>
    invoke<{ npc_path: string; dialogue_path: string | null }>("create_npc_files", {
      modPath,
      code,
      npcData,
      dialogueData,
    }),

  createBossHuntFile: (modPath: string, fileName: string, data: any) =>
    invoke<string>("create_boss_hunt_file", { modPath, fileName, data }),

  createQuestlandFile: (modPath: string, suggestedIndex: number, data: any) =>
    invoke<string>("create_questland_file", { modPath, suggestedIndex, data }),

  getDefaultItemConfigPath: (modPath: string) =>
    invoke<string>("get_default_item_config_path", { modPath }),

  savePatchnoteFile: (modPath: string, dateIso: string, content: string) =>
    invoke<string>("save_patchnote_file", { modPath, dateIso, content }),

  importJsonIntoMod: (modPath: string, sourceFilePath: string) =>
    invoke<string>("import_json_into_mod", { modPath, sourceFilePath }),
};

// No more window.electronAPI — all components use api directly

// Re-export for components that import from here
export async function openFolderDialog(): Promise<string | null> {
  return api.openFolder();
}

// Legacy functions — now just call Rust
export async function loadItemConfigs(modPath: string) {
  const items = await api.loadItems(modPath);
  // Group by path for backward compat
  const byPath = new Map<string, any[]>();
  for (const { path, item } of items) {
    if (!byPath.has(path)) byPath.set(path, []);
    byPath.get(path)!.push(item);
  }
  return Array.from(byPath.entries()).map(([path, actionItems]) => ({ path, data: { actionItems } }));
}

export async function loadBossEntities(modPath: string) {
  return api.loadBosses(modPath);
}

export async function loadBossHuntConfigs(modPath: string) {
  return api.loadBossHunts(modPath);
}

export async function loadQuestConfigs(modPath: string) {
  return api.loadQuests(modPath);
}

export async function saveJsonFile(filePath: string, data: any, createBackup = true) {
  return api.saveJsonFile(filePath, data, createBackup);
}
