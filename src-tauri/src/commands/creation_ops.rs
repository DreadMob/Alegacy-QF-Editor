use crate::loader;
use serde::Serialize;
use serde_json::Value;
use std::fs;
use std::io::Write;
use std::path::Path;

fn write_json_new(path: &Path, data: &Value) -> Result<(), String> {
    if let Some(parent) = path.parent() {
        fs::create_dir_all(parent).map_err(|e| format!("Failed to create directories: {}", e))?;
    }
    let content = format!("{}\n", serde_json::to_string_pretty(data).map_err(|e| e.to_string())?);
    let mut file = fs::File::create_new(path).map_err(|e| format!("Failed to create {}: {}", path.display(), e))?;
    if let Err(err) = file.write_all(content.as_bytes()) {
        drop(file);
        let _ = fs::remove_file(path);
        return Err(format!("Failed to write {}: {}", path.display(), err));
    }
    Ok(())
}

fn validate_entity_code(code: &str, kind: &str) -> Result<(), String> {
    if code.is_empty() || code.len() > 64 || !code.bytes().all(|c| c.is_ascii_lowercase() || c.is_ascii_digit() || c == b'-') {
        return Err(format!("Invalid {} code: use 1–64 lowercase letters, digits or dashes", kind));
    }
    Ok(())
}

#[derive(Serialize)]
pub struct CreatedNpcResult {
    pub npc_path: String,
    pub dialogue_path: Option<String>,
}

#[tauri::command]
pub fn create_quest_file(mod_path: String, category: String, id: String, data: Value) -> Result<String, String> {
    if category.is_empty() || matches!(category.as_str(), "." | "..")
        || category.ends_with(['.', ' ']) || category.contains(['/', '\\', ':', '*', '?', '"', '<', '>', '|'])
        || category.chars().any(char::is_control) {
        return Err("Quest category must be a portable folder name".into());
    }
    let stem = id.rsplit_once(':').map_or(id.as_str(), |(_, stem)| stem);
    if stem.is_empty() || !stem.bytes().all(|c| c.is_ascii_lowercase() || c.is_ascii_digit() || c == b'-') {
        return Err("Invalid quest filename: use lowercase letters, digits or dashes".into());
    }
    let quest_id = data.get("id").and_then(Value::as_str).ok_or("Quest has no id")?;
    if super::loaders::pub_load_quests(&mod_path).iter().any(|entry| entry.data["id"].as_str() == Some(quest_id)) {
        return Err(format!("Quest '{}' already exists", quest_id));
    }
    let root = Path::new(&mod_path);
    let domain = quest_id.split_once(':').map(|(domain, _)| domain);
    let asset = loader::get_asset_dirs(root).into_iter().find(|dir| {
        domain.is_some() && dir.file_name().and_then(|name| name.to_str()) == domain
    }).map(Ok).unwrap_or_else(|| loader::preferred_asset_dir(root))?;
    let path = asset.join("config").join("quests").join(category).join(format!("{}.json", stem));
    write_json_new(&path, &data)?;
    Ok(path.to_string_lossy().to_string())
}

/// Create `config/encounters/<stem>.json` in the encounter id's asset domain when that domain
/// exists in the pack, otherwise in the pack's primary (modid) domain. Bare ids never become domains.
#[tauri::command]
pub fn create_encounter_file(mod_path: String, id: String, data: Value) -> Result<String, String> {
    let root = Path::new(&mod_path);
    let id_domain = id.split_once(':').map(|(domain, _)| domain);
    let asset = loader::get_asset_dirs(root).into_iter().find(|dir| {
        id_domain.is_some() && dir.file_name().and_then(|name| name.to_str()) == id_domain
    }).map(Ok).unwrap_or_else(|| loader::preferred_asset_dir(root))?;

    let stem = id.rsplit_once(':').map_or(id.as_str(), |(_, stem)| stem);
    let file_stem: String = stem.chars()
        .map(|c| if c.is_ascii_alphanumeric() || c == '-' || c == '_' { c.to_ascii_lowercase() } else { '-' })
        .collect();
    let file_stem = file_stem.trim_matches('-');
    if file_stem.is_empty() { return Err("Invalid encounter filename".into()); }
    let path = asset.join("config").join("encounters").join(format!("{}.json", file_stem));
    write_json_new(&path, &data)?;
    Ok(path.to_string_lossy().to_string())
}

