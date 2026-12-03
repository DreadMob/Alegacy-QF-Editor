// ─── Centralized dirty + history layer ─────────────────────────────────────
// Each editor keeps editing its own model. On every change it calls
// recordChange(path, ...) — the store diffs the whole-file JSON snapshot and
// pushes a HistoryEntry when the data actually changed. Undo/redo then apply
// snapshots back through the `editor-history` CustomEvent.

import { pushHistory, type HistoryEntry } from "./history";

type EntityType = HistoryEntry["entityType"];

const snapshots = new Map<string, string>(); // filePath -> last recorded JSON
const dirtyTargets = new Set<string>(); // filePath (or multi-file editor scope) -> changed and not saved
let suppress = false; // set while applying an undo/redo entry

function json(data: unknown): string {
  try {
    return JSON.stringify(data);
  } catch {
    return "";
  }
}

/** Seed the baseline for a file (after load). Without this the first
 *  recordChange would push an entry whose "before" equals "after". */
export function seedSnapshot(filePath: string, data: unknown) {
  snapshots.set(filePath, json(data));
}

/** Record a mutation. Call AFTER mutating the in-memory model. */
export function recordChange(
  filePath: string,
  entityType: EntityType,
  entityId: string,
  data: unknown,
  description?: string
) {
  const after = json(data);
  const before = snapshots.get(filePath);
  snapshots.set(filePath, after);
  if (suppress || before === undefined || before === after) return;
  dirtyTargets.add(filePath);
  pushHistory({
    description: description ?? `${entityType}: ${entityId}`,
    before,
    after,
    filePath,
    entityType,
    entityId,
  });
}

/** Mark the file as persisted — resets the diff baseline so the next edit
 *  produces a clean before/after pair. */
export function markSaved(filePath: string, data: unknown) {
  snapshots.set(filePath, json(data));
  dirtyTargets.delete(filePath);
}

export function dropFile(filePath: string) {
  snapshots.delete(filePath);
  dirtyTargets.delete(filePath);
}

export function resetEditorSnapshots() {
  snapshots.clear();
  dirtyTargets.clear();
}

/** Human-readable names of files (or multi-file editor sections) with unsaved edits. */
export function dirtyTargetLabels(): string[] {
  return [...dirtyTargets].map((target) => {
    const scope = target.split("::");
    if (scope.length > 1 && scope.at(-1)) return scope.at(-1)!;
    const norm = target.replace(/\\/g, "/");
    const assets = norm.indexOf("/assets/");
    if (assets >= 0) return norm.slice(assets + 1);
    const parts = norm.split("/").filter(Boolean);
    return parts.slice(-3).join("/") || norm;
  });
}

/** The snapshot an editor should apply for a history entry.
 *  Returns null when the entry doesn't concern this file. */
export function snapshotFor(
  entry: HistoryEntry,
  direction: "undo" | "redo",
  filePath: string
): unknown | null {
  if (entry.filePath !== filePath) return null;
  suppress = true;
  try {
    const text = direction === "undo" ? entry.before : entry.after;
    const data = JSON.parse(text);
    snapshots.set(filePath, text);
    dirtyTargets.add(filePath);
    return data;
  } finally {
    suppress = false;
  }
}

/** Subscribe inside a Svelte component:
 *    $effect(() => onEditorHistory((entry, dir) => { ... }));
 *  The handler should apply snapshotFor() results into its model. */
export function onEditorHistory(
  handler: (entry: HistoryEntry, direction: "undo" | "redo") => void
) {
  const undo = (e: Event) =>
    handler((e as CustomEvent<HistoryEntry>).detail, "undo");
  const redo = (e: Event) =>
    handler((e as CustomEvent<HistoryEntry>).detail, "redo");
  document.addEventListener("editor-undo", undo);
  document.addEventListener("editor-redo", redo);
  return () => {
    document.removeEventListener("editor-undo", undo);
    document.removeEventListener("editor-redo", redo);
  };
}
