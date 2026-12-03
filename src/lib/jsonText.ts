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
  // Same lenient JSON as loader::relax_json: comments, trailing commas,
  // single-quoted strings, and unquoted object keys (the VS asset JSON5 dialect).
  const chars = Array.from(input);
  let out = "";
  let i = 0;
  let inString = false;
  let pendingComma: number | undefined;
  const identStart = (c: string) => /^[A-Za-z_$]$/.test(c);
  const identPart = (c: string) => /^[A-Za-z0-9_$-]$/.test(c);

  while (i < chars.length) {
    const c = chars[i];
    if (inString) {
      out += c;
      if (c === "\\" && i + 1 < chars.length) { out += chars[i + 1]; i += 2; continue; }
      if (c === '"') inString = false;
      i++;
      continue;
    }

    if (c === "/" && chars[i + 1] === "/") {
      while (i < chars.length && chars[i] !== "\n") i++;
      out += " ";
    } else if (c === "/" && chars[i + 1] === "*") {
      i += 2;
      while (i + 1 < chars.length && !(chars[i] === "*" && chars[i + 1] === "/")) i++;
      if (i + 1 >= chars.length) return input;
      i += 2;
      out += " ";
      continue;
    } else if (c === ",") {
      pendingComma = out.length;
      out += c;
    } else if (c === "}" || c === "]") {
      if (pendingComma !== undefined) out = out.slice(0, pendingComma) + out.slice(pendingComma + 1);
      pendingComma = undefined;
      out += c;
    } else if (c === "'") {
      pendingComma = undefined;
      out += '"';
      i++;
      while (i < chars.length) {
        const sc = chars[i];
        if (sc === "\\" && i + 1 < chars.length) {
          const next = chars[i + 1];
          if (next === "'") out += "'";
          else { out += "\\"; out += next; }
          i += 2;
        } else if (sc === "'") {
          i++;
          break;
        } else if (sc === '"') {
          out += '\\"';
          i++;
        } else {
          out += sc;
          i++;
        }
      }
      out += '"';
      continue;
    } else if (/\s/.test(c)) {
      out += c;
    } else if (identStart(c)) {
      pendingComma = undefined;
      const start = i;
      while (i < chars.length && identPart(chars[i])) i++;
      let k = i;
      while (k < chars.length) {
        if (/\s/.test(chars[k])) {
          k++;
        } else if (chars[k] === "/" && chars[k + 1] === "/") {
          while (k < chars.length && chars[k] !== "\n") k++;
        } else if (chars[k] === "/" && chars[k + 1] === "*") {
          k += 2;
          while (k + 1 < chars.length && !(chars[k] === "*" && chars[k + 1] === "/")) k++;
          if (k + 1 >= chars.length) break;
          k += 2;
        } else {
          break;
        }
      }
      const isKey = chars[k] === ":";
      if (isKey) out += '"';
      for (let j = start; j < i; j++) out += chars[j];
      if (isKey) out += '"';
      continue;
    } else {
      pendingComma = undefined;
      inString = c === '"';
      out += c;
    }
    i++;
  }
  return out;
}
