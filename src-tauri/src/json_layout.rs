//! Minimal-diff JSON saving: parts of a file whose value did not change are written back exactly as
//! they were (inline arrays, `0.20`, comments inside them); only changed parts get the pretty layout.

use serde_json::Value;

/// Where a value sits in the original text.
pub struct Node {
    start: usize,
    end: usize,
    kind: Kind,
}

impl Node {
    /// Byte range of the value in the text it was parsed from.
    pub fn bounds(&self) -> (usize, usize) { (self.start, self.end) }
}

enum Kind {
    Object(Vec<(String, Node)>),
    Array(Vec<Node>),
    Scalar,
}

/// Spans of every value in `text` (comments and trailing commas allowed). None if it is not JSON.
pub fn parse(text: &str) -> Option<Node> {
    let mut p = Parser { s: text.as_bytes(), i: 0 };
    p.ws();
    let node = p.value()?;
    p.ws();
    (p.i == p.s.len()).then_some(node)
}

struct Parser<'a> {
    s: &'a [u8],
    i: usize,
}

impl Parser<'_> {
    fn ws(&mut self) {
        loop {
            while self.i < self.s.len() && (self.s[self.i] as char).is_ascii_whitespace() { self.i += 1; }
            if self.s[self.i..].starts_with(b"//") {
                while self.i < self.s.len() && self.s[self.i] != b'\n' { self.i += 1; }
            } else if self.s[self.i..].starts_with(b"/*") {
                self.i += 2;
                while self.i < self.s.len() && !self.s[self.i..].starts_with(b"*/") { self.i += 1; }
                self.i = (self.i + 2).min(self.s.len());
            } else {
                return;
            }
        }
    }

    fn string(&mut self) -> Option<()> {
        if self.s.get(self.i) != Some(&b'"') { return None; }
        self.i += 1;
        while self.i < self.s.len() {
            match self.s[self.i] {
                b'\\' => self.i += 2,
                b'"' => { self.i += 1; return Some(()); }
                _ => self.i += 1,
            }
        }
        None
    }

    fn value(&mut self) -> Option<Node> {
        let start = self.i;
        let kind = match *self.s.get(self.i)? {
            b'{' => {
                self.i += 1;
                let mut members = Vec::new();
                loop {
                    self.ws();
                    if self.s.get(self.i) == Some(&b'}') { self.i += 1; break; }
                    let ks = self.i;
                    self.string()?;
                    let key: String = serde_json::from_slice(&self.s[ks..self.i]).ok()?;
                    self.ws();
                    if self.s.get(self.i) != Some(&b':') { return None; }
                    self.i += 1;
                    self.ws();
                    members.push((key, self.value()?));
                    self.ws();
                    match self.s.get(self.i) {
                        Some(b',') => self.i += 1,
                        Some(b'}') => { self.i += 1; break; }
                        _ => return None,
                    }
                }
                Kind::Object(members)
            }
            b'[' => {
                self.i += 1;
                let mut items = Vec::new();
                loop {
                    self.ws();
                    if self.s.get(self.i) == Some(&b']') { self.i += 1; break; }
                    items.push(self.value()?);
                    self.ws();
                    match self.s.get(self.i) {
                        Some(b',') => self.i += 1,
                        Some(b']') => { self.i += 1; break; }
                        _ => return None,
                    }
                }
                Kind::Array(items)
            }
            b'"' => { self.string()?; Kind::Scalar }
            _ => {
                while self.i < self.s.len() && !matches!(self.s[self.i], b',' | b'}' | b']' | b'/') && !(self.s[self.i] as char).is_ascii_whitespace() {
                    self.i += 1;
                }
                if self.i == start { return None; }
                Kind::Scalar
            }
        };
        Some(Node { start, end: self.i, kind })
    }
}

/// `value` laid out like `original` wherever their values agree. `indent` is one level of indentation.
pub fn write(value: &Value, original: &str, node: &Node, indent: &str) -> String {
    let mut out = String::new();
    emit(value, Some(node), original, indent, 0, &mut out);
    out
}

