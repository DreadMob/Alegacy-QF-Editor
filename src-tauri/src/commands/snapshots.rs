use super::loaders::{pub_load_items, pub_load_bosses, pub_load_quests, pub_load_boss_hunts};
use super::types::SnapshotInfo;
use serde_json::Value;
use std::collections::HashMap;
use std::fs;
use std::path::Path;

#[tauri::command]
pub fn create_snapshot(mod_path: String, label: String) -> Result<SnapshotInfo, String> {
    let snapshots_dir = Path::new(&mod_path).join(".snapshots");
    fs::create_dir_all(&snapshots_dir).map_err(|e| e.to_string())?;

    let timestamp = chrono::Local::now().format("%Y%m%d-%H%M%S").to_string();
    let id = format!("{}_{}", timestamp, label.replace(' ', "-").to_lowercase());
    let snap_dir = snapshots_dir.join(&id);
    fs::create_dir_all(&snap_dir).map_err(|e| e.to_string())?;

    let items = pub_load_items(&mod_path);
    let bosses = pub_load_bosses(&mod_path);
    let quests = pub_load_quests(&mod_path);
    let boss_hunts = pub_load_boss_hunts(&mod_path);

    let items_data: Vec<Value> = items.iter().map(|i| serde_json::json!({ "path": i.path, "folder": i.folder, "item": i.item })).collect();
    fs::write(snap_dir.join("items.json"), serde_json::to_string_pretty(&items_data).unwrap_or_default()).map_err(|e| e.to_string())?;

    let bosses_data: Vec<Value> = bosses.iter().map(|b| serde_json::json!({ "path": b.path, "data": b.data })).collect();
    fs::write(snap_dir.join("bosses.json"), serde_json::to_string_pretty(&bosses_data).unwrap_or_default()).map_err(|e| e.to_string())?;

    let quests_data: Vec<Value> = quests.iter().map(|q| serde_json::json!({ "path": q.path, "category": q.category, "data": q.data })).collect();
    fs::write(snap_dir.join("quests.json"), serde_json::to_string_pretty(&quests_data).unwrap_or_default()).map_err(|e| e.to_string())?;

    let bh_data: Vec<Value> = boss_hunts.iter().map(|b| serde_json::json!({ "path": b.path, "data": b.data })).collect();
    fs::write(snap_dir.join("bosshunts.json"), serde_json::to_string_pretty(&bh_data).unwrap_or_default()).map_err(|e| e.to_string())?;

    let meta = serde_json::json!({ "id": id, "label": label, "timestamp": timestamp, "item_count": items.len(), "boss_count": bosses.len(), "quest_count": quests.len() });
    fs::write(snap_dir.join("meta.json"), serde_json::to_string_pretty(&meta).unwrap_or_default()).map_err(|e| e.to_string())?;

    Ok(SnapshotInfo { id, label, timestamp, item_count: items.len(), boss_count: bosses.len(), quest_count: quests.len() })
}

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

#[tauri::command]
pub fn delete_snapshot(mod_path: String, snapshot_id: String) -> Result<(), String> {
    let snap_dir = Path::new(&mod_path).join(".snapshots").join(&snapshot_id);
    if snap_dir.is_dir() { fs::remove_dir_all(&snap_dir).map_err(|e| e.to_string())?; }
    Ok(())
}

