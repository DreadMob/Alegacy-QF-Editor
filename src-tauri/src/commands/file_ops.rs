use encoding_rs::WINDOWS_1251;
use serde_json::Value;
use std::fs;
use std::path::{Path, PathBuf};

/// `file.json#3` = element 3 of a file that holds a JSON array (quest files may hold several quests).
/// Only a `#<digits>` suffix on a path that does not itself exist counts.
pub fn split_array_path(file_path: &str) -> (PathBuf, Option<usize>) {
    if let Some((base, idx)) = file_path.rsplit_once('#') {
        if let Ok(i) = idx.parse::<usize>() {
            if !Path::new(file_path).exists() && Path::new(base).exists() {
                return (PathBuf::from(base), Some(i));
            }
        }
    }
    (PathBuf::from(file_path), None)
}

/// Indentation and final newline of an existing file, so a save keeps its layout.
fn layout_of(text: &str) -> (Vec<u8>, bool) {
    let indent = text
        .lines()
        .skip(1)
        .find(|l| l.starts_with(' ') || l.starts_with('\t'))
        .map(|l| l.chars().take_while(|c| *c == ' ' || *c == '\t').collect::<String>())
        .unwrap_or_else(|| "  ".to_string());
    (indent.into_bytes(), text.ends_with('\n'))
}

pub fn to_pretty(data: &Value, indent: &[u8]) -> Result<String, String> {
    use serde::Serialize;
    let mut buf = Vec::new();
    let mut ser = serde_json::Serializer::with_formatter(&mut buf, serde_json::ser::PrettyFormatter::with_indent(indent));
    data.serialize(&mut ser).map_err(|e| e.to_string())?;
    String::from_utf8(buf).map_err(|e| e.to_string())
}

/// Copies the file into the app's data folder (not next to the pack, where it got packed and committed),
/// keeping the newest `KEEP` copies per file.
fn backup(app: &tauri::AppHandle, path: &Path) -> Result<(), String> {
    use tauri::Manager;
    const KEEP: usize = 10;
    let root = app.path().app_data_dir().map_err(|e| e.to_string())?.join("backups");
    let abs = fs::canonicalize(path).unwrap_or_else(|_| path.to_path_buf());
    let folder: String = abs
        .parent()
        .map(|p| p.to_string_lossy().to_string())
        .unwrap_or_default()
        .chars()
        .map(|c| if c.is_alphanumeric() || c == '-' || c == '_' || c == '.' { c } else { '_' })
        .collect();
    let dir = root.join(folder.trim_matches('_'));
    fs::create_dir_all(&dir).map_err(|e| e.to_string())?;
    let name = path.file_name().unwrap_or_default().to_string_lossy().to_string();
    let timestamp = chrono::Local::now().format("%Y%m%d-%H%M%S").to_string();
    fs::copy(path, dir.join(format!("{}.{}", name, timestamp))).map_err(|e| e.to_string())?;

    let mut old: Vec<PathBuf> = fs::read_dir(&dir)
        .map(|rd| rd.flatten().map(|e| e.path()).filter(|p| p.file_name().map_or(false, |n| n.to_string_lossy().starts_with(&format!("{}.", name)))).collect())
        .unwrap_or_default();
    old.sort();
    while old.len() > KEEP { let _ = fs::remove_file(old.remove(0)); }
    Ok(())
}

#[tauri::command]
pub fn backup_folder(app: tauri::AppHandle) -> Result<String, String> {
    use tauri::Manager;
    Ok(app.path().app_data_dir().map_err(|e| e.to_string())?.join("backups").to_string_lossy().to_string())
}

