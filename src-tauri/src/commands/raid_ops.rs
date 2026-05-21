use crate::loader;
use serde::Serialize;
use serde_json::Value;
use std::collections::HashMap;
use std::fs;
use std::path::{Path, PathBuf};

// ─── Types ────────────────────────────────────────────────────────────────────

#[derive(Serialize)]
pub struct RaidEntry {
    pub path: String,
    pub raid_id: String,
    pub title: String,
    pub data: Value,
}

#[derive(Serialize)]
pub struct RaidPackInfo {
    pub name: String,
    pub path: String,
    pub raid_count: usize,
}

#[derive(Serialize)]
pub struct RaidStageEntry {
    pub stage_id: String,
    pub stage_type: String,
    pub title: String,
    pub puzzle_mechanic: Option<String>,
    pub boss_key: Option<String>,
}

#[derive(Serialize)]
pub struct RaidAnalytics {
    pub raid_count: usize,
    pub total_stages: usize,
    pub stage_types: HashMap<String, usize>,
    pub puzzle_mechanics_used: HashMap<String, usize>,
    pub min_players_range: (usize, usize),
    pub max_players_range: (usize, usize),
    pub cooldown_range: (f64, f64),
    pub raids_with_loot: usize,
    pub raids_with_boss: usize,
}

#[derive(Serialize)]
pub struct RaidAnchorEntry {
    pub name: String,
    pub x: i32,
    pub y: i32,
    pub z: i32,
}

#[derive(Serialize)]
pub struct RaidValidationResult {
    pub raid_id: String,
    pub errors: Vec<String>,
    pub warnings: Vec<String>,
}

// ─── Available puzzle mechanics (from the framework) ──────────────────────────

const PUZZLE_MECHANICS: &[&str] = &[
    "simultaneous_levers",
    "chain_reaction",
    "gauntlet_run",
    "sequence_input",
    "cooperative",
    "maze",
    "rhythm",
    "echo_chamber",
    "corruption_purge",
    "signal_relay",
    "weight_balance",
    "chain",
];

const STAGE_TYPES: &[&str] = &["combat", "puzzle", "hybrid", "transition"];

// ─── Commands ─────────────────────────────────────────────────────────────────

/// Load all raid configs from a raid pack or mod directory
#[tauri::command]
pub fn load_raids(mod_path: String) -> Vec<RaidEntry> {
    let mut results = Vec::new();
    let raids_dirs = find_raid_config_dirs(Path::new(&mod_path));

    for dir in raids_dirs {
        for file in loader::find_json_files(&dir) {
            if let Ok(data) = loader::read_json(&file) {
                let raid_id = data
                    .get("raidId")
                    .and_then(|v| v.as_str())
                    .unwrap_or("")
                    .to_string();
                let title = data
                    .get("title")
                    .and_then(|v| v.as_str())
                    .unwrap_or(&raid_id)
                    .to_string();
                if !raid_id.is_empty() {
                    results.push(RaidEntry {
                        path: file.to_string_lossy().to_string(),
                        raid_id,
                        title,
                        data,
                    });
                }
            }
        }
    }
    results
}

/// Load raid packs (directories that contain raid configs)
#[tauri::command]
pub fn load_raid_packs(raids_root: String) -> Vec<RaidPackInfo> {
    let root = Path::new(&raids_root);
    if !root.is_dir() {
        return Vec::new();
    }

    let mut results = Vec::new();
    if let Ok(entries) = fs::read_dir(root) {
        for entry in entries.flatten() {
            if !entry.file_type().map_or(false, |t| t.is_dir()) {
                continue;
            }
            let pack_path = entry.path();
            let name = entry.file_name().to_string_lossy().to_string();

            // Count raids in this pack
            let raid_count = find_raid_config_dirs(&pack_path)
                .iter()
                .flat_map(|d| loader::find_json_files(d))
                .filter(|f| {
                    loader::read_json(f)
                        .ok()
                        .and_then(|v| v.get("raidId").and_then(|r| r.as_str()).map(|_| ()))
                        .is_some()
                })
                .count();

            if raid_count > 0 || pack_path.join("assets").is_dir() {
                results.push(RaidPackInfo {
                    name,
                    path: pack_path.to_string_lossy().to_string(),
                    raid_count,
                });
            }
        }
    }
    results
}