#[tauri::command]
pub fn generate_patchnote(mod_path: String, from_snapshot: String, to_snapshot: Option<String>, lang: String) -> Result<String, String> {
    let snapshots_dir = Path::new(&mod_path).join(".snapshots");
    let from_dir = snapshots_dir.join(&from_snapshot);
    if !from_dir.is_dir() { return Err("Snapshot not found".to_string()); }

    let from_items = load_snapshot_json(&from_dir.join("items.json"));
    let from_bosses = load_snapshot_json(&from_dir.join("bosses.json"));
    let from_quests = load_snapshot_json(&from_dir.join("quests.json"));

    let (to_items, to_bosses, to_quests) = if let Some(ref to_id) = to_snapshot {
        let to_dir = snapshots_dir.join(to_id);
        if !to_dir.is_dir() { return Err("Target snapshot not found".to_string()); }
        (load_snapshot_json(&to_dir.join("items.json")), load_snapshot_json(&to_dir.join("bosses.json")), load_snapshot_json(&to_dir.join("quests.json")))
    } else {
        let items = pub_load_items(&mod_path);
        let bosses = pub_load_bosses(&mod_path);
        let quests = pub_load_quests(&mod_path);
        (
            items.iter().map(|i| serde_json::json!({"item": i.item, "folder": i.folder})).collect(),
            bosses.iter().map(|b| serde_json::json!({"data": b.data})).collect(),
            quests.iter().map(|q| serde_json::json!({"data": q.data, "category": q.category})).collect(),
        )
    };

    let is_ru = lang == "ru";
    let mut md = String::new();

    let from_meta = fs::read_to_string(from_dir.join("meta.json")).unwrap_or_default();
    let from_label = serde_json::from_str::<Value>(&from_meta).ok().and_then(|v| v["label"].as_str().map(|s| s.to_string())).unwrap_or_else(|| from_snapshot.clone());
    let to_label = if let Some(ref to_id) = to_snapshot {
        let to_meta = fs::read_to_string(snapshots_dir.join(to_id).join("meta.json")).unwrap_or_default();
        serde_json::from_str::<Value>(&to_meta).ok().and_then(|v| v["label"].as_str().map(|s| s.to_string())).unwrap_or_else(|| to_id.clone())
    } else { if is_ru { "Текущее состояние".to_string() } else { "Current State".to_string() } };

    md.push_str(&format!("# {} \u{1F4CB}\n\n**{}** \u{2192} **{}**\n\n---\n\n", if is_ru { "Патчноут" } else { "Patch Notes" }, from_label, to_label));

    let item_changes = diff_items(&from_items, &to_items, is_ru);
    if !item_changes.is_empty() { md.push_str(&format!("## \u{2694}\u{FE0F} {}\n\n{}\n", if is_ru { "Предметы" } else { "Items" }, item_changes)); }
    let boss_changes = diff_bosses(&from_bosses, &to_bosses, is_ru);
    if !boss_changes.is_empty() { md.push_str(&format!("## \u{1F480} {}\n\n{}\n", if is_ru { "Боссы" } else { "Bosses" }, boss_changes)); }
    let quest_changes = diff_quests(&from_quests, &to_quests, is_ru);
    if !quest_changes.is_empty() { md.push_str(&format!("## \u{1F4DC} {}\n\n{}\n", if is_ru { "Квесты" } else { "Quests" }, quest_changes)); }

    if item_changes.is_empty() && boss_changes.is_empty() && quest_changes.is_empty() {
        md.push_str(if is_ru { "> \u{2705} Изменений не обнаружено.\n" } else { "> \u{2705} No changes detected.\n" });
    }
    Ok(md)
}

fn load_snapshot_json(path: &Path) -> Vec<Value> {
    fs::read_to_string(path).ok().and_then(|s| serde_json::from_str::<Vec<Value>>(&s).ok()).unwrap_or_default()
}

