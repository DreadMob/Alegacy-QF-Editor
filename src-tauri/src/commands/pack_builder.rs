use crate::loader;
use serde_json::Value;
use std::fs;
use std::path::Path;
use walkdir::WalkDir;

#[tauri::command]
pub fn create_quest_pack(quests_root: String, pack_name: String, domain: String) -> Result<String, String> {
    let root = Path::new(&quests_root);
    let pack_dir = root.join(&pack_name);

    if pack_dir.exists() { return Err(format!("Quest pack '{}' already exists", pack_name)); }

    let forbidden = ['\\', '/', ':', '*', '?', '"', '<', '>', '|'];
    if pack_name.chars().any(|c| forbidden.contains(&c) || c.is_control())
        || pack_name.trim().is_empty()
        || pack_name.ends_with(['.', ' '])
        || pack_name.chars().count() > 64
        || matches!(pack_name.as_str(), "." | "..")
    {
        return Err("Invalid pack name: must be 1-64 portable chars without \\ / : * ? \" < > |".to_string());
    }
    if domain.is_empty() || domain.len() > 32 || !domain.chars().all(|c| c.is_ascii_lowercase() || c.is_ascii_digit()) {
        return Err("Invalid domain: must be 1-32 lowercase letters/digits".to_string());
    }

    let asset_dir = pack_dir.join("assets").join(&domain);
    let dirs = ["config/quests", "config/itemconfig", "config/encounters", "config/dialogue", "entities/boss", "entities/npc", "lang"];
    for dir in &dirs {
        fs::create_dir_all(asset_dir.join(dir)).map_err(|e| format!("Failed to create {}: {}", dir, e))?;
    }
    let modinfo = serde_json::json!({
        "type": "content",
        "modid": domain,
        "name": pack_name,
        "version": "1.0.0",
        "side": "universal",
        "authors": ["Alegacy"],
        "dependencies": { "alegacyvsquest": "*" }
    });
    let modinfo_text = format!("{}\n", serde_json::to_string_pretty(&modinfo).map_err(|e| e.to_string())?);
    fs::write(pack_dir.join("modinfo.json"), modinfo_text.as_bytes())
        .map_err(|e| format!("Failed to write modinfo.json: {}", e))?;
    Ok(pack_dir.to_string_lossy().to_string())
}

#[tauri::command]
pub fn add_localization_key(mod_path: String, key: String, default_value: String) -> Result<usize, String> {
    let root = Path::new(&mod_path);
    let dirs = loader::get_asset_dirs(root);
    let (domain, local_key) = key.split_once(':').map_or((None, key.as_str()), |(d, k)| (Some(d), k));
    if local_key.trim().is_empty() {
        return Err("Localization key is empty".into());
    }
    let target_dirs = if let Some(domain) = domain {
        let matched: Vec<_> = dirs.into_iter().filter(|dir| dir.file_name().and_then(|name| name.to_str()) == Some(domain)).collect();
        if matched.is_empty() {
            return Err(format!("No assets/{} directory in this pack", domain));
        }
        matched
    } else {
        vec![loader::preferred_asset_dir(root)?]
    };
    let mut count = 0;
    for asset_dir in target_dirs {
        let lang_path = asset_dir.join("lang");
        fs::create_dir_all(&lang_path).map_err(|e| e.to_string())?;
        let mut locales = std::collections::BTreeMap::new();
        for entry in fs::read_dir(&lang_path).map_err(|e| e.to_string())? {
            let path = entry.map_err(|e| e.to_string())?.path();
            if path.is_dir() {
                locales.entry(path.file_name().unwrap_or_default().to_owned()).or_insert_with(Vec::new).extend(loader::find_json_files(&path));
            } else if path.extension().is_some_and(|ext| ext == "json") {
                locales.entry(path.file_stem().unwrap_or_default().to_owned()).or_insert_with(Vec::new).push(path);
            }
        }
        if locales.is_empty() {
            locales.insert("en".into(), Vec::new());
        }
        for (locale, files) in locales {
            let mut found = false;
            for file in files {
                let data = loader::read_json(&file)?;
                if data.get(local_key).is_some() || data.get(&key).is_some() {
                    found = true;
                    break;
                }
            }
            if found { continue; }
            let flat = lang_path.join(format!("{}.json", locale.to_string_lossy()));
            let folder = lang_path.join(&locale);
            let target = if flat.is_file() || !folder.is_dir() { flat } else { find_best_lang_file(&folder, local_key) };
            let mut data = if target.exists() {
                loader::read_json(&target)?
            } else {
                serde_json::json!({})
            };
            let entries = data.as_object_mut().ok_or_else(|| format!("{} must contain a localization object", target.display()))?;
            entries.insert(local_key.to_owned(), Value::String(default_value.clone()));
            let original = super::file_ops::existing_text(&target);
            let mut content = super::file_ops::render(&data, original.as_ref().map(|(text, _)| text.as_str()))?;
            if original.is_some_and(|(_, bom)| bom) { content.insert(0, '\u{FEFF}'); }
            if let Some(parent) = target.parent() { fs::create_dir_all(parent).map_err(|e| e.to_string())?; }
            super::file_ops::write_atomic(&target, content.as_bytes()).map_err(|e| format!("Failed to write {}: {}", target.display(), e))?;
            count += 1;
        }
    }
    Ok(count)
}

