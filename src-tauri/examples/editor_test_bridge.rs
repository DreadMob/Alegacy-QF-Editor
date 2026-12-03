//! CLI adapter for browser tests. Dispatches to the same Rust functions as Tauri.
#![allow(dead_code)]

#[path = "../src/json_layout.rs"] mod json_layout;
#[path = "../src/loader.rs"] mod loader;

mod commands {
    pub mod types { include!("../src/commands/types.rs"); }
    pub mod loaders { include!("../src/commands/loaders.rs"); }
    pub mod analytics { include!("../src/commands/analytics.rs"); }
    pub mod advanced_configs { include!("../src/commands/advanced_configs.rs"); }
    pub mod creation_ops { include!("../src/commands/creation_ops.rs"); }
    pub mod file_ops { include!("../src/commands/file_ops.rs"); }
    pub mod pack_builder { include!("../src/commands/pack_builder.rs"); }
    pub mod shape_scanner { include!("../src/commands/shape_scanner.rs"); }
    pub mod snapshots { include!("../src/commands/snapshots.rs"); }

    #[cfg(test)]
    pub use loaders::{load_dialogues, load_npcs, load_quests};
    #[cfg(test)]
    pub use pack_builder::create_quest_pack;
}

use commands::{advanced_configs::*, analytics::*, creation_ops::*, file_ops::*, loaders::*,
    pack_builder::*, shape_scanner::*, snapshots::*};
use serde_json::Value;
use std::io;
use std::path::Path;

fn backup_for_test(path: &Path) -> Result<(), String> {
    let root = std::env::var_os("AQE_TEST_BACKUPS").ok_or("Missing test backup folder")?;
    backup_editor_file(Path::new(&root), path)
}

fn invoke(command: &str, args: &Value) -> Result<Value, String> {
    let text = |key: &str| args[key].as_str().unwrap_or_default().to_owned();
    let pack = || text("modPath");
    let data = || args["data"].clone();
    let optional = |key: &str| args[key].as_str().map(str::to_owned);
    let response = match command {
        "create_quest_pack" => serde_json::to_value(create_quest_pack(text("questsRoot"), text("packName"), text("domain"))?),
        "create_npc_files" => serde_json::to_value(create_npc_files(pack(), text("code"), args["npcData"].clone(),
            args.get("dialogueData").filter(|value| !value.is_null()).cloned())?),
        "create_boss_file" => serde_json::to_value(create_boss_file(pack(), text("code"), data())?),
        "create_encounter_file" => serde_json::to_value(create_encounter_file(pack(), text("id"), data())?),
        "create_quest_file" => serde_json::to_value(create_quest_file(pack(), text("category"), text("id"), data())?),
        "create_json_file" => serde_json::to_value(create_json_file(text("filePath"), data())?),
        "save_json_file" => serde_json::to_value(write_editor_file(&text("filePath"), data(), |path| {
            if args["createBackup"].as_bool().unwrap_or(false) && path.exists() {
                backup_for_test(path)?;
            }
            Ok(())
        })?),
        "delete_json_file" => serde_json::to_value(remove_editor_file(&text("filePath"), backup_for_test)?),
        "read_text_file" => serde_json::to_value(read_text_file(text("filePath"))?),
        "check_file_exists" => serde_json::to_value(check_file_exists(text("filePath"))),
        "export_quest_pack" => serde_json::to_value(export_quest_pack(pack(), text("outputPath"))?),
        "import_json_into_mod" => serde_json::to_value(import_json_into_mod(pack(), text("sourceFilePath"))?),
        "add_localization_key" => serde_json::to_value(add_localization_key(pack(), text("key"), text("defaultValue"))?),
        "load_quest_packs" => serde_json::to_value(load_quest_packs(text("questsRoot"))),
        "resolve_pack_folder" => serde_json::to_value(resolve_pack_folder(text("selected"))),
        "load_quests" => serde_json::to_value(load_quests(pack())),
        "load_npcs" => serde_json::to_value(load_npcs(pack())),
        "load_dialogues" => serde_json::to_value(load_dialogues(pack())),
        "load_bosses" => serde_json::to_value(load_bosses(pack())),
        "load_localization" => serde_json::to_value(load_localization(pack())),
        "load_encounters" => serde_json::to_value(load_encounters(pack())),
        "load_analytics" => serde_json::to_value(load_analytics(pack())?),
        "load_items" => serde_json::to_value(load_items(pack())),
        "load_quality" => serde_json::to_value(load_quality(pack())),
        "get_default_item_config_path" => serde_json::to_value(get_default_item_config_path(pack())?),
        "load_reputation" => serde_json::to_value(load_reputation(pack())),
        "load_misc_configs" => serde_json::to_value(load_misc_configs(pack())),
        "load_runes" => serde_json::to_value(load_runes(pack())),
        "create_runes_file" => serde_json::to_value(create_runes_file(pack(), data(), optional("name"))?),
        "load_seasonpass" => serde_json::to_value(load_seasonpass(pack())),
        "create_seasonpass_file" => serde_json::to_value(create_seasonpass_file(pack(), data())?),
        "load_shops" => serde_json::to_value(load_shops(pack())),
        "load_private_shops" => serde_json::to_value(load_private_shops(pack())),
        "load_achievements" => serde_json::to_value(load_achievements(pack())),
        "load_titles" => serde_json::to_value(load_titles(pack())),
        "load_modifiers" => serde_json::to_value(load_modifiers(pack())),
        "load_progression" => serde_json::to_value(load_progression(pack())),
        "load_challenges" => serde_json::to_value(load_challenges(pack())),
        "load_altars" => serde_json::to_value(load_altars(pack())),
        "load_custom_icons" => serde_json::to_value(load_custom_icons(pack())),
        "load_infogui" => serde_json::to_value(load_infogui(pack())),
        "load_config_set" => serde_json::to_value(load_config_set(pack(), text("name"), args["single"].as_bool())?),
        "load_core_config" => serde_json::to_value(load_core_config(text("frameworkPath"))),
        "load_framework_configs" => serde_json::to_value(load_framework_configs(text("frameworkPath"))),
        "load_pack_read_errors" => serde_json::to_value(load_pack_read_errors(pack())),
        "list_asset_codes" => serde_json::to_value(list_asset_codes(pack())),
        "load_gui_configs" => serde_json::to_value(load_gui_configs(pack())),
        "load_mob_display_names" => serde_json::to_value(load_mob_display_names(pack())),
        "scan_shapes" => serde_json::to_value(scan_shapes(text("rootPath"))?),
        "create_snapshot" => serde_json::to_value(create_snapshot(pack(), text("label"))?),
        "list_snapshots" => serde_json::to_value(list_snapshots(pack())),
        "delete_snapshot" => serde_json::to_value(delete_snapshot(pack(), text("snapshotId"))?),
        "generate_patchnote" => serde_json::to_value(generate_patchnote(pack(), text("fromSnapshot"), optional("toSnapshot"), text("lang"))?),
        "generate_patchnote_from_zip" => serde_json::to_value(generate_patchnote_from_zip(pack(), text("zipPath"), text("lang"))?),
        "save_patchnote_file" => serde_json::to_value(save_patchnote_file(pack(), text("dateIso"), text("content"))?),
        _ => return Err(format!("Unsupported test command: {command}")),
    };
    response.map_err(|error| error.to_string())
}

fn main() -> Result<(), String> {
    let request: Value = serde_json::from_reader(io::stdin().lock()).map_err(|error| error.to_string())?;
    let command = request["command"].as_str().ok_or("Missing test command")?;
    let result = invoke(command, &request["args"])?;
    println!("{result}");
    Ok(())
}
