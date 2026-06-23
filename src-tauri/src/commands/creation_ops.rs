use crate::loader;
use serde::Serialize;
use serde_json::Value;
use std::fs;
use std::path::{Path, PathBuf};

fn choose_asset_dir(mod_path: &Path) -> Result<PathBuf, String> {
    let mut dirs = loader::get_asset_dirs(mod_path);
    if dirs.is_empty() {
        return Err("No assets/<domain> directory found in mod".to_string());
    }
    dirs.sort();
    if let Some(vsquest) = dirs
        .iter()
        .find(|d| d.file_name().and_then(|n| n.to_str()) == Some("vsquest"))
    {
        return Ok(vsquest.clone());
    }
    Ok(dirs[0].clone())
}

fn write_json_new(path: &Path, data: &Value) -> Result<(), String> {
    if let Some(parent) = path.parent() {
        fs::create_dir_all(parent).map_err(|e| format!("Failed to create directories: {}", e))?;
    }
    if path.exists() {
        return Err(format!("File already exists: {}", path.display()));
    }
    let content = serde_json::to_string_pretty(data).map_err(|e| e.to_string())?;
    fs::write(path, content.as_bytes()).map_err(|e| format!("Failed to write file: {}", e))
}

#[derive(Serialize)]
pub struct CreatedNpcResult {
    pub npc_path: String,
    pub dialogue_path: Option<String>,
}

#[tauri::command]
pub fn create_quest_file(mod_path: String, category: String, id: String, data: Value) -> Result<String, String> {
    let asset = choose_asset_dir(Path::new(&mod_path))?;
    let path = asset.join("config").join("quests").join(category).join(format!("{}.json", id));
    write_json_new(&path, &data)?;
    Ok(path.to_string_lossy().to_string())
}

#[tauri::command]
pub fn create_boss_file(mod_path: String, code: String, data: Value) -> Result<String, String> {
    let asset = choose_asset_dir(Path::new(&mod_path))?;
    let path = asset.join("entities").join("boss").join(format!("{}.json", code));
    write_json_new(&path, &data)?;
    Ok(path.to_string_lossy().to_string())
}

#[tauri::command]
pub fn create_npc_files(
    mod_path: String,
    code: String,
    npc_data: Value,
    dialogue_data: Option<Value>,
) -> Result<CreatedNpcResult, String> {
    let asset = choose_asset_dir(Path::new(&mod_path))?;
    let npc_path = asset.join("entities").join("npc").join(format!("{}.json", code));
    write_json_new(&npc_path, &npc_data)?;

    let mut dialogue_path_out = None;
    if let Some(dialogue) = dialogue_data {
        let dialogue_path = asset.join("config").join("dialogue").join(format!("{}.json", code));
        if !dialogue_path.exists() {
            write_json_new(&dialogue_path, &dialogue)?;
            dialogue_path_out = Some(dialogue_path.to_string_lossy().to_string());
        }
    }

    Ok(CreatedNpcResult {
        npc_path: npc_path.to_string_lossy().to_string(),
        dialogue_path: dialogue_path_out,
    })
}

#[tauri::command]
pub fn create_boss_hunt_file(mod_path: String, file_name: String, data: Value) -> Result<String, String> {
    let asset = choose_asset_dir(Path::new(&mod_path))?;
    let safe_name = if file_name.ends_with(".json") {
        file_name
    } else {
        format!("{}.json", file_name)
    };
    let path = asset.join("config").join("bosshunt").join(safe_name);
    write_json_new(&path, &data)?;
    Ok(path.to_string_lossy().to_string())
}

#[tauri::command]
pub fn create_runes_file(mod_path: String, data: Value) -> Result<String, String> {
    let asset = choose_asset_dir(Path::new(&mod_path))?;
    let path = asset.join("config").join("runes.json");
    write_json_new(&path, &data)?;
    Ok(path.to_string_lossy().to_string())
}

#[tauri::command]
pub fn create_seasonpass_file(mod_path: String, data: Value) -> Result<String, String> {
    let asset = choose_asset_dir(Path::new(&mod_path))?;
    let path = asset.join("config").join("seasonpass.json");
    write_json_new(&path, &data)?;
    Ok(path.to_string_lossy().to_string())
}

#[tauri::command]
pub fn create_questland_file(mod_path: String, suggested_index: usize, data: Value) -> Result<String, String> {
    let asset = choose_asset_dir(Path::new(&mod_path))?;
    let file_name = if suggested_index > 0 {
        format!("questland-{}.json", suggested_index)
    } else {
        "questland.json".to_string()
    };
    let path = asset.join("config").join(file_name);
    write_json_new(&path, &data)?;
    Ok(path.to_string_lossy().to_string())
}

