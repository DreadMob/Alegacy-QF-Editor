import { invoke } from "@tauri-apps/api/core";
import { open } from "@tauri-apps/plugin-dialog";
import type { ItemConfigFile, BossEntity, BossHuntConfig } from "./types";

// Tauri IPC wrappers
const api = {
  getDefaultQuestsRoot: () => invoke<string | null>("get_default_quests_root"),
  openFolder: async () => {
    const result = await open({ directory: true, title: "Select mod folder (with assets/)" });
    return result as string | null;
  },
  readDir: async (path: string) => {
    const r = await invoke<{ ok: boolean; entries: { name: string; is_directory: boolean }[]; error?: string }>("read_dir", { dirPath: path });
    return { ok: r.ok, entries: r.entries.map(e => ({ name: e.name, isDirectory: e.is_directory })), error: r.error };
  },
  exists: (path: string) => invoke<boolean>("path_exists", { filePath: path }),
  readTextFile: (path: string) => invoke<string>("read_text_file", { filePath: path }),
  writeTextFile: (path: string, content: string) => invoke<void>("write_text_file", { filePath: path, content }),
  copyFile: (src: string, dest: string) => invoke<void>("copy_file", { src, dest }),
  findJsonFiles: (dirPath: string) => invoke<string[]>("find_json_files", { dirPath }),
  readJsonFiles: (filePaths: string[]) => invoke<{ path: string; data: any; error: string | null }[]>("read_json_files", { filePaths }),
  joinPath: (...parts: string[]) => invoke<string>("join_path", { parts }),
};

// Expose globally for App.svelte compatibility
declare global {
  interface Window {
    electronAPI: typeof api;
  }
}
(window as any).electronAPI = api;

export async function openFolderDialog(): Promise<string | null> {
  return await api.openFolder();
}

async function safeReadDir(dirPath: string): Promise<{ name: string; isDirectory: boolean }[]> {
  const result = await api.readDir(dirPath);
  if (!result.ok) { console.warn(`readDir failed: ${result.error}`); return []; }
  return result.entries;
}

export async function loadItemConfigs(modPath: string): Promise<{ path: string; data: ItemConfigFile }[]> {
  const results: { path: string; data: ItemConfigFile }[] = [];
  const assetsPath = await api.joinPath(modPath, "assets");
  const assetEntries = await safeReadDir(assetsPath);
  if (assetEntries.length === 0) throw new Error(`assets/ empty: ${assetsPath}`);
  for (const modDir of assetEntries) {
    if (!modDir.isDirectory) continue;
    const configPath = await api.joinPath(assetsPath, modDir.name, "config", "itemconfig");
    if (!(await api.exists(configPath))) continue;
    const files = await api.findJsonFiles(configPath);
    if (files.length === 0) continue;
    const fileResults = await api.readJsonFiles(files);
    for (const { path: fp, data, error } of fileResults) {
      if (error) continue;
      if (data && data.actionItems) results.push({ path: fp, data: data as ItemConfigFile });
    }
  }
  return results;
}

export async function loadBossEntities(modPath: string): Promise<{ path: string; data: BossEntity }[]> {
  const results: { path: string; data: BossEntity }[] = [];
  const assetsPath = await api.joinPath(modPath, "assets");
  const assetEntries = await safeReadDir(assetsPath);
  if (assetEntries.length === 0) throw new Error(`assets/ empty: ${assetsPath}`);
  for (const modDir of assetEntries) {
    if (!modDir.isDirectory) continue;
    const bossPath = await api.joinPath(assetsPath, modDir.name, "entities", "boss");
    if (!(await api.exists(bossPath))) continue;
    const files = await api.findJsonFiles(bossPath);
    if (files.length === 0) continue;
    const fileResults = await api.readJsonFiles(files);
    for (const { path: fp, data, error } of fileResults) {
      if (error) continue;
      if (data && data.code) results.push({ path: fp, data: data as BossEntity });
    }
  }
  return results;
}

export async function loadBossHuntConfigs(modPath: string): Promise<{ path: string; data: BossHuntConfig }[]> {
  const results: { path: string; data: BossHuntConfig }[] = [];
  const assetsPath = await api.joinPath(modPath, "assets");
  const assetEntries = await safeReadDir(assetsPath);
  for (const modDir of assetEntries) {
    if (!modDir.isDirectory) continue;
    const huntPath = await api.joinPath(assetsPath, modDir.name, "config", "bosshunt");
    if (!(await api.exists(huntPath))) continue;
    const files = await api.findJsonFiles(huntPath);
    if (files.length === 0) continue;
    const fileResults = await api.readJsonFiles(files);
    for (const { path: fp, data, error } of fileResults) {
      if (error) continue;
      if (data && data.bossKey) results.push({ path: fp, data: data as BossHuntConfig });
    }
  }
  return results;
}

export async function loadQuestConfigs(modPath: string): Promise<{ path: string; data: any; category: string }[]> {
  const results: { path: string; data: any; category: string }[] = [];
  const assetsPath = await api.joinPath(modPath, "assets");
  const assetEntries = await safeReadDir(assetsPath);
  for (const modDir of assetEntries) {
    if (!modDir.isDirectory) continue;
    const questsPath = await api.joinPath(assetsPath, modDir.name, "config", "quests");
    if (!(await api.exists(questsPath))) continue;
    const categoryDirs = await safeReadDir(questsPath);
    for (const catDir of categoryDirs) {
      if (catDir.isDirectory) {
        // Quests in subfolders (category/quest.json)
        const catPath = await api.joinPath(questsPath, catDir.name);
        const files = await api.findJsonFiles(catPath);
        if (files.length === 0) continue;
        const fileResults = await api.readJsonFiles(files);
        for (const { path: fp, data, error } of fileResults) {
          if (error) continue;
          if (data && data.id) results.push({ path: fp, data, category: catDir.name });
        }
      } else if (catDir.name.endsWith(".json")) {
        // Quests directly in quests/ folder (no category subfolder)
        const filePath = await api.joinPath(questsPath, catDir.name);
        const fileResults = await api.readJsonFiles([filePath]);
        for (const { path: fp, data, error } of fileResults) {
          if (error) continue;
          if (data && data.id) results.push({ path: fp, data, category: modDir.name });
        }
      }
    }
  }
  return results;
}

export async function backupFile(filePath: string): Promise<string> {
  const timestamp = new Date().toISOString().replace(/[:.]/g, "-");
  const backupPath = filePath + `.backup-${timestamp}`;
  await api.copyFile(filePath, backupPath);
  return backupPath;
}

export async function saveJsonFile(filePath: string, data: any, createBackup = true): Promise<void> {
  if (createBackup) {
    try {
      if (await api.exists(filePath)) await backupFile(filePath);
    } catch {}
  }
  const content = JSON.stringify(data, null, 2);
  await api.writeTextFile(filePath, content);
}
