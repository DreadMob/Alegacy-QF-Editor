use crate::loader;
use serde_json::Value;
use std::path::Path;

#[derive(serde::Serialize)]
pub struct ConfigFile {
    pub path: String,
    pub data: Value,
}

#[tauri::command]
pub fn load_achievements(mod_path: String) -> Vec<ConfigFile> {
    let mut results = Vec::new();
    for asset_dir in loader::get_asset_dirs(Path::new(&mod_path)) {
        let path = asset_dir.join("config").join("achievements");
        if !path.is_dir() { continue; }
        for file in loader::find_json_files(&path) {
            if let Ok(data) = loader::read_json(&file) {
                results.push(ConfigFile {
                    path: file.to_string_lossy().to_string(),
                    data,
                });
            }
        }
    }
    results
}

#[tauri::command]
pub fn load_shops(mod_path: String) -> Vec<ConfigFile> {
    let mut results = Vec::new();
    for asset_dir in loader::get_asset_dirs(Path::new(&mod_path)) {
        let path = asset_dir.join("config").join("shops");
        if !path.is_dir() { continue; }
        for file in loader::find_json_files(&path) {
            if let Ok(data) = loader::read_json(&file) {
                results.push(ConfigFile {
                    path: file.to_string_lossy().to_string(),
                    data,
                });
            }
        }
    }
    results
}

#[tauri::command]
pub fn load_private_shops(mod_path: String) -> Vec<ConfigFile> {
    let mut results = Vec::new();
    for asset_dir in loader::get_asset_dirs(Path::new(&mod_path)) {
        let path = asset_dir.join("config").join("privateshop");
        if !path.is_dir() { continue; }
        for file in loader::find_json_files(&path) {
            if let Ok(data) = loader::read_json(&file) {
                results.push(ConfigFile {
                    path: file.to_string_lossy().to_string(),
                    data,
                });
            }
        }
    }
    results
}

#[tauri::command]
pub fn load_world_events(mod_path: String) -> Vec<ConfigFile> {
    let mut results = Vec::new();
    // Search root config/worldevents
    let path = Path::new(&mod_path).join("config").join("worldevents");
    if path.is_dir() {
        for file in loader::find_json_files(&path) {
            if let Ok(data) = loader::read_json(&file) {
                results.push(ConfigFile {
                    path: file.to_string_lossy().to_string(),
                    data,
                });
            }
        }
    }
    // Also search under asset dirs
    for asset_dir in loader::get_asset_dirs(Path::new(&mod_path)) {
        let p = asset_dir.join("config").join("worldevents");
        if !p.is_dir() { continue; }
        for file in loader::find_json_files(&p) {
            if let Ok(data) = loader::read_json(&file) {
                results.push(ConfigFile {
                    path: file.to_string_lossy().to_string(),
                    data,
                });
            }
        }
    }
    results
}

#[tauri::command]
pub fn load_progression(mod_path: String) -> Vec<ConfigFile> {
    let mut results = Vec::new();
    for asset_dir in loader::get_asset_dirs(Path::new(&mod_path)) {
        let path = asset_dir.join("config").join("progression");
        if !path.is_dir() { continue; }
        for file in loader::find_json_files(&path) {
            if let Ok(data) = loader::read_json(&file) {
                results.push(ConfigFile {
                    path: file.to_string_lossy().to_string(),
                    data,
                });
            }
        }
    }
    results
}

#[tauri::command]
pub fn load_ranks(mod_path: String) -> Vec<ConfigFile> {
    let mut results = Vec::new();
    for asset_dir in loader::get_asset_dirs(Path::new(&mod_path)) {
        let path = asset_dir.join("config").join("ranks");
        if !path.is_dir() { continue; }
        for file in loader::find_json_files(&path) {
            if let Ok(data) = loader::read_json(&file) {
                results.push(ConfigFile {
                    path: file.to_string_lossy().to_string(),
                    data,
                });
            }
        }
    }
    results
}

#[tauri::command]
pub fn load_modifiers(mod_path: String) -> Vec<ConfigFile> {
    let mut results = Vec::new();
    for asset_dir in loader::get_asset_dirs(Path::new(&mod_path)) {
        let path = asset_dir.join("config").join("modifiers");
        if !path.is_dir() { continue; }
        for file in loader::find_json_files(&path) {
            if let Ok(data) = loader::read_json(&file) {
                results.push(ConfigFile {
                    path: file.to_string_lossy().to_string(),
                    data,
                });
            }
        }
    }
    results
}

