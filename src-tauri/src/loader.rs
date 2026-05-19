use serde_json::Value;
use std::fs;
use std::path::{Path, PathBuf};
use walkdir::WalkDir;
use encoding_rs::WINDOWS_1251;

/// Read a JSON file, handling BOM and encoding issues
pub fn read_json(path: &Path) -> Result<Value, String> {
    let bytes = fs::read(path).map_err(|e| e.to_string())?;
    
    // Strip UTF-8 BOM if present
    let raw = if bytes.starts_with(&[0xEF, 0xBB, 0xBF]) {
        &bytes[3..]
    } else {
        &bytes
    };
    
    // Try UTF-8 first
    let content = match std::str::from_utf8(raw) {
        Ok(s) => s.to_string(),
        Err(_) => {
            // Fall back to Windows-1251 (common for Russian text)
            let (decoded, _, _) = WINDOWS_1251.decode(raw);
            decoded.to_string()
        }
    };
    
    serde_json::from_str(&content).map_err(|e| format!("{}: {}", path.display(), e))
}

/// Find all JSON files recursively in a directory
pub fn find_json_files(dir: &Path) -> Vec<PathBuf> {
    WalkDir::new(dir)
        .into_iter()
        .flatten()
        .filter(|e| e.file_type().is_file() && e.path().extension().map_or(false, |ext| ext == "json"))
        .map(|e| e.into_path())
        .collect()
}

/// Get all asset mod directories (e.g. assets/albase, assets/alstory)
pub fn get_asset_dirs(mod_path: &Path) -> Vec<PathBuf> {
    let assets_path = mod_path.join("assets");
    if !assets_path.is_dir() {
        return vec![];
    }
    fs::read_dir(&assets_path)
        .into_iter()
        .flatten()
        .flatten()
        .filter(|e| e.file_type().map_or(false, |t| t.is_dir()))
        .map(|e| e.path())
        .collect()
}

/// Find quests root relative to exe
pub fn find_quests_root() -> Option<PathBuf> {
    let exe_path = std::env::current_exe().ok()?;
    let exe_dir = exe_path.parent()?;
    let cwd = std::env::current_dir().ok();

    let mut candidates = vec![
        exe_dir.join("../quests"),
        exe_dir.join("../../../quests"),
        exe_dir.join("../../../../quests"),
    ];
    if let Some(ref cwd) = cwd {
        candidates.push(cwd.join("../quests"));
        candidates.push(cwd.join("quests"));
    }

    candidates.into_iter()
        .find(|p| p.is_dir())
        .and_then(|p| p.canonicalize().ok())
}

/// Get available quest packs (directories with assets/ subfolder)
pub fn get_quest_packs(quests_root: &Path) -> Vec<String> {
    fs::read_dir(quests_root)
        .into_iter()
        .flatten()
        .flatten()
        .filter(|e| e.file_type().map_or(false, |t| t.is_dir()))
        .filter(|e| e.path().join("assets").is_dir())
        .map(|e| e.file_name().to_string_lossy().to_string())
        .collect()
}
