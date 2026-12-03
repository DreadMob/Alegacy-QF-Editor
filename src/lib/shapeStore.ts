import { api } from "./fileService";

export interface ShapeEntry {
  domain: string;
  path: string;
  category: string;
  name: string;
}

export interface ShapeGroup {
  category: string;
  shapes: ShapeEntry[];
}

let cachedShapes: ShapeEntry[] | null = null;
let cachedVsPath = "";

export function getVsGamePath(): string {
  return localStorage.getItem("alegacy-vs-path") || "";
}

export function setVsGamePath(path: string) {
  localStorage.setItem("alegacy-vs-path", path);
  cachedShapes = null;
}

export async function loadShapes(modPath?: string): Promise<ShapeEntry[]> {
  const vsPath = getVsGamePath();
  const gameShapes = !vsPath ? [] : cachedShapes && cachedVsPath === vsPath
    ? cachedShapes : await api.scanShapes(vsPath).then(shapes => {
      cachedVsPath = vsPath;
      cachedShapes = shapes;
      return shapes;
    }).catch(() => []);
  const packShapes = modPath && modPath !== vsPath ? await api.scanShapes(modPath).catch(() => []) : [];
  return [...new Map([...gameShapes, ...packShapes].map(shape => [shape.path, shape])).values()];
}

export async function tryAutoDetectVsPath(): Promise<string | null> {
  try {
    const found = await api.findVsGamePath();
    if (found) {
      setVsGamePath(found);
      return found;
    }
  } catch {}
  return null;
}

export function groupShapesByCategory(shapes: ShapeEntry[]): ShapeGroup[] {
  const map = new Map<string, ShapeEntry[]>();
  for (const s of shapes) {
    const key = s.category;
    if (!map.has(key)) map.set(key, []);
    map.get(key)!.push(s);
  }
  return [...map.entries()]
    .map(([category, shapes]) => ({ category, shapes }))
    .sort((a, b) => a.category.localeCompare(b.category));
}

export function clearShapeCache() {
  cachedShapes = null;
}
