use encoding_rs::WINDOWS_1251;
use serde_json::Value;
use std::fs;
use std::path::Path;

#[tauri::command]
pub fn save_json_file(file_path: String, data: Value, create_backup: bool) -> Result<(), String> {
    let path = Path::new(&file_path);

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
    let output = if had_bom { format!("\u{FEFF}{}", content) } else { content };
    fs::write(path, output.as_bytes()).map_err(|e| e.to_string())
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
pub fn delete_json_file(file_path: String) -> Result<(), String> {
    let path = Path::new(&file_path);
    if !path.exists() { return Err(format!("File not found: {}", file_path)); }
    fs::remove_file(path).map_err(|e| format!("Failed to delete: {}", e))
}

#[tauri::command]
pub fn create_directory(dir_path: String) -> Result<(), String> {
    fs::create_dir_all(&dir_path).map_err(|e| format!("Failed to create directory: {}", e))
}

#[tauri::command]
pub fn check_file_exists(file_path: String) -> bool {
    Path::new(&file_path).exists()
}