/// Get analytics for all raids in a mod path
#[tauri::command]
pub fn load_raid_analytics(mod_path: String) -> Result<RaidAnalytics, String> {
    let raids = load_raids(mod_path);

    let mut stage_types: HashMap<String, usize> = HashMap::new();
    let mut puzzle_mechanics_used: HashMap<String, usize> = HashMap::new();
    let mut total_stages = 0usize;
    let mut min_players_vals = Vec::new();
    let mut max_players_vals = Vec::new();
    let mut cooldown_vals = Vec::new();
    let mut raids_with_loot = 0usize;
    let mut raids_with_boss = 0usize;

    for raid in &raids {
        let d = &raid.data;

        min_players_vals.push(d.get("minPlayers").and_then(|v| v.as_u64()).unwrap_or(2) as usize);
        max_players_vals.push(d.get("maxPlayers").and_then(|v| v.as_u64()).unwrap_or(6) as usize);
        cooldown_vals.push(d.get("cooldownYears").and_then(|v| v.as_f64()).unwrap_or(5.0));

        if d.get("loot").is_some() {
            raids_with_loot += 1;
        }

        if let Some(stages) = d.get("stages").and_then(|v| v.as_array()) {
            total_stages += stages.len();
            let mut has_boss = false;
            for stage in stages {
                let stype = stage
                    .get("type")
                    .and_then(|v| v.as_str())
                    .unwrap_or("unknown");
                *stage_types.entry(stype.to_string()).or_insert(0) += 1;

                if let Some(mechanic) = stage.get("puzzleMechanic").and_then(|v| v.as_str()) {
                    *puzzle_mechanics_used.entry(mechanic.to_string()).or_insert(0) += 1;
                }

                if stage.get("bossKey").and_then(|v| v.as_str()).is_some() {
                    has_boss = true;
                }
            }
            if has_boss {
                raids_with_boss += 1;
            }
        }
    }

    let min_players_range = (
        min_players_vals.iter().copied().min().unwrap_or(0),
        min_players_vals.iter().copied().max().unwrap_or(0),
    );
    let max_players_range = (
        max_players_vals.iter().copied().min().unwrap_or(0),
        max_players_vals.iter().copied().max().unwrap_or(0),
    );
    let cooldown_range = (
        cooldown_vals.iter().copied().fold(f64::INFINITY, f64::min),
        cooldown_vals.iter().copied().fold(f64::NEG_INFINITY, f64::max),
    );
    let cooldown_range = (
        if cooldown_range.0.is_finite() { cooldown_range.0 } else { 0.0 },
        if cooldown_range.1.is_finite() { cooldown_range.1 } else { 0.0 },
    );

    Ok(RaidAnalytics {
        raid_count: raids.len(),
        total_stages,
        stage_types,
        puzzle_mechanics_used,
        min_players_range,
        max_players_range,
        cooldown_range,
        raids_with_loot,
        raids_with_boss,
    })
}

