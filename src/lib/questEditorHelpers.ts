// Small display helpers of the quest editor and its cards.
import { ACTION_OBJECTIVE_SIGNATURES } from "./generated/frameworkCatalog";

/** Emoji for an action-objective id. */
export function objectiveIcon(id: string): string {
  if (["walkdistance","reachwaypoint","inland","landgate"].includes(id)) return "🗺️";
  if (["randomkill","killnear","killactiontarget","killwithweapon","timedkill","killactiveencounter"].includes(id)) return "⚔️";
  if (["hasitem","wearing","randomitem"].includes(id)) return "🎒";
  if (["interactat","interactcount","interactwithentity"].includes(id)) return "👆";
  if (["timeofday","timer"].includes(id)) return "⏰";
  if (["checkvariable","hasattribute"].includes(id)) return "🔍";
  if (["harvestcrop","mineblock","placeblock","fishcatch","craftitem","smeltitem"].includes(id)) return "⛏️";
  if (["temporalstorm"].includes(id)) return "🌩️";
  if (["sequence"].includes(id)) return "📋";
  return "📌";
}

/** Placeholder for an action-objective arg: its name from the framework signature (questId, count, ...). */
export function objectiveArgName(id: string, idx: number): string {
  const sig = ACTION_OBJECTIVE_SIGNATURES[id?.toLowerCase()];
  if (!sig?.length) return "";
  const last = sig[sig.length - 1];
  const raw = sig[idx] ?? (last.startsWith("...") ? last : "");
  return raw.replace(/^\.\.\./, "").replace(/=.*$/, "").replace(/[?~]$/, "");
}