#[tauri::command]
pub fn get_default_item_config_path(mod_path: String) -> Result<String, String> {
    let asset = choose_asset_dir(Path::new(&mod_path))?;
    let path = asset.join("config").join("itemconfig").join("items.json");
    Ok(path.to_string_lossy().to_string())
}

#[tauri::command]
pub fn save_patchnote_file(mod_path: String, date_iso: String, content: String) -> Result<String, String> {
    let path = Path::new(&mod_path)
        .join(".snapshots")
        .join(format!("patchnote-{}.md", date_iso));
    if let Some(parent) = path.parent() {
        fs::create_dir_all(parent).map_err(|e| format!("Failed to create .snapshots: {}", e))?;
    }
    fs::write(&path, content.as_bytes()).map_err(|e| format!("Failed to write patchnote: {}", e))?;
    Ok(path.to_string_lossy().to_string())
}

/// Create a localization file.
/// mode = "standard": creates lang/{locale}.json (flat file)
/// mode = "dispersed": creates lang/{locale}/{category}.json (folder-based, like albase)
/// If locales is empty, defaults to ["en", "ru"].
#[tauri::command]
pub fn create_lang_file(
    mod_path: String,
    mode: String,
    file_name: String,
    locales: Vec<String>,
) -> Result<Vec<String>, String> {
    let asset = choose_asset_dir(Path::new(&mod_path))?;
    let lang_path = asset.join("lang");
    let target_locales = if locales.is_empty() {
        vec!["en".to_string(), "ru".to_string()]
    } else {
        locales
    };

    let safe_name = if file_name.ends_with(".json") {
        file_name
    } else {
        format!("{}.json", file_name)
    };

    // Validate file name
    let forbidden = ['\\', '/', ':', '*', '?', '"', '<', '>', '|'];
    if safe_name
        .trim_end_matches(".json")
        .chars()
        .any(|c| forbidden.contains(&c))
        || safe_name.trim_end_matches(".json").is_empty()
    {
        return Err("Invalid file name".to_string());
    }

    let mut created = Vec::new();
    for locale in &target_locales {
        let path = if mode == "dispersed" {
            lang_path.join(locale).join(&safe_name)
        } else {
            lang_path.join(format!("{}.json", locale))
        };
        write_json_new(&path, &serde_json::json!({}))?;
        created.push(path.to_string_lossy().to_string());
    }
    Ok(created)
}

#[tauri::command]
pub fn import_json_into_mod(mod_path: String, source_file_path: String) -> Result<String, String> {
    let source_path = Path::new(&source_file_path);
    let source_content = fs::read_to_string(source_path).map_err(|e| format!("Failed to read source JSON: {}", e))?;
    let data: Value = serde_json::from_str(&source_content).map_err(|e| format!("Invalid JSON: {}", e))?;
    let file_name = source_path
        .file_name()
        .and_then(|n| n.to_str())
        .unwrap_or("imported.json");

    let asset = choose_asset_dir(Path::new(&mod_path))?;
    let target_dir = if data.get("id").is_some()
        && (data.get("killObjectives").is_some()
            || data.get("actionObjectives").is_some()
            || data.get("gatherObjectives").is_some()
            || data.get("stages").is_some())
    {
        asset.join("config").join("quests").join("imported")
    } else if data.get("code").is_some() && data.pointer("/server/behaviors").is_some() {
        let has_boss_ability = data
            .pointer("/server/behaviors")
            .and_then(|v| v.as_array())
            .map(|arr| {
                arr.iter().any(|b| {
                    b.get("code")
                        .and_then(|c| c.as_str())
                        .map(|c| c == "health" || c.starts_with("boss"))
                        .unwrap_or(false)
                })
            })
            .unwrap_or(false);
        if has_boss_ability {
            asset.join("entities").join("boss")
        } else {
            asset.join("entities").join("npc")
        }
    } else if data.get("bossKey").is_some() && data.get("questId").is_some() {
        asset.join("config").join("bosshunt")
    } else {
        asset
    };

    fs::create_dir_all(&target_dir).map_err(|e| format!("Failed to create target directory: {}", e))?;
    let target_path = target_dir.join(file_name);
    write_json_new(&target_path, &data)?;
    Ok(target_path.to_string_lossy().to_string())
}