/// Validate a raid config for common issues
#[tauri::command]
pub fn validate_raid(data: Value) -> RaidValidationResult {
    let raid_id = data
        .get("raidId")
        .and_then(|v| v.as_str())
        .unwrap_or("unknown")
        .to_string();
    let mut errors = Vec::new();
    let mut warnings = Vec::new();

    // Required fields
    if data.get("raidId").and_then(|v| v.as_str()).unwrap_or("").is_empty() {
        errors.push("Missing required field: raidId".to_string());
    }
    if data.get("title").and_then(|v| v.as_str()).unwrap_or("").is_empty() {
        warnings.push("Missing title — raidId will be used as display name".to_string());
    }

    let min_p = data.get("minPlayers").and_then(|v| v.as_u64()).unwrap_or(0);
    let max_p = data.get("maxPlayers").and_then(|v| v.as_u64()).unwrap_or(0);
    if min_p == 0 {
        errors.push("minPlayers must be > 0".to_string());
    }
    if max_p < min_p {
        errors.push(format!("maxPlayers ({}) < minPlayers ({})", max_p, min_p));
    }

    let cooldown = data.get("cooldownYears").and_then(|v| v.as_f64()).unwrap_or(0.0);
    if cooldown <= 0.0 {
        warnings.push("cooldownYears is 0 or negative — raid has no cooldown".to_string());
    }

    // Stages validation
    let stages = data.get("stages").and_then(|v| v.as_array());
    if stages.is_none() || stages.map_or(true, |s| s.is_empty()) {
        errors.push("Raid has no stages defined".to_string());
    } else if let Some(stages) = stages {
        let mut stage_ids: Vec<String> = Vec::new();

        for (i, stage) in stages.iter().enumerate() {
            let stage_id = stage
                .get("stageId")
                .and_then(|v| v.as_str())
                .unwrap_or("");
            let stype = stage.get("type").and_then(|v| v.as_str()).unwrap_or("");

            if stage_id.is_empty() {
                errors.push(format!("Stage {} has no stageId", i + 1));
            } else if stage_ids.contains(&stage_id.to_string()) {
                errors.push(format!("Duplicate stageId: '{}'", stage_id));
            } else {
                stage_ids.push(stage_id.to_string());
            }

            if stype.is_empty() {
                errors.push(format!("Stage '{}' has no type", stage_id));
            } else if !STAGE_TYPES.contains(&stype) {
                warnings.push(format!(
                    "Stage '{}' has unknown type '{}' (valid: {:?})",
                    stage_id, stype, STAGE_TYPES
                ));
            }

            // Type-specific validation
            match stype {
                "combat" => {
                    if stage.get("bossKey").and_then(|v| v.as_str()).unwrap_or("").is_empty() {
                        errors.push(format!("Combat stage '{}' has no bossKey", stage_id));
                    }
                }
                "puzzle" => {
                    let mechanic = stage
                        .get("puzzleMechanic")
                        .and_then(|v| v.as_str())
                        .unwrap_or("");
                    if mechanic.is_empty() {
                        errors.push(format!("Puzzle stage '{}' has no puzzleMechanic", stage_id));
                    } else if !PUZZLE_MECHANICS.contains(&mechanic) {
                        warnings.push(format!(
                            "Stage '{}' uses unknown mechanic '{}' (may be custom)",
                            stage_id, mechanic
                        ));
                    }
                }
                "hybrid" => {
                    if stage.get("bossKey").and_then(|v| v.as_str()).unwrap_or("").is_empty() {
                        warnings.push(format!(
                            "Hybrid stage '{}' has no bossKey (puzzle-only hybrid)",
                            stage_id
                        ));
                    }
                    if stage
                        .get("puzzleMechanic")
                        .and_then(|v| v.as_str())
                        .unwrap_or("")
                        .is_empty()
                    {
                        warnings.push(format!(
                            "Hybrid stage '{}' has no puzzleMechanic (combat-only hybrid)",
                            stage_id
                        ));
                    }
                }
                "transition" => {
                    if stage
                        .get("targetAnchor")
                        .and_then(|v| v.as_str())
                        .unwrap_or("")
                        .is_empty()
                    {
                        warnings.push(format!(
                            "Transition stage '{}' has no targetAnchor — will auto-complete",
                            stage_id
                        ));
                    }
                }
                _ => {}
            }

            // TransitionOnDeath validation
            if let Some(tod) = stage.get("transitionOnDeath") {
                let next = tod.get("nextStage").and_then(|v| v.as_str()).unwrap_or("");
                if !next.is_empty() && !stage_ids.contains(&next.to_string()) {
                    // Check forward references too
                    let all_ids: Vec<&str> = stages
                        .iter()
                        .filter_map(|s| s.get("stageId").and_then(|v| v.as_str()))
                        .collect();
                    if !all_ids.contains(&next) {
                        errors.push(format!(
                            "Stage '{}' transitionOnDeath references unknown stage '{}'",
                            stage_id, next
                        ));
                    }
                }
            }
        }
    }

    RaidValidationResult {
        raid_id,
        errors,
        warnings,
    }
}

/// Create a new raid config file
#[tauri::command]
pub fn create_raid_file(mod_path: String, raid_id: String, data: Value) -> Result<String, String> {
    let raids_dir = find_or_create_raids_dir(Path::new(&mod_path))?;
    let safe_name = raid_id.replace(':', "_").replace('/', "_");
    let path = raids_dir.join(format!("{}.json", safe_name));

    if path.exists() {
        return Err(format!("Raid file already exists: {}", path.display()));
    }

    let content = serde_json::to_string_pretty(&data).map_err(|e| e.to_string())?;
    fs::write(&path, content.as_bytes()).map_err(|e| format!("Failed to write: {}", e))?;
    Ok(path.to_string_lossy().to_string())
}

/// Get the list of available puzzle mechanics
#[tauri::command]
pub fn get_puzzle_mechanics() -> Vec<String> {
    PUZZLE_MECHANICS.iter().map(|s| s.to_string()).collect()
}

/// Get the list of available stage types
#[tauri::command]
pub fn get_stage_types() -> Vec<String> {
    STAGE_TYPES.iter().map(|s| s.to_string()).collect()
}

