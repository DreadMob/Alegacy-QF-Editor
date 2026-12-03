// ─── Undo/Redo History System ────────────────────────────────────────────────

export interface HistoryEntry {
  timestamp: number;
  description: string;
  /** JSON snapshot of the changed data before the change */
  before: string;
  /** JSON snapshot of the changed data after the change */
  after: string;
  /** Path to the file that was changed */
  filePath: string;
  /** Type of entity */
  entityType: "item" | "boss" | "quest" | "npc" | "reputation" | "quality" | "localization" | "config" | "encounter" | "achievement" | "shop" | "raid" | "other";
  /** ID of the entity that was changed */
  entityId: string;
}

const MAX_HISTORY = 100;

let undoStack: HistoryEntry[] = [];
let redoStack: HistoryEntry[] = [];
let listeners: (() => void)[] = [];

export function pushHistory(entry: Omit<HistoryEntry, "timestamp">) {
  undoStack.push({ ...entry, timestamp: Date.now() });
  if (undoStack.length > MAX_HISTORY) undoStack.shift();
  redoStack = []; // Clear redo on new action
  notify();
}

export function undo(): HistoryEntry | null {
  const entry = undoStack.pop();
  if (!entry) return null;
  redoStack.push(entry);
  notify();
  return entry;
}

export function redo(): HistoryEntry | null {
  const entry = redoStack.pop();
  if (!entry) return null;
  undoStack.push(entry);
  notify();
  return entry;
}

export function canUndo(): boolean {
  return undoStack.length > 0;
}

export function canRedo(): boolean {
  return redoStack.length > 0;
}

export function getUndoStack(): readonly HistoryEntry[] {
  return undoStack;
}

export function getRedoStack(): readonly HistoryEntry[] {
  return redoStack;
}

export function forgetHistory(matches: (entry: HistoryEntry) => boolean) {
  undoStack = undoStack.filter(entry => !matches(entry));
  redoStack = redoStack.filter(entry => !matches(entry));
  notify();
}

export function clearHistory() {
  undoStack = [];
  redoStack = [];
  notify();
}

export function subscribe(fn: () => void): () => void {
  listeners.push(fn);
  return () => { listeners = listeners.filter(l => l !== fn); };
}

function notify() {
  for (const fn of listeners) fn();
}
