use serde::Serialize;
use serde_json::Value;
use std::collections::HashMap;

#[derive(Serialize)]
pub struct PackInfo {
    pub name: String,
    pub path: String,
}

#[derive(Serialize)]
pub struct ItemEntry {
    pub path: String,
    pub folder: String,
    pub item: Value,
}

#[derive(Serialize)]
pub struct BossEntry {
    pub path: String,
    pub folder: String,
    pub data: Value,
}

#[derive(Serialize)]
pub struct ResolvedFolderInfo {
    pub root: Option<String>,
    pub pack: Option<String>,
    pub problem: Option<String>,
}

#[derive(Serialize)]
pub struct QuestEntry {
    pub path: String,
    pub category: String,
    pub data: Value,
}

#[derive(Serialize)]
pub struct NpcEntry {
    pub path: String,
    pub domain: String,
    pub code: String,
    pub quest_giver: Option<Value>,
    pub data: Value,
}

#[derive(Serialize)]
pub struct DialogueEntry {
    pub path: String,
    pub asset_code: String,
    pub domain: String,
    pub data: Value,
}

#[derive(Serialize)]
pub struct LangFile {
    pub path: String,
    pub domain: String,
    pub relative_path: String,
    pub locale: String,
    pub data: Value,
}

#[derive(Serialize)]
pub struct MiscConfigs {
    pub reroll: Option<(String, Value)>,
    pub promo: Option<(String, Value)>,
    pub questlands: Vec<(String, Value)>,
    pub quizzes: Vec<(String, Value)>,
}

#[derive(Serialize)]
pub struct Analytics {
    pub item_count: usize,
    pub boss_count: usize,
    pub quest_count: usize,
    pub boss_hp_values: Vec<f64>,
    pub quests_by_category: HashMap<String, usize>,
    pub items_by_folder: HashMap<String, usize>,
    pub attribute_usage: HashMap<String, usize>,
    pub attribute_ranges: HashMap<String, (f64, f64, f64)>,
}

#[derive(Serialize, Clone)]
pub struct SnapshotInfo {
    pub id: String,
    pub label: String,
    pub timestamp: String,
    pub item_count: usize,
    pub boss_count: usize,
    pub quest_count: usize,
}
