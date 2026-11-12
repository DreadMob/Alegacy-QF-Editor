// JSON-schema helpers of the generic config form (SchemaField.svelte): which input a value gets, what a new
// value looks like, and the few checks the form shows. Only the draft-07 subset the framework schemas use.

export type Schema = Record<string, any>;
export type FieldKind = "object" | "map" | "array" | "string" | "number" | "integer" | "boolean" | "enum" | "json";

/** JSON type of a value as a schema names it; "undefined" for a missing key. */
export function valueType(v: unknown): string {
  if (v === undefined) return "undefined";
  if (v === null) return "null";
  if (Array.isArray(v)) return "array";
  if (typeof v === "number") return Number.isInteger(v) ? "integer" : "number";
  return typeof v;
}

const fits = (type: string, v: unknown) => {
  const vt = valueType(v);
  return type === vt || (type === "number" && vt === "integer");
};

/** `$ref` into the root's definitions/$defs, and `allOf` merged into one schema. */
export function resolve(schema: Schema | undefined, root: Schema, depth = 0): Schema {
  if (!schema || typeof schema !== "object" || depth > 20) return {};
  let s = schema;
  if (typeof s.$ref === "string" && s.$ref.startsWith("#/")) {
    const target = s.$ref.slice(2).split("/").reduce((node: any, part: string) => node?.[part.replace(/~1/g, "/").replace(/~0/g, "~")], root);
    const { $ref, ...rest } = s;
    s = { ...resolve(target, root, depth + 1), ...rest };
  }
  if (s.if) {
    const { if: cond, then, else: otherwise, ...rest } = s;
    s = { ...rest, $conditionals: [...(rest.$conditionals ?? []), { if: cond, then, else: otherwise }] };
  }
  if (Array.isArray(s.allOf)) {
    const { allOf, ...rest } = s;
    s = allOf.reduce((acc: Schema, part: Schema) => {
      // if/then parts depend on the value: kept aside and applied by effective()
      if (part && typeof part === "object" && part.if) return { ...acc, $conditionals: [...(acc.$conditionals ?? []), part] };
      return merge(acc, resolve(part, root, depth + 1));
    }, rest);
  }
  return s;
}

function merge(a: Schema, b: Schema): Schema {
  return {
    ...a, ...b,
    properties: { ...a.properties, ...b.properties },
    required: [...new Set([...(a.required ?? []), ...(b.required ?? [])])],
    $conditionals: [...(a.$conditionals ?? []), ...(b.$conditionals ?? [])],
  };
}

/** The value satisfies an `if` schema: the const/enum/required checks the framework schemas use there. */
function matchesIf(cond: Schema, value: unknown, root: Schema): boolean {
  const c = resolve(cond, root);
  if (c.const !== undefined) return JSON.stringify(c.const) === JSON.stringify(value);
  if (Array.isArray(c.enum)) return c.enum.some((e: unknown) => JSON.stringify(e) === JSON.stringify(value));
  if (valueType(value) !== "object") return !c.properties && !c.required;
  const obj = value as Record<string, unknown>;
  if ((c.required ?? []).some((k: string) => !(k in obj))) return false;
  return Object.entries(c.properties ?? {}).every(([k, sub]) => !(k in obj) || matchesIf(sub as Schema, obj[k], root));
}

/** Applies the if/then/else parts that hold for this value. */
function applyConditionals(s: Schema, value: unknown, root: Schema): Schema {
  const conds: Schema[] = s.$conditionals ?? [];
  if (!conds.length) return s;
  let out: Schema = { ...s, $conditionals: [] };
  for (const c of conds) {
    const branch = matchesIf(c.if, value, root) ? c.then : c.else;
    if (branch) out = merge(out, resolve(branch, root));
  }
  return out;
}

/** Types a schema allows (from `type`, else guessed from enum/properties/items). */
export function typesOf(s: Schema): string[] {
  if (Array.isArray(s.type)) return s.type;
  if (typeof s.type === "string") return [s.type];
  if (s.const !== undefined) return [valueType(s.const)];
  if (s.properties || s.additionalProperties && typeof s.additionalProperties === "object") return ["object"];
  if (s.items) return ["array"];
  if (Array.isArray(s.enum)) return [...new Set(s.enum.map(valueType))] as string[];
  return [];
}

