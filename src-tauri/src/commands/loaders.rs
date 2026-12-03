use crate::loader;
use super::types::*;
use serde_json::Value;
use std::fs;
use std::path::Path;

#[derive(serde::Serialize)]
pub struct PackReadError {
    path: String,
    message: String,
}

#[tauri::command]
pub fn load_pack_read_errors(mod_path: String) -> Vec<PackReadError> {
    let root = Path::new(&mod_path);
    let mut files = vec![root.join("modinfo.json")];
    for domain in loader::get_asset_dirs(root) {
        for folder in ["config", "entities", "lang", "itemtypes", "blocktypes"] {
            files.extend(loader::find_json_files(&domain.join(folder)));
        }
    }
    files.into_iter().filter_map(|file| {
        loader::read_json(&file).err().map(|message| PackReadError {
            path: file.strip_prefix(root).unwrap_or(&file).to_string_lossy().to_string(),
            message,
        })
    }).collect()
}

#[tauri::command]
pub fn get_default_quests_root() -> Option<String> {
    loader::find_quests_root().map(|p| p.to_string_lossy().to_string())
}

#[tauri::command]
pub fn load_quest_packs(quests_root: String) -> Vec<PackInfo> {
    let root = Path::new(&quests_root);
    loader::get_quest_packs(root)
        .into_iter()
        .map(|name| {
            let path = root.join(&name).to_string_lossy().to_string();
            PackInfo { name, path }
        })
        .collect()
}

/// Turns whatever folder the user picked into the folder that holds the packs (see loader::resolve_pack_folder).
#[tauri::command]
pub fn resolve_pack_folder(selected: String) -> ResolvedFolderInfo {
    let r = loader::resolve_pack_folder(Path::new(&selected));
    ResolvedFolderInfo {
        root: r.root.map(|p| p.to_string_lossy().to_string()),
        pack: r.pack,
        problem: r.problem.map(|s| s.to_string()),
    }
}

#[tauri::command]
pub fn load_items(mod_path: String) -> Vec<ItemEntry> { pub_load_items(&mod_path) }

pub fn pub_load_items(mod_path: &str) -> Vec<ItemEntry> {
    let mut results = Vec::new();
    for asset_dir in loader::get_asset_dirs(Path::new(mod_path)) {
        let config_path = asset_dir.join("config").join("itemconfig");
        if !config_path.is_dir() { continue; }
        for file in loader::find_json_files(&config_path) {
            if let Ok(data) = loader::read_json(&file) {
                if let Some(items) = data.get("actionItems").and_then(|v| v.as_array()) {
                    let rel = file.strip_prefix(&config_path).unwrap_or(&file);
                    let folder = rel.parent()
                        .and_then(|p| p.to_str())
                        .unwrap_or("root")
                        .replace('\\', "/");
                    let folder = if folder.is_empty() { "root".to_string() } else { folder };
                    for item in items {
                        results.push(ItemEntry {
                            path: file.to_string_lossy().to_string(),
                            folder: folder.clone(),
                            item: item.clone(),
                        });
                    }
                }
            }
        }
    }
    results
}

#[tauri::command]
pub fn load_bosses(mod_path: String) -> Vec<BossEntry> { pub_load_bosses(&mod_path) }

fn is_boss_or_combat_entity(rel: &Path, data: &Value) -> bool {
    let first_component = rel.components().next().and_then(|c| c.as_os_str().to_str());
    if matches!(first_component, Some("npc" | "projectiles")) {
        return false;
    }
    if first_component == Some("boss") {
        return true;
    }
    let behaviors = data.pointer("/server/behaviors").and_then(Value::as_array);
    let has_health = behaviors.is_some_and(|arr| arr.iter().any(|b| b.get("code").and_then(Value::as_str) == Some("health")));
    let has_boss = ["/server/behaviors", "/client/behaviors"].into_iter()
        .filter_map(|p| data.pointer(p).and_then(Value::as_array))
        .flatten()
        .any(|b| b.get("code").and_then(Value::as_str).is_some_and(|c| c.starts_with("boss")));
    has_health || has_boss
}

pub fn pub_load_bosses(mod_path: &str) -> Vec<BossEntry> {
    let mut results = Vec::new();
    for asset_dir in loader::ordered_asset_dirs(Path::new(mod_path)) {
        let entities_path = asset_dir.join("entities");
        if !entities_path.is_dir() { continue; }
        for file in loader::find_json_files(&entities_path) {
            let rel = file.strip_prefix(&entities_path).unwrap_or(&file);
            if let Ok(data) = loader::read_json(&file) {
                if data.get("code").is_some() && is_boss_or_combat_entity(rel, &data) {
                    let folder = rel.parent()
                        .and_then(|p| p.to_str())
                        .unwrap_or("root")
                        .replace('\\', "/");
                    let folder = if folder.is_empty() { "root".to_string() } else { folder };
                    results.push(BossEntry { path: file.to_string_lossy().to_string(), folder, data });
                }
            }
        }
    }
    results.sort_by(|a, b| a.folder.cmp(&b.folder).then_with(|| a.path.cmp(&b.path)));
    results
}

