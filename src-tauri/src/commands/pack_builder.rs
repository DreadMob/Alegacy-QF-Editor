use crate::loader;
use serde_json::Value;
use std::fs;
use std::io::Write;
use std::path::Path;
use walkdir::WalkDir;

#[tauri::command]
pub fn create_quest_pack(quests_root: String, pack_name: String, domain: String) -> Result<String, String> {
    let root = Path::new(&quests_root);
    let pack_dir = root.join(&pack_name);

    if pack_dir.exists() { return Err(format!("Quest pack '{}' already exists", pack_name)); }

    let forbidden = ['\\', '/', ':', '*', '?', '"', '<', '>', '|'];
    if pack_name.chars().any(|c| forbidden.contains(&c)) || pack_name.is_empty() || pack_name.len() > 64 {
        return Err("Invalid pack name: must be 1-64 chars without \\ / : * ? \" < > |".to_string());
    }
    if domain.is_empty() || domain.len() > 32 || !domain.chars().all(|c| c.is_ascii_lowercase() || c.is_ascii_digit()) {
        return Err("Invalid domain: must be 1-32 lowercase letters/digits".to_string());
    }

    let asset_dir = pack_dir.join("assets").join(&domain);
    let dirs = ["config/quests", "config/itemconfig", "config/encounters", "config/dialogue", "entities/boss", "entities/npc", "lang/en", "lang/ru"];
    for dir in &dirs {
        fs::create_dir_all(asset_dir.join(dir)).map_err(|e| format!("Failed to create {}: {}", dir, e))?;
    }
    Ok(pack_dir.to_string_lossy().to_string())
}

#[tauri::command]
pub fn add_localization_key(mod_path: String, key: String, default_value: String) -> Result<usize, String> {
    let mut count = 0;
    for asset_dir in loader::get_asset_dirs(Path::new(&mod_path)) {
        let lang_path = asset_dir.join("lang");
        if !lang_path.is_dir() { continue; }
        if let Ok(locale_dirs) = fs::read_dir(&lang_path) {
            for locale_entry in locale_dirs.flatten() {
                if !locale_entry.file_type().map_or(false, |t| t.is_dir()) { continue; }
                let locale_path = locale_entry.path();
                let target_file = find_best_lang_file(&locale_path, &key);

                let mut data: serde_json::Map<String, Value> = if target_file.exists() {
                    loader::read_json(&target_file).ok().and_then(|v| v.as_object().cloned()).unwrap_or_default()
                } else {
                    serde_json::Map::new()
                };

                if !data.contains_key(&key) {
                    data.insert(key.clone(), Value::String(default_value.clone()));
                    let content = serde_json::to_string_pretty(&Value::Object(data)).map_err(|e| e.to_string())?;
                    if let Some(parent) = target_file.parent() { fs::create_dir_all(parent).map_err(|e| e.to_string())?; }
                    fs::write(&target_file, content.as_bytes()).map_err(|e| format!("Failed to write {}: {}", target_file.display(), e))?;
                    count += 1;
                }
            }
        }
    }
    Ok(count)
}

fn find_best_lang_file(locale_dir: &Path, key: &str) -> std::path::PathBuf {
    if key.starts_with("dialogue-") {
        let parts: Vec<&str> = key.splitn(3, '-').collect();
        if parts.len() >= 2 {
            let npc_file = locale_dir.join("npc").join(format!("{}.json", parts[1]));
            if npc_file.exists() { return npc_file; }
        }
        let npc_dir = locale_dir.join("npc");
        if npc_dir.is_dir() { if let Some(first) = loader::find_json_files(&npc_dir).into_iter().next() { return first; } }
    }
    if key.contains("bosshunt") {
        let bh_dir = locale_dir.join("bosshunt");
        if bh_dir.is_dir() { if let Some(first) = loader::find_json_files(&bh_dir).into_iter().next() { return first; } }
    }
    let quests_dir = locale_dir.join("quests");
    if quests_dir.is_dir() {
        for file in loader::find_json_files(&quests_dir) {
            if let Ok(data) = loader::read_json(&file) {
                if let Some(obj) = data.as_object() {
                    let key_prefix = key.split('-').next().unwrap_or("");
                    if obj.keys().any(|k| k.starts_with(key_prefix)) { return file; }
                }
            }
        }
    }
    locale_dir.join("generated.json")
}

#[tauri::command]
pub fn export_quest_pack(mod_path: String, output_path: String) -> Result<String, String> {
    let mod_dir = Path::new(&mod_path);
    if !mod_dir.is_dir() { return Err("Mod path is not a directory".to_string()); }

    let out_path = Path::new(&output_path);
    let file = fs::File::create(out_path).map_err(|e| format!("Cannot create ZIP file: {}", e))?;
    let mut zip = zip::ZipWriter::new(file);
    let options = zip::write::SimpleFileOptions::default().compression_method(zip::CompressionMethod::Deflated);

    for entry in WalkDir::new(mod_dir).into_iter().flatten() {
        let path = entry.path();
        if let Some(name) = path.file_name().and_then(|n| n.to_str()) {
            if name.contains(".backup-") { continue; }
        }
        if path.to_string_lossy().contains(".snapshots") { continue; }

        let relative = path.strip_prefix(mod_dir).unwrap_or(path);
        let relative_str = relative.to_string_lossy().replace('\\', "/");

        if path.is_dir() {
            if !relative_str.is_empty() { zip.add_directory(&format!("{}/", relative_str), options).map_err(|e| format!("ZIP error: {}", e))?; }
        } else {
            zip.start_file(&relative_str, options).map_err(|e| format!("ZIP error: {}", e))?;
            let content = fs::read(path).map_err(|e| format!("Read error: {}", e))?;
            zip.write_all(&content).map_err(|e| format!("Write error: {}", e))?;
        }
    }
    zip.finish().map_err(|e| format!("ZIP finalize error: {}", e))?;
    Ok(output_path)
}
