use crate::loader;
use serde::Serialize;
use serde_json::Value;
use std::collections::HashMap;
use std::fs;
use std::path::Path;

// ─── Common Types ───────────────────────────────────────────────────────────

#[derive(Serialize)]
pub struct PackInfo {
    pub name: String,
    pub path: String,
}

#[derive(Serialize)]
pub struct ItemEntry {
    pub path: String,
    pub folder: String,
    pub item: Value,
}

#[derive(Serialize)]
pub struct BossEntry {
    pub path: String,
    pub data: Value,
}

#[derive(Serialize)]
pub struct QuestEntry {
    pub path: String,
    pub category: String,
    pub data: Value,
}

#[derive(Serialize)]
pub struct NpcEntry {
    pub path: String,
    pub code: String,
    pub quest_giver: Option<Value>,
    pub data: Value,
}

#[derive(Serialize)]
pub struct DialogueEntry {
    pub path: String,
    pub name: String,
    pub data: Value,
}

#[derive(Serialize)]
pub struct LangFile {
    pub path: String,
    pub relative_path: String,
    pub locale: String,
    pub data: Value,
}

#[derive(Serialize)]
pub struct Analytics {
    pub item_count: usize,
    pub boss_count: usize,
    pub quest_count: usize,
    pub boss_hunt_count: usize,
    pub boss_hp_values: Vec<f64>,
    pub quests_by_category: HashMap<String, usize>,
    pub items_by_folder: HashMap<String, usize>,
    pub attribute_usage: HashMap<String, usize>,
    pub attribute_ranges: HashMap<String, (f64, f64, f64)>, // min, max, avg
}


// ─── Commands ───────────────────────────────────────────────────────────────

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