#[tauri::command]
pub fn save_json_file(app: tauri::AppHandle, file_path: String, data: Value, create_backup: bool) -> Result<(), String> {
    let (path, index) = split_array_path(&file_path);
    let existing = fs::read(&path).ok();
    let had_bom = existing.as_ref().map_or(false, |b| b.starts_with(&[0xEF, 0xBB, 0xBF]));
    let (indent, final_newline) = existing
        .as_ref()
        .map(|b| layout_of(&String::from_utf8_lossy(b)))
        .unwrap_or_else(|| (b"  ".to_vec(), true));

    let data = match index {
        None => data,
        Some(i) => {
            let mut whole = crate::loader::read_json(&path)?;
            let arr = whole.as_array_mut().ok_or_else(|| format!("{} is not a JSON array", path.display()))?;
            let slot = arr.get_mut(i).ok_or_else(|| format!("{} has no element {}", path.display(), i))?;
            *slot = data;
            whole
        }
    };

    if create_backup && path.exists() {
        backup(&app, &path)?;
    }

    let mut content = to_pretty(&data, &indent)?;
    if final_newline { content.push('\n'); }
    let output = if had_bom { format!("\u{FEFF}{}", content) } else { content };
    fs::write(&path, output.as_bytes()).map_err(|e| e.to_string())
}

#[tauri::command]
pub fn read_text_file(file_path: String) -> Result<String, String> {
    let bytes = fs::read(&file_path).map_err(|e| e.to_string())?;

    // Strip UTF-8 BOM if present
    let raw = if bytes.starts_with(&[0xEF, 0xBB, 0xBF]) {
        &bytes[3..]
    } else {
        &bytes
    };

    // Try UTF-8 first; if the file was saved in a legacy 8-bit Russian encoding,
    // fall back to Windows-1251 like loader::read_json does.
    match std::str::from_utf8(raw) {
        Ok(s) => Ok(s.to_string()),
        Err(_) => {
            let (decoded, _, _) = WINDOWS_1251.decode(raw);
            Ok(decoded.to_string())
        }
    }
}

#[tauri::command]
pub fn write_text_file(file_path: String, content: String) -> Result<(), String> {
    fs::write(&file_path, &content).map_err(|e| e.to_string())
}

#[tauri::command]
pub fn create_json_file(file_path: String, data: Value) -> Result<(), String> {
    let path = Path::new(&file_path);
    if let Some(parent) = path.parent() {
        fs::create_dir_all(parent).map_err(|e| format!("Failed to create directories: {}", e))?;
    }
    if path.exists() {
        return Err(format!("File already exists: {}", file_path));
    }
    let content = serde_json::to_string_pretty(&data).map_err(|e| e.to_string())?;
    fs::write(path, content.as_bytes()).map_err(|e| format!("Failed to write file: {}", e))
}

#[tauri::command]
pub fn delete_json_file(app: tauri::AppHandle, file_path: String) -> Result<(), String> {
    let (path, index) = split_array_path(&file_path);
    if !path.exists() { return Err(format!("File not found: {}", file_path)); }
    backup(&app, &path)?;
    if let Some(i) = index {
        // One element of an array file: drop it, delete the file only when nothing is left.
        let mut whole = crate::loader::read_json(&path)?;
        let arr = whole.as_array_mut().ok_or_else(|| format!("{} is not a JSON array", path.display()))?;
        if i >= arr.len() { return Err(format!("{} has no element {}", path.display(), i)); }
        arr.remove(i);
        if !arr.is_empty() {
            let text = fs::read_to_string(&path).unwrap_or_default();
            let (indent, final_newline) = layout_of(&text);
            let mut content = to_pretty(&whole, &indent)?;
            if final_newline { content.push('\n'); }
            return fs::write(&path, content.as_bytes()).map_err(|e| e.to_string());
        }
    }
    fs::remove_file(&path).map_err(|e| format!("Failed to delete: {}", e))
}

#[tauri::command]
pub fn create_directory(dir_path: String) -> Result<(), String> {
    fs::create_dir_all(&dir_path).map_err(|e| format!("Failed to create directory: {}", e))
}

#[tauri::command]
pub fn check_file_exists(file_path: String) -> bool {
    Path::new(&file_path).exists()
}