fn find_best_lang_file(locale_dir: &Path, key: &str) -> std::path::PathBuf {
    if key.starts_with("dialogue-") {
        let parts: Vec<&str> = key.splitn(3, '-').collect();
        if parts.len() >= 2 && !parts[1].is_empty() {
            let npc_file = locale_dir.join("npc").join(format!("{}.json", parts[1]));
            if npc_file.exists() { return npc_file; }
        }
        let npc_dir = locale_dir.join("npc");
        if npc_dir.is_dir() { if let Some(first) = loader::find_json_files(&npc_dir).into_iter().next() { return first; } }
    }
    let quests_dir = locale_dir.join("quests");
    let key_prefix = key.split('-').next().unwrap_or("");
    if quests_dir.is_dir() && !key_prefix.is_empty() {
        let boundary = format!("{}-", key_prefix);
        for file in loader::find_json_files(&quests_dir) {
            if let Ok(data) = loader::read_json(&file) {
                if let Some(obj) = data.as_object() {
                    if obj.keys().any(|k| k == key_prefix || k.starts_with(&boundary)) { return file; }
                }
            }
        }
    }
    locale_dir.join("generated.json")
}

#[tauri::command]
pub fn export_quest_pack(mod_path: String, output_path: String) -> Result<String, String> {
    let mod_dir = fs::canonicalize(mod_path).map_err(|e| e.to_string())?;
    if !mod_dir.is_dir() { return Err("Mod path is not a directory".to_string()); }
    if !mod_dir.join("assets").is_dir() { return Err("Mod directory has no assets/ folder".into()); }
    let manifest = loader::read_json(&mod_dir.join("modinfo.json"))?;
    if !manifest.as_object().is_some_and(|fields| fields.iter().any(|(key, value)| {
        key.eq_ignore_ascii_case("modid") && value.as_str().is_some_and(|id| !id.trim().is_empty())
    })) {
        return Err("modinfo.json must define a modid".into());
    }

    let mut output = std::path::PathBuf::from(output_path);
    if output.extension().is_none() {
        output.set_extension("zip");
    }
    if !output.extension().is_some_and(|ext| ext.eq_ignore_ascii_case("zip")) {
        return Err("Quest pack export requires a .zip filename".into());
    }
    let parent = output.parent().filter(|p| !p.as_os_str().is_empty()).unwrap_or(Path::new("."));
    fs::create_dir_all(parent).map_err(|e| e.to_string())?;
    let parent = fs::canonicalize(parent).map_err(|e| e.to_string())?;
    let output = parent.join(output.file_name().ok_or("Missing ZIP filename")?);
    let mut temporary = tempfile::Builder::new().prefix(".aqe-export-").tempfile_in(parent).map_err(|e| e.to_string())?;
    let entries = WalkDir::new(&mod_dir).min_depth(1).into_iter().filter_entry(|entry| {
        let name = entry.file_name().to_string_lossy();
        let previous_export = entry.depth() == 1 && entry.path().extension().is_some_and(|ext| ext.eq_ignore_ascii_case("zip"));
        entry.path() != output && !entry.file_type().is_symlink()
            && !matches!(
                name.as_ref(),
                ".git" | ".snapshots" | ".gitignore" | ".DS_Store" | "Thumbs.db" | "desktop.ini" | ".vscode" | ".idea"
            )
            && !name.starts_with(".aqe-export-") && !name.contains(".backup-") && !name.ends_with(".bak")
            && !previous_export
    });

    let mut zip = zip::ZipWriter::new(temporary.as_file_mut());
    let options = zip::write::SimpleFileOptions::default().compression_method(zip::CompressionMethod::Deflated);
    for entry in entries {
        let entry = entry.map_err(|e| e.to_string())?;
        let path = entry.path();
        let relative = path.strip_prefix(&mod_dir).map_err(|e| e.to_string())?;
        let relative = relative.to_string_lossy().replace('\\', "/");

        if entry.file_type().is_dir() {
            zip.add_directory(format!("{}/", relative), options).map_err(|e| e.to_string())?;
        } else if entry.file_type().is_file() {
            zip.start_file(relative, options).map_err(|e| e.to_string())?;
            let mut content = fs::File::open(path).map_err(|e| format!("Cannot read {}: {}", path.display(), e))?;
            std::io::copy(&mut content, &mut zip).map_err(|e| e.to_string())?;
        }
    }
    zip.finish().map_err(|e| format!("ZIP finalize error: {}", e))?;
    temporary.persist(&output).map_err(|e| format!("Cannot replace ZIP file: {}", e))?;
    Ok(output.to_string_lossy().into_owned())
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn keys_are_added_to_flat_language_files_without_copying_into_other_domains() {
        let root = tempfile::tempdir().unwrap();
        let lang = root.path().join("assets/demo/lang");
        fs::create_dir_all(lang.join("en")).unwrap();
        fs::create_dir_all(root.path().join("assets/other/lang/en")).unwrap();
        fs::write(lang.join("en.json"), "{\"existing\":\"keep\"}").unwrap();
        fs::write(lang.join("en/legacy.json"), "{\"demo:old\":\"keep old\"}").unwrap();
        let path = root.path().to_string_lossy().into_owned();
        assert_eq!(add_localization_key(path.clone(), "demo:new-title".into(), "New title".into()).unwrap(), 1);
        assert_eq!(loader::read_json(&lang.join("en.json")).unwrap()["new-title"], "New title");
        assert_eq!(add_localization_key(path.clone(), "demo:old".into(), "new".into()).unwrap(), 0);
        assert!(!root.path().join("assets/other/lang/en/generated.json").exists());
        fs::write(lang.join("en.json"), "{broken").unwrap();
        assert!(add_localization_key(path, "demo:another".into(), "new".into()).is_err());
        assert_eq!(fs::read_to_string(lang.join("en.json")).unwrap(), "{broken");
    }

    #[test]
    fn export_inside_pack_does_not_include_itself_or_repository_data() {
        let root = tempfile::tempdir().unwrap();
        let path = root.path().to_string_lossy().into_owned();
        let pack = create_quest_pack(path, "TestPack".into(), "demo".into()).unwrap();
        let dir = Path::new(&pack);
        fs::create_dir_all(dir.join(".git")).unwrap();
        fs::write(dir.join(".git/private"), "repository metadata").unwrap();
        fs::write(dir.join("older-export.zip"), "old archive").unwrap();
        let output = dir.join("demo.zip").to_string_lossy().into_owned();
        fs::write(&output, "previous export").unwrap();
        export_quest_pack(pack, output.clone()).unwrap();
        let zip = zip::ZipArchive::new(fs::File::open(output).unwrap()).unwrap();
        let names = zip.file_names().collect::<Vec<_>>();
        assert!(names.contains(&"modinfo.json"));
        assert!(names.contains(&"assets/demo/"));
        assert!(!names.iter().any(|name| name.starts_with(".git") || name.ends_with(".zip") || name.starts_with(".aqe-export-")));
    }
}
