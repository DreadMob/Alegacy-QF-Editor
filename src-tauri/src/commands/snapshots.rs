use super::loaders::{pub_load_items, pub_load_bosses, pub_load_quests};
use super::types::SnapshotInfo;
use serde_json::Value;
use std::collections::HashMap;
use std::fs;
use std::path::Path;

fn validate_snapshot_id(id: &str) -> Result<(), String> {
    let forbidden = ['\\', '/', ':', '*', '?', '"', '<', '>', '|'];
    if id.is_empty() || id.len() > 128 || matches!(id, "." | "..") || id.contains("..")
        || id.chars().any(|c| forbidden.contains(&c) || c.is_control())
    {
        return Err("Invalid snapshot id".into());
    }
    Ok(())
}

fn sanitize_snapshot_slug(label: &str) -> String {
    let slug: String = label
        .chars()
        .map(|c| if c.is_ascii_alphanumeric() || c == '-' || c == '_' { c.to_ascii_lowercase() } else { '-' })
        .take(48)
        .collect();
    let trimmed = slug.trim_matches('-');
    if trimmed.is_empty() { "snapshot".to_string() } else { trimmed.to_string() }
}

fn write_snapshot_json(path: &Path, value: &Value) -> Result<(), String> {
    let content = format!("{}\n", serde_json::to_string_pretty(value).map_err(|e| e.to_string())?);
    super::file_ops::write_atomic(path, content.as_bytes()).map_err(|e| e.to_string())
}

#[tauri::command]
pub fn create_snapshot(mod_path: String, label: String) -> Result<SnapshotInfo, String> {
    let snapshots_dir = Path::new(&mod_path).join(".snapshots");
    fs::create_dir_all(&snapshots_dir).map_err(|e| e.to_string())?;

    let timestamp = chrono::Local::now().format("%Y%m%d-%H%M%S").to_string();
    let id = format!("{}_{}", timestamp, sanitize_snapshot_slug(&label));
    let snap_dir = snapshots_dir.join(&id);
    fs::create_dir_all(&snap_dir).map_err(|e| e.to_string())?;

    let items = pub_load_items(&mod_path);
    let bosses = pub_load_bosses(&mod_path);
    let quests = pub_load_quests(&mod_path);

    let items_data: Value = Value::Array(items.iter().map(|i| serde_json::json!({ "path": i.path, "folder": i.folder, "item": i.item })).collect());
    write_snapshot_json(&snap_dir.join("items.json"), &items_data)?;

    let bosses_data: Value = Value::Array(bosses.iter().map(|b| serde_json::json!({ "path": b.path, "data": b.data })).collect());
    write_snapshot_json(&snap_dir.join("bosses.json"), &bosses_data)?;

    let quests_data: Value = Value::Array(quests.iter().map(|q| serde_json::json!({ "path": q.path, "category": q.category, "data": q.data })).collect());
    write_snapshot_json(&snap_dir.join("quests.json"), &quests_data)?;

    let meta = serde_json::json!({ "id": id, "label": label, "timestamp": timestamp, "item_count": items.len(), "boss_count": bosses.len(), "quest_count": quests.len() });
    write_snapshot_json(&snap_dir.join("meta.json"), &meta)?;

    Ok(SnapshotInfo { id, label, timestamp, item_count: items.len(), boss_count: bosses.len(), quest_count: quests.len() })
}

