use serde::Serialize;
use std::fs;
use std::path::{Path, PathBuf};
use walkdir::WalkDir;

#[derive(Serialize, Clone)]
pub struct ShapeEntry {
    pub domain: String,
    pub path: String,
    pub category: String,
    pub name: String,
}

/// Scan a directory (e.g. VS game folder or mod folder) for entity shape files.
/// Returns shape paths in VS format: "domain:entity/lore/drifter/surface"
#[tauri::command]
pub fn scan_shapes(root_path: String) -> Result<Vec<ShapeEntry>, String> {
    let root = Path::new(&root_path);
    if !root.is_dir() {
        return Err(format!("Directory not found: {}", root_path));
    }

    let assets_path = root.join("assets");
    if !assets_path.is_dir() {
        return Err(format!("No assets/ folder found in: {}", root_path));
    }

    let mut results = Vec::new();

    // Scan each domain directory (game, survival, albase, etc.)
    if let Ok(domain_dirs) = fs::read_dir(&assets_path) {
        for domain_entry in domain_dirs.flatten() {
            if !domain_entry.file_type().map_or(false, |t| t.is_dir()) {
                continue;
            }
            let domain = domain_entry
                .file_name()
                .to_string_lossy()
                .to_string();
            let shapes_path = domain_entry.path().join("shapes").join("entity");

            if !shapes_path.is_dir() {
                continue;
            }

            // Walk all .json files under shapes/entity/
            for entry in WalkDir::new(&shapes_path)
                .into_iter()
                .flatten()
                .filter(|e| {
                    e.file_type().is_file()
                        && e.path().extension().map_or(false, |ext| ext == "json")
                })
            {
                let path = entry.path();
                // Get relative path from shapes/ (e.g. "entity/lore/drifter/surface")
                let rel_from_shapes = path
                    .strip_prefix(shapes_path.parent().unwrap_or(&shapes_path))
                    .unwrap_or(path);
                let shape_path = rel_from_shapes
                    .to_string_lossy()
                    .replace('\\', "/")
                    .trim_end_matches(".json")
                    .to_string();

                // Build category from the path structure
                // e.g. "entity/lore/drifter/surface" -> category="lore/drifter", name="surface"
                // e.g. "entity/humanoid/seraph-faceless" -> category="humanoid", name="seraph-faceless"
                // e.g. "entity/animal/mammal/wolf/wolf-male" -> category="animal/mammal/wolf", name="wolf-male"
                let parts: Vec<&str> = shape_path.split('/').collect();
                let (category, name) = if parts.len() >= 4 {
                    (
                        parts[1..parts.len() - 1].join("/"),
                        parts[parts.len() - 1].to_string(),
                    )
                } else if parts.len() >= 3 {
                    (
                        parts[1..parts.len() - 1].join("/"),
                        parts[parts.len() - 1].to_string(),
                    )
                } else if parts.len() == 2 {
                    (
                        parts[1].to_string(),
                        parts[1].to_string(),
                    )
                } else {
                    ("misc".to_string(), shape_path.clone())
                };

                results.push(ShapeEntry {
                    domain: domain.clone(),
                    path: format!("{}:{}", domain, shape_path),
                    category,
                    name,
                });
            }
        }
    }

    // Sort by category then name
    results.sort_by(|a, b| {
        a.category
            .cmp(&b.category)
            .then_with(|| a.name.cmp(&b.name))
    });

    Ok(results)
}

/// Try to find the Vintage Story game installation path.
/// Checks common locations on Windows.
#[tauri::command]
pub fn find_vs_game_path() -> Option<String> {
    let candidates: Vec<PathBuf> = vec![
        // Common VS install locations on Windows
        PathBuf::from(r"C:\Program Files\Vintage Story"),
        PathBuf::from(r"C:\Program Files (x86)\Vintage Story"),
        PathBuf::from(r"D:\Games\Vintage Story"),
        PathBuf::from(r"D:\Vintage Story"),
        PathBuf::from(r"E:\Games\Vintage Story"),
        PathBuf::from(r"E:\Vintage Story"),
        // Steam locations
        PathBuf::from(r"C:\Program Files (x86)\Steam\steamapps\common\Vintage Story"),
        PathBuf::from(r"D:\Steam\steamapps\common\Vintage Story"),
        PathBuf::from(r"E:\Steam\steamapps\common\Vintage Story"),
    ];

    for candidate in &candidates {
        if candidate.join("assets").is_dir() {
            return Some(candidate.to_string_lossy().to_string());
        }
    }

    None
}
