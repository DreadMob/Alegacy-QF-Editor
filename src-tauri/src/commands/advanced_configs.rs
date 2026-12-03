use crate::loader;
use serde_json::Value;
use std::path::Path;

#[derive(serde::Serialize)]
pub struct ConfigFile {
    pub path: String,
    pub data: Value,
}

#[derive(serde::Serialize)]
pub struct ConfigSet {
    pub files: Vec<ConfigFile>,
    /// Folder a new file of this config goes to: `<first asset dir>/config/<name>`
    /// (None for a single-file kind).
    pub new_file_dir: Option<String>,
    /// Single-file kind only: `<first asset dir>/config/<name>.json` while that file does not exist yet.
    pub single_file: Option<String>,
}

fn load_prefixed_configs(mod_path: &str, prefix: &str) -> Vec<ConfigFile> {
    let mut results = Vec::new();
    for asset_dir in loader::ordered_asset_dirs(Path::new(mod_path)) {
        for file in loader::find_config_prefixed(&asset_dir.join("config"), prefix) {
            if let Ok(data) = loader::read_json(&file) {
                results.push(ConfigFile { path: file.to_string_lossy().to_string(), data });
            }
        }
    }
    results
}

/// Every file of one config kind in a pack: `config/<name>/**/*.json`, `config/<name>.json` and
/// `config/<name>-*.json` (how the framework's GetMany prefixes find them), sorted by path.
/// A `single` kind is read by the game from `config/<name>.json` only (one file per domain), so
/// only those files are listed and a new one can only be that file.
#[tauri::command]
pub fn load_config_set(mod_path: String, name: String, single: Option<bool>) -> Result<ConfigSet, String> {
    if name.is_empty() || matches!(name.as_str(), "." | "..")
        || name.contains(['/', '\\', ':', '*', '?', '"', '<', '>', '|'])
        || name.chars().any(char::is_control)
    {
        return Err("Invalid config set name".into());
    }
    let single = single.unwrap_or(false);
    let mut paths = Vec::new();
    let asset_dirs = loader::ordered_asset_dirs(Path::new(&mod_path));
    for asset_dir in &asset_dirs {
        let config = asset_dir.join("config");
        if single {
            let file = config.join(format!("{}.json", name));
            if file.is_file() { paths.push(file); }
            continue;
        }
        paths.extend(loader::find_config_prefixed(&config, &name));
    }
    paths.sort();
    let files = paths.into_iter()
        .filter_map(|file| loader::read_json(&file).ok().map(|data| ConfigFile { path: file.to_string_lossy().to_string(), data }))
        .collect();
    let first_config = asset_dirs.first().map(|d| d.join("config"));
    let (new_file_dir, single_file) = match first_config {
        Some(config) if single => {
            let file = config.join(format!("{}.json", name));
            (None, (!file.exists()).then(|| file.to_string_lossy().to_string()))
        }
        Some(config) => (Some(config.join(&name).to_string_lossy().to_string()), None),
        None => (None, None),
    };
    Ok(ConfigSet { files, new_file_dir, single_file })
}

#[tauri::command]
pub fn load_achievements(mod_path: String) -> Vec<ConfigFile> {
    load_prefixed_configs(&mod_path, "achievements")
}

#[tauri::command]
pub fn load_shops(mod_path: String) -> Vec<ConfigFile> {
    load_prefixed_configs(&mod_path, "shops")
}

#[tauri::command]
pub fn load_private_shops(mod_path: String) -> Vec<ConfigFile> {
    load_prefixed_configs(&mod_path, "privateshop")
}

#[tauri::command]
pub fn load_progression(mod_path: String) -> Vec<ConfigFile> {
    load_prefixed_configs(&mod_path, "progression")
}

#[tauri::command]
pub fn load_modifiers(mod_path: String) -> Vec<ConfigFile> {
    load_prefixed_configs(&mod_path, "modifiers")
}

#[tauri::command]
pub fn load_titles(mod_path: String) -> Vec<ConfigFile> {
    load_prefixed_configs(&mod_path, "titles")
}

#[tauri::command]
pub fn load_challenges(mod_path: String) -> Vec<ConfigFile> {
    load_prefixed_configs(&mod_path, "challenges")
}

#[tauri::command]
pub fn load_gui_configs(mod_path: String) -> Vec<ConfigFile> {
    load_prefixed_configs(&mod_path, "gui")
}

#[tauri::command]
pub fn load_mob_display_names(mod_path: String) -> Option<ConfigFile> {
    let mut primary_path: Option<String> = None;
    let mut merged = serde_json::Map::new();
    for asset_dir in loader::ordered_asset_dirs(Path::new(&mod_path)) {
        for file in loader::find_config_prefixed(&asset_dir.join("config"), "mobdisplaynames") {
            if let Ok(Value::Object(map)) = loader::read_json(&file) {
                let is_base = file.file_name().and_then(|n| n.to_str()) == Some("mobdisplaynames.json");
                if primary_path.is_none() || is_base {
                    primary_path = Some(file.to_string_lossy().to_string());
                }
                for (k, v) in map {
                    merged.entry(k).or_insert(v);
                }
            }
        }
    }
    primary_path.map(|path| ConfigFile { path, data: Value::Object(merged) })
}

