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

/// Removes comments, trailing commas, and quotes unquoted JSON5 object keys outside of string literals.
pub fn relax_json(input: &str) -> String {
    let chars: Vec<char> = input.chars().collect();
    let mut out = String::with_capacity(input.len() + 32);
    let mut i = 0;
    let mut in_string = false;
    let mut pending_comma = None;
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
            '/' if chars.get(i + 1) == Some(&'/') => {
                while i < chars.len() && chars[i] != '\n' { i += 1; }
                out.push(' ');
            }
            '/' if chars.get(i + 1) == Some(&'*') => {
                i += 2;
                while i + 1 < chars.len() && !(chars[i] == '*' && chars[i + 1] == '/') { i += 1; }
                if i + 1 >= chars.len() { return input.to_string(); }
                i += 2;
                out.push(' ');
                continue;
            }
            ',' => { pending_comma = Some(out.len()); out.push(c); }
            '}' | ']' => {
                if let Some(comma) = pending_comma.take() { out.remove(comma); }
                out.push(c);
            }
            '\'' => {
                pending_comma = None;
                out.push('"');
                i += 1;
                while i < chars.len() {
                    let sc = chars[i];
                    if sc == '\\' && i + 1 < chars.len() {
                        let next = chars[i + 1];
                        if next == '\'' { out.push('\''); }
                        else { out.push('\\'); out.push(next); }
                        i += 2;
                    } else if sc == '\'' {
                        i += 1;
                        break;
                    } else if sc == '"' {
                        out.push('\\');
                        out.push('"');
                        i += 1;
                    } else {
                        out.push(sc);
                        i += 1;
                    }
                }
                out.push('"');
                continue;
            }
            c if c.is_whitespace() => out.push(c),
            c if c.is_ascii_alphabetic() || c == '_' || c == '$' => {
                pending_comma = None;
                let start = i;
                while i < chars.len() && (chars[i].is_ascii_alphanumeric() || matches!(chars[i], '_' | '$' | '-')) {
                    i += 1;
                }
                let mut k = i;
                while k < chars.len() {
                    if chars[k].is_whitespace() {
                        k += 1;
                    } else if chars[k] == '/' && chars.get(k + 1) == Some(&'/') {
                        while k < chars.len() && chars[k] != '\n' { k += 1; }
                    } else if chars[k] == '/' && chars.get(k + 1) == Some(&'*') {
                        k += 2;
                        while k + 1 < chars.len() && !(chars[k] == '*' && chars[k + 1] == '/') { k += 1; }
                        if k + 1 >= chars.len() { break; }
                        k += 2;
                    } else {
                        break;
                    }
                }
                let is_key = chars.get(k) == Some(&':');
                if is_key { out.push('"'); }
                for &ch in &chars[start..i] { out.push(ch); }
                if is_key { out.push('"'); }
                continue;
            }
            _ => { pending_comma = None; in_string = c == '"'; out.push(c); }
        }
        i += 1;
    }
    out
}

/// Find all JSON files recursively in a directory
pub fn find_json_files(dir: &Path) -> Vec<PathBuf> {
    WalkDir::new(dir)
        .sort_by_file_name()
        .into_iter()
        .flatten()
        .filter(|e| e.file_type().is_file() && e.path().extension().is_some_and(|ext| ext == "json"))
        .map(|e| e.into_path())
        .collect()
}

/// Every JSON file matching `config/<prefix>/**/*.json`, `config/<prefix>.json`, or
/// `config/<prefix>-*.json` in one `config` folder, sorted by path.
pub fn find_config_prefixed(config: &Path, prefix: &str) -> Vec<PathBuf> {
    let mut paths = Vec::new();
    let dir = config.join(prefix);
    if dir.is_dir() {
        paths.extend(find_json_files(&dir));
    }
    let Ok(entries) = fs::read_dir(config) else { return paths };
    let exact = format!("{}.json", prefix);
    let suffixed = format!("{}-", prefix);
    for entry in entries.flatten() {
        let path = entry.path();
        if !path.is_file() { continue; }
        let name = entry.file_name().to_string_lossy().to_string();
        if name == exact || (name.starts_with(&suffixed) && name.ends_with(".json")) {
            paths.push(path);
        }
    }
    paths.sort();
    paths
}