/// Create a new empty raid pack directory structure
#[tauri::command]
pub fn create_raid_pack(
    raids_root: String,
    pack_name: String,
    domain: String,
) -> Result<String, String> {
    let root = Path::new(&raids_root);
    let pack_dir = root.join(&pack_name);

    if pack_dir.exists() {
        return Err(format!("Raid pack '{}' already exists", pack_name));
    }

    let forbidden = ['\\', '/', ':', '*', '?', '"', '<', '>', '|'];
    if pack_name.chars().any(|c| forbidden.contains(&c))
        || pack_name.is_empty()
        || pack_name.len() > 64
    {
        return Err(
            "Invalid pack name: must be 1-64 chars without \\ / : * ? \" < > |".to_string(),
        );
    }

    let asset_dir = pack_dir.join("assets").join(&domain);
    let dirs = ["config/raids", "lang/en", "lang/ru"];
    for dir in &dirs {
        fs::create_dir_all(asset_dir.join(dir))
            .map_err(|e| format!("Failed to create {}: {}", dir, e))?;
    }

    // Create modinfo.json
    let modinfo = serde_json::json!({
        "type": "content",
        "modid": domain,
        "name": pack_name,
        "side": "server",
        "authors": [],
        "description": format!("Raid pack: {}", pack_name),
        "version": "1.0.0",
        "dependencies": {
            "game": "1.22.1",
            "alegacyvsraid": "0.1.0"
        }
    });
    let modinfo_path = pack_dir.join("modinfo.json");
    let content = serde_json::to_string_pretty(&modinfo).map_err(|e| e.to_string())?;
    fs::write(&modinfo_path, content.as_bytes())
        .map_err(|e| format!("Failed to write modinfo: {}", e))?;

    Ok(pack_dir.to_string_lossy().to_string())
}

/// Generate a raid config template
#[tauri::command]
pub fn generate_raid_template(raid_id: String, title: String) -> Value {
    serde_json::json!({
        "raidId": raid_id,
        "title": title,
        "minPlayers": 2,
        "maxPlayers": 6,
        "cooldownYears": 5.0,
        "startAnchor": "",
        "stages": [
            {
                "stageId": "stage_1",
                "type": "transition",
                "title": "Вход",
                "targetAnchor": ""
            },
            {
                "stageId": "stage_2",
                "type": "puzzle",
                "title": "Головоломка",
                "puzzleMechanic": "simultaneous_levers",
                "config": {
                    "leverCount": 4,
                    "timeWindowSeconds": 3.0,
                    "rounds": 1
                }
            },
            {
                "stageId": "stage_3",
                "type": "combat",
                "title": "Босс",
                "bossKey": ""
            }
        ],
        "loot": {
            "guaranteed": [],
            "randomPool": []
        }
    })
}

// ─── Helpers ──────────────────────────────────────────────────────────────────

fn find_raid_config_dirs(mod_path: &Path) -> Vec<PathBuf> {
    let mut dirs = Vec::new();

    // Check assets/<domain>/config/raids/
    for asset_dir in loader::get_asset_dirs(mod_path) {
        let raids_path = asset_dir.join("config").join("raids");
        if raids_path.is_dir() {
            dirs.push(raids_path);
        }
    }

    // Also check raidpacks/ directory (for the main framework project)
    let raidpacks = mod_path.join("raidpacks");
    if raidpacks.is_dir() {
        if let Ok(entries) = fs::read_dir(&raidpacks) {
            for entry in entries.flatten() {
                if entry.file_type().map_or(false, |t| t.is_dir()) {
                    let pack_raids = find_raid_config_dirs(&entry.path());
                    dirs.extend(pack_raids);
                }
            }
        }
    }

    dirs
}

fn find_or_create_raids_dir(mod_path: &Path) -> Result<PathBuf, String> {
    // Try to find existing raids dir
    let existing = find_raid_config_dirs(mod_path);
    if let Some(first) = existing.into_iter().next() {
        return Ok(first);
    }

    // Create one in the first asset dir
    let asset_dirs = loader::get_asset_dirs(mod_path);
    if let Some(asset) = asset_dirs.into_iter().next() {
        let raids_dir = asset.join("config").join("raids");
        fs::create_dir_all(&raids_dir)
            .map_err(|e| format!("Failed to create raids dir: {}", e))?;
        return Ok(raids_dir);
    }

    Err("No assets directory found in mod path".to_string())
}
