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
    
    parse_json_text(&content).map_err(|e| format!("{}: {}", path.display(), e))
}

/// Strict JSON first; on failure retry without `//` / `/* */` comments and trailing commas,
/// which the game's JSON reader accepts in asset files.
pub fn parse_json_text(content: &str) -> Result<Value, serde_json::Error> {
    match serde_json::from_str(content) {
        Ok(v) => Ok(v),
        Err(strict) => serde_json::from_str(&relax_json(content)).map_err(|_| strict),
    }
}

/// Removes comments and trailing commas outside of string literals.
pub fn relax_json(input: &str) -> String {
    let chars: Vec<char> = input.chars().collect();
    let mut out = String::with_capacity(input.len());
    let mut i = 0;
    let mut in_string = false;
    while i < chars.len() {
        let c = chars[i];
        if in_string {
            out.push(c);
            if c == '\\' && i + 1 < chars.len() { out.push(chars[i + 1]); i += 2; continue; }
            if c == '"' { in_string = false; }
            i += 1;
            continue;
        }
        match c {
            '"' => { in_string = true; out.push(c); i += 1; }
            '/' if chars.get(i + 1) == Some(&'/') => {
                while i < chars.len() && chars[i] != '\n' { i += 1; }
            }
            '/' if chars.get(i + 1) == Some(&'*') => {
                i += 2;
                while i + 1 < chars.len() && !(chars[i] == '*' && chars[i + 1] == '/') { i += 1; }
                i += 2;
            }
            ',' => {
                let mut j = i + 1;
                while j < chars.len() && chars[j].is_whitespace() { j += 1; }
                if !matches!(chars.get(j), Some('}') | Some(']')) { out.push(c); }
                i += 1;
            }
            _ => { out.push(c); i += 1; }
        }
    }
    out
}

/// Find all JSON files recursively in a directory
pub fn find_json_files(dir: &Path) -> Vec<PathBuf> {
    WalkDir::new(dir)
        .sort_by_file_name()
        .into_iter()
        .flatten()
        .filter(|e| e.file_type().is_file() && e.path().extension().map_or(false, |ext| ext == "json"))
        .map(|e| e.into_path())
        .collect()
}

/// Every JSON file the framework's `GetMany("config/<prefix>")` finds in one `config` folder:
/// files and folders whose name starts with `prefix` (`questland.json`, `questland-2.json`,
/// `questland/a.json`), sorted by path.
pub fn find_config_prefixed(config: &Path, prefix: &str) -> Vec<PathBuf> {
    let mut paths = Vec::new();
    let Ok(entries) = fs::read_dir(config) else { return paths };
    for entry in entries.flatten() {
        if !entry.file_name().to_string_lossy().starts_with(prefix) { continue; }
        let path = entry.path();
        if path.is_dir() { paths.extend(find_json_files(&path)); }
        else if path.extension().map_or(false, |ext| ext == "json") { paths.push(path); }
    }
    paths.sort();
    paths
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

/// What a folder the user picked means: the folder that holds packs, one pack, a folder inside a pack,
/// or a folder one level above the packs (a repo with `quests/`). `problem` says why nothing fits.
#[derive(Debug, PartialEq)]
pub struct ResolvedFolder {
    pub root: Option<PathBuf>,
    pub pack: Option<String>,
    pub problem: Option<&'static str>,
}

pub fn resolve_pack_folder(selected: &Path) -> ResolvedFolder {
    let found = |root: PathBuf, pack: Option<String>| ResolvedFolder { root: Some(root), pack, problem: None };
    if !get_quest_packs(selected).is_empty() {
        return found(selected.to_path_buf(), None);
    }
    // the pack itself, its assets/ or anything inside it
    for dir in selected.ancestors().take(8) {
        if dir.join("assets").is_dir() {
            if let (Some(parent), Some(name)) = (dir.parent(), dir.file_name()) {
                return found(parent.to_path_buf(), Some(name.to_string_lossy().to_string()));
            }
        }
    }
    // one level above the packs: prefer a child called "quests"
    let mut children: Vec<PathBuf> = fs::read_dir(selected)
        .into_iter().flatten().flatten()
        .filter(|e| e.file_type().map_or(false, |t| t.is_dir()))
        .map(|e| e.path())
        .collect();
    children.sort_by_key(|p| p.file_name().map_or(true, |n| n != "quests"));
    if let Some(child) = children.into_iter().find(|c| !get_quest_packs(c).is_empty()) {
        return found(child, None);
    }
    let has_zips = fs::read_dir(selected).into_iter().flatten().flatten()
        .any(|e| e.path().extension().map_or(false, |x| x.eq_ignore_ascii_case("zip")));
    ResolvedFolder { root: None, pack: None, problem: Some(if has_zips { "zips" } else { "nopacks" }) }
}

#[cfg(test)]
mod tests {
    use super::*;

    fn temp_tree(name: &str, dirs: &[&str], files: &[&str]) -> PathBuf {
        let root = std::env::temp_dir().join(format!("aqe-{}-{}", name, std::process::id()));
        let _ = fs::remove_dir_all(&root);
        for d in dirs { fs::create_dir_all(root.join(d)).unwrap(); }
        for f in files { fs::write(root.join(f), "{}").unwrap(); }
        root
    }

    #[test]
    fn any_folder_of_a_pack_resolves_to_its_packs_folder() {
        let root = temp_tree("resolve", &["repo/quests/mypack/assets/mypack/config/quests", "repo/quests/other/assets/x"], &[]);
        let quests = root.join("repo/quests");
        let pack = |p: &str| resolve_pack_folder(&root.join(p));
        assert_eq!(pack("repo/quests"), ResolvedFolder { root: Some(quests.clone()), pack: None, problem: None });
        assert_eq!(pack("repo"), ResolvedFolder { root: Some(quests.clone()), pack: None, problem: None });
        for inner in ["repo/quests/mypack", "repo/quests/mypack/assets", "repo/quests/mypack/assets/mypack/config/quests"] {
            assert_eq!(pack(inner), ResolvedFolder { root: Some(quests.clone()), pack: Some("mypack".into()), problem: None }, "{}", inner);
        }
        let _ = fs::remove_dir_all(root);
    }

    #[test]
    fn a_mods_folder_with_zips_says_so() {
        let root = temp_tree("zips", &["Mods"], &["Mods/albase.zip"]);
        assert_eq!(resolve_pack_folder(&root.join("Mods")).problem, Some("zips"));
        assert_eq!(resolve_pack_folder(&root).problem, Some("nopacks"));
        let _ = fs::remove_dir_all(root);
    }

    #[test]
    fn relaxed_json_reads_comments_and_trailing_commas() {
        let text = "{\n  // note\n  \"url\": \"http://x/*y*/\", /* block */\n  \"list\": [1, 2,],\n}";
        let v = parse_json_text(text).unwrap();
        assert_eq!(v["url"], "http://x/*y*/");
        assert_eq!(v["list"].as_array().unwrap().len(), 2);
    }

    #[test]
    fn key_order_survives_a_round_trip() {
        let text = "{\"id\":\"a:q\",\"cooldown\":1,\"actionRewards\":[]}";
        let v = parse_json_text(text).unwrap();
        let keys: Vec<_> = v.as_object().unwrap().keys().cloned().collect();
        assert_eq!(keys, ["id", "cooldown", "actionRewards"]);
    }
}