/// Get all asset mod directories (e.g. assets/albase, assets/alstory), sorted by path.
pub fn get_asset_dirs(mod_path: &Path) -> Vec<PathBuf> {
    let assets_path = mod_path.join("assets");
    if !assets_path.is_dir() {
        return vec![];
    }
    let mut dirs: Vec<PathBuf> = fs::read_dir(&assets_path)
        .into_iter()
        .flatten()
        .flatten()
        .filter(|e| e.file_type().is_ok_and(|t| t.is_dir()))
        .map(|e| e.path())
        .collect();
    dirs.sort();
    dirs
}

/// The asset directory whose folder name matches `modinfo.json`'s `modid` (case-insensitive).
pub fn mod_asset_dir(mod_path: &Path) -> Option<PathBuf> {
    let info = read_json(&mod_path.join("modinfo.json")).ok()?;
    let id = info.as_object()?.iter().find(|(key, _)| key.eq_ignore_ascii_case("modid"))?.1.as_str()?;
    get_asset_dirs(mod_path).into_iter().find(|dir| {
        dir.file_name().and_then(|name| name.to_str()).is_some_and(|name| name.eq_ignore_ascii_case(id))
    })
}

/// Primary asset directory for creating new files: `modinfo.json`'s `modid` domain if present,
/// otherwise the first sorted `assets/<domain>` directory.
pub fn preferred_asset_dir(mod_path: &Path) -> Result<PathBuf, String> {
    if let Some(dir) = mod_asset_dir(mod_path) {
        return Ok(dir);
    }
    get_asset_dirs(mod_path)
        .into_iter()
        .next()
        .ok_or_else(|| "No assets/<domain> directory found in mod".to_string())
}

/// All asset directories with the pack's own `modid` domain first, followed by the rest sorted.
pub fn ordered_asset_dirs(mod_path: &Path) -> Vec<PathBuf> {
    let mut dirs = get_asset_dirs(mod_path);
    if let Some(primary) = mod_asset_dir(mod_path) {
        if let Some(pos) = dirs.iter().position(|d| d == &primary) {
            let item = dirs.remove(pos);
            dirs.insert(0, item);
        }
    }
    dirs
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

/// Get available quest packs (directories with assets/ subfolder), sorted by name.
pub fn get_quest_packs(quests_root: &Path) -> Vec<String> {
    let mut packs: Vec<String> = fs::read_dir(quests_root)
        .into_iter()
        .flatten()
        .flatten()
        .filter(|e| e.file_type().is_ok_and(|t| t.is_dir()))
        .filter(|e| e.path().join("assets").is_dir())
        .map(|e| e.file_name().to_string_lossy().to_string())
        .collect();
    packs.sort();
    packs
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
        .filter(|e| e.file_type().is_ok_and(|t| t.is_dir()))
        .map(|e| e.path())
        .collect();
    children.sort_by_key(|p| p.file_name().is_none_or(|n| n != "quests"));
    if let Some(child) = children.into_iter().find(|c| !get_quest_packs(c).is_empty()) {
        return found(child, None);
    }
    let has_zips = fs::read_dir(selected).into_iter().flatten().flatten()
        .any(|e| e.path().extension().is_some_and(|x| x.eq_ignore_ascii_case("zip")));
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

    #[test]
    fn relaxed_json_handles_unquoted_json5_keys() {
        let text = "{\n\tcode: \"warden-aegis\",\n\tbrokenAtZero: true,\n\t// comment\n\tclassByType: {\n\t\t\"*\": \"BlockWater\",\n\t},\n}";
        let v = parse_json_text(text).unwrap();
        assert_eq!(v["code"], "warden-aegis");
        assert_eq!(v["brokenAtZero"], true);
        assert_eq!(v["classByType"]["*"], "BlockWater");
    }

    #[test]
    fn preferred_asset_dir_picks_modid_even_when_alphabetically_later() {
        let root = tempfile::tempdir().unwrap();
        fs::create_dir_all(root.path().join("assets/albase/config")).unwrap();
        fs::create_dir_all(root.path().join("assets/alzenith/config")).unwrap();
        fs::write(root.path().join("modinfo.json"), r#"{"modid":"alzenith"}"#).unwrap();
        let preferred = preferred_asset_dir(root.path()).unwrap();
        assert_eq!(preferred.file_name().unwrap(), "alzenith");
        let ordered = ordered_asset_dirs(root.path());
        assert_eq!(ordered[0].file_name().unwrap(), "alzenith");
        assert_eq!(ordered[1].file_name().unwrap(), "albase");
    }
}