#[tauri::command]
pub fn load_titles(mod_path: String) -> Vec<ConfigFile> {
    let mut results = Vec::new();
    for asset_dir in loader::get_asset_dirs(Path::new(&mod_path)) {
        let path = asset_dir.join("config").join("titles");
        if !path.is_dir() { continue; }
        for file in loader::find_json_files(&path) {
            if let Ok(data) = loader::read_json(&file) {
                results.push(ConfigFile {
                    path: file.to_string_lossy().to_string(),
                    data,
                });
            }
        }
    }
    results
}

#[tauri::command]
pub fn load_challenges(mod_path: String) -> Vec<ConfigFile> {
    let mut results = Vec::new();
    for asset_dir in loader::get_asset_dirs(Path::new(&mod_path)) {
        let path = asset_dir.join("config").join("challenges");
        if !path.is_dir() { continue; }
        for file in loader::find_json_files(&path) {
            if let Ok(data) = loader::read_json(&file) {
                results.push(ConfigFile {
                    path: file.to_string_lossy().to_string(),
                    data,
                });
            }
        }
    }
    results
}

#[tauri::command]
pub fn load_gui_configs(mod_path: String) -> Vec<ConfigFile> {
    let mut results = Vec::new();
    for asset_dir in loader::get_asset_dirs(Path::new(&mod_path)) {
        let path = asset_dir.join("config").join("gui");
        if !path.is_dir() { continue; }
        for file in loader::find_json_files(&path) {
            if let Ok(data) = loader::read_json(&file) {
                results.push(ConfigFile {
                    path: file.to_string_lossy().to_string(),
                    data,
                });
            }
        }
    }
    results
}

#[tauri::command]
pub fn load_mob_display_names(mod_path: String) -> Option<ConfigFile> {
    for asset_dir in loader::get_asset_dirs(Path::new(&mod_path)) {
        let path = asset_dir.join("config").join("mobdisplaynames.json");
        if path.is_file() {
            if let Ok(data) = loader::read_json(&path) {
                return Some(ConfigFile {
                    path: path.to_string_lossy().to_string(),
                    data,
                });
            }
        }
    }
    None
}

#[tauri::command]
pub fn load_custom_icons(mod_path: String) -> Option<ConfigFile> {
    for asset_dir in loader::get_asset_dirs(Path::new(&mod_path)) {
        let path = asset_dir.join("config").join("customicons.json");
        if path.is_file() {
            if let Ok(data) = loader::read_json(&path) {
                return Some(ConfigFile {
                    path: path.to_string_lossy().to_string(),
                    data,
                });
            }
        }
    }
    None
}

#[tauri::command]
pub fn load_infogui(mod_path: String) -> Option<ConfigFile> {
    // Search root config/ first
    let path = Path::new(&mod_path).join("config").join("infogui.json");
    if path.is_file() {
        if let Ok(data) = loader::read_json(&path) {
            return Some(ConfigFile {
                path: path.to_string_lossy().to_string(),
                data,
            });
        }
    }
    // Fallback: search under asset dirs
    for asset_dir in loader::get_asset_dirs(Path::new(&mod_path)) {
        let p = asset_dir.join("config").join("infogui.json");
        if p.is_file() {
            if let Ok(data) = loader::read_json(&p) {
                return Some(ConfigFile {
                    path: p.to_string_lossy().to_string(),
                    data,
                });
            }
        }
    }
    None
}

#[tauri::command]
pub fn load_module_switches(mod_path: String) -> Option<ConfigFile> {
    for asset_dir in loader::get_asset_dirs(Path::new(&mod_path)) {
        let path = asset_dir.join("module-switches.json");
        if path.is_file() {
            if let Ok(data) = loader::read_json(&path) {
                return Some(ConfigFile {
                    path: path.to_string_lossy().to_string(),
                    data,
                });
            }
        }
    }
    None
}

#[derive(serde::Serialize)]
pub struct FrameworkConfigEntry {
    pub path: String,
    pub relative_path: String,
    pub data: Value,
}