fn diff_items(from: &[Value], to: &[Value], is_ru: bool) -> String {
    let mut md = String::new();
    let from_map: HashMap<String, &Value> = from.iter().filter_map(|v| v["item"]["id"].as_str().map(|id| (id.to_string(), v))).collect();
    let to_map: HashMap<String, &Value> = to.iter().filter_map(|v| v["item"]["id"].as_str().map(|id| (id.to_string(), v))).collect();

    let mut new_items: Vec<&str> = to_map.keys().filter(|k| !from_map.contains_key(k.as_str())).map(|s| s.as_str()).collect();
    new_items.sort();
    if !new_items.is_empty() {
        md.push_str(&format!("### \u{2728} {}\n\n", if is_ru { "Новые предметы" } else { "New Items" }));
        for id in &new_items {
            let name = to_map[*id]["item"]["name"].as_str().map(|s| strip_html_str(s)).unwrap_or_default();
            let display = if name.is_empty() { id.to_string() } else { name };
            md.push_str(&format!("- **{}**\n", display));
        }
        md.push('\n');
    }

    let mut removed: Vec<&str> = from_map.keys().filter(|k| !to_map.contains_key(k.as_str())).map(|s| s.as_str()).collect();
    removed.sort();
    if !removed.is_empty() {
        md.push_str(&format!("### \u{274C} {}\n\n", if is_ru { "Удалённые" } else { "Removed" }));
        for id in &removed {
            let name = from_map[*id]["item"]["name"].as_str().map(|s| strip_html_str(s)).unwrap_or_default();
            let display = if name.is_empty() { id.to_string() } else { name };
            md.push_str(&format!("- ~~{}~~\n", display));
        }
        md.push('\n');
    }

    let mut changes = Vec::new();
    for (id, to_val) in &to_map {
        if let Some(from_val) = from_map.get(id.as_str()) {
            let from_attrs = from_val["item"]["attributes"].as_object();
            let to_attrs = to_val["item"]["attributes"].as_object();
            if let (Some(fa), Some(ta)) = (from_attrs, to_attrs) {
                let mut attr_changes = Vec::new();
                for (key, new_val) in ta {
                    let old_num = fa.get(key).and_then(|v| v.as_f64());
                    let new_num = new_val.as_f64();
                    let name = get_attr_display_name(key, is_ru);
                    let is_pct = is_percent_attr(key);
                    match (old_num, new_num) {
                        (Some(o), Some(n)) if (o - n).abs() > 0.001 => {
                            let arrow = if n > o { "\u{2B06}\u{FE0F}" } else { "\u{2B07}\u{FE0F}" };
                            let (od, nd) = if is_pct { (fmt_pct(o), fmt_pct(n)) } else { (fmt(o), fmt(n)) };
                            attr_changes.push(format!("{} {} \u{2192} {} {}", name, od, nd, arrow));
                        }
                        (None, Some(n)) => {
                            let nd = if is_pct { fmt_pct(n) } else { fmt(n) };
                            attr_changes.push(format!("{} {} \u{2728}", name, nd));
                        }
                        _ => {}
                    }
                }
                for key in fa.keys() {
                    if !ta.contains_key(key) {
                        let name = get_attr_display_name(key, is_ru);
                        attr_changes.push(format!("{} {}", name, if is_ru { "удалён" } else { "removed" }));
                    }
                }
                if !attr_changes.is_empty() {
                    // Use item name only, no raw ID
                    let item_name = to_val["item"]["name"].as_str().map(|s| strip_html_str(s)).unwrap_or_default();
                    let display = if item_name.is_empty() { id.clone() } else { item_name };
                    changes.push((display, attr_changes));
                }
            }
        }
    }
    if !changes.is_empty() {
        md.push_str(&format!("### \u{1F504} {}\n\n", if is_ru { "Изменения" } else { "Changes" }));
        changes.sort_by(|a, b| a.0.cmp(&b.0));
        for (id, attrs) in &changes { md.push_str(&format!("**{}**\n", id)); for c in attrs { md.push_str(&format!("  - {}\n", c)); } md.push('\n'); }
    }
    md
}