#[tauri::command]
pub fn load_quests(mod_path: String) -> Vec<QuestEntry> { pub_load_quests(&mod_path) }

pub fn pub_load_quests(mod_path: &str) -> Vec<QuestEntry> {
    let mut results = Vec::new();
    for asset_dir in loader::ordered_asset_dirs(Path::new(mod_path)) {
        let config_path = asset_dir.join("config");
        let mod_name = asset_dir.file_name().unwrap_or_default().to_string_lossy();
        if let Some(legacy) = ["quests.json", "quest.json"].into_iter().map(|name| config_path.join(name)).find(|path| path.is_file()) {
            push_quests(&mut results, &legacy, &mod_name);
        }
        if let Ok(entries) = fs::read_dir(&config_path) {
            for entry in entries.flatten() {
                let p = entry.path();
                if p.is_file() {
                    let fname = entry.file_name().to_string_lossy().to_string();
                    if fname.starts_with("quests-") && fname.ends_with(".json") {
                        push_quests(&mut results, &p, &mod_name);
                    }
                }
            }
        }
        let quests_path = config_path.join("quests");
        if !quests_path.is_dir() { continue; }
        if let Ok(entries) = fs::read_dir(&quests_path) {
            for entry in entries.flatten() {
                if entry.file_type().is_ok_and(|t| t.is_dir()) {
                    let category = entry.file_name().to_string_lossy().to_string();
                    for file in loader::find_json_files(&entry.path()) {
                        push_quests(&mut results, &file, &category);
                    }
                } else if entry.path().extension().is_some_and(|e| e == "json") {
                    push_quests(&mut results, &entry.path(), &mod_name);
                }
            }
        }
    }
    results.sort_by(|a, b| a.category.cmp(&b.category).then_with(|| a.path.cmp(&b.path)));
    results
}

/// A quest file holds one quest object or an array of them; array elements get the path `file.json#<index>`
/// (see file_ops::split_array_path), so saving or deleting one keeps the others.
fn push_quests(results: &mut Vec<QuestEntry>, file: &Path, category: &str) {
    match loader::read_json(file) {
        Ok(Value::Array(list)) => {
            for (i, data) in list.into_iter().enumerate() {
                if data.get("id").is_some() {
                    results.push(QuestEntry { path: format!("{}#{}", file.to_string_lossy(), i), category: category.to_string(), data });
                }
            }
        }
        Ok(data) if data.get("id").is_some() => {
            results.push(QuestEntry { path: file.to_string_lossy().to_string(), category: category.to_string(), data });
        }
        _ => {}
    }
}

/// Expand Vintage Story `variantgroups` into concrete codes (capped to avoid combinatorial explosion).
fn expand_variant_codes(base: &str, data: &Value) -> Vec<String> {
    const MAX_VARIANTS: usize = 256;
    let Some(groups) = data.get("variantgroups").and_then(Value::as_array) else {
        return vec![];
    };
    let mut acc = vec![base.to_string()];
    for group in groups {
        let Some(states) = group.get("states").and_then(Value::as_array) else { continue };
        let states: Vec<&str> = states.iter().filter_map(Value::as_str).filter(|s| !s.is_empty()).collect();
        if states.is_empty() { continue; }
        let mut next = Vec::with_capacity((acc.len() * states.len()).min(MAX_VARIANTS));
        'outer: for prefix in &acc {
            for state in &states {
                next.push(format!("{}-{}", prefix, state));
                if next.len() >= MAX_VARIANTS { break 'outer; }
            }
        }
        acc = next;
    }
    if acc.len() == 1 && acc[0] == base { vec![] } else { acc }
}

/// Pack-wide asset code index: scans itemtypes/, blocktypes/, entities/ under
/// every asset domain and returns fully-qualified "domain:code" values (plus expanded variantgroups).
/// Used for field-level reference validation and pickers.
#[tauri::command]
pub fn list_asset_codes(mod_path: String) -> Vec<String> {
    let mut out = std::collections::BTreeSet::new();
    for asset_dir in loader::ordered_asset_dirs(Path::new(&mod_path)) {
        let domain = asset_dir.file_name().unwrap_or_default().to_string_lossy().to_string();
        for sub in ["itemtypes", "blocktypes", "entities"] {
            let dir = asset_dir.join(sub);
            if !dir.is_dir() { continue; }
            for file in loader::find_json_files(&dir) {
                if let Ok(data) = loader::read_json(&file) {
                    if let Some(code) = data.get("code").and_then(|v| v.as_str()) {
                        let code = code.trim();
                        if code.is_empty() { continue; }
                        let qualified = if code.contains(':') { code.to_string() } else { format!("{}:{}", domain, code) };
                        for variant in expand_variant_codes(&qualified, &data) {
                            out.insert(variant);
                        }
                        out.insert(qualified);
                    }
                }
            }
        }
    }
    out.into_iter().collect()
}

