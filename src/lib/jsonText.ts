// JSON text helpers shared by the editors (no Tauri imports, so tests can load it).
/**
 * JSON as the game reads it: strict first, then without `//` / `/* *\/` comments and trailing commas
 * (same rules as loader::parse_json_text on the Rust side). A leading BOM is ignored.
 */
export function parseJsonText(text: string): any {
  const src = text.replace(/^\uFEFF/, "");
  try { return JSON.parse(src); } catch (strict) {
    try { return JSON.parse(relaxJson(src)); } catch { throw strict; }
  }
}

export function relaxJson(input: string): string {
  let out = "";
  let inString = false;
  for (let i = 0; i < input.length; i++) {
    const c = input[i];
    if (inString) {
      out += c;
      if (c === "\\" && i + 1 < input.length) { out += input[++i]; continue; }
      if (c === '"') inString = false;
      continue;
    }
    if (c === '"') { inString = true; out += c; }
    else if (c === "/" && input[i + 1] === "/") { while (i < input.length && input[i] !== "\n") i++; out += "\n"; }
    else if (c === "/" && input[i + 1] === "*") { i += 2; while (i + 1 < input.length && !(input[i] === "*" && input[i + 1] === "/")) i++; i++; }
    else if (c === ",") { let j = i + 1; while (j < input.length && /\s/.test(input[j])) j++; if (input[j] !== "}" && input[j] !== "]") out += c; }
    else out += c;
  }
  return out;
}
