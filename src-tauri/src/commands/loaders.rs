use crate::loader;
use super::types::*;
use serde_json::Value;
use std::fs;
use std::path::Path;

#[tauri::command]
pub fn get_default_quests_root() -> Option<String> {
    loader::find_quests_root().map(|p| p.to_string_lossy().to_string())
}

#[tauri::command]
pub fn load_quest_packs(quests_root: String) -> Vec<PackInfo> {
    let root = Path::new(&quests_root);
    loader::get_quest_packs(root)
        .into_iter()
        .map(|name| {
            let path = root.join(&name).to_string_lossy().to_string();
            PackInfo { name, path }
        })
        .collect()
}

/// Turns whatever folder the user picked into the folder that holds the packs (see loader::resolve_pack_folder).
#[tauri::command]
pub fn resolve_pack_folder(selected: String) -> ResolvedFolderInfo {
    let r = loader::resolve_pack_folder(Path::new(&selected));
    ResolvedFolderInfo {
        root: r.root.map(|p| p.to_string_lossy().to_string()),
        pack: r.pack,
        problem: r.problem.map(|s| s.to_string()),
    }
}

#[tauri::command]
pub fn load_items(mod_path: String) -> Vec<ItemEntry> { pub_load_items(&mod_path) }

pub fn pub_load_items(mod_path: &str) -> Vec<ItemEntry> {
    let mut results = Vec::new();
    for asset_dir in loader::get_asset_dirs(Path::new(mod_path)) {
        let config_path = asset_dir.join("config").join("itemconfig");
        if !config_path.is_dir() { continue; }
        for file in loader::find_json_files(&config_path) {
            if let Ok(data) = loader::read_json(&file) {
                if let Some(items) = data.get("actionItems").and_then(|v| v.as_array()) {
                    let rel = file.strip_prefix(&config_path).unwrap_or(&file);
                    let folder = rel.parent()
                        .and_then(|p| p.to_str())
                        .unwrap_or("root")
                        .replace('\\', "/");
                    let folder = if folder.is_empty() { "root".to_string() } else { folder };
                    for item in items {
                        results.push(ItemEntry {
                            path: file.to_string_lossy().to_string(),
                            folder: folder.clone(),
                            item: item.clone(),
                        });
                    }
                }
            }
        }
    }
    results
}

#[tauri::command]
pub fn load_bosses(mod_path: String) -> Vec<BossEntry> { pub_load_bosses(&mod_path) }

pub fn pub_load_bosses(mod_path: &str) -> Vec<BossEntry> {
    let mut results = Vec::new();
    for asset_dir in loader::get_asset_dirs(Path::new(mod_path)) {
        let boss_path = asset_dir.join("entities").join("boss");
        if !boss_path.is_dir() { continue; }
        for file in loader::find_json_files(&boss_path) {
            if let Ok(data) = loader::read_json(&file) {
                if data.get("code").is_some() {
                    let rel = file.strip_prefix(&boss_path).unwrap_or(&file);
                    let folder = rel.parent()
                        .and_then(|p| p.to_str())
                        .unwrap_or("root")
                        .replace('\\', "/");
                    let folder = if folder.is_empty() { "root".to_string() } else { folder };
                    results.push(BossEntry { path: file.to_string_lossy().to_string(), folder, data });
                }
            }
        }
    }
    results
}

#[tauri::command]
pub fn load_quests(mod_path: String) -> Vec<QuestEntry> { pub_load_quests(&mod_path) }

pub fn pub_load_quests(mod_path: &str) -> Vec<QuestEntry> {
    let mut results = Vec::new();
    for asset_dir in loader::get_asset_dirs(Path::new(mod_path)) {
        let quests_path = asset_dir.join("config").join("quests");
        if !quests_path.is_dir() { continue; }
        if let Ok(entries) = fs::read_dir(&quests_path) {
            for entry in entries.flatten() {
                if entry.file_type().map_or(false, |t| t.is_dir()) {
                    let category = entry.file_name().to_string_lossy().to_string();
                    for file in loader::find_json_files(&entry.path()) {
                        push_quests(&mut results, &file, &category);
                    }
                } else if entry.path().extension().map_or(false, |e| e == "json") {
                    let mod_name = asset_dir.file_name().unwrap_or_default().to_string_lossy().to_string();
                    push_quests(&mut results, &entry.path(), &mod_name);
                }
            }
        }
    }
    results
}

