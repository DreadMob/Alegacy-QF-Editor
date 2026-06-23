mod loader;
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
            load_boss_hunts,
            load_npcs,
            load_dialogues,
            load_hollow_trials,
            load_reputation,
            load_quality,
            load_localization,
            load_misc_configs,
            load_achievements,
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
            // Analytics
            load_analytics,
            // File operations
            save_json_file,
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
            create_boss_hunt_file,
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
            // Raid system
            load_raids,
            load_raid_packs,
            load_raid_analytics,
            validate_raid,
            create_raid_file,
            get_puzzle_mechanics,
            get_stage_types,
            create_raid_pack,
            generate_raid_template,
        ])
        .run(tauri::generate_context!())
        .expect("error while running tauri application");
}