fn diff_bosses(from: &[Value], to: &[Value], is_ru: bool) -> String {
    let mut md = String::new();
    let get_code = |v: &Value| v["data"]["code"].as_str().unwrap_or("").to_string();
    let get_hp = |v: &Value| -> Option<f64> { v["data"]["server"]["behaviors"].as_array().and_then(|arr| arr.iter().find(|b| b["code"].as_str() == Some("health"))).and_then(|h| h["maxhealth"].as_f64()) };

    let from_map: HashMap<String, &Value> = from.iter().map(|v| (get_code(v), v)).filter(|(k, _)| !k.is_empty()).collect();
    let to_map: HashMap<String, &Value> = to.iter().map(|v| (get_code(v), v)).filter(|(k, _)| !k.is_empty()).collect();

    let mut new_b: Vec<&str> = to_map.keys().filter(|k| !from_map.contains_key(k.as_str())).map(|s| s.as_str()).collect();
    new_b.sort();
    if !new_b.is_empty() { md.push_str(&format!("### \u{2728} {}\n\n", if is_ru { "Новые" } else { "New" })); for c in &new_b { md.push_str(&format!("- **{}**\n", c)); } md.push('\n'); }

    let mut rem: Vec<&str> = from_map.keys().filter(|k| !to_map.contains_key(k.as_str())).map(|s| s.as_str()).collect();
    rem.sort();
    if !rem.is_empty() { md.push_str(&format!("### \u{274C} {}\n\n", if is_ru { "Удалённые" } else { "Removed" })); for c in &rem { md.push_str(&format!("- ~~{}~~\n", c)); } md.push('\n'); }

    let mut hp_changes = Vec::new();
    for (code, to_val) in &to_map {
        if let Some(from_val) = from_map.get(code.as_str()) {
            if let (Some(o), Some(n)) = (get_hp(from_val), get_hp(to_val)) {
                if (o - n).abs() > 0.5 {
                    let v = if n > o { if is_ru { "\u{1F4AA} усилен" } else { "\u{1F4AA} buffed" } } else { if is_ru { "\u{1F4A5} ослаблен" } else { "\u{1F4A5} nerfed" } };
                    hp_changes.push(format!("- **{}**: HP {} \u{2192} {} ({})", code, o as i64, n as i64, v));
                }
            }
        }
    }
    if !hp_changes.is_empty() { md.push_str(&format!("### \u{2696}\u{FE0F} {}\n\n", if is_ru { "Баланс" } else { "Balance" })); for l in &hp_changes { md.push_str(l); md.push('\n'); } md.push('\n'); }
    md
}

fn diff_quests(from: &[Value], to: &[Value], is_ru: bool) -> String {
    let mut md = String::new();
    let get_id = |v: &Value| v["data"]["id"].as_str().unwrap_or("").to_string();
    let from_map: HashMap<String, &Value> = from.iter().map(|v| (get_id(v), v)).filter(|(k, _)| !k.is_empty()).collect();
    let to_map: HashMap<String, &Value> = to.iter().map(|v| (get_id(v), v)).filter(|(k, _)| !k.is_empty()).collect();

    let mut new_q: Vec<&str> = to_map.keys().filter(|k| !from_map.contains_key(k.as_str())).map(|s| s.as_str()).collect();
    new_q.sort();
    if !new_q.is_empty() { md.push_str(&format!("### \u{2728} {}\n\n", if is_ru { "Новые квесты" } else { "New Quests" })); for id in &new_q { md.push_str(&format!("- **{}**\n", id)); } md.push('\n'); }

    let mut rem: Vec<&str> = from_map.keys().filter(|k| !to_map.contains_key(k.as_str())).map(|s| s.as_str()).collect();
    rem.sort();
    if !rem.is_empty() { md.push_str(&format!("### \u{274C} {}\n\n", if is_ru { "Удалённые" } else { "Removed" })); for id in &rem { md.push_str(&format!("- ~~{}~~\n", id)); } md.push('\n'); }

    let modified = to_map.iter().filter(|(id, tv)| from_map.get(id.as_str()).map_or(false, |fv| fv["data"] != tv["data"])).count();
    if modified > 0 { md.push_str(&format!("### \u{1F527} {} {} {}\n\n", modified, if is_ru { "квестов" } else { "quests" }, if is_ru { "обновлено" } else { "updated" })); }
    md
}

fn fmt(n: f64) -> String { if n == n.floor() { format!("{}", n as i64) } else { format!("{:.2}", n) } }

fn fmt_pct(n: f64) -> String {
    let pct = n * 100.0;
    if pct == pct.floor() { format!("{}%", pct as i64) } else { format!("{:.1}%", pct) }
}