fn same(value: &Value, original: &str, node: &Node) -> bool {
    crate::loader::parse_json_text(&original[node.start..node.end]).map_or(false, |v| loose_eq(&v, value))
}

/// Equal as the game sees it: numbers by value, so `52.0` from the file matches `52` coming back from the
/// editor's JavaScript (which has no separate integer type).
fn loose_eq(a: &Value, b: &Value) -> bool {
    match (a, b) {
        (Value::Number(x), Value::Number(y)) => x == y || x.as_f64() == y.as_f64(),
        (Value::Array(x), Value::Array(y)) => x.len() == y.len() && x.iter().zip(y).all(|(p, q)| loose_eq(p, q)),
        (Value::Object(x), Value::Object(y)) => {
            x.len() == y.len() && x.keys().eq(y.keys()) && x.iter().all(|(k, v)| y.get(k).map_or(false, |w| loose_eq(v, w)))
        }
        _ => a == b,
    }
}

fn pad(out: &mut String, indent: &str, level: usize) {
    for _ in 0..level { out.push_str(indent); }
}

fn emit(value: &Value, node: Option<&Node>, original: &str, indent: &str, level: usize, out: &mut String) {
    if let Some(n) = node {
        if same(value, original, n) {
            out.push_str(&original[n.start..n.end]);
            return;
        }
    }
    match value {
        Value::Object(map) if !map.is_empty() => {
            let old = match node.map(|n| &n.kind) { Some(Kind::Object(m)) => Some(m), _ => None };
            out.push_str("{\n");
            for (i, (key, v)) in map.iter().enumerate() {
                pad(out, indent, level + 1);
                out.push_str(&serde_json::to_string(key).unwrap_or_default());
                out.push_str(": ");
                let child = old.and_then(|m| m.iter().find(|(k, _)| k == key).map(|(_, n)| n));
                emit(v, child, original, indent, level + 1, out);
                if i + 1 < map.len() { out.push(','); }
                out.push('\n');
            }
            pad(out, indent, level);
            out.push('}');
        }
        Value::Array(items) if !items.is_empty() => {
            let old = match node.map(|n| &n.kind) { Some(Kind::Array(a)) => Some(a), _ => None };
            out.push_str("[\n");
            for (i, v) in items.iter().enumerate() {
                pad(out, indent, level + 1);
                emit(v, old.and_then(|a| a.get(i)), original, indent, level + 1, out);
                if i + 1 < items.len() { out.push(','); }
                out.push('\n');
            }
            pad(out, indent, level);
            out.push(']');
        }
        // scalars and empty containers: plain JSON
        other => out.push_str(&serde_json::to_string(other).unwrap_or_default()),
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    const TEXT: &str = "{\n  \"id\": \"a:q\",\n  // keep me\n  \"triggers\": [ \"OnUse\" ],\n  \"glow\": 0.20,\n  \"list\": [1, 2,],\n  \"nested\": { \"a\": 1, \"b\": 2 }\n}";

    #[test]
    fn unchanged_value_writes_the_same_text() {
        let node = parse(TEXT).unwrap();
        let value = crate::loader::parse_json_text(TEXT).unwrap();
        assert_eq!(write(&value, TEXT, &node, "  "), TEXT);
    }

    #[test]
    fn a_change_keeps_the_untouched_parts() {
        let node = parse(TEXT).unwrap();
        let mut value = crate::loader::parse_json_text(TEXT).unwrap();
        value["nested"]["b"] = 3.into();
        value["glow"] = serde_json::json!(0.2); // same number as 0.20, as JavaScript sends it back
        let out = write(&value, TEXT, &node, "  ");
        assert!(out.contains("\"triggers\": [ \"OnUse\" ]"), "{}", out);
        assert!(out.contains("\"glow\": 0.20"), "{}", out);
        assert!(out.contains("\"a\": 1,\n    \"b\": 3"), "{}", out);
        assert_eq!(crate::loader::parse_json_text(&out).unwrap(), value);
    }
}