#[tauri::command]
pub fn load_custom_icons(mod_path: String) -> Option<ConfigFile> {
    for asset_dir in loader::ordered_asset_dirs(Path::new(&mod_path)) {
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
    for asset_dir in loader::ordered_asset_dirs(Path::new(&mod_path)) {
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

#[derive(serde::Serialize)]
pub struct FrameworkConfigEntry {
    pub path: String,
    pub relative_path: String,
    pub data: Value,
    /// A default the mod ships next to its dll (`alegacy-vsquest-config.json`, `runes-config.json`):
    /// the server reads `ModConfig/alegacyvsquest/<name>` and takes only missing fields from it.
    pub shipped_default: bool,
}

/// Defaults the framework ships next to its dll (csproj `Content`), merged into ModConfig by `LoadOrCreateModConfig`.
const SHIPPED_DEFAULT_CONFIGS: [&str; 2] = ["alegacy-vsquest-config.json", "runes-config.json"];

#[tauri::command]
pub fn load_framework_configs(framework_path: String) -> Vec<FrameworkConfigEntry> {
    let mut results = Vec::new();
    let root = Path::new(&framework_path);
    for name in SHIPPED_DEFAULT_CONFIGS {
        let file = root.join(name);
        if let Ok(data) = loader::read_json(&file) {
            results.push(FrameworkConfigEntry {
                path: file.to_string_lossy().to_string(),
                relative_path: name.to_string(),
                data,
                shipped_default: true,
            });
        }
    }
    // A built mod has assets/ at its root, the framework repo keeps them under resources/assets/.
    let asset_root = if root.join("assets").is_dir() { root.to_path_buf() } else { root.join("resources") };

    for asset_dir in loader::get_asset_dirs(&asset_root) {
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
                    shipped_default: false,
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
    // RuneSystem.LoadDefinitions: every config/runes/*.json wrapper `{ "runes": [...] }`,
    // plus the legacy single file config/runes.json. Files without a `runes` array are skipped there.
    let mut results = Vec::new();
    for asset_dir in loader::ordered_asset_dirs(Path::new(&mod_path)) {
        for path in loader::find_config_prefixed(&asset_dir.join("config"), "runes") {
            if let Ok(data) = loader::read_json(&path) {
                if data.get("runes").is_some_and(|r| r.is_array()) {
                    results.push(ConfigFile {
                        path: path.to_string_lossy().to_string(),
                        data,
                    });
                }
            }
        }
    }
    results
}

#[tauri::command]
pub fn load_seasonpass(mod_path: String) -> Vec<ConfigFile> {
    let mut results = Vec::new();
    for asset_dir in loader::ordered_asset_dirs(Path::new(&mod_path)) {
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
    for asset_dir in loader::ordered_asset_dirs(Path::new(&mod_path)) {
        for file in loader::find_config_prefixed(&asset_dir.join("config"), "encounters") {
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
    for asset_dir in loader::ordered_asset_dirs(Path::new(&mod_path)) {
        let bt = asset_dir.join("blocktypes");
        if bt.is_dir() {
            for file in loader::find_json_files(&bt) {
                if let Ok(data) = loader::read_json(&file) {
                    let class = data.get("class").and_then(|c| c.as_str()).unwrap_or("");
                    if ALTAR_BLOCK_CLASSES.contains(&class) {
                        blocks.push(ConfigFile { path: file.to_string_lossy().to_string(), data });
                    }
                }
            }
        }
        for file in loader::find_config_prefixed(&asset_dir.join("config"), "knowledge") {
            if let Ok(data) = loader::read_json(&file) {
                books.push(ConfigFile { path: file.to_string_lossy().to_string(), data });
            }
        }
    }
    AltarsData { blocks, books }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn config_set_finds_folder_single_and_suffixed_files() {
        let root = std::env::temp_dir().join(format!("aqe-configset-{}", std::process::id()));
        let config = root.join("assets").join("demo").join("config");
        std::fs::create_dir_all(config.join("chatnotify").join("sub")).unwrap();
        std::fs::create_dir_all(config.join("chatnotifyother")).unwrap();
        for (rel, text) in [
            ("chatnotify.json", "{}"), ("chatnotify-extra.json", "{}"), ("chatnotify/sub/a.json", "{}"),
            ("chatnotifyother/b.json", "{}"), ("chatnotify-notes.txt", ""),
        ] { std::fs::write(config.join(rel), text).unwrap(); }

        let set = load_config_set(root.to_string_lossy().to_string(), "chatnotify".into(), None).unwrap();
        let mut names: Vec<_> = set.files.iter().map(|f| f.path.rsplit(['/', '\\']).next().unwrap().to_string()).collect();
        names.sort();
        assert_eq!(names, ["a.json", "chatnotify-extra.json", "chatnotify.json"]);
        assert!(set.new_file_dir.unwrap().ends_with("chatnotify"));
        assert!(load_config_set(root.to_string_lossy().to_string(), "../escape".into(), None).is_err());
        std::fs::remove_dir_all(&root).ok();
    }
}
