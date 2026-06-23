// Subscribes to the global "editor-save" CustomEvent dispatched from App.svelte on Ctrl+S.
// Usage inside a Svelte component: $effect(() => onEditorSave(save));
export function onEditorSave(saveFn: () => void | Promise<void>) {
  const handler = () => { saveFn(); };
  document.addEventListener("editor-save", handler);
  return () => document.removeEventListener("editor-save", handler);
}