fn is_percent_attr(key: &str) -> bool {
    matches!(key, "walkspeed" | "attackspeed" | "rangeddamagemult" | "rangedaccuracy" | "rangedchargspeed" | "hungerrate" | "critchance" | "critdamage" | "knockbackmult" | "bossdamage" | "fullhpdamage" | "healonkill")
}

fn get_attr_display_name(key: &str, is_ru: bool) -> String {
    let name = if is_ru {
        match key {
            "maxhealthflat" => "HP",
            "walkspeed" => "Скорость",
            "attackpower" => "Сила атаки",
            "attackspeed" => "Скор. атаки",
            "rangeddamagemult" => "Дальний урон",
            "rangedaccuracy" => "Точность",
            "rangedchargspeed" => "Скор. натяжения",
            "hungerrate" => "Голод",
            "warmth" => "Тепло",
            "critchance" => "Шанс крита",
            "critdamage" => "Урон крита",
            "knockbackmult" => "Отброс",
            "bossdamage" => "Урон боссам",
            "fullhpdamage" => "Урон при полном HP",
            "healonkill" => "Лечение за убийство",
            _ => key,
        }
    } else {
        match key {
            "maxhealthflat" => "HP",
            "walkspeed" => "Walk Speed",
            "attackpower" => "Attack Power",
            "attackspeed" => "Attack Speed",
            "rangeddamagemult" => "Ranged Dmg",
            "rangedaccuracy" => "Accuracy",
            "rangedchargspeed" => "Draw Speed",
            "hungerrate" => "Hunger Rate",
            "warmth" => "Warmth",
            "critchance" => "Crit Chance",
            "critdamage" => "Crit Damage",
            "knockbackmult" => "Knockback",
            "bossdamage" => "Boss Damage",
            "fullhpdamage" => "Full HP Damage",
            "healonkill" => "Heal on Kill",
            _ => key,
        }
    };
    name.to_string()
}

fn strip_html_str(s: &str) -> String {
    let mut result = String::new();
    let mut in_tag = false;
    for ch in s.chars() {
        if ch == '<' { in_tag = true; }
        else if ch == '>' { in_tag = false; }
        else if !in_tag { result.push(ch); }
    }
    result
}