#[tauri::command]
pub fn load_items(mod_path: String) -> Vec<ItemEntry> {
    let mut results = Vec::new();
    for asset_dir in loader::get_asset_dirs(Path::new(&mod_path)) {
        let config_path = asset_dir.join("config").join("itemconfig");
        if !config_path.is_dir() { continue; }
        for file in loader::find_json_files(&config_path) {
            if let Ok(data) = loader::read_json(&file) {
                if let Some(items) = data.get("actionItems").and_then(|v| v.as_array()) {
                    // Determine folder relative to itemconfig/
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
pub fn load_bosses(mod_path: String) -> Vec<BossEntry> {
    let mut results = Vec::new();
    for asset_dir in loader::get_asset_dirs(Path::new(&mod_path)) {
        let boss_path = asset_dir.join("entities").join("boss");
        if !boss_path.is_dir() { continue; }
        for file in loader::find_json_files(&boss_path) {
            if let Ok(data) = loader::read_json(&file) {
                if data.get("code").is_some() {
                    results.push(BossEntry { path: file.to_string_lossy().to_string(), data });
                }
            }
        }
    }
    results
}

#[tauri::command]
pub fn load_quests(mod_path: String) -> Vec<QuestEntry> {
    let mut results = Vec::new();
    for asset_dir in loader::get_asset_dirs(Path::new(&mod_path)) {
        let quests_path = asset_dir.join("config").join("quests");
        if !quests_path.is_dir() { continue; }
        // Read entries in quests/
        if let Ok(entries) = fs::read_dir(&quests_path) {
            for entry in entries.flatten() {
                if entry.file_type().map_or(false, |t| t.is_dir()) {
                    // Category subfolder
                    let category = entry.file_name().to_string_lossy().to_string();
                    for file in loader::find_json_files(&entry.path()) {
                        if let Ok(data) = loader::read_json(&file) {
                            if data.get("id").is_some() {
                                results.push(QuestEntry { path: file.to_string_lossy().to_string(), category: category.clone(), data });
                            }
                        }
                    }
                } else if entry.path().extension().map_or(false, |e| e == "json") {
                    // Direct JSON in quests/ (no category)
                    if let Ok(data) = loader::read_json(&entry.path()) {
                        if data.get("id").is_some() {
                            let mod_name = asset_dir.file_name().unwrap_or_default().to_string_lossy().to_string();
                            results.push(QuestEntry { path: entry.path().to_string_lossy().to_string(), category: mod_name, data });
                        }
                    }
                }
            }
        }
    }
    results
}

#[tauri::command]
pub fn load_boss_hunts(mod_path: String) -> Vec<BossEntry> {
    let mut results = Vec::new();
    for asset_dir in loader::get_asset_dirs(Path::new(&mod_path)) {
        let bh_path = asset_dir.join("config").join("bosshunt");
        if !bh_path.is_dir() { continue; }
        for file in loader::find_json_files(&bh_path) {
            if let Ok(data) = loader::read_json(&file) {
                if data.get("bossKey").is_some() {
                    results.push(BossEntry { path: file.to_string_lossy().to_string(), data });
                }
            }
        }
    }
    results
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
pub fn load_hollow_trials(mod_path: String) -> Vec<BossEntry> {
    let mut results = Vec::new();
    for asset_dir in loader::get_asset_dirs(Path::new(&mod_path)) {
        let ht_path = asset_dir.join("config").join("hollowtrials");
        if !ht_path.is_dir() { continue; }
        for file in loader::find_json_files(&ht_path) {
            if let Ok(data) = loader::read_json(&file) {
                if data.get("trialKey").is_some() {
                    results.push(BossEntry { path: file.to_string_lossy().to_string(), data });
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
        if let Ok(locale_dirs) = fs::read_dir(&lang_path) {
            for locale_entry in locale_dirs.flatten() {
                if !locale_entry.file_type().map_or(false, |t| t.is_dir()) { continue; }
                let locale = locale_entry.file_name().to_string_lossy().to_string();
                for file in loader::find_json_files(&locale_entry.path()) {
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
    results
}

#[derive(Serialize)]
pub struct MiscConfigs {
    pub reroll: Option<(String, Value)>,
    pub promo: Option<(String, Value)>,
    pub questland: Option<(String, Value)>,
    pub quizzes: Vec<(String, Value)>,
}

#[tauri::command]
pub fn load_misc_configs(mod_path: String) -> MiscConfigs {
    let mut result = MiscConfigs { reroll: None, promo: None, questland: None, quizzes: Vec::new() };
    for asset_dir in loader::get_asset_dirs(Path::new(&mod_path)) {
        let config = asset_dir.join("config");
        let rp = config.join("rerollconfig.json");
        if rp.is_file() && result.reroll.is_none() { if let Ok(d) = loader::read_json(&rp) { result.reroll = Some((rp.to_string_lossy().to_string(), d)); } }
        let pp = config.join("promocodes.json");
        if pp.is_file() && result.promo.is_none() { if let Ok(d) = loader::read_json(&pp) { result.promo = Some((pp.to_string_lossy().to_string(), d)); } }
        let ql = config.join("questland.json");
        if ql.is_file() && result.questland.is_none() { if let Ok(d) = loader::read_json(&ql) { result.questland = Some((ql.to_string_lossy().to_string(), d)); } }
        let qz = config.join("quizzes");
        if qz.is_dir() { for f in loader::find_json_files(&qz) { if let Ok(d) = loader::read_json(&f) { if d.get("id").is_some() { result.quizzes.push((f.to_string_lossy().to_string(), d)); } } } }
    }
    result
}


#[tauri::command]
pub fn load_analytics(mod_path: String) -> Analytics {
    let items = load_items(mod_path.clone());
    let bosses = load_bosses(mod_path.clone());
    let quests = load_quests(mod_path.clone());
    let boss_hunts = load_boss_hunts(mod_path);

    // Boss HP values
    let boss_hp_values: Vec<f64> = bosses.iter()
        .filter_map(|b| b.data.pointer("/server/behaviors")
            .and_then(|v| v.as_array())
            .and_then(|arr| arr.iter().find(|bh| bh.get("code").and_then(|c| c.as_str()) == Some("health")))
            .and_then(|h| h.get("maxhealth"))
            .and_then(|v| v.as_f64()))
        .filter(|&hp| hp > 0.0)
        .collect();

    // Quests by category
    let mut quests_by_category: HashMap<String, usize> = HashMap::new();
    for q in &quests { *quests_by_category.entry(q.category.clone()).or_insert(0) += 1; }

    // Items by folder
    let mut items_by_folder: HashMap<String, usize> = HashMap::new();
    for i in &items { *items_by_folder.entry(i.folder.clone()).or_insert(0) += 1; }

    // Attribute usage and ranges
    let mut attr_values: HashMap<String, Vec<f64>> = HashMap::new();
    for i in &items {
        if let Some(attrs) = i.item.get("attributes").and_then(|v| v.as_object()) {
            for (key, val) in attrs {
                if let Some(num) = val.as_f64() {
                    attr_values.entry(key.clone()).or_default().push(num);
                }
            }
        }
    }

    let attribute_usage: HashMap<String, usize> = attr_values.iter().map(|(k, v)| (k.clone(), v.len())).collect();
    let attribute_ranges: HashMap<String, (f64, f64, f64)> = attr_values.iter().map(|(k, vals)| {
        let min = vals.iter().cloned().fold(f64::INFINITY, f64::min);
        let max = vals.iter().cloned().fold(f64::NEG_INFINITY, f64::max);
        let avg = vals.iter().sum::<f64>() / vals.len() as f64;
        (k.clone(), (min, max, avg))
    }).collect();

    Analytics {
        item_count: items.len(),
        boss_count: bosses.len(),
        quest_count: quests.len(),
        boss_hunt_count: boss_hunts.len(),
        boss_hp_values,
        quests_by_category,
        items_by_folder,
        attribute_usage,
        attribute_ranges,
    }
}

// ─── File Operations ────────────────────────────────────────────────────────

#[tauri::command]
pub fn save_json_file(file_path: String, data: Value, create_backup: bool) -> Result<(), String> {
    let path = Path::new(&file_path);
    if create_backup && path.exists() {
        let timestamp = chrono::Local::now().format("%Y%m%d-%H%M%S").to_string();
        let backup = format!("{}.backup-{}", file_path, timestamp);
        fs::copy(path, &backup).map_err(|e| e.to_string())?;
    }
    let content = serde_json::to_string_pretty(&data).map_err(|e| e.to_string())?;
    fs::write(path, &content).map_err(|e| e.to_string())
}

#[tauri::command]
pub fn read_text_file(file_path: String) -> Result<String, String> {
    fs::read_to_string(&file_path).map_err(|e| e.to_string())
}

#[tauri::command]
pub fn write_text_file(file_path: String, content: String) -> Result<(), String> {
    fs::write(&file_path, &content).map_err(|e| e.to_string())
}
