mod loader;
mod commands;

use commands::*;

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .plugin(tauri_plugin_dialog::init())
        .plugin(tauri_plugin_fs::init())
        .invoke_handler(tauri::generate_handler![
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
            load_analytics,
            save_json_file,
            read_text_file,
            write_text_file,
        ])
        .run(tauri::generate_context!())
        .expect("error while running tauri application");
}