/// Generate patchnote by comparing a ZIP file (old version) with current state
#[tauri::command]
pub fn generate_patchnote_from_zip(mod_path: String, zip_path: String, lang: String) -> Result<String, String> {
    use std::io::Read;
    
    // Extract ZIP to temp directory
    let temp_dir = std::env::temp_dir().join(format!("aqf-diff-{}", chrono::Local::now().format("%Y%m%d%H%M%S")));
    fs::create_dir_all(&temp_dir).map_err(|e| format!("Failed to create temp dir: {}", e))?;
    
    let zip_file = fs::File::open(&zip_path).map_err(|e| format!("Cannot open ZIP: {}", e))?;
    let mut archive = zip::ZipArchive::new(zip_file).map_err(|e| format!("Invalid ZIP: {}", e))?;
    
    for i in 0..archive.len() {
        let mut file = archive.by_index(i).map_err(|e| format!("ZIP read error: {}", e))?;
        let outpath = temp_dir.join(file.mangled_name());
        
        if file.name().ends_with('/') {
            fs::create_dir_all(&outpath).ok();
        } else {
            if let Some(parent) = outpath.parent() {
                fs::create_dir_all(parent).ok();
            }
            let mut outfile = fs::File::create(&outpath).map_err(|e| format!("Extract error: {}", e))?;
            std::io::copy(&mut file, &mut outfile).map_err(|e| format!("Write error: {}", e))?;
        }
    }
    
    // Find the correct mod path inside extracted ZIP
    // It could be: temp_dir/assets/... OR temp_dir/<packname>/assets/...
    let zip_mod_path = find_mod_root_in_dir(&temp_dir);
    
    // Load data from extracted ZIP
    let from_items: Vec<Value> = pub_load_items(&zip_mod_path.to_string_lossy())
        .iter().map(|i| serde_json::json!({"item": i.item, "folder": i.folder})).collect();
    let from_bosses: Vec<Value> = pub_load_bosses(&zip_mod_path.to_string_lossy())
        .iter().map(|b| serde_json::json!({"data": b.data})).collect();
    let from_quests: Vec<Value> = pub_load_quests(&zip_mod_path.to_string_lossy())
        .iter().map(|q| serde_json::json!({"data": q.data, "category": q.category})).collect();
    
    // Load current state
    let to_items: Vec<Value> = pub_load_items(&mod_path)
        .iter().map(|i| serde_json::json!({"item": i.item, "folder": i.folder})).collect();
    let to_bosses: Vec<Value> = pub_load_bosses(&mod_path)
        .iter().map(|b| serde_json::json!({"data": b.data})).collect();
    let to_quests: Vec<Value> = pub_load_quests(&mod_path)
        .iter().map(|q| serde_json::json!({"data": q.data, "category": q.category})).collect();
    
    // Clean up temp
    fs::remove_dir_all(&temp_dir).ok();
    
    // Generate diff
    let is_ru = lang == "ru";
    let mut md = String::new();
    
    let zip_name = Path::new(&zip_path).file_stem().unwrap_or_default().to_string_lossy().to_string();
    let current_label = if is_ru { "Текущее состояние" } else { "Current State" };
    
    md.push_str(&format!("# {} \u{1F4CB}\n\n**{}** \u{2192} **{}**\n\n", 
        if is_ru { "Патчноут" } else { "Patch Notes" }, zip_name, current_label));
    md.push_str(&format!("> ZIP: {} items, {} bosses, {} quests\n", from_items.len(), from_bosses.len(), from_quests.len()));
    md.push_str(&format!("> {}: {} items, {} bosses, {} quests\n\n---\n\n", current_label, to_items.len(), to_bosses.len(), to_quests.len()));
    
    let item_changes = diff_items(&from_items, &to_items, is_ru);
    if !item_changes.is_empty() { md.push_str(&format!("## \u{2694}\u{FE0F} {}\n\n{}\n", if is_ru { "Предметы" } else { "Items" }, item_changes)); }
    let boss_changes = diff_bosses(&from_bosses, &to_bosses, is_ru);
    if !boss_changes.is_empty() { md.push_str(&format!("## \u{1F480} {}\n\n{}\n", if is_ru { "Боссы" } else { "Bosses" }, boss_changes)); }
    let quest_changes = diff_quests(&from_quests, &to_quests, is_ru);
    if !quest_changes.is_empty() { md.push_str(&format!("## \u{1F4DC} {}\n\n{}\n", if is_ru { "Квесты" } else { "Quests" }, quest_changes)); }
    
    if item_changes.is_empty() && boss_changes.is_empty() && quest_changes.is_empty() {
        md.push_str(if is_ru { "> \u{2705} Изменений не обнаружено.\n" } else { "> \u{2705} No changes detected.\n" });
    }
    
    Ok(md)
}

/// Find the mod root directory (the one containing `assets/` subfolder)
fn find_mod_root_in_dir(dir: &Path) -> std::path::PathBuf {
    // Check if assets/ is directly here
    if dir.join("assets").is_dir() {
        return dir.to_path_buf();
    }
    // Check one level deep (ZIP might have a root folder)
    if let Ok(entries) = fs::read_dir(dir) {
        for entry in entries.flatten() {
            if entry.file_type().map_or(false, |t| t.is_dir()) {
                let sub = entry.path();
                if sub.join("assets").is_dir() {
                    return sub;
                }
                // Check two levels deep
                if let Ok(sub_entries) = fs::read_dir(&sub) {
                    for sub_entry in sub_entries.flatten() {
                        if sub_entry.file_type().map_or(false, |t| t.is_dir()) {
                            let sub2 = sub_entry.path();
                            if sub2.join("assets").is_dir() {
                                return sub2;
                            }
                        }
                    }
                }
            }
        }
    }
    // Fallback: return dir itself
    dir.to_path_buf()
}