#[tauri::command]
pub fn create_boss_file(mod_path: String, code: String, data: Value) -> Result<String, String> {
    validate_entity_code(&code, "boss")?;
    let asset = loader::preferred_asset_dir(Path::new(&mod_path))?;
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
    validate_entity_code(&code, "NPC")?;
    let asset = loader::preferred_asset_dir(Path::new(&mod_path))?;
    let npc_path = asset.join("entities").join("npc").join(format!("{}.json", code));
    write_json_new(&npc_path, &npc_data)?;

    let mut dialogue_path_out = None;
    if let Some(dialogue) = dialogue_data {
        let dialogue_path = asset.join("config").join("dialogue").join(format!("{}.json", code));
        if !dialogue_path.is_file() {
            if let Err(err) = write_json_new(&dialogue_path, &dialogue) {
                if !dialogue_path.is_file() {
                    fs::remove_file(&npc_path).map_err(|cleanup| format!("{}; could not remove {}: {}", err, npc_path.display(), cleanup))?;
                    return Err(err);
                }
            }
        }
        dialogue_path_out = Some(dialogue_path.to_string_lossy().to_string());
    }

    Ok(CreatedNpcResult {
        npc_path: npc_path.to_string_lossy().to_string(),
        dialogue_path: dialogue_path_out,
    })
}

#[tauri::command]
pub fn create_runes_file(mod_path: String, data: Value, name: Option<String>) -> Result<String, String> {
    // New rune files go to config/runes/<name>.json in the pack's own modid domain.
    let asset = loader::preferred_asset_dir(Path::new(&mod_path))?;
    let raw = name.unwrap_or_default();
    let stem: String = raw
        .trim()
        .trim_end_matches(".json")
        .chars()
        .map(|c| if c.is_alphanumeric() || c == '-' || c == '_' { c.to_ascii_lowercase() } else { '-' })
        .collect();
    let stem = stem.trim_matches('-');
    let stem = if stem.is_empty() { "runes" } else { stem };
    let path = asset.join("config").join("runes").join(format!("{}.json", stem));
    write_json_new(&path, &data)?;
    Ok(path.to_string_lossy().to_string())
}

#[tauri::command]
pub fn create_seasonpass_file(mod_path: String, data: Value) -> Result<String, String> {
    // The framework reads only "<modid>:config/seasonpass.json": prefer the asset folder named like the mod id.
    let asset = loader::preferred_asset_dir(Path::new(&mod_path))?;
    let path = asset.join("config").join("seasonpass.json");
    write_json_new(&path, &data)?;
    Ok(path.to_string_lossy().to_string())
}

#[tauri::command]
pub fn create_questland_file(mod_path: String, suggested_index: usize, data: Value) -> Result<String, String> {
    // The framework loads every config/questland* file: take questland.json, else the first free
    // questland-N.json from the suggested index on.
    let asset = loader::preferred_asset_dir(Path::new(&mod_path))?;
    let config = asset.join("config");
    let mut path = config.join("questland.json");
    let mut n = suggested_index.max(2);
    while path.exists() {
        path = config.join(format!("questland-{}.json", n));
        n += 1;
    }
    write_json_new(&path, &data)?;
    Ok(path.to_string_lossy().to_string())
}

#[tauri::command]
pub fn get_default_item_config_path(mod_path: String) -> Result<String, String> {
    let asset = loader::preferred_asset_dir(Path::new(&mod_path))?;
    let path = asset.join("config").join("itemconfig").join("items.json");
    Ok(path.to_string_lossy().to_string())
}