#[tauri::command]
pub fn load_framework_configs(framework_path: String) -> Vec<FrameworkConfigEntry> {
    let mut results = Vec::new();
    let base = Path::new(&framework_path).join("assets");
    if !base.is_dir() { return results; }

    for asset_dir in loader::get_asset_dirs(Path::new(&framework_path)) {
        let config_path = asset_dir.join("config");
        if !config_path.is_dir() { continue; }
        for file in loader::find_json_files(&config_path) {
            if let Ok(data) = loader::read_json(&file) {
                let rel = file.strip_prefix(&config_path).unwrap_or(&file);
                let relative_path = rel.to_string_lossy().replace('\\', "/");
                results.push(FrameworkConfigEntry {
                    path: file.to_string_lossy().to_string(),
                    relative_path,
                    data,
                });
            }
        }
    }
    results
}

#[tauri::command]
pub fn load_core_config(framework_path: String) -> Option<ConfigFile> {
    let path = Path::new(&framework_path).join("alegacy-vsquest-config.json");
    if path.is_file() {
        if let Ok(data) = loader::read_json(&path) {
            return Some(ConfigFile {
                path: path.to_string_lossy().to_string(),
                data,
            });
        }
    }
    None
}

#[tauri::command]
pub fn load_runes(mod_path: String) -> Vec<ConfigFile> {
    let mut results = Vec::new();
    for asset_dir in loader::get_asset_dirs(Path::new(&mod_path)) {
        let path = asset_dir.join("config").join("runes.json");
        if path.is_file() {
            if let Ok(data) = loader::read_json(&path) {
                results.push(ConfigFile {
                    path: path.to_string_lossy().to_string(),
                    data,
                });
            }
        }
    }
    results
}

#[tauri::command]
pub fn load_seasonpass(mod_path: String) -> Vec<ConfigFile> {
    let mut results = Vec::new();
    for asset_dir in loader::get_asset_dirs(Path::new(&mod_path)) {
        let path = asset_dir.join("config").join("seasonpass.json");
        if path.is_file() {
            if let Ok(data) = loader::read_json(&path) {
                results.push(ConfigFile {
                    path: path.to_string_lossy().to_string(),
                    data,
                });
            }
        }
    }
    results
}

#[tauri::command]
pub fn load_encounters(mod_path: String) -> Vec<ConfigFile> {
    let mut results = Vec::new();
    for asset_dir in loader::get_asset_dirs(Path::new(&mod_path)) {
        let path = asset_dir.join("config").join("encounters");
        if !path.is_dir() { continue; }
        for file in loader::find_json_files(&path) {
            if let Ok(data) = loader::read_json(&file) {
                if data.get("encounterId").is_some() {
                    results.push(ConfigFile {
                        path: file.to_string_lossy().to_string(),
                        data,
                    });
                }
            }
        }
    }
    results
}

/// Block classes the framework registers for altars (ModClassRegistry.cs).
const ALTAR_BLOCK_CLASSES: &[&str] = &["BlockKnowledgeAltar", "ALBaseAltarTemporal", "ALBaseAltarHealing"];

#[derive(serde::Serialize)]
pub struct AltarsData {
    /// blocktypes/**/*.json whose `class` is an altar block class
    pub blocks: Vec<ConfigFile>,
    /// config/knowledge/*.json (knowledge altar books)
    pub books: Vec<ConfigFile>,
}

#[tauri::command]
pub fn load_altars(mod_path: String) -> AltarsData {
    let mut blocks = Vec::new();
    let mut books = Vec::new();
    for asset_dir in loader::get_asset_dirs(Path::new(&mod_path)) {
        let bt = asset_dir.join("blocktypes");
        if bt.is_dir() {
            for file in loader::find_json_files(&bt) {
                // blocktypes may be JSON5; files that don't parse as JSON are skipped
                if let Ok(data) = loader::read_json(&file) {
                    let class = data.get("class").and_then(|c| c.as_str()).unwrap_or("");
                    if ALTAR_BLOCK_CLASSES.contains(&class) {
                        blocks.push(ConfigFile { path: file.to_string_lossy().to_string(), data });
                    }
                }
            }
        }
        let kb = asset_dir.join("config").join("knowledge");
        if kb.is_dir() {
            for file in loader::find_json_files(&kb) {
                if let Ok(data) = loader::read_json(&file) {
                    books.push(ConfigFile { path: file.to_string_lossy().to_string(), data });
                }
            }
        }
    }
    AltarsData { blocks, books }
}
