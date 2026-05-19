use super::loaders::{pub_load_items, pub_load_bosses, pub_load_quests, pub_load_boss_hunts};
use super::types::Analytics;
use std::collections::HashMap;

#[tauri::command]
pub fn load_analytics(mod_path: String) -> Result<Analytics, String> {
    let items = pub_load_items(&mod_path);
    let bosses = pub_load_bosses(&mod_path);
    let quests = pub_load_quests(&mod_path);
    let boss_hunts = pub_load_boss_hunts(&mod_path);

    let boss_hp_values: Vec<f64> = bosses.iter()
        .filter_map(|b| b.data.pointer("/server/behaviors")
            .and_then(|v| v.as_array())
            .and_then(|arr| arr.iter().find(|bh| bh.get("code").and_then(|c| c.as_str()) == Some("health")))
            .and_then(|h| h.get("maxhealth"))
            .and_then(|v| v.as_f64()))
        .filter(|&hp| hp > 0.0 && hp.is_finite())
        .collect();

    let mut quests_by_category: HashMap<String, usize> = HashMap::new();
    for q in &quests { *quests_by_category.entry(q.category.clone()).or_insert(0) += 1; }

    let mut items_by_folder: HashMap<String, usize> = HashMap::new();
    for i in &items { *items_by_folder.entry(i.folder.clone()).or_insert(0) += 1; }

    let mut attr_values: HashMap<String, Vec<f64>> = HashMap::new();
    for i in &items {
        if let Some(attrs) = i.item.get("attributes").and_then(|v| v.as_object()) {
            for (key, val) in attrs {
                if let Some(num) = val.as_f64() {
                    attr_values.entry(key.clone()).or_default().push(num);
                }
            }
        }
    }

    let attribute_usage: HashMap<String, usize> = attr_values.iter().map(|(k, v)| (k.clone(), v.len())).collect();
    let attribute_ranges: HashMap<String, (f64, f64, f64)> = attr_values.iter()
        .filter(|(_, vals)| !vals.is_empty())
        .map(|(k, vals)| {
            let min = vals.iter().cloned().fold(f64::INFINITY, f64::min);
            let max = vals.iter().cloned().fold(f64::NEG_INFINITY, f64::max);
            let avg = vals.iter().sum::<f64>() / vals.len() as f64;
            let safe = |v: f64| if v.is_finite() { v } else { 0.0 };
            (k.clone(), (safe(min), safe(max), safe(avg)))
        }).collect();

    Ok(Analytics {
        item_count: items.len(),
        boss_count: bosses.len(),
        quest_count: quests.len(),
        boss_hunt_count: boss_hunts.len(),
        boss_hp_values,
        quests_by_category,
        items_by_folder,
        attribute_usage,
        attribute_ranges,
    })
}