#[tauri::command]
pub fn save_patchnote_file(mod_path: String, date_iso: String, content: String) -> Result<String, String> {
    if date_iso.is_empty() || date_iso.len() > 64 || matches!(date_iso.as_str(), "." | "..")
        || !date_iso.bytes().all(|b| b.is_ascii_alphanumeric() || matches!(b, b'-' | b'_' | b'.'))
        || date_iso.contains("..")
    {
        return Err("Invalid patchnote date/name".into());
    }
    let path = Path::new(&mod_path)
        .join(".snapshots")
        .join(format!("patchnote-{}.md", date_iso));
    if let Some(parent) = path.parent() {
        fs::create_dir_all(parent).map_err(|e| format!("Failed to create .snapshots: {}", e))?;
    }
    super::file_ops::write_atomic(&path, content.as_bytes()).map_err(|e| format!("Failed to write patchnote: {}", e))?;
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
    let asset = loader::preferred_asset_dir(Path::new(&mod_path))?;
    let lang_path = asset.join("lang");
    let target_locales = if locales.is_empty() {
        vec!["en".to_string(), "ru".to_string()]
    } else {
        locales
    };
    for locale in &target_locales {
        if locale.is_empty() || locale.len() > 32
            || !locale.bytes().all(|b| b.is_ascii_alphanumeric() || matches!(b, b'-' | b'_'))
        {
            return Err(format!("Invalid locale '{}'", locale));
        }
    }

    let safe_name = if mode == "dispersed" {
        let stem = file_name.trim_end_matches(".json");
        let forbidden = ['\\', '/', ':', '*', '?', '"', '<', '>', '|'];
        if stem.is_empty() || matches!(stem, "." | "..") || stem.ends_with(['.', ' '])
            || stem.chars().any(|c| forbidden.contains(&c) || c.is_control())
        {
            return Err("Invalid file name".to_string());
        }
        format!("{}.json", stem)
    } else {
        String::new()
    };

    let mut created = Vec::new();
    for locale in &target_locales {
        let path = if mode == "dispersed" {
            lang_path.join(locale).join(&safe_name)
        } else {
            lang_path.join(format!("{}.json", locale))
        };
        if path.is_file() { continue; }
        write_json_new(&path, &serde_json::json!({}))?;
        created.push(path.to_string_lossy().to_string());
    }
    if created.is_empty() { return Err("The selected localization files already exist".into()); }
    Ok(created)
}