/** The `oneOf`/`anyOf` branch that fits the value (the first one for a missing value), or the schema itself. */
export function effective(schema: Schema | undefined, root: Schema, value: unknown): Schema {
  const s = resolve(schema, root);
  const branches = s.oneOf ?? s.anyOf;
  if (!Array.isArray(branches)) return applyConditionals(s, value, root);
  const { oneOf, anyOf, ...outer } = s;
  // a branch without its own type ({required: [...]}) keeps the outer one
  const resolved = branches.map((b: Schema) => { const r = resolve(b, root); return typesOf(r).length ? r : { ...r, type: outer.type ?? typesOf(outer) }; });
  const pick = value === undefined
    ? resolved.find((b) => !typesOf(b).includes("null")) ?? resolved[0]
    : resolved.find((b) => typesOf(b).some((t) => fits(t, value)) && (valueType(value) !== "object" || !b.required || b.required.every((k: string) => k in (value as object))))
      ?? resolved.find((b) => typesOf(b).some((t) => fits(t, value)));
  return pick ? applyConditionals(merge(outer, { ...pick, description: pick.description ?? outer.description }), value, root) : { ...outer, $unmatched: true };
}

/** Which input the form draws for this schema and value. */
export function kindOf(s: Schema, value: unknown): FieldKind {
  if (s.$unmatched) return "json";
  if (Array.isArray(s.enum) && s.enum.every((e: unknown) => ["string", "number", "integer", "boolean"].includes(valueType(e)))
    && (value === undefined || s.enum.some((e: unknown) => e === value))) return "enum";
  const types = typesOf(s).filter((t) => t !== "null");
  const type = value === undefined ? types[0] : types.find((t) => fits(t, value));
  switch (type) {
    case "object":
      if (s.properties) return "object";
      if (s.additionalProperties && typeof s.additionalProperties === "object") return "map";
      return "json";
    case "array": return "array";
    case "string": case "number": case "integer": case "boolean": return type;
    default: return "json";
  }
}

/** A fresh value for a new field or list entry: the schema default, else an empty value with required fields filled. */
export function defaultFor(schema: Schema | undefined, root: Schema): any {
  const s = effective(schema, root, undefined);
  if (s.default !== undefined) return structuredClone(s.default);
  if (Array.isArray(s.enum) && s.enum.length) return s.enum[0];
  switch (typesOf(s).find((t) => t !== "null")) {
    case "object": {
      const out: Record<string, any> = {};
      for (const key of s.required ?? []) out[key] = defaultFor(s.properties?.[key], root);
      return out;
    }
    case "array": return [];
    case "number": case "integer": return 0;
    case "boolean": return false;
    case "string": return "";
    default: return null;
  }
}

export interface SchemaIssue { path: string; message: string }

/** Missing required fields, wrong types and values outside an enum, with the path to each. */
export function checkValue(value: unknown, schema: Schema | undefined, root: Schema, path = "", out: SchemaIssue[] = []): SchemaIssue[] {
  const s = effective(schema, root, value);
  if (value === undefined) return out;
  if (s.$unmatched) { out.push({ path: path || "/", message: `fits none of the allowed shapes` }); return out; }
  const types = typesOf(s);
  if (types.length && !types.some((t) => fits(t, value))) {
    out.push({ path: path || "/", message: `expected ${types.join(" | ")}, got ${valueType(value)}` });
    return out;
  }
  if (Array.isArray(s.enum) && !s.enum.some((e: unknown) => JSON.stringify(e) === JSON.stringify(value))) {
    out.push({ path: path || "/", message: `not one of ${s.enum.map((e: unknown) => JSON.stringify(e)).join(", ")}` });
  }
  if (valueType(value) === "object") {
    const obj = value as Record<string, unknown>;
    for (const key of s.required ?? []) if (!(key in obj)) out.push({ path: `${path}/${key}`, message: "required" });
    for (const [key, v] of Object.entries(obj)) {
      const sub = s.properties?.[key] ?? (typeof s.additionalProperties === "object" ? s.additionalProperties : undefined);
      if (sub) checkValue(v, sub, root, `${path}/${key}`, out);
    }
  } else if (Array.isArray(value) && s.items && !Array.isArray(s.items)) {
    value.forEach((v, i) => checkValue(v, s.items, root, `${path}/${i}`, out));
  }
  return out;
}