#[tauri::command]
pub fn load_npcs(mod_path: String) -> Vec<NpcEntry> {
    let mut results = Vec::new();
    for asset_dir in loader::ordered_asset_dirs(Path::new(&mod_path)) {
        let npc_path = asset_dir.join("entities").join("npc");
        if !npc_path.is_dir() { continue; }
        for file in loader::find_json_files(&npc_path) {
            if let Ok(data) = loader::read_json(&file) {
                let code = data.get("code").and_then(|v| v.as_str()).unwrap_or("").to_string();
                if code.is_empty() { continue; }
                let quest_giver = data.pointer("/server/behaviors")
                    .and_then(|v| v.as_array())
                    .and_then(|arr| arr.iter().find(|b| b.get("code").and_then(|c| c.as_str()) == Some("questgiver")))
                    .cloned();
                let domain = asset_dir.file_name().unwrap_or_default().to_string_lossy().to_string();
                results.push(NpcEntry { path: file.to_string_lossy().to_string(), domain, code, quest_giver, data });
            }
        }
    }
    results.sort_by(|a, b| a.path.cmp(&b.path));
    results
}

#[tauri::command]
pub fn load_dialogues(mod_path: String) -> Vec<DialogueEntry> {
    let mut results = Vec::new();
    for asset_dir in loader::ordered_asset_dirs(Path::new(&mod_path)) {
        let dlg_path = asset_dir.join("config").join("dialogue");
        if !dlg_path.is_dir() { continue; }
        for file in loader::find_json_files(&dlg_path) {
            if let Ok(data) = loader::read_json(&file) {
                if data.get("components").is_some_and(Value::is_array) {
                    let domain = asset_dir.file_name().unwrap_or_default().to_string_lossy().to_string();
                    let relative = file.strip_prefix(&asset_dir).unwrap_or(&file).to_string_lossy().replace('\\', "/");
                    let asset_code = format!("{}:{}", domain, relative.trim_end_matches(".json"));
                    results.push(DialogueEntry { path: file.to_string_lossy().to_string(), asset_code, domain, data });
                }
            }
        }
    }
    results.sort_by(|a, b| a.asset_code.cmp(&b.asset_code).then_with(|| a.path.cmp(&b.path)));
    results
}

#[tauri::command]
pub fn load_reputation(mod_path: String) -> Option<(String, Value)> {
    for asset_dir in loader::ordered_asset_dirs(Path::new(&mod_path)) {
        let rep_path = asset_dir.join("config").join("reputation.json");
        if rep_path.is_file() {
            if let Ok(data) = loader::read_json(&rep_path) {
                return Some((rep_path.to_string_lossy().to_string(), data));
            }
        }
    }
    None
}

#[tauri::command]
pub fn load_quality(mod_path: String) -> Option<(String, Value)> {
    for asset_dir in loader::ordered_asset_dirs(Path::new(&mod_path)) {
        let q_path = asset_dir.join("config").join("qualityconfig.json");
        if q_path.is_file() {
            if let Ok(data) = loader::read_json(&q_path) {
                return Some((q_path.to_string_lossy().to_string(), data));
            }
        }
    }
    None
}

#[tauri::command]
pub fn load_localization(mod_path: String) -> Vec<LangFile> {
    let mut results = Vec::new();
    for asset_dir in loader::ordered_asset_dirs(Path::new(&mod_path)) {
        let domain = asset_dir.file_name().unwrap_or_default().to_string_lossy().to_string();
        let lang_path = asset_dir.join("lang");
        if !lang_path.is_dir() { continue; }
        if let Ok(entries) = fs::read_dir(&lang_path) {
            for entry in entries.flatten() {
                let path = entry.path();
                // Flat file: lang/{locale}.json (standard mode)
                if path.is_file() && path.extension().is_some_and(|ext| ext == "json") {
                    let locale = path.file_stem().map_or("", |s| s.to_str().unwrap_or("")).to_string();
                    if locale.is_empty() { continue; }
                    if let Ok(data) = loader::read_json(&path) {
                        let relative_path = path.strip_prefix(&lang_path)
                            .unwrap_or(&path)
                            .to_string_lossy()
                            .replace('\\', "/");
                        results.push(LangFile { path: path.to_string_lossy().to_string(), domain: domain.clone(), relative_path, locale, data });
                    }
                }
                // Directory: lang/{locale}/... (dispersed/folder mode)
                else if path.is_dir() {
                    let locale = entry.file_name().to_string_lossy().to_string();
                    for file in loader::find_json_files(&path) {
                        if let Ok(data) = loader::read_json(&file) {
                            let relative_path = file.strip_prefix(&lang_path)
                                .unwrap_or(&file)
                                .to_string_lossy()
                                .replace('\\', "/");
                            results.push(LangFile { path: file.to_string_lossy().to_string(), domain: domain.clone(), relative_path, locale: locale.clone(), data });
                        }
                    }
                }
            }
        }
    }
    results.sort_by(|a, b| a.domain.cmp(&b.domain).then_with(|| a.locale.cmp(&b.locale)).then_with(|| a.relative_path.cmp(&b.relative_path)));
    results
}

