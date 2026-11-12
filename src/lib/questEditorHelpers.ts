// Small display helpers of the quest editor and its cards.
import { ACTION_OBJECTIVE_SIGNATURES, ACTION_ARG_SIGNATURES } from "./generated/frameworkCatalog";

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

/** Signature entry for arg `idx` (a trailing rest covers every later arg). */
function signatureEntry(sig: string[] | undefined, idx: number): string {
  if (!sig?.length) return "";
  const last = sig[sig.length - 1];
  return sig[idx] ?? (last.startsWith("...") ? last : "");
}

/** Bare arg name of a signature entry: "...mobs" → "mobs", "volume=0.35" → "volume", "slot~" → "slot". */
export function argName(entry: string): string {
  return entry.replace(/^\.\.\./, "").replace(/=.*$/, "").replace(/[?~]$/, "");
}

/** Placeholder for an action-objective arg: its name from the framework signature (questId, count, ...). */
export function objectiveArgName(id: string, idx: number): string {
  return argName(signatureEntry(ACTION_OBJECTIVE_SIGNATURES[id?.toLowerCase()], idx));
}

/** Starting args of a new action objective, laid out by its framework signature: questId and
 * objectiveId filled in, required args empty, optional ones left out. Unknown ids get [questId]. */
export function objectiveSeedArgs(id: string, questId: string): string[] {
  const sig = ACTION_OBJECTIVE_SIGNATURES[id?.toLowerCase()];
  if (!sig?.length) return [questId];
  const args: string[] = [];
  for (const entry of sig) {
    if (entry.startsWith("...") || /[?~]$/.test(entry)) break;
    const name = argName(entry);
    const def = entry.match(/=(.*)$/);
    args.push(name === "questId" ? questId : name === "objectiveId" ? id : def ? def[1] : "");
  }
  return args.length ? args : [""];
}

/** Framework signature of a quest action (QuestActionArgs), or undefined for an unknown id. */
export function actionSignature(id: string): string[] | undefined {
  return ACTION_ARG_SIGNATURES[id?.toLowerCase()];
}

/** Placeholder for a quest action arg: name, plus "= default" or "(optional)" marks. */
export function actionArgPlaceholder(id: string, idx: number): string {
  const entry = signatureEntry(actionSignature(id), idx);
  if (!entry) return "";
  const def = entry.match(/=(.*)$/);
  return def ? `${argName(entry)}=${def[1]}` : argName(entry) + (/[?~]$/.test(entry) ? "?" : "");
}
