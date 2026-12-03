import { untrack } from "svelte";

type Save = () => void | Promise<void>;

const editors = new Map<Save, boolean>();
const listeners = new Set<() => void>();

export function editorHasUnsavedChanges() {
  return [...editors.values()].some(Boolean);
}

export function onEditorChange(listener: () => void) {
  listeners.add(listener);
  return () => { listeners.delete(listener); };
}

function notify() {
  untrack(() => { for (const listener of listeners) listener(); });
}

// Register from a Svelte effect so the application sees the current editor's dirty state.
export function onEditorSave(save: Save, dirty: boolean) {
  const handler = () => save();
  editors.set(handler, dirty);
  notify();
  return () => {
    editors.delete(handler);
    notify();
  };
}

export async function saveActiveEditors() {
  await Promise.all([...editors.keys()].map(save => save()));
}
