interface Entry {
  path: string;
  data: unknown;
}

/** Refresh files from disk without replacing edits the author still has open. */
export function retainDrafts<T extends Entry>(loaded: T[], current: T[], dirty: ReadonlySet<string>): T[] {
  const drafts = new Map(current.filter(file => dirty.has(file.path)).map(file => [file.path, file]));
  const result = loaded.map(file => {
    const draft = drafts.get(file.path);
    drafts.delete(file.path);
    return draft ?? file;
  });
  return [...result, ...drafts.values()];
}

/** Save a snapshot, keeping a file dirty if it changed again during the write. */
export async function saveDrafts(
  paths: Iterable<string>,
  getEntry: (path: string) => Entry | undefined,
  write: (path: string, data: unknown) => Promise<void>,
  saved: (path: string, data: unknown) => void,
) {
  for (const path of [...paths]) {
    const entry = getEntry(path);
    if (!entry || entry.data === undefined) throw new Error(`The edited file is no longer open: ${path}`);
    const snapshot = JSON.stringify(entry.data);
    const data = JSON.parse(snapshot);
    await write(path, data);
    if (JSON.stringify(getEntry(path)?.data) === snapshot) saved(path, data);
  }
}