/// A quest file holds one quest object or an array of them; array elements get the path `file.json#<index>`
/// (see file_ops::split_array_path), so saving or deleting one keeps the others.
fn push_quests(results: &mut Vec<QuestEntry>, file: &Path, category: &str) {
    match loader::read_json(file) {
        Ok(Value::Array(list)) => {
            for (i, data) in list.into_iter().enumerate() {
                if data.get("id").is_some() {
                    results.push(QuestEntry { path: format!("{}#{}", file.to_string_lossy(), i), category: category.to_string(), data });
                }
            }
        }
        Ok(data) if data.get("id").is_some() => {
            results.push(QuestEntry { path: file.to_string_lossy().to_string(), category: category.to_string(), data });
        }
        _ => {}
    }
}

/// Pack-wide asset code index: scans itemtypes/, blocktypes/, entities/ under
/// every asset domain and returns fully-qualified "domain:code" values.
/// Used for field-level reference validation and pickers.
#[tauri::command]
pub fn list_asset_codes(mod_path: String) -> Vec<String> {
    let mut out = std::collections::BTreeSet::new();
    for asset_dir in loader::get_asset_dirs(Path::new(&mod_path)) {
        let domain = asset_dir.file_name().unwrap_or_default().to_string_lossy().to_string();
        for sub in ["itemtypes", "blocktypes", "entities"] {
            let dir = asset_dir.join(sub);
            if !dir.is_dir() { continue; }
            for file in loader::find_json_files(&dir) {
                if let Ok(data) = loader::read_json(&file) {
                    if let Some(code) = data.get("code").and_then(|v| v.as_str()) {
                        let code = code.trim();
                        if code.is_empty() { continue; }
                        out.insert(if code.contains(':') { code.to_string() } else { format!("{}:{}", domain, code) });
                    }
                }
            }
        }
    }
    out.into_iter().collect()
}

#[tauri::command]
pub fn load_npcs(mod_path: String) -> Vec<NpcEntry> {
    let mut results = Vec::new();
    for asset_dir in loader::get_asset_dirs(Path::new(&mod_path)) {
        let npc_path = asset_dir.join("entities").join("npc");
        if !npc_path.is_dir() { continue; }
        for file in loader::find_json_files(&npc_path) {
            if let Ok(data) = loader::read_json(&file) {
                let code = data.get("code").and_then(|v| v.as_str()).unwrap_or("").to_string();
                if code.is_empty() { continue; }
                let quest_giver = data.pointer("/server/behaviors")
                    .and_then(|v| v.as_array())
                    .and_then(|arr| arr.iter().find(|b| b.get("code").and_then(|c| c.as_str()) == Some("questgiver")))
                    .cloned();
                results.push(NpcEntry { path: file.to_string_lossy().to_string(), code, quest_giver, data });
            }
        }
    }
    results
}

#[tauri::command]
pub fn load_dialogues(mod_path: String) -> Vec<DialogueEntry> {
    let mut results = Vec::new();
    for asset_dir in loader::get_asset_dirs(Path::new(&mod_path)) {
        let dlg_path = asset_dir.join("config").join("dialogue");
        if !dlg_path.is_dir() { continue; }
        for file in loader::find_json_files(&dlg_path) {
            if let Ok(data) = loader::read_json(&file) {
                if data.get("components").is_some() {
                    let name = file.file_stem().unwrap_or_default().to_string_lossy().to_string();
                    results.push(DialogueEntry { path: file.to_string_lossy().to_string(), name, data });
                }
            }
        }
    }
    results
}

