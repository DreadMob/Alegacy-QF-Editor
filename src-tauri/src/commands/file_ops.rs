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

fn backup_dir_name(parent: &Path) -> String {
    let raw = parent.to_string_lossy();
    // FNV-1a 64-bit hash so long absolute paths never hit the 255-byte filename limit.
    let mut hash: u64 = 0xcbf29ce484222325;
    for b in raw.as_bytes() {
        hash ^= u64::from(*b);
        hash = hash.wrapping_mul(0x100000001b3);
    }
    let tail: String = parent
        .components()
        .rev()
        .take(2)
        .collect::<Vec<_>>()
        .into_iter()
        .rev()
        .map(|c| c.as_os_str().to_string_lossy().to_string())
        .collect::<Vec<_>>()
        .join("_")
        .chars()
        .map(|c| if c.is_ascii_alphanumeric() || c == '-' || c == '_' { c } else { '_' })
        .take(48)
        .collect();
    let tail = tail.trim_matches('_');
    if tail.is_empty() { format!("{:016x}", hash) } else { format!("{}-{:016x}", tail, hash) }
}

/// Copies the file into the app's data folder (not next to the pack, where it got packed and committed),
/// keeping the newest `KEEP` copies per file.
fn backup(app: &tauri::AppHandle, path: &Path) -> Result<(), String> {
    use tauri::Manager;
    let root = app.path().app_data_dir().map_err(|e| e.to_string())?.join("backups");
    backup_editor_file(&root, path)
}