#[tauri::command]
pub fn load_misc_configs(mod_path: String) -> MiscConfigs {
    let mut result = MiscConfigs { reroll: None, promo: None, questlands: Vec::new(), quizzes: Vec::new() };
    for asset_dir in loader::ordered_asset_dirs(Path::new(&mod_path)) {
        let config = asset_dir.join("config");
        let rp = config.join("rerollconfig.json");
        if rp.is_file() && result.reroll.is_none() { if let Ok(d) = loader::read_json(&rp) { result.reroll = Some((rp.to_string_lossy().to_string(), d)); } }
        let pp = config.join("promocodes.json");
        if pp.is_file() && result.promo.is_none() { if let Ok(d) = loader::read_json(&pp) { result.promo = Some((pp.to_string_lossy().to_string(), d)); } }
        // Every config/questland* (file or folder), like the framework's GetMany("config/questland")
        for f in loader::find_config_prefixed(&config, "questland") { if let Ok(d) = loader::read_json(&f) { result.questlands.push((f.to_string_lossy().to_string(), d)); } }
        for f in loader::find_config_prefixed(&config, "quizzes") { if let Ok(d) = loader::read_json(&f) { if d.get("id").is_some() { result.quizzes.push((f.to_string_lossy().to_string(), d)); } } }
    }
    result
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn bosses_load_across_subfolders_and_variantgroups_expand() {
        let root = tempfile::tempdir().unwrap();
        let base = root.path().join("assets/demo");
        fs::create_dir_all(base.join("entities/moon")).unwrap();
        fs::create_dir_all(base.join("entities/npc")).unwrap();
        fs::create_dir_all(base.join("entities/projectiles")).unwrap();
        fs::create_dir_all(base.join("itemtypes")).unwrap();
        fs::write(root.path().join("modinfo.json"), r#"{"modid":"demo"}"#).unwrap();
        fs::write(
            base.join("entities/moon/selenarch.json"),
            r#"{"code":"selenarch","server":{"behaviors":[{"code":"health","maxhealth":500}]}}"#,
        ).unwrap();
        fs::write(
            base.join("entities/npc/guide.json"),
            r#"{"code":"guide","server":{"behaviors":[{"code":"health","maxhealth":20}]}}"#,
        ).unwrap();
        fs::write(base.join("entities/projectiles/bolt.json"), r#"{"code":"bolt"}"#).unwrap();
        fs::write(
            base.join("itemtypes/blade.json"),
            r#"{"code":"blade","variantgroups":[{"code":"metal","states":["copper","iron"]}]}"#,
        ).unwrap();

        let bosses = pub_load_bosses(&root.path().to_string_lossy());
        assert_eq!(bosses.len(), 1);
        assert_eq!(bosses[0].folder, "moon");
        assert_eq!(bosses[0].data["code"], "selenarch");

        let codes = list_asset_codes(root.path().to_string_lossy().into());
        assert!(codes.contains(&"demo:blade".to_string()));
        assert!(codes.contains(&"demo:blade-copper".to_string()));
        assert!(codes.contains(&"demo:blade-iron".to_string()));
    }

    #[test]
    fn real_packs_have_zero_read_errors_and_find_non_boss_folder_bosses() {
        let quests = Path::new(env!("CARGO_MANIFEST_DIR")).join("../../Alegacy-Quest-Framework/quests");
        if !quests.is_dir() { return; }
        for pack in ["albase", "alguide", "alzenith"] {
            let p = quests.join(pack);
            if !p.is_dir() { continue; }
            let errs = load_pack_read_errors(p.to_string_lossy().into());
            assert!(errs.is_empty(), "{}: unexpected read errors: {:?}", pack, errs.iter().map(|e| (&e.path, &e.message)).collect::<Vec<_>>());
        }
        let zenith = quests.join("alzenith");
        if zenith.is_dir() {
            assert!(!pub_load_bosses(&zenith.to_string_lossy()).is_empty(), "alzenith bosses in entities/moon must load");
        }
    }
}