#[tauri::command]
pub fn load_reputation(mod_path: String) -> Option<(String, Value)> {
    for asset_dir in loader::get_asset_dirs(Path::new(&mod_path)) {
        let rep_path = asset_dir.join("config").join("reputation.json");
        if rep_path.is_file() {
            if let Ok(data) = loader::read_json(&rep_path) {
                return Some((rep_path.to_string_lossy().to_string(), data));
            }
        }
    }
    None
}

#[tauri::command]
pub fn load_quality(mod_path: String) -> Option<(String, Value)> {
    for asset_dir in loader::get_asset_dirs(Path::new(&mod_path)) {
        let q_path = asset_dir.join("config").join("qualityconfig.json");
        if q_path.is_file() {
            if let Ok(data) = loader::read_json(&q_path) {
                return Some((q_path.to_string_lossy().to_string(), data));
            }
        }
    }
    None
}

#[tauri::command]
pub fn load_localization(mod_path: String) -> Vec<LangFile> {
    let mut results = Vec::new();
    for asset_dir in loader::get_asset_dirs(Path::new(&mod_path)) {
        let lang_path = asset_dir.join("lang");
        if !lang_path.is_dir() { continue; }
        if let Ok(entries) = fs::read_dir(&lang_path) {
            for entry in entries.flatten() {
                let path = entry.path();
                // Flat file: lang/{locale}.json (standard mode)
                if path.is_file() && path.extension().map_or(false, |ext| ext == "json") {
                    let locale = path.file_stem().map_or("", |s| s.to_str().unwrap_or("")).to_string();
                    if locale.is_empty() { continue; }
                    if let Ok(data) = loader::read_json(&path) {
                        let relative_path = path.strip_prefix(&lang_path)
                            .unwrap_or(&path)
                            .to_string_lossy()
                            .replace('\\', "/");
                        results.push(LangFile { path: path.to_string_lossy().to_string(), relative_path, locale, data });
                    }
                }
                // Directory: lang/{locale}/... (dispersed/folder mode)
                else if path.is_dir() {
                    let locale = entry.file_name().to_string_lossy().to_string();
                    for file in loader::find_json_files(&path) {
                        if let Ok(data) = loader::read_json(&file) {
                            let relative_path = file.strip_prefix(&lang_path)
                                .unwrap_or(&file)
                                .to_string_lossy()
                                .replace('\\', "/");
                            results.push(LangFile { path: file.to_string_lossy().to_string(), relative_path, locale: locale.clone(), data });
                        }
                    }
                }
            }
        }
    }
    results
}

#[tauri::command]
pub fn load_misc_configs(mod_path: String) -> MiscConfigs {
    let mut result = MiscConfigs { reroll: None, promo: None, questlands: Vec::new(), quizzes: Vec::new() };
    for asset_dir in loader::get_asset_dirs(Path::new(&mod_path)) {
        let config = asset_dir.join("config");
        let rp = config.join("rerollconfig.json");
        if rp.is_file() && result.reroll.is_none() { if let Ok(d) = loader::read_json(&rp) { result.reroll = Some((rp.to_string_lossy().to_string(), d)); } }
        let pp = config.join("promocodes.json");
        if pp.is_file() && result.promo.is_none() { if let Ok(d) = loader::read_json(&pp) { result.promo = Some((pp.to_string_lossy().to_string(), d)); } }
        // Load all questland configs (questland.json, questland-*.json, or questland/ folder)
        let ql = config.join("questland.json");
        if ql.is_file() { if let Ok(d) = loader::read_json(&ql) { result.questlands.push((ql.to_string_lossy().to_string(), d)); } }
        // Also check for questland/ directory with multiple configs
        let ql_dir = config.join("questland");
        if ql_dir.is_dir() { for f in loader::find_json_files(&ql_dir) { if let Ok(d) = loader::read_json(&f) { result.questlands.push((f.to_string_lossy().to_string(), d)); } } }
        let qz = config.join("quizzes");
        if qz.is_dir() { for f in loader::find_json_files(&qz) { if let Ok(d) = loader::read_json(&f) { if d.get("id").is_some() { result.quizzes.push((f.to_string_lossy().to_string(), d)); } } } }
    }
    result
}
