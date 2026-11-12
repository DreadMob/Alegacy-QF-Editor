// Brings quest JSON written in the framework's short forms into the long form the editor's forms expect:
//  - action lists as an action string ("notify x; playsound y") or a mix of strings and objects
//  - action-objective "args" as a named object ({ "target": "a:boss", "count": 3 })
// Mirrors ActionStringExecutor.Parse / ActionObjectiveArgs.Resolve in the framework. "$quest" is kept as is
// (the framework resolves it at load). Saving writes the long form, which the framework reads the same way.

import { ACTION_OBJECTIVE_SIGNATURES } from "./generated/frameworkCatalog";

export type ActionLike = { id: string; args?: string[]; [k: string]: unknown };

/** "id arg 'arg with spaces'; id2 ..." → actions. */
export function parseActionString(text: string): ActionLike[] {
  const out: ActionLike[] = [];
  for (const segment of text.split(";")) {
    const tokens = [...segment.trim().matchAll(/'([^']*)'|(\S+)/g)].map((m) => m[1] ?? m[2]);
    if (tokens.length === 0) continue;
    out.push({ id: tokens[0], args: tokens.slice(1) });
  }
  return out;
}

export function normalizeActionList(value: unknown): ActionLike[] | undefined {
  if (value == null) return undefined;
  if (typeof value === "string") return parseActionString(value);
  if (!Array.isArray(value)) return [];
  return value.flatMap((item) =>
    typeof item === "string" ? parseActionString(item) : item && typeof item === "object" ? [item as ActionLike] : []
  );
}

const text = (v: unknown) => (typeof v === "boolean" ? (v ? "true" : "false") : String(v));

/** Named args → positional, same rules as the framework. Unknown objectives / errors keep the object (error returned). */
export function resolveNamedArgs(
  id: string,
  objectiveId: string | undefined,
  named: Record<string, unknown>
): { args: string[] | null; error?: string } {
  const signature = ACTION_OBJECTIVE_SIGNATURES[id?.toLowerCase()];
  if (!signature) return { args: null, error: "named args are not supported for this objective" };

  const lookup = new Map(Object.entries(named).map(([k, v]) => [k.toLowerCase(), v]));
  const used = new Set<string>();
  const args: string[] = [];
  let skipped: string | null = null;

  for (const raw of signature) {
    const rest = raw.startsWith("...");
    const spec = rest ? raw.slice(3) : raw;
    const shiftable = spec.endsWith("~");
    const optional = shiftable || spec.endsWith("?");
    const eq = spec.indexOf("=");
    const name = optional ? spec.replace(/[?~]$/, "") : eq >= 0 ? spec.slice(0, eq) : spec;
    const fallback = eq >= 0 ? spec.slice(eq + 1) : null;
    const key = name.toLowerCase();
    const token = lookup.get(key);
    if (token !== undefined) used.add(key);

    if (rest) {
      if (Array.isArray(token)) args.push(...token.map(text));
      else if (token !== undefined) args.push(text(token));
      else return { args: null, error: `missing '${name}'` };
      continue;
    }

    const value =
      token !== undefined ? text(token)
      : name === "questId" ? "$quest"
      : name === "objectiveId" && objectiveId ? objectiveId
      : fallback;
    if (value == null) {
      if (shiftable) continue;
      if (optional) { skipped ??= name; continue; }
      return { args: null, error: `missing '${name}'` };
    }
    if (skipped) return { args: null, error: `'${name}' needs '${skipped}' too` };
    args.push(value);
  }

  const unknown = [...lookup.keys()].filter((k) => !used.has(k));
  if (unknown.length) return { args: null, error: `unknown arg(s) ${unknown.join(", ")}` };
  return { args };
}

function normalizeObjectives(list: unknown): void {
  if (!Array.isArray(list)) return;
  for (const ao of list) {
    if (!ao || typeof ao !== "object") continue;
    const a = ao as ActionLike & { objectiveId?: string };
    if (a.args && !Array.isArray(a.args) && typeof a.args === "object") {
      const { args } = resolveNamedArgs(a.id, a.objectiveId, a.args as Record<string, unknown>);
      if (args) a.args = args;
    }
  }
}

const ACTION_KEYS = ["onAcceptedActions", "actionRewards", "onStageCompleteActions"] as const;
const OBJECTIVE_LISTS = ["gatherObjectives", "killObjectives", "blockPlaceObjectives", "blockBreakObjectives", "interactObjectives"];

function normalizeScope(scope: Record<string, any>): void {
  for (const key of ACTION_KEYS) {
    if (key in scope) scope[key] = normalizeActionList(scope[key]) ?? [];
  }
  normalizeObjectives(scope.actionObjectives);
  for (const listKey of OBJECTIVE_LISTS) {
    for (const o of Array.isArray(scope[listKey]) ? scope[listKey] : []) {
      if (o && "actionRewards" in o) o.actionRewards = normalizeActionList(o.actionRewards) ?? [];
    }
  }
}

/** Mutates and returns the quest. */
export function normalizeQuest<T>(quest: T): T {
  if (!quest || typeof quest !== "object") return quest;
  const q = quest as Record<string, any>;
  normalizeScope(q);
  for (const stage of Array.isArray(q.stages) ? q.stages : []) {
    if (stage && typeof stage === "object") normalizeScope(stage);
  }
  return quest;
}

/** Actions → "id arg 'arg with spaces'; id2 ..." (inverse of parseActionString; empty args are quoted). */
export function serializeActionString(actions: { id: string; args?: string[] }[]): string {
  const quote = (a: string) => (a === "" || /\s/.test(a)) && !a.includes("'") ? `'${a}'` : a;
  return actions
    .filter((a) => a.id)
    .map((a) => [a.id, ...(a.args ?? []).map((x) => quote(String(x)))].join(" "))
    .join("; ");
}