#[tauri::command]
pub fn import_json_into_mod(mod_path: String, source_file_path: String) -> Result<String, String> {
    let source_path = Path::new(&source_file_path);
    let data: Value = loader::read_json(source_path).map_err(|e| format!("Failed to read source JSON: {}", e))?;
    let file_name = source_path
        .file_name()
        .and_then(|n| n.to_str())
        .unwrap_or("imported.json");

    let asset = loader::preferred_asset_dir(Path::new(&mod_path))?;
    let is_quest = data.get("id").is_some()
        && [
            "killObjectives", "actionObjectives", "gatherObjectives", "talkObjectives",
            "craftObjectives", "stages", "itemRewards", "actionRewards", "cooldown",
            "perPlayer", "predecessor",
        ]
        .iter()
        .any(|k| data.get(*k).is_some());
    let target_dir = if is_quest {
        asset.join("config").join("quests").join("imported")
    } else if data.get("components").is_some_and(Value::is_array) {
        asset.join("config").join("dialogue")
    } else if data.get("actionItems").is_some_and(Value::is_array) {
        asset.join("config").join("itemconfig")
    } else if data.get("runes").is_some_and(Value::is_array) {
        asset.join("config").join("runes")
    } else if data.get("encounterId").is_some() {
        asset.join("config").join("encounters")
    } else if data.get("achievements").is_some_and(Value::is_array) {
        asset.join("config").join("achievements")
    } else if data.get("items").is_some_and(Value::is_array)
        && (data.get("shopId").is_some() || data.get("currency").is_some() || data.get("npcCode").is_some())
    {
        asset.join("config").join("shops")
    } else if data.get("code").is_some() && data.pointer("/server/behaviors").is_some() {
        let boss_folder = source_path.ancestors().skip(1).any(|p| {
            p.file_name().and_then(|n| n.to_str()).is_some_and(|name| {
                matches!(name, "boss" | "hollowtrials" | "ossuary" | "duat" | "moon")
            })
        });
        let has_boss_ability = ["/server/behaviors", "/client/behaviors"].into_iter()
            .filter_map(|path| data.pointer(path).and_then(Value::as_array))
            .flatten()
            .any(|b| b.get("code").and_then(Value::as_str).is_some_and(|code| code.starts_with("boss")));
        if boss_folder || has_boss_ability {
            asset.join("entities").join("boss")
        } else {
            asset.join("entities").join("npc")
        }
    } else {
        return Err(format!("Unrecognized JSON format in '{}': expected a quest, dialogue, entity, itemconfig, rune, encounter, shop or achievement file", file_name));
    };

    fs::create_dir_all(&target_dir).map_err(|e| format!("Failed to create target directory: {}", e))?;
    let target_path = target_dir.join(file_name);
    write_json_new(&target_path, &data)?;
    Ok(target_path.to_string_lossy().to_string())
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::commands::{create_quest_pack, load_dialogues, load_npcs, load_quests};
    use serde_json::json;

    #[test]
    fn a_namespaced_quest_has_a_portable_path_and_legacy_arrays_still_load() {
        let root = tempfile::tempdir().unwrap();
        let pack = create_quest_pack(root.path().to_string_lossy().into(), "TestPack".into(), "demo".into()).unwrap();
        let legacy = Path::new(&pack).join("assets/demo/config/quests.json");
        fs::write(&legacy, r#"[{"id":"demo:old"},{"id":"demo:other"}]"#).unwrap();
        let quest = json!({"id": "demo:builder"});
        let path = create_quest_file(pack.clone(), "main".into(), "demo:builder".into(), quest.clone()).unwrap();
        assert!(path.ends_with("main/builder.json") || path.ends_with("main\\builder.json"));
        let entries = load_quests(pack.clone());
        assert_eq!(entries.len(), 3);
        assert!(entries.iter().any(|entry| entry.path.ends_with("quests.json#1")));
        assert!(create_quest_file(pack.clone(), "other".into(), "demo:builder".into(), quest).is_err());
        assert!(create_quest_file(pack, "../other".into(), "other".into(), json!({"id":"demo:third"})).is_err());
    }

    #[test]
    fn importing_a_healthy_npc_and_dialogue_puts_them_in_editor_folders() {
        let root = tempfile::tempdir().unwrap();
        let pack = create_quest_pack(root.path().to_string_lossy().into(), "TestPack".into(), "demo".into()).unwrap();
        let npc = root.path().join("guide.json");
        fs::write(&npc, r#"{"code":"guide","server":{"behaviors":[{"code":"health"},{"code":"questgiver"}]}}"#).unwrap();
        let dialogue = root.path().join("intro.json");
        fs::write(&dialogue, r#"{"components":[]}"#).unwrap();
        import_json_into_mod(pack.clone(), npc.to_string_lossy().into()).unwrap();
        import_json_into_mod(pack.clone(), dialogue.to_string_lossy().into()).unwrap();
        assert_eq!(load_npcs(pack.clone())[0].code, "guide");
        assert_eq!(load_dialogues(pack)[0].asset_code, "demo:config/dialogue/intro");
    }

    #[test]
    fn new_and_existing_packs_reload_created_npcs_in_the_mod_domain() {
        let root = std::env::temp_dir().join(format!("aqe-npc-{}", std::process::id()));
        fs::create_dir_all(&root).unwrap();
        let pack = create_quest_pack(root.to_string_lossy().into(), "BreederPack".into(), "demo".into()).unwrap();
        let pack_path = Path::new(&pack);
        assert_eq!(loader::read_json(&pack_path.join("modinfo.json")).unwrap()["modid"], "demo");
        create_npc_files(pack.clone(), "first-npc".into(), json!({"code": "first-npc"}), None).unwrap();
        fs::create_dir_all(pack_path.join("assets/vsquest")).unwrap();
        let boss_path = create_boss_file(pack.clone(), "guard".into(), json!({"code": "guard"})).unwrap();
        assert_eq!(Path::new(&boss_path), pack_path.join("assets/demo/entities/boss/guard.json"));
        let with_dialogue = create_npc_files(
            pack.clone(), "breeder".into(), json!({"code": "breeder"}),
            Some(json!({"components": [{"code": "intro"}]})),
        ).unwrap();

        let npcs = load_npcs(pack.clone());
        assert_eq!(npcs.len(), 2);
        assert!(npcs.iter().all(|npc| npc.domain == "demo"));
        assert!(npcs.iter().any(|npc| npc.path == with_dialogue.npc_path));
        let dialogues = load_dialogues(pack.clone());
        assert_eq!(dialogues[0].asset_code, "demo:config/dialogue/breeder");
        assert_eq!(Some(&dialogues[0].path), with_dialogue.dialogue_path.as_ref());

        let blocked_dialogue = pack_path.join("assets/demo/config/dialogue/blocked.json");
        fs::create_dir(&blocked_dialogue).unwrap();
        assert!(create_npc_files(
            pack.clone(), "blocked".into(), json!({"code": "blocked"}), Some(json!({"components": []})),
        ).is_err());
        assert!(!pack_path.join("assets/demo/entities/npc/blocked.json").exists());
        fs::remove_dir_all(root).unwrap();
    }

    #[test]
    fn encounter_creation_uses_existing_or_preferred_asset_domains() {
        let root = tempfile::tempdir().unwrap();
        let pack = create_quest_pack(root.path().to_string_lossy().into(), "TestPack".into(), "demo".into()).unwrap();
        let pack_path = Path::new(&pack);

        let bare = create_encounter_file(pack.clone(), "my-event".into(), json!({"encounterId": "my-event"})).unwrap();
        assert_eq!(Path::new(&bare), pack_path.join("assets/demo/config/encounters/my-event.json"));
        assert!(!pack_path.join("assets/my-event").exists());

        let own = create_encounter_file(pack.clone(), "demo:encounter:bossfight".into(), json!({"encounterId": "demo:encounter:bossfight"})).unwrap();
        assert_eq!(Path::new(&own), pack_path.join("assets/demo/config/encounters/bossfight.json"));

        let foreign = create_encounter_file(pack.clone(), "other:encounter:alien".into(), json!({"encounterId": "other:encounter:alien"})).unwrap();
        assert_eq!(Path::new(&foreign), pack_path.join("assets/demo/config/encounters/alien.json"));
        assert!(!pack_path.join("assets/other").exists());
    }

    #[test]
    fn multidomain_creation_validation_and_bom_import() {
        let root = tempfile::tempdir().unwrap();
        let pack = create_quest_pack(root.path().to_string_lossy().into(), "ZenithPack".into(), "alzenith".into()).unwrap();
        let pack_path = Path::new(&pack);
        // Add an alphabetically earlier domain like real alzenith has (assets/albase + assets/alzenith)
        fs::create_dir_all(pack_path.join("assets/albase/config")).unwrap();

        let rune_path = create_runes_file(pack.clone(), json!({"runes": []}), Some("lunar".into())).unwrap();
        assert!(rune_path.contains("alzenith/config/runes/lunar.json") || rune_path.contains("alzenith\\config\\runes\\lunar.json"));
        let ql_path = create_questland_file(pack.clone(), 2, json!({})).unwrap();
        assert!(ql_path.contains("alzenith/config/questland.json") || ql_path.contains("alzenith\\config\\questland.json"));
        let ic_path = get_default_item_config_path(pack.clone()).unwrap();
        assert!(ic_path.contains("alzenith/config/itemconfig/items.json") || ic_path.contains("alzenith\\config\\itemconfig\\items.json"));

        assert!(create_boss_file(pack.clone(), "../escape".into(), json!({"code": "x"})).is_err());
        assert!(save_patchnote_file(pack.clone(), "../escape".into(), "hi".into()).is_err());
        assert!(create_lang_file(pack.clone(), "standard".into(), "".into(), vec!["en".into()]).is_ok());
        assert!(create_lang_file(pack.clone(), "standard".into(), "".into(), vec!["../en".into()]).is_err());

        let bom_quest = root.path().join("bom-quest.json");
        fs::write(&bom_quest, "\u{FEFF}{\"id\":\"alzenith:q1\",\"actionRewards\":[]}").unwrap();
        let imported = import_json_into_mod(pack.clone(), bom_quest.to_string_lossy().into()).unwrap();
        assert!(imported.contains("config/quests/imported/bom-quest.json") || imported.contains("config\\quests\\imported\\bom-quest.json"));

        let unknown = root.path().join("unknown.json");
        fs::write(&unknown, r#"{"hello":"world"}"#).unwrap();
        assert!(import_json_into_mod(pack, unknown.to_string_lossy().into()).is_err());
    }
}
