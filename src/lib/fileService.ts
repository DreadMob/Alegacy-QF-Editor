import { invoke } from "@tauri-apps/api/core";
import { open } from "@tauri-apps/plugin-dialog";
import { createNpcTemplate, createDialogueTemplate, createQuestTemplate } from "./templates";
import { normalizeQuest } from "./questNormalize";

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
    invoke<{ path: string; code: string; quest_giver: any | null; data: any }[]>("load_npcs", { modPath }),

  /** All pack asset codes (domain:code) from itemtypes/, blocktypes/, entities/. */
  listAssetCodes: (modPath: string) =>
    invoke<string[]>("list_asset_codes", { modPath }),

  loadDialogues: (modPath: string) =>
    invoke<{ path: string; name: string; data: any }[]>("load_dialogues", { modPath }),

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
      item_count: number; boss_count: number; quest_count: number; boss_hunt_count: number;
      boss_hp_values: number[]; quests_by_category: Record<string, number>;
      items_by_folder: Record<string, number>; attribute_usage: Record<string, number>;
      attribute_ranges: Record<string, [number, number, number]>;
    }>("load_analytics", { modPath }),

  saveJsonFile: (filePath: string, data: any, createBackup = true) =>
    invoke<void>("save_json_file", { filePath, data, createBackup }),

  loadFrameworkConfigs: (frameworkPath: string) =>
    invoke<{ path: string; relative_path: string; data: any }[]>("load_framework_configs", { frameworkPath }),

  loadModuleSwitches: (modPath: string) =>
    invoke<{ path: string; data: any } | null>("load_module_switches", { modPath }),

  loadCoreConfig: (frameworkPath: string) =>
    invoke<{ path: string; data: any } | null>("load_core_config", { frameworkPath }),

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

  createTemplateQuestPack: async (questsRoot: string, packName: string, domain: string, npcCode: string, npcName: string, questId: string, questTitle: string) => {
    const packPath = await invoke<string>("create_quest_pack", { questsRoot, packName, domain });
    const modPath = packPath;
    const npc = createNpcTemplate(npcCode, "questgiver");
    npc.class = "EntityAgent";
    npc.canClimb = true;
    npc.hitboxSize = { x: 0.6, y: 1.75 };
    npc.client = {
      renderer: "Shape",
      shape: { base: "game:entity/humanoid/trader" },
      texture: { base: "game:entity/humanoid/traderclothes/set1" },
      behaviors: [
        { code: "nametag", showtagonlywhentargeted: true },
        { code: "repulseagents" },
        { code: "controlledphysics", stepHeight: 1.01 },
        { code: "interpolateposition" },
        { code: "conversable", dialogue: `config/dialogue/${npcCode}` },
      ],
    };
    npc.server = {
      behaviors: [
        { code: "nametag", showtagonlywhentargeted: true, selectFromRandomName: [npcName] },
        { code: "controlledphysics", stepHeight: 1.01 },
        { code: "health", currenthealth: 1000000, maxhealth: 1000000 },
        { code: "conversable", dialogue: `config/dialogue/${npcCode}` },
        { code: "questgiver", quests: [`${domain}:${questId}`] },
      ],
    };
    const dlg: any = createDialogueTemplate();
    dlg.components = [
      { code: "greeting", owner: "npc", type: "talk", text: [{ value: `${domain}:dialogue-${npcCode}-greeting` }] },
      { code: "accept", owner: "player", type: "talk", text: [{ value: `${domain}:dialogue-${npcCode}-accept` }] },
      { code: "complete", owner: "npc", type: "talk", text: [{ value: `${domain}:dialogue-${npcCode}-complete` }] },
    ];
    await invoke("create_npc_files", { modPath, code: npcCode, npcData: npc, dialogueData: dlg });
    const quest = createQuestTemplate(questId, "kill");
    quest.id = questId;
    quest.itemRewards = [{ itemCode: "game:item-reward", amount: 1 }];
    await invoke("create_quest_file", { modPath, category: "main", id: questId, data: quest });
    const langKeys: Record<string, string> = {
      [`${domain}:dialogue-${npcCode}-greeting`]: `Hello, traveler! I have a task for you.`,
      [`${domain}:dialogue-${npcCode}-accept`]: `I'll do it!`,
      [`${domain}:dialogue-${npcCode}-complete`]: `Well done! Here is your reward.`,
      [`${domain}:quest-${questId}-title`]: questTitle,
    };
    for (const [key, value] of Object.entries(langKeys)) {
      try { await invoke("add_localization_key", { modPath, key, defaultValue: value }); } catch {}
    }
    return packPath;
  },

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

  createRunesFile: (modPath: string, data: any) =>
    invoke<string>("create_runes_file", { modPath, data }),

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

export async function loadQuestConfigs(modPath: string) {
  return api.loadQuests(modPath);
}

export async function saveJsonFile(filePath: string, data: any, createBackup = true) {
  return api.saveJsonFile(filePath, data, createBackup);
}

/**
 * JSON as the game reads it: strict first, then without `//` / `/* *\/` comments and trailing commas
 * (same rules as loader::parse_json_text on the Rust side). A leading BOM is ignored.
 */
export function parseJsonText(text: string): any {
  const src = text.replace(/^﻿/, "");
  try { return JSON.parse(src); } catch (strict) {
    try { return JSON.parse(relaxJson(src)); } catch { throw strict; }
  }
}

export function relaxJson(input: string): string {
  let out = "";
  let inString = false;
  for (let i = 0; i < input.length; i++) {
    const c = input[i];
    if (inString) {
      out += c;
      if (c === "\\" && i + 1 < input.length) { out += input[++i]; continue; }
      if (c === '"') inString = false;
      continue;
    }
    if (c === '"') { inString = true; out += c; }
    else if (c === "/" && input[i + 1] === "/") { while (i < input.length && input[i] !== "\n") i++; out += "\n"; }
    else if (c === "/" && input[i + 1] === "*") { i += 2; while (i + 1 < input.length && !(input[i] === "*" && input[i + 1] === "/")) i++; i++; }
    else if (c === ",") { let j = i + 1; while (j < input.length && /\s/.test(input[j])) j++; if (input[j] !== "}" && input[j] !== "]") out += c; }
    else out += c;
  }
  return out;
}
