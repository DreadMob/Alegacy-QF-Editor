mod loader;
mod json_layout;
mod commands;

use commands::*;

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .plugin(tauri_plugin_dialog::init())
        .plugin(tauri_plugin_fs::init())
        .invoke_handler(tauri::generate_handler![
            // Loaders
            get_default_quests_root,
            load_quest_packs,
            load_items,
            load_bosses,
            load_quests,
            resolve_pack_folder,
            load_npcs,
            list_asset_codes,
            load_dialogues,
            load_reputation,
            load_quality,
            load_localization,
            load_misc_configs,
            load_achievements,
            load_config_set,
            load_shops,
            load_private_shops,
            load_world_events,
            load_progression,
            load_ranks,
            load_modifiers,
            load_titles,
            load_challenges,
            load_gui_configs,
            load_mob_display_names,
            load_custom_icons,
            load_infogui,
            load_framework_configs,
            load_module_switches,
            load_core_config,
            load_runes,
            load_seasonpass,
            load_encounters,
            load_altars,
            // Analytics
            load_analytics,
            // File operations
            save_json_file,
            backup_folder,
            read_text_file,
            write_text_file,
            create_json_file,
            delete_json_file,
            create_directory,
            check_file_exists,
            // Snapshots & Patchnotes
            create_snapshot,
            list_snapshots,
            delete_snapshot,
            generate_patchnote,
            generate_patchnote_from_zip,
            // Pack builder
            create_quest_pack,
            add_localization_key,
            export_quest_pack,
            // Cross-platform creation/import helpers
            create_quest_file,
            create_boss_file,
            create_npc_files,
            create_runes_file,
            create_seasonpass_file,
            create_questland_file,
            get_default_item_config_path,
            save_patchnote_file,
            import_json_into_mod,
            create_lang_file,
            // Shape scanner
            scan_shapes,
            find_vs_game_path,
        ])
        .run(tauri::generate_context!())
        .expect("error while running tauri application");
}