#[tauri::command]
pub fn list_snapshots(mod_path: String) -> Vec<SnapshotInfo> {
    let snapshots_dir = Path::new(&mod_path).join(".snapshots");
    if !snapshots_dir.is_dir() { return Vec::new(); }
    let mut results = Vec::new();
    if let Ok(entries) = fs::read_dir(&snapshots_dir) {
        for entry in entries.flatten() {
            if !entry.file_type().is_ok_and(|t| t.is_dir()) { continue; }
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
    validate_snapshot_id(&snapshot_id)?;
    let snap_dir = Path::new(&mod_path).join(".snapshots").join(&snapshot_id);
    if snap_dir.is_dir() { fs::remove_dir_all(&snap_dir).map_err(|e| e.to_string())?; }
    Ok(())
}

#[tauri::command]
pub fn generate_patchnote(mod_path: String, from_snapshot: String, to_snapshot: Option<String>, lang: String) -> Result<String, String> {
    validate_snapshot_id(&from_snapshot)?;
    if let Some(ref to_id) = to_snapshot {
        validate_snapshot_id(to_id)?;
    }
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
            let name = to_map[*id]["item"]["name"].as_str().map(strip_html_str).unwrap_or_default();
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
            let name = from_map[*id]["item"]["name"].as_str().map(strip_html_str).unwrap_or_default();
            let display = if name.is_empty() { id.to_string() } else { name };
            md.push_str(&format!("- ~~{}~~\n", display));
        }
        md.push('\n');
    }

    let empty_map = serde_json::Map::new();
    let mut changes = Vec::new();
    for (id, to_val) in &to_map {
        if let Some(from_val) = from_map.get(id.as_str()) {
            let fa = from_val["item"]["attributes"].as_object().unwrap_or(&empty_map);
            let ta = to_val["item"]["attributes"].as_object().unwrap_or(&empty_map);
            let mut attr_changes = Vec::new();
            let mut keys: Vec<&String> = ta.keys().collect();
            keys.sort();
            for key in keys {
                let new_val = &ta[key];
                let old_val = fa.get(key);
                let old_num = old_val.and_then(|v| v.as_f64());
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
                    (None, None) if old_val != Some(new_val) => {
                        attr_changes.push(format!("{} \u{2192} {}", name, new_val));
                    }
                    (Some(_), None) => {
                        attr_changes.push(format!("{} \u{2192} {}", name, new_val));
                    }
                    _ => {}
                }
            }
            let mut removed_keys: Vec<&String> = fa.keys().filter(|k| !ta.contains_key(*k)).collect();
            removed_keys.sort();
            for key in removed_keys {
                let name = get_attr_display_name(key, is_ru);
                attr_changes.push(format!("{} {}", name, if is_ru { "удалён" } else { "removed" }));
            }
            for field in ["code", "rarity", "cooldown"] {
                let old_f = from_val["item"].get(field);
                let new_f = to_val["item"].get(field);
                if old_f != new_f {
                    let old_s = old_f.map(|v| v.to_string()).unwrap_or_else(|| "—".into());
                    let new_s = new_f.map(|v| v.to_string()).unwrap_or_else(|| "—".into());
                    attr_changes.push(format!("{}: {} \u{2192} {}", field, old_s, new_s));
                }
            }
            if !attr_changes.is_empty() {
                // Use item name only, no raw ID
                let item_name = to_val["item"]["name"].as_str().map(strip_html_str).unwrap_or_default();
                let display = if item_name.is_empty() { id.clone() } else { item_name };
                changes.push((display, attr_changes));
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
                    hp_changes.push((code.as_str(), format!("- **{}**: HP {} \u{2192} {} ({})", code, o as i64, n as i64, v)));
                }
            }
        }
    }
    hp_changes.sort_by_key(|(code, _)| *code);
    if !hp_changes.is_empty() { md.push_str(&format!("### \u{2696}\u{FE0F} {}\n\n", if is_ru { "Баланс" } else { "Balance" })); for (_, l) in &hp_changes { md.push_str(l); md.push('\n'); } md.push('\n'); }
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

    let modified = to_map.iter().filter(|(id, tv)| from_map.get(id.as_str()).is_some_and(|fv| fv["data"] != tv["data"])).count();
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
    // Extract ZIP to an auto-cleaned temporary directory
    let temp = tempfile::Builder::new()
        .prefix("aqf-diff-")
        .tempdir()
        .map_err(|e| format!("Failed to create temp dir: {}", e))?;
    let temp_dir = temp.path();

    let zip_file = fs::File::open(&zip_path).map_err(|e| format!("Cannot open ZIP: {}", e))?;
    let mut archive = zip::ZipArchive::new(zip_file).map_err(|e| format!("Invalid ZIP: {}", e))?;

    for i in 0..archive.len() {
        let mut file = archive.by_index(i).map_err(|e| format!("ZIP read error: {}", e))?;
        let Some(rel) = file.enclosed_name() else { continue };
        let outpath = temp_dir.join(rel);

        if file.is_dir() {
            fs::create_dir_all(&outpath).map_err(|e| format!("Extract error: {}", e))?;
        } else {
            if let Some(parent) = outpath.parent() {
                fs::create_dir_all(parent).map_err(|e| format!("Extract error: {}", e))?;
            }
            let mut outfile = fs::File::create(&outpath).map_err(|e| format!("Extract error: {}", e))?;
            std::io::copy(&mut file, &mut outfile).map_err(|e| format!("Write error: {}", e))?;
        }
    }

    // Find the correct mod path inside extracted ZIP
    // It could be: temp_dir/assets/... OR temp_dir/<packname>/assets/...
    let zip_mod_path = find_mod_root_in_dir(temp_dir);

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

    drop(temp);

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
            if entry.file_type().is_ok_and(|t| t.is_dir()) {
                let sub = entry.path();
                if sub.join("assets").is_dir() {
                    return sub;
                }
                // Check two levels deep
                if let Ok(sub_entries) = fs::read_dir(&sub) {
                    for sub_entry in sub_entries.flatten() {
                        if sub_entry.file_type().is_ok_and(|t| t.is_dir()) {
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

#[cfg(test)]
mod tests {
    use super::*;
    use std::io::Write;

    #[test]
    fn snapshot_traversal_and_zip_slip_are_blocked() {
        let root = tempfile::tempdir().unwrap();
        let mod_path = root.path().to_string_lossy().to_string();
        assert!(delete_snapshot(mod_path.clone(), "..".into()).is_err());
        assert!(delete_snapshot(mod_path.clone(), "../other".into()).is_err());
        assert!(generate_patchnote(mod_path.clone(), "../bad".into(), None, "en".into()).is_err());

        let snap = create_snapshot(mod_path.clone(), "v1.0 / test:bad".into()).unwrap();
        assert!(!snap.id.contains('/') && !snap.id.contains(':'));
        assert!(delete_snapshot(mod_path.clone(), snap.id).is_ok());

        // Craft a ZIP with a Zip Slip entry and ensure generate_patchnote_from_zip ignores it safely
        let zip_path = root.path().join("slip.zip");
        {
            let f = fs::File::create(&zip_path).unwrap();
            let mut zw = zip::ZipWriter::new(f);
            let opts = zip::write::SimpleFileOptions::default();
            zw.start_file("../escaped.txt", opts).unwrap();
            zw.write_all(b"evil").unwrap();
            zw.finish().unwrap();
        }
        let md = generate_patchnote_from_zip(mod_path, zip_path.to_string_lossy().into(), "en".into()).unwrap();
        assert!(md.contains("No changes detected"));
    }

    #[test]
    fn diff_items_detects_new_attributes_object_and_core_fields() {
        let from = vec![serde_json::json!({"item": {"id": "a", "name": "Sword", "rarity": "common"}})];
        let to = vec![serde_json::json!({"item": {"id": "a", "name": "Sword", "rarity": "rare", "attributes": {"attackpower": 5}}})];
        let md = diff_items(&from, &to, false);
        assert!(md.contains("Attack Power 5"), "{}", md);
        assert!(md.contains("rarity"), "{}", md);
    }
}