pub fn backup_editor_file(root: &Path, path: &Path) -> Result<(), String> {
    const KEEP: usize = 10;
    let abs = fs::canonicalize(path).unwrap_or_else(|_| path.to_path_buf());
    let dir = root.join(backup_dir_name(abs.parent().unwrap_or(Path::new(""))));
    fs::create_dir_all(&dir).map_err(|e| e.to_string())?;
    let name = path.file_name().unwrap_or_default().to_string_lossy().to_string();
    let timestamp = chrono::Local::now().format("%Y%m%d-%H%M%S-%9f").to_string();
    fs::copy(path, dir.join(format!("{}.{}", name, timestamp))).map_err(|e| e.to_string())?;

    let prefix = format!("{}.", name);
    let mut old: Vec<PathBuf> = fs::read_dir(&dir)
        .map(|rd| rd.flatten().map(|e| e.path()).filter(|p| p.file_name().is_some_and(|n| n.to_string_lossy().starts_with(&prefix))).collect())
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

/// The text to write for `data`: untouched parts keep the original file's text (json_layout),
/// changed parts get the file's indentation; a new file gets two spaces and a final newline.
pub fn render(data: &Value, existing: Option<&str>) -> Result<String, String> {
    let Some(text) = existing else {
        return Ok(to_pretty(data, b"  ")? + "\n");
    };
    let (indent, final_newline) = layout_of(text);
    if let Some(node) = crate::json_layout::parse(text) {
        let (start, end) = node_bounds(&node);
        let body = crate::json_layout::write(data, text, &node, &String::from_utf8_lossy(&indent));
        return Ok(format!("{}{}{}", &text[..start], body, &text[end..]));
    }
    let mut content = to_pretty(data, &indent)?;
    if final_newline { content.push('\n'); }
    Ok(content)
}

fn node_bounds(node: &crate::json_layout::Node) -> (usize, usize) { node.bounds() }

pub fn write_atomic(path: &Path, content: &[u8]) -> std::io::Result<()> {
    use std::io::Write;
    let resolved;
    let path = if fs::symlink_metadata(path).is_ok_and(|metadata| metadata.is_symlink()) {
        resolved = fs::canonicalize(path)?;
        resolved.as_path()
    } else {
        path
    };
    let parent = path.parent().filter(|p| !p.as_os_str().is_empty()).unwrap_or(Path::new("."));
    let mut temporary = tempfile::NamedTempFile::new_in(parent)?;
    if let Ok(metadata) = fs::metadata(path) {
        temporary.as_file().set_permissions(metadata.permissions())?;
    }
    temporary.write_all(content)?;
    temporary.persist(path)?;
    Ok(())
}

pub fn existing_text(path: &Path) -> Option<(String, bool)> {
    let bytes = fs::read(path).ok()?;
    let bom = bytes.starts_with(&[0xEF, 0xBB, 0xBF]);
    let raw = if bom { &bytes[3..] } else { &bytes[..] };
    let text = match std::str::from_utf8(raw) {
        Ok(s) => s.to_string(),
        Err(_) => WINDOWS_1251.decode(raw).0.to_string(),
    };
    Some((text, bom))
}

// Values sent to the webview become JavaScript Numbers. Recover an original integer
// when the returned field still has the same Number value.
fn restore_editor_integers(data: &mut Value, original: &Value) {
    const MAX_SAFE_INTEGER: u64 = (1 << 53) - 1;
    match (data, original) {
        (Value::Number(edited), Value::Number(old)) => {
            let magnitude = old.as_u64().or_else(|| old.as_i64().map(i64::unsigned_abs));
            if magnitude.is_some_and(|n| n > MAX_SAFE_INTEGER) && edited.as_f64() == old.as_f64() {
                *edited = old.clone();
            }
        }
        (Value::Object(edited), Value::Object(old)) => {
            for (key, value) in edited {
                if let Some(previous) = old.get(key) {
                    restore_editor_integers(value, previous);
                }
            }
        }
        (Value::Array(edited), Value::Array(old)) => {
            for (value, previous) in edited.iter_mut().zip(old) {
                restore_editor_integers(value, previous);
            }
        }
        _ => {}
    }
}

fn editor_save_data(
    mut data: Value, existing: Option<&str>, index: Option<usize>,
) -> Result<Value, String> {
    let original = existing.map(crate::loader::parse_json_text);
    if let Some(index) = index {
        let mut whole = original.ok_or("Missing quest array")?.map_err(|error| error.to_string())?;
        let slot = whole.as_array_mut().ok_or("Expected a quest array")?
            .get_mut(index).ok_or_else(|| format!("No quest at index {index}"))?;
        restore_editor_integers(&mut data, slot);
        *slot = data;
        return Ok(whole);
    }
    if let Some(Ok(original)) = original {
        restore_editor_integers(&mut data, &original);
    }
    Ok(data)
}

#[tauri::command]
pub fn save_json_file(app: tauri::AppHandle, file_path: String, data: Value, create_backup: bool) -> Result<(), String> {
    write_editor_file(&file_path, data, |path| {
        if create_backup && path.exists() {
            backup(&app, path)?;
        }
        Ok(())
    })
}

pub fn write_editor_file(
    file_path: &str,
    data: Value,
    before_write: impl FnOnce(&Path) -> Result<(), String>,
) -> Result<(), String> {
    let (path, index) = split_array_path(file_path);
    let existing = existing_text(&path);
    let had_bom = existing.as_ref().is_some_and(|(_, bom)| *bom);
    let text = existing.as_ref().map(|(text, _)| text.as_str());
    let data = editor_save_data(data, text, index).map_err(|error| format!("{}: {error}", path.display()))?;

    let content = render(&data, text)?;
    before_write(&path)?;
    if let Some(dir) = path.parent() {
        if !dir.as_os_str().is_empty() {
            fs::create_dir_all(dir).map_err(|e| e.to_string())?;
        }
    }
    let output = if had_bom { format!("\u{FEFF}{}", content) } else { content };
    write_atomic(&path, output.as_bytes()).map_err(|e| e.to_string())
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
pub fn create_json_file(file_path: String, data: Value) -> Result<(), String> {
    use std::io::Write;
    let path = Path::new(&file_path);
    if let Some(parent) = path.parent() {
        if !parent.as_os_str().is_empty() {
            fs::create_dir_all(parent).map_err(|e| format!("Failed to create directories: {}", e))?;
        }
    }
    let content = format!("{}\n", serde_json::to_string_pretty(&data).map_err(|e| e.to_string())?);
    let mut file = fs::File::create_new(path).map_err(|e| {
        if e.kind() == std::io::ErrorKind::AlreadyExists {
            format!("File already exists: {}", file_path)
        } else {
            format!("Failed to write file: {}", e)
        }
    })?;
    if let Err(err) = file.write_all(content.as_bytes()) {
        drop(file);
        let _ = fs::remove_file(path);
        return Err(format!("Failed to write file: {}", err));
    }
    Ok(())
}

#[tauri::command]
pub fn delete_json_file(app: tauri::AppHandle, file_path: String) -> Result<(), String> {
    remove_editor_file(&file_path, |path| backup(&app, path))
}

pub fn remove_editor_file(
    file_path: &str,
    before_delete: impl FnOnce(&Path) -> Result<(), String>,
) -> Result<(), String> {
    let (path, index) = split_array_path(file_path);
    if !path.exists() { return Err(format!("File not found: {}", file_path)); }
    before_delete(&path)?;
    if let Some(i) = index {
        // One element of an array file: drop it, delete the file only when nothing is left.
        let mut whole = crate::loader::read_json(&path)?;
        let arr = whole.as_array_mut().ok_or_else(|| format!("{} is not a JSON array", path.display()))?;
        if i >= arr.len() { return Err(format!("{} has no element {}", path.display(), i)); }
        arr.remove(i);
        if !arr.is_empty() {
            let (text, bom) = existing_text(&path).unwrap_or_default();
            let content = render(&whole, Some(&text))?;
            let output = if bom { format!("\u{FEFF}{}", content) } else { content };
            return write_atomic(&path, output.as_bytes()).map_err(|e| e.to_string());
        }
    }
    fs::remove_file(&path).map_err(|e| format!("Failed to delete: {}", e))
}

#[tauri::command]
pub fn check_file_exists(file_path: String) -> bool {
    Path::new(&file_path).exists()
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::loader;

    #[test]
    fn backups_keep_the_ten_latest_unchanged_copies_of_each_file() {
        let directory = tempfile::tempdir().unwrap();
        let path = directory.path().join("quest.json");
        let backups = directory.path().join("backups");
        for revision in 0..12 {
            fs::write(&path, format!("{{ \"value\": {revision} }}\r\n")).unwrap();
            backup_editor_file(&backups, &path).unwrap();
        }
        let bucket = fs::read_dir(backups).unwrap().next().unwrap().unwrap().path();
        let mut copies: Vec<_> = fs::read_dir(bucket).unwrap()
            .map(|entry| entry.unwrap().path()).collect();
        copies.sort();
        assert_eq!(copies.len(), 10);
        for (revision, copy) in (2..12).zip(copies) {
            assert_eq!(fs::read_to_string(copy).unwrap(), format!("{{ \"value\": {revision} }}\r\n"));
        }
    }

    #[test]
    fn writing_with_backup_failure_keeps_the_file_and_success_preserves_bom_and_layout() {
        let directory = tempfile::tempdir().unwrap();
        let path = directory.path().join("quest.json");
        let original = "\u{FEFF}{ cooldown: 0, // keep this comment\r\n  number: 9007199254740993,\r\n}\r\n";
        fs::write(&path, original).unwrap();
        let edited = serde_json::json!({ "cooldown": 2, "number": 9007199254740992_u64 });
        let path_str = path.to_str().unwrap();

        assert_eq!(
            write_editor_file(path_str, edited.clone(), |_| Err("backup failed".into())),
            Err("backup failed".into()),
        );
        assert_eq!(fs::read_to_string(&path).unwrap(), original);

        let backup_path = directory.path().join("before.json");
        write_editor_file(path_str, edited, |file| {
            fs::copy(file, &backup_path).map_err(|error| error.to_string())?;
            Ok(())
        }).unwrap();
        assert_eq!(fs::read_to_string(backup_path).unwrap(), original);
        assert_eq!(fs::read_to_string(path).unwrap(), original.replace("cooldown: 0", "cooldown: 2"));
    }

    #[test]
    fn editor_save_preserves_unsafe_integers_in_unedited_fields() {
        let original = "{ cooldown: 0, ids: [9007199254740993, -9007199254740993, 18446744073709551615], changed: 9007199254740993 }\r\n";
        // JSON.stringify of the values after a JavaScript round trip, with two intentional edits.
        let from_editor = serde_json::from_str(
            r#"{"cooldown":1,"ids":[9007199254740992,-9007199254740992,18446744073709552000],"changed":9007199254740996}"#,
        ).unwrap();
        let data = editor_save_data(from_editor, Some(original), None).unwrap();
        let output = render(&data, Some(original)).unwrap();
        assert_eq!(output, original.replace("cooldown: 0", "cooldown: 1")
            .replace("changed: 9007199254740993", "changed: 9007199254740996"));
    }

    #[test]
    fn editor_save_preserves_integer_precision_in_legacy_quest_arrays() {
        let original = r#"[{id: 'demo:one', seed: 9007199254740993}, {id: 'demo:two', seed: 9007199254740995, cooldown: 0}]"#;
        let from_editor = serde_json::from_str(
            r#"{"id":"demo:two","seed":9007199254740996,"cooldown":1}"#,
        ).unwrap();
        let data = editor_save_data(from_editor, Some(original), Some(1)).unwrap();
        assert_eq!(render(&data, Some(original)).unwrap(), original.replace("cooldown: 0", "cooldown: 1"));
    }

    /// Every JSON file of the framework's quest packs (when the checkout sits next to this repo)
    /// must come back from parse + save layout with the same content and key order; most byte for byte.
    #[test]
    fn real_pack_files_survive_a_save() {
        let quests = Path::new(env!("CARGO_MANIFEST_DIR")).join("../../Alegacy-Quest-Framework/quests");
        if !quests.is_dir() { eprintln!("skipped: {} not found", quests.display()); return; }
        let (mut total, mut identical) = (0, 0);
        for file in loader::find_json_files(&quests) {
            if file.to_string_lossy().contains("/archive/") { continue; }
            let bytes = fs::read(&file).unwrap();
            let text = String::from_utf8_lossy(&bytes).trim_start_matches('\u{FEFF}').to_string();
            let Ok(value) = loader::parse_json_text(&text) else { continue };
            let out = render(&value, Some(&text)).unwrap();
            let back = loader::parse_json_text(&out).unwrap();
            assert_eq!(serde_json::to_string(&back).unwrap(), serde_json::to_string(&value).unwrap(), "{}", file.display());
            total += 1;
            if out == text { identical += 1; }

        }
        eprintln!("{} files, {} byte-identical after a save", total, identical);
        assert!(total > 0);
        assert_eq!(identical, total, "an unchanged file must be written back byte for byte");
    }

    #[test]
    fn array_paths_point_into_existing_files_only() {
        let dir = std::env::temp_dir().join(format!("aqe-arr-{}", std::process::id()));
        fs::create_dir_all(&dir).unwrap();
        let file = dir.join("quests.json");
        fs::write(&file, "[{\"id\":\"a:1\"},{\"id\":\"a:2\"}]").unwrap();
        let p = file.to_string_lossy().to_string();
        assert_eq!(split_array_path(&format!("{}#1", p)), (file.clone(), Some(1)));
        assert_eq!(split_array_path(&p), (file.clone(), None));
        assert_eq!(split_array_path(&format!("{}#x", p)).1, None);
        let _ = fs::remove_dir_all(dir);
    }
}
