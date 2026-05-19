use crate::loader;
use serde::Serialize;
use serde_json::Value;
use std::collections::HashMap;
use std::fs;
use std::path::Path;
use walkdir::WalkDir;

// в”Ђв”Ђв”Ђ Common Types в”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђ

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


// в”Ђв”Ђв”Ђ Commands в”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђ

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
pub fn load_items(mod_path: String) -> Vec<ItemEntry> { _load_items(&mod_path) }

fn _load_items(mod_path: &str) -> Vec<ItemEntry> { let mut results = Vec::new();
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
pub fn load_bosses(mod_path: String) -> Vec<BossEntry> { _load_bosses(&mod_path) }

fn _load_bosses(mod_path: &str) -> Vec<BossEntry> { let mut results = Vec::new();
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
pub fn load_quests(mod_path: String) -> Vec<QuestEntry> { _load_quests(&mod_path) }

fn _load_quests(mod_path: &str) -> Vec<QuestEntry> {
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
pub fn load_boss_hunts(mod_path: String) -> Vec<BossEntry> { _load_boss_hunts(&mod_path) }

fn _load_boss_hunts(mod_path: &str) -> Vec<BossEntry> {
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
pub fn load_analytics(mod_path: String) -> Result<Analytics, String> {
    let items = _load_items(&mod_path);
    let bosses = _load_bosses(&mod_path);
    let quests = _load_quests(&mod_path);
    let boss_hunts = _load_boss_hunts(&mod_path);

    // Boss HP values
    let boss_hp_values: Vec<f64> = bosses.iter()
        .filter_map(|b| b.data.pointer("/server/behaviors")
            .and_then(|v| v.as_array())
            .and_then(|arr| arr.iter().find(|bh| bh.get("code").and_then(|c| c.as_str()) == Some("health")))
            .and_then(|h| h.get("maxhealth"))
            .and_then(|v| v.as_f64()))
        .filter(|&hp| hp > 0.0 && hp.is_finite())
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
    let attribute_ranges: HashMap<String, (f64, f64, f64)> = attr_values.iter()
        .filter(|(_, vals)| !vals.is_empty())
        .map(|(k, vals)| {
            let min = vals.iter().cloned().fold(f64::INFINITY, f64::min);
            let max = vals.iter().cloned().fold(f64::NEG_INFINITY, f64::max);
            let avg = vals.iter().sum::<f64>() / vals.len() as f64;
            // Sanitize NaN/Infinity which can't be serialized to JSON
            let safe = |v: f64| if v.is_finite() { v } else { 0.0 };
            (k.clone(), (safe(min), safe(max), safe(avg)))
        }).collect();

    Ok(Analytics {
        item_count: items.len(),
        boss_count: bosses.len(),
        quest_count: quests.len(),
        boss_hunt_count: boss_hunts.len(),
        boss_hp_values,
        quests_by_category,
        items_by_folder,
        attribute_usage,
        attribute_ranges,
    })
}

// в”Ђв”Ђв”Ђ File Operations в”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђ

#[tauri::command]
pub fn save_json_file(file_path: String, data: Value, create_backup: bool) -> Result<(), String> {
    let path = Path::new(&file_path);
    
    // Check if original file had UTF-8 BOM
    let had_bom = if path.exists() {
        fs::read(path)
            .map(|bytes| bytes.starts_with(&[0xEF, 0xBB, 0xBF]))
            .unwrap_or(false)
    } else {
        false
    };
    
    if create_backup && path.exists() {
        let timestamp = chrono::Local::now().format("%Y%m%d-%H%M%S").to_string();
        let backup = format!("{}.backup-{}", file_path, timestamp);
        fs::copy(path, &backup).map_err(|e| e.to_string())?;
    }
    let content = serde_json::to_string_pretty(&data).map_err(|e| e.to_string())?;
    
    // Preserve BOM if original file had it
    let output = if had_bom {
        format!("\u{FEFF}{}", content)
    } else {
        content
    };
    
    fs::write(path, output.as_bytes()).map_err(|e| e.to_string())
}

#[tauri::command]
pub fn read_text_file(file_path: String) -> Result<String, String> {
    fs::read_to_string(&file_path).map_err(|e| e.to_string())
}

#[tauri::command]
pub fn write_text_file(file_path: String, content: String) -> Result<(), String> {
    fs::write(&file_path, &content).map_err(|e| e.to_string())
}

// ─── Snapshots & Patchnotes ─────────────────────────────────────────────────

#[derive(Serialize, Clone)]
pub struct SnapshotInfo {
    pub id: String,
    pub label: String,
    pub timestamp: String,
    pub item_count: usize,
    pub boss_count: usize,
    pub quest_count: usize,
}

/// Create a snapshot of the current mod state
#[tauri::command]
pub fn create_snapshot(mod_path: String, label: String) -> Result<SnapshotInfo, String> {
    let snapshots_dir = Path::new(&mod_path).join(".snapshots");
    fs::create_dir_all(&snapshots_dir).map_err(|e| e.to_string())?;

    let timestamp = chrono::Local::now().format("%Y%m%d-%H%M%S").to_string();
    let id = format!("{}_{}", timestamp, label.replace(' ', "-").to_lowercase());
    let snap_dir = snapshots_dir.join(&id);
    fs::create_dir_all(&snap_dir).map_err(|e| e.to_string())?;

    // Collect current state
    let items = _load_items(&mod_path);
    let bosses = _load_bosses(&mod_path);
    let quests = _load_quests(&mod_path);
    let boss_hunts = _load_boss_hunts(&mod_path);

    // Save items snapshot
    let items_data: Vec<Value> = items.iter().map(|i| {
        serde_json::json!({ "path": i.path, "folder": i.folder, "item": i.item })
    }).collect();
    fs::write(snap_dir.join("items.json"), serde_json::to_string_pretty(&items_data).unwrap_or_default()).map_err(|e| e.to_string())?;

    // Save bosses snapshot
    let bosses_data: Vec<Value> = bosses.iter().map(|b| {
        serde_json::json!({ "path": b.path, "data": b.data })
    }).collect();
    fs::write(snap_dir.join("bosses.json"), serde_json::to_string_pretty(&bosses_data).unwrap_or_default()).map_err(|e| e.to_string())?;

    // Save quests snapshot
    let quests_data: Vec<Value> = quests.iter().map(|q| {
        serde_json::json!({ "path": q.path, "category": q.category, "data": q.data })
    }).collect();
    fs::write(snap_dir.join("quests.json"), serde_json::to_string_pretty(&quests_data).unwrap_or_default()).map_err(|e| e.to_string())?;

    // Save boss hunts snapshot
    let bh_data: Vec<Value> = boss_hunts.iter().map(|b| {
        serde_json::json!({ "path": b.path, "data": b.data })
    }).collect();
    fs::write(snap_dir.join("bosshunts.json"), serde_json::to_string_pretty(&bh_data).unwrap_or_default()).map_err(|e| e.to_string())?;

    // Save metadata
    let meta = serde_json::json!({
        "id": id,
        "label": label,
        "timestamp": timestamp,
        "item_count": items.len(),
        "boss_count": bosses.len(),
        "quest_count": quests.len(),
    });
    fs::write(snap_dir.join("meta.json"), serde_json::to_string_pretty(&meta).unwrap_or_default()).map_err(|e| e.to_string())?;

    Ok(SnapshotInfo {
        id,
        label,
        timestamp,
        item_count: items.len(),
        boss_count: bosses.len(),
        quest_count: quests.len(),
    })
}

/// List all snapshots for a mod
#[tauri::command]
pub fn list_snapshots(mod_path: String) -> Vec<SnapshotInfo> {
    let snapshots_dir = Path::new(&mod_path).join(".snapshots");
    if !snapshots_dir.is_dir() { return Vec::new(); }

    let mut results = Vec::new();
    if let Ok(entries) = fs::read_dir(&snapshots_dir) {
        for entry in entries.flatten() {
            if !entry.file_type().map_or(false, |t| t.is_dir()) { continue; }
            let meta_path = entry.path().join("meta.json");
            if let Ok(content) = fs::read_to_string(&meta_path) {
                if let Ok(meta) = serde_json::from_str::<Value>(&content) {
                    results.push(SnapshotInfo {
                        id: meta["id"].as_str().unwrap_or("").to_string(),
                        label: meta["label"].as_str().unwrap_or("").to_string(),
                        timestamp: meta["timestamp"].as_str().unwrap_or("").to_string(),
                        item_count: meta["item_count"].as_u64().unwrap_or(0) as usize,
                        boss_count: meta["boss_count"].as_u64().unwrap_or(0) as usize,
                        quest_count: meta["quest_count"].as_u64().unwrap_or(0) as usize,
                    });
                }
            }
        }
    }
    results.sort_by(|a, b| b.timestamp.cmp(&a.timestamp));
    results
}

/// Delete a snapshot
#[tauri::command]
pub fn delete_snapshot(mod_path: String, snapshot_id: String) -> Result<(), String> {
    let snap_dir = Path::new(&mod_path).join(".snapshots").join(&snapshot_id);
    if snap_dir.is_dir() {
        fs::remove_dir_all(&snap_dir).map_err(|e| e.to_string())?;
    }
    Ok(())
}

/// Generate a patchnote comparing a snapshot to the current state (or two snapshots)
#[tauri::command]
pub fn generate_patchnote(mod_path: String, from_snapshot: String, to_snapshot: Option<String>, lang: String) -> Result<String, String> {
    let snapshots_dir = Path::new(&mod_path).join(".snapshots");

    // Load "from" state
    let from_dir = snapshots_dir.join(&from_snapshot);
    if !from_dir.is_dir() { return Err("Snapshot not found".to_string()); }

    let from_items = load_snapshot_json(&from_dir.join("items.json"));
    let from_bosses = load_snapshot_json(&from_dir.join("bosses.json"));
    let from_quests = load_snapshot_json(&from_dir.join("quests.json"));

    // Load "to" state (current or another snapshot)
    let (to_items, to_bosses, to_quests) = if let Some(ref to_id) = to_snapshot {
        let to_dir = snapshots_dir.join(to_id);
        if !to_dir.is_dir() { return Err("Target snapshot not found".to_string()); }
        (load_snapshot_json(&to_dir.join("items.json")),
         load_snapshot_json(&to_dir.join("bosses.json")),
         load_snapshot_json(&to_dir.join("quests.json")))
    } else {
        // Compare to current live state
        let items = _load_items(&mod_path);
        let bosses = _load_bosses(&mod_path);
        let quests = _load_quests(&mod_path);
        (
            items.iter().map(|i| serde_json::json!({"item": i.item, "folder": i.folder})).collect(),
            bosses.iter().map(|b| serde_json::json!({"data": b.data})).collect(),
            quests.iter().map(|q| serde_json::json!({"data": q.data, "category": q.category})).collect(),
        )
    };

    let is_ru = lang == "ru";
    let mut md = String::new();

    // Header
    let from_meta = fs::read_to_string(from_dir.join("meta.json")).unwrap_or_default();
    let from_label = serde_json::from_str::<Value>(&from_meta)
        .ok().and_then(|v| v["label"].as_str().map(|s| s.to_string()))
        .unwrap_or_else(|| from_snapshot.clone());

    let to_label = if let Some(ref to_id) = to_snapshot {
        let to_meta = fs::read_to_string(snapshots_dir.join(to_id).join("meta.json")).unwrap_or_default();
        serde_json::from_str::<Value>(&to_meta)
            .ok().and_then(|v| v["label"].as_str().map(|s| s.to_string()))
            .unwrap_or_else(|| to_id.clone())
    } else {
        if is_ru { "Текущее состояние".to_string() } else { "Current State".to_string() }
    };

    md.push_str(&format!("# {} \u{1F4CB}\n\n", if is_ru { "Патчноут" } else { "Patch Notes" }));
    md.push_str(&format!("**{}** → **{}**\n\n", from_label, to_label));
    md.push_str("---\n\n");

    // === ITEMS DIFF ===
    let item_changes = diff_items(&from_items, &to_items, is_ru);
    if !item_changes.is_empty() {
        md.push_str(&format!("## \u{2694}\u{FE0F} {}\n\n", if is_ru { "Предметы" } else { "Items" }));
        md.push_str(&item_changes);
        md.push('\n');
    }

    // === BOSSES DIFF ===
    let boss_changes = diff_bosses(&from_bosses, &to_bosses, is_ru);
    if !boss_changes.is_empty() {
        md.push_str(&format!("## \u{1F480} {}\n\n", if is_ru { "Боссы" } else { "Bosses" }));
        md.push_str(&boss_changes);
        md.push('\n');
    }

    // === QUESTS DIFF ===
    let quest_changes = diff_quests(&from_quests, &to_quests, is_ru);
    if !quest_changes.is_empty() {
        md.push_str(&format!("## \u{1F4DC} {}\n\n", if is_ru { "Квесты" } else { "Quests" }));
        md.push_str(&quest_changes);
        md.push('\n');
    }

    if item_changes.is_empty() && boss_changes.is_empty() && quest_changes.is_empty() {
        md.push_str(if is_ru { "> \u{2705} Изменений не обнаружено.\n" } else { "> \u{2705} No changes detected.\n" });
    }

    Ok(md)
}

fn load_snapshot_json(path: &std::path::Path) -> Vec<Value> {
    fs::read_to_string(path)
        .ok()
        .and_then(|s| serde_json::from_str::<Vec<Value>>(&s).ok())
        .unwrap_or_default()
}

fn diff_items(from: &[Value], to: &[Value], is_ru: bool) -> String {
    let mut md = String::new();

    // Index by item ID
    let from_map: HashMap<String, &Value> = from.iter()
        .filter_map(|v| v["item"]["id"].as_str().map(|id| (id.to_string(), v)))
        .collect();
    let to_map: HashMap<String, &Value> = to.iter()
        .filter_map(|v| v["item"]["id"].as_str().map(|id| (id.to_string(), v)))
        .collect();

    // New items
    let mut new_items: Vec<&str> = to_map.keys().filter(|k| !from_map.contains_key(k.as_str())).map(|s| s.as_str()).collect();
    new_items.sort();
    if !new_items.is_empty() {
        md.push_str(&format!("### \u{2728} {}\n\n", if is_ru { "Новые предметы" } else { "New Items" }));
        for id in &new_items {
            let name = to_map[*id]["item"]["name"].as_str().unwrap_or("");
            md.push_str(&format!("- **{}**{}\n", id, if name.is_empty() { String::new() } else { format!(" — {}", strip_html(name)) }));
        }
        md.push('\n');
    }

    // Removed items
    let mut removed: Vec<&str> = from_map.keys().filter(|k| !to_map.contains_key(k.as_str())).map(|s| s.as_str()).collect();
    removed.sort();
    if !removed.is_empty() {
        md.push_str(&format!("### \u{274C} {}\n\n", if is_ru { "Удалённые предметы" } else { "Removed Items" }));
        for id in &removed { md.push_str(&format!("- ~~{}~~\n", id)); }
        md.push('\n');
    }

    // Changed items (attribute diffs)
    let mut changes = Vec::new();
    for (id, to_val) in &to_map {
        if let Some(from_val) = from_map.get(id.as_str()) {
            let from_attrs = from_val["item"]["attributes"].as_object();
            let to_attrs = to_val["item"]["attributes"].as_object();
            if let (Some(fa), Some(ta)) = (from_attrs, to_attrs) {
                let mut attr_changes = Vec::new();
                for (key, new_val) in ta {
                    let old_val = fa.get(key);
                    let new_num = new_val.as_f64();
                    let old_num = old_val.and_then(|v| v.as_f64());
                    match (old_num, new_num) {
                        (Some(o), Some(n)) if (o - n).abs() > 0.001 => {
                            let arrow = if n > o { "\u{2B06}" } else { "\u{2B07}" };
                            attr_changes.push(format!("`{}` {} → {} {}", key, format_num(o), format_num(n), arrow));
                        }
                        (None, Some(n)) => {
                            attr_changes.push(format!("`{}` {} ✨", key, format_num(n)));
                        }
                        _ => {}
                    }
                }
                // Removed attributes
                for key in fa.keys() {
                    if !ta.contains_key(key) {
                        attr_changes.push(format!("`{}` {}", key, if is_ru { "удалён" } else { "removed" }));
                    }
                }
                if !attr_changes.is_empty() {
                    changes.push((id.clone(), attr_changes));
                }
            }
        }
    }

    if !changes.is_empty() {
        md.push_str(&format!("### \u{1F504} {}\n\n", if is_ru { "Изменения атрибутов" } else { "Attribute Changes" }));
        changes.sort_by(|a, b| a.0.cmp(&b.0));
        for (id, attrs) in &changes {
            md.push_str(&format!("**{}**\n", id));
            for change in attrs { md.push_str(&format!("  - {}\n", change)); }
            md.push('\n');
        }
    }

    md
}

fn diff_bosses(from: &[Value], to: &[Value], is_ru: bool) -> String {
    let mut md = String::new();

    let get_code = |v: &Value| v["data"]["code"].as_str().unwrap_or("").to_string();
    let get_hp = |v: &Value| -> Option<f64> {
        v["data"]["server"]["behaviors"].as_array()
            .and_then(|arr| arr.iter().find(|b| b["code"].as_str() == Some("health")))
            .and_then(|h| h["maxhealth"].as_f64())
    };

    let from_map: HashMap<String, &Value> = from.iter().map(|v| (get_code(v), v)).filter(|(k, _)| !k.is_empty()).collect();
    let to_map: HashMap<String, &Value> = to.iter().map(|v| (get_code(v), v)).filter(|(k, _)| !k.is_empty()).collect();

    // New bosses
    let mut new_bosses: Vec<&str> = to_map.keys().filter(|k| !from_map.contains_key(k.as_str())).map(|s| s.as_str()).collect();
    new_bosses.sort();
    if !new_bosses.is_empty() {
        md.push_str(&format!("### \u{2728} {}\n\n", if is_ru { "Новые боссы" } else { "New Bosses" }));
        for code in &new_bosses { md.push_str(&format!("- **{}**\n", code)); }
        md.push('\n');
    }

    // Removed bosses
    let mut removed: Vec<&str> = from_map.keys().filter(|k| !to_map.contains_key(k.as_str())).map(|s| s.as_str()).collect();
    removed.sort();
    if !removed.is_empty() {
        md.push_str(&format!("### \u{274C} {}\n\n", if is_ru { "Удалённые боссы" } else { "Removed Bosses" }));
        for code in &removed { md.push_str(&format!("- ~~{}~~\n", code)); }
        md.push('\n');
    }

    // HP changes
    let mut hp_changes = Vec::new();
    for (code, to_val) in &to_map {
        if let Some(from_val) = from_map.get(code.as_str()) {
            let old_hp = get_hp(from_val);
            let new_hp = get_hp(to_val);
            if let (Some(o), Some(n)) = (old_hp, new_hp) {
                if (o - n).abs() > 0.5 {
                    let verdict = if n > o {
                        if is_ru { "\u{1F4AA} усилен" } else { "\u{1F4AA} buffed" }
                    } else {
                        if is_ru { "\u{1F4A5} ослаблен" } else { "\u{1F4A5} nerfed" }
                    };
                    hp_changes.push(format!("- **{}**: HP {} → {} ({})", code, o as i64, n as i64, verdict));
                }
            }
        }
    }
    if !hp_changes.is_empty() {
        md.push_str(&format!("### \u{2696}\u{FE0F} {}\n\n", if is_ru { "Баланс" } else { "Balance" }));
        for line in &hp_changes { md.push_str(line); md.push('\n'); }
        md.push('\n');
    }

    md
}

fn diff_quests(from: &[Value], to: &[Value], is_ru: bool) -> String {
    let mut md = String::new();

    let get_id = |v: &Value| v["data"]["id"].as_str().unwrap_or("").to_string();

    let from_map: HashMap<String, &Value> = from.iter().map(|v| (get_id(v), v)).filter(|(k, _)| !k.is_empty()).collect();
    let to_map: HashMap<String, &Value> = to.iter().map(|v| (get_id(v), v)).filter(|(k, _)| !k.is_empty()).collect();

    // New quests
    let mut new_quests: Vec<&str> = to_map.keys().filter(|k| !from_map.contains_key(k.as_str())).map(|s| s.as_str()).collect();
    new_quests.sort();
    if !new_quests.is_empty() {
        md.push_str(&format!("### \u{2728} {}\n\n", if is_ru { "Новые квесты" } else { "New Quests" }));
        for id in &new_quests {
            let cat = to_map[*id]["category"].as_str().unwrap_or("");
            md.push_str(&format!("- **{}**{}\n", id, if cat.is_empty() { String::new() } else { format!(" ({})", cat) }));
        }
        md.push('\n');
    }

    // Removed quests
    let mut removed: Vec<&str> = from_map.keys().filter(|k| !to_map.contains_key(k.as_str())).map(|s| s.as_str()).collect();
    removed.sort();
    if !removed.is_empty() {
        md.push_str(&format!("### \u{274C} {}\n\n", if is_ru { "Удалённые квесты" } else { "Removed Quests" }));
        for id in &removed { md.push_str(&format!("- ~~{}~~\n", id)); }
        md.push('\n');
    }

    // Count modified
    let mut modified_count = 0;
    for (id, to_val) in &to_map {
        if let Some(from_val) = from_map.get(id.as_str()) {
            if from_val["data"] != to_val["data"] { modified_count += 1; }
        }
    }
    if modified_count > 0 {
        md.push_str(&format!("### \u{1F527} {}\n\n", if is_ru { "Изменённые квесты" } else { "Modified Quests" }));
        md.push_str(&format!("{} {} {}\n\n",
            modified_count,
            if is_ru { "квестов" } else { "quests" },
            if is_ru { "обновлено" } else { "updated" }
        ));
    }

    md
}

fn format_num(n: f64) -> String {
    if n == n.floor() { format!("{}", n as i64) } else { format!("{:.2}", n) }
}

fn strip_html(s: &str) -> String {
    let mut result = String::new();
    let mut in_tag = false;
    for ch in s.chars() {
        if ch == '<' { in_tag = true; }
        else if ch == '>' { in_tag = false; }
        else if !in_tag { result.push(ch); }
    }
    result
}

// ─── Quest Pack Builder Commands ─────────────────────────────────────────────

/// Create a new quest pack with full directory structure
#[tauri::command]
pub fn create_quest_pack(quests_root: String, pack_name: String, domain: String) -> Result<String, String> {
    let root = Path::new(&quests_root);
    let pack_dir = root.join(&pack_name);
    
    if pack_dir.exists() {
        return Err(format!("Quest pack '{}' already exists", pack_name));
    }
    
    // Validate pack name (no FS-forbidden chars)
    let forbidden = ['\\', '/', ':', '*', '?', '"', '<', '>', '|'];
    if pack_name.chars().any(|c| forbidden.contains(&c)) || pack_name.is_empty() || pack_name.len() > 64 {
        return Err("Invalid pack name: must be 1-64 chars without \\ / : * ? \" < > |".to_string());
    }
    
    // Validate domain (lowercase alphanumeric only)
    if domain.is_empty() || domain.len() > 32 || !domain.chars().all(|c| c.is_ascii_lowercase() || c.is_ascii_digit()) {
        return Err("Invalid domain: must be 1-32 lowercase letters/digits".to_string());
    }
    
    let asset_dir = pack_dir.join("assets").join(&domain);
    
    // Create all subdirectories
    let dirs = [
        "config/quests",
        "config/itemconfig",
        "config/bosshunt",
        "config/dialogue",
        "entities/boss",
        "entities/npc",
        "lang/en",
        "lang/ru",
    ];
    
    for dir in &dirs {
        fs::create_dir_all(asset_dir.join(dir)).map_err(|e| format!("Failed to create {}: {}", dir, e))?;
    }
    
    Ok(pack_dir.to_string_lossy().to_string())
}

/// Create a JSON file at the specified path (creates parent directories)
#[tauri::command]
pub fn create_json_file(file_path: String, data: Value) -> Result<(), String> {
    let path = Path::new(&file_path);
    
    // Create parent directories if needed
    if let Some(parent) = path.parent() {
        fs::create_dir_all(parent).map_err(|e| format!("Failed to create directories: {}", e))?;
    }
    
    // Don't overwrite existing files without explicit intent
    if path.exists() {
        return Err(format!("File already exists: {}", file_path));
    }
    
    let content = serde_json::to_string_pretty(&data).map_err(|e| e.to_string())?;
    fs::write(path, content.as_bytes()).map_err(|e| format!("Failed to write file: {}", e))
}

/// Delete a file
#[tauri::command]
pub fn delete_json_file(file_path: String) -> Result<(), String> {
    let path = Path::new(&file_path);
    if !path.exists() {
        return Err(format!("File not found: {}", file_path));
    }
    fs::remove_file(path).map_err(|e| format!("Failed to delete: {}", e))
}

/// Create a directory (including parents)
#[tauri::command]
pub fn create_directory(dir_path: String) -> Result<(), String> {
    fs::create_dir_all(&dir_path).map_err(|e| format!("Failed to create directory: {}", e))
}

/// Check if a file exists
#[tauri::command]
pub fn check_file_exists(file_path: String) -> bool {
    Path::new(&file_path).exists()
}

/// Add a localization key to all locale files that match a relative path pattern
#[tauri::command]
pub fn add_localization_key(mod_path: String, key: String, default_value: String) -> Result<usize, String> {
    let mut count = 0;
    for asset_dir in loader::get_asset_dirs(Path::new(&mod_path)) {
        let lang_path = asset_dir.join("lang");
        if !lang_path.is_dir() { continue; }
        if let Ok(locale_dirs) = fs::read_dir(&lang_path) {
            for locale_entry in locale_dirs.flatten() {
                if !locale_entry.file_type().map_or(false, |t| t.is_dir()) { continue; }
                // Find the first JSON file in this locale that could hold this key
                // Strategy: add to the first file found, or create a new "generated.json"
                let locale_path = locale_entry.path();
                let target_file = find_best_lang_file_for_key(&locale_path, &key);
                
                // Read existing data or start fresh
                let mut data: serde_json::Map<String, Value> = if target_file.exists() {
                    loader::read_json(&target_file)
                        .ok()
                        .and_then(|v| v.as_object().cloned())
                        .unwrap_or_default()
                } else {
                    serde_json::Map::new()
                };
                
                // Only add if key doesn't already exist
                if !data.contains_key(&key) {
                    data.insert(key.clone(), Value::String(default_value.clone()));
                    let content = serde_json::to_string_pretty(&Value::Object(data)).map_err(|e| e.to_string())?;
                    if let Some(parent) = target_file.parent() {
                        fs::create_dir_all(parent).map_err(|e| e.to_string())?;
                    }
                    fs::write(&target_file, content.as_bytes()).map_err(|e| format!("Failed to write {}: {}", target_file.display(), e))?;
                    count += 1;
                }
            }
        }
    }
    Ok(count)
}

/// Find the best lang file to add a key to, based on key naming convention
fn find_best_lang_file_for_key(locale_dir: &std::path::Path, key: &str) -> std::path::PathBuf {
    // Key naming: "dialogue-{npc}-..." -> npc/{npc}.json
    // "questid-title/desc/..." -> quests/ folder
    // "bosshunt-..." -> bosshunt/ folder
    // "item-..." -> items/ folder
    // fallback -> generated.json
    
    if key.starts_with("dialogue-") {
        let parts: Vec<&str> = key.splitn(3, '-').collect();
        if parts.len() >= 2 {
            let npc_name = parts[1];
            let npc_file = locale_dir.join("npc").join(format!("{}.json", npc_name));
            if npc_file.exists() { return npc_file; }
        }
        // Try any file in npc/ subfolder
        let npc_dir = locale_dir.join("npc");
        if npc_dir.is_dir() {
            if let Some(first) = loader::find_json_files(&npc_dir).into_iter().next() {
                return first;
            }
        }
    }
    
    if key.contains("bosshunt") {
        let bh_dir = locale_dir.join("bosshunt");
        if bh_dir.is_dir() {
            if let Some(first) = loader::find_json_files(&bh_dir).into_iter().next() {
                return first;
            }
        }
    }
    
    // Try quests/ subfolder
    let quests_dir = locale_dir.join("quests");
    if quests_dir.is_dir() {
        // Try to find a matching file
        for file in loader::find_json_files(&quests_dir) {
            if let Ok(data) = loader::read_json(&file) {
                if let Some(obj) = data.as_object() {
                    // Check if any existing key shares a prefix with our key
                    let key_prefix = key.split('-').next().unwrap_or("");
                    if obj.keys().any(|k| k.starts_with(key_prefix)) {
                        return file;
                    }
                }
            }
        }
    }
    
    // Fallback: generated.json in locale root
    locale_dir.join("generated.json")
}

/// Export quest pack as ZIP archive
#[tauri::command]
pub fn export_quest_pack(mod_path: String, output_path: String) -> Result<String, String> {
    use std::io::Write;
    use zip::write::FileOptions;
    use zip::ZipWriter;
    
    let mod_dir = Path::new(&mod_path);
    if !mod_dir.is_dir() {
        return Err("Mod path is not a directory".to_string());
    }
    
    let out_path = Path::new(&output_path);
    let file = fs::File::create(out_path).map_err(|e| format!("Cannot create ZIP file: {}", e))?;
    let mut zip = ZipWriter::new(file);
    let options = FileOptions::default().compression_method(zip::CompressionMethod::Deflated);
    
    // Walk the mod directory
    for entry in WalkDir::new(mod_dir).into_iter().flatten() {
        let path = entry.path();
        
        // Skip backup files
        if let Some(name) = path.file_name().and_then(|n| n.to_str()) {
            if name.contains(".backup-") {
                continue;
            }
        }
        
        // Skip .snapshots directory
        if path.to_string_lossy().contains(".snapshots") {
            continue;
        }
        
        let relative = path.strip_prefix(mod_dir).unwrap_or(path);
        let relative_str = relative.to_string_lossy().replace('\\', "/");
        
        if path.is_dir() {
            if !relative_str.is_empty() {
                zip.add_directory(&format!("{}/", relative_str), options)
                    .map_err(|e| format!("ZIP error: {}", e))?;
            }
        } else {
            zip.start_file(&relative_str, options)
                .map_err(|e| format!("ZIP error: {}", e))?;
            let content = fs::read(path).map_err(|e| format!("Read error: {}", e))?;
            zip.write_all(&content).map_err(|e| format!("Write error: {}", e))?;
        }
    }
    
    zip.finish().map_err(|e| format!("ZIP finalize error: {}", e))?;
    Ok(output_path)
}
