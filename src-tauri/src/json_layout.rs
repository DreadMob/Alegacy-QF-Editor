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
    p.ws()?;
    let node = p.value()?;
    p.ws()?;
    (p.i == p.s.len()).then_some(node)
}

struct Parser<'a> {
    s: &'a [u8],
    i: usize,
}

impl Parser<'_> {
    fn ws(&mut self) -> Option<()> {
        loop {
            while self.i < self.s.len() && (self.s[self.i] as char).is_ascii_whitespace() { self.i += 1; }
            if self.s[self.i..].starts_with(b"//") {
                while self.i < self.s.len() && self.s[self.i] != b'\n' { self.i += 1; }
            } else if self.s[self.i..].starts_with(b"/*") {
                self.i += 2;
                while self.i < self.s.len() && !self.s[self.i..].starts_with(b"*/") { self.i += 1; }
                if !self.s[self.i..].starts_with(b"*/") { return None; }
                self.i += 2;
            } else {
                return Some(());
            }
        }
    }

    fn string(&mut self) -> Option<()> {
        let quote = *self.s.get(self.i)?;
        if quote != b'"' && quote != b'\'' { return None; }
        self.i += 1;
        while self.i < self.s.len() {
            let b = self.s[self.i];
            if b == b'\\' {
                self.i += 2;
            } else if b == quote {
                self.i += 1;
                return Some(());
            } else {
                self.i += 1;
            }
        }
        None
    }

    fn key(&mut self) -> Option<String> {
        if matches!(self.s.get(self.i), Some(b'"' | b'\'')) {
            let ks = self.i;
            self.string()?;
            let raw = std::str::from_utf8(&self.s[ks..self.i]).ok()?;
            crate::loader::parse_json_text(raw).ok().and_then(|v| v.as_str().map(str::to_string))
        } else {
            let ks = self.i;
            let first = *self.s.get(self.i)?;
            if !(first.is_ascii_alphabetic() || first == b'_' || first == b'$') { return None; }
            while self.i < self.s.len() && (self.s[self.i].is_ascii_alphanumeric() || matches!(self.s[self.i], b'_' | b'$' | b'-')) {
                self.i += 1;
            }
            std::str::from_utf8(&self.s[ks..self.i]).ok().map(str::to_string)
        }
    }

    fn value(&mut self) -> Option<Node> {
        let start = self.i;
        let kind = match *self.s.get(self.i)? {
            b'{' => {
                self.i += 1;
                let mut members = Vec::new();
                loop {
                    self.ws()?;
                    if self.s.get(self.i) == Some(&b'}') { self.i += 1; break; }
                    let key = self.key()?;
                    self.ws()?;
                    if self.s.get(self.i) != Some(&b':') { return None; }
                    self.i += 1;
                    self.ws()?;
                    members.push((key, self.value()?));
                    self.ws()?;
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
                    self.ws()?;
                    if self.s.get(self.i) == Some(&b']') { self.i += 1; break; }
                    items.push(self.value()?);
                    self.ws()?;
                    match self.s.get(self.i) {
                        Some(b',') => self.i += 1,
                        Some(b']') => { self.i += 1; break; }
                        _ => return None,
                    }
                }
                Kind::Array(items)
            }
            b'"' | b'\'' => { self.string()?; Kind::Scalar }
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
    let nl = if original.contains("\r\n") { "\r\n" } else { "\n" };
    let mut out = String::new();
    emit(value, Some(node), original, indent, nl, 0, &mut out);
    out
}

fn same(value: &Value, original: &str, node: &Node) -> bool {
    crate::loader::parse_json_text(&original[node.start..node.end]).is_ok_and(|v| loose_eq(&v, value))
}

/// Equal as the game sees it: numbers by value, so `52.0` from the file matches `52` coming back from the
/// editor's JavaScript (which has no separate integer type), without conflating distinct 64-bit ints > 2^53.
fn loose_eq(a: &Value, b: &Value) -> bool {
    const MAX_EXACT_F64_INT: f64 = 9_007_199_254_740_992.0; // 2^53
    match (a, b) {
        (Value::Number(x), Value::Number(y)) => {
            if x == y { return true; }
            if let (Some(xi), Some(yi)) = (x.as_i64(), y.as_i64()) { return xi == yi; }
            if let (Some(xu), Some(yu)) = (x.as_u64(), y.as_u64()) { return xu == yu; }
            match (x.as_f64(), y.as_f64()) {
                (Some(xf), Some(yf)) if xf.abs() <= MAX_EXACT_F64_INT && yf.abs() <= MAX_EXACT_F64_INT => xf == yf,
                _ => false,
            }
        }
        (Value::Array(x), Value::Array(y)) => x.len() == y.len() && x.iter().zip(y).all(|(p, q)| loose_eq(p, q)),
        (Value::Object(x), Value::Object(y)) => {
            // JavaScript enumerates integer-like object keys numerically, so a round trip through the
            // editor can legitimately arrive in another key order. Object order is not JSON semantics:
            // compare by key and keep the file's original order whenever the values themselves agree.
            x.len() == y.len() && x.iter().all(|(k, v)| y.get(k).is_some_and(|w| loose_eq(v, w)))
        }
        _ => a == b,
    }
}

fn pad(out: &mut String, indent: &str, level: usize) {
    for _ in 0..level { out.push_str(indent); }
}

fn child_bounds(node: &Node) -> Vec<(usize, usize)> {
    match &node.kind {
        Kind::Object(members) => members.iter().map(|(_, n)| (n.start, n.end)).collect(),
        Kind::Array(items) => items.iter().map(|n| (n.start, n.end)).collect(),
        Kind::Scalar => Vec::new(),
    }
}

fn skip_quoted(bytes: &[u8], mut i: usize, end: usize) -> usize {
    let quote = bytes[i];
    i += 1;
    while i < end {
        if bytes[i] == b'\\' {
            i += 2;
        } else if bytes[i] == quote {
            return i + 1;
        } else {
            i += 1;
        }
    }
    end
}

fn collect_comments(text: &str, start: usize, end: usize, comments: &mut Vec<String>) {
    let bytes = text.as_bytes();
    let mut i = start;
    while i < end {
        match bytes[i] {
            b'"' | b'\'' => i = skip_quoted(bytes, i, end),
            b'/' if i + 1 < end && bytes[i + 1] == b'/' => {
                let comment_start = i;
                i += 2;
                while i < end && bytes[i] != b'\n' { i += 1; }
                comments.push(text[comment_start..i].to_string());
            }
            b'/' if i + 1 < end && bytes[i + 1] == b'*' => {
                let comment_start = i;
                i += 2;
                while i + 1 < end && !(bytes[i] == b'*' && bytes[i + 1] == b'/') { i += 1; }
                if i + 1 < end { i += 2; }
                comments.push(text[comment_start..i].to_string());
            }
            _ => i += 1,
        }
    }
}

/// Comments in a container's own trivia, excluding comments inside child values (those travel with
/// the child span when it is copied unchanged). Used only when a structural edit forces a re-layout.
fn direct_comments(original: &str, node: &Node) -> Vec<String> {
    let children = child_bounds(node);
    let mut comments = Vec::new();
    let mut cursor = node.start + 1; // past the opening brace/bracket
    for (start, end) in children {
        collect_comments(original, cursor, start, &mut comments);
        cursor = end;
    }
    collect_comments(original, cursor, node.end.saturating_sub(1), &mut comments);
    comments
}

fn emit_comments(comments: &[String], indent: &str, nl: &str, level: usize, out: &mut String) {
    for comment in comments {
        pad(out, indent, level + 1);
        out.push_str(comment);
        out.push_str(nl);
    }
}

fn emit(value: &Value, node: Option<&Node>, original: &str, indent: &str, nl: &str, level: usize, out: &mut String) {
    if let Some(n) = node {
        if same(value, original, n) {
            out.push_str(&original[n.start..n.end]);
            return;
        }
    }
    match value {
        Value::Object(map) if !map.is_empty() => {
            let old = match node.map(|n| &n.kind) { Some(Kind::Object(m)) => Some(m), _ => None };
            // Same members, possibly in another order (integer-like keys after a JS round trip):
            // replace only the value spans inside the original object. Keys, commas, whitespace and
            // every comment between the members stay byte-for-byte where the author wrote them.
            if let (Some(n), Some(members)) = (node, old) {
                if members.len() == map.len() && members.iter().all(|(key, _)| map.contains_key(key)) {
                    let mut cursor = n.start;
                    for (key, child) in members {
                        out.push_str(&original[cursor..child.start]);
                        if let Some(v) = map.get(key) {
                            emit(v, Some(child), original, indent, nl, level + 1, out);
                        }
                        cursor = child.end;
                    }
                    out.push_str(&original[cursor..n.end]);
                    return;
                }
            }
            let comments = node.map(|n| direct_comments(original, n)).unwrap_or_default();
            out.push('{');
            out.push_str(nl);
            emit_comments(&comments, indent, nl, level, out);
            for (i, (key, v)) in map.iter().enumerate() {
                pad(out, indent, level + 1);
                out.push_str(&serde_json::to_string(key).unwrap_or_default());
                out.push_str(": ");
                let child = old.and_then(|m| m.iter().find(|(k, _)| k == key).map(|(_, n)| n));
                emit(v, child, original, indent, nl, level + 1, out);
                if i + 1 < map.len() { out.push(','); }
                out.push_str(nl);
            }
            pad(out, indent, level);
            out.push('}');
        }
        Value::Array(items) if !items.is_empty() => {
            let old = match node.map(|n| &n.kind) { Some(Kind::Array(a)) => Some(a), _ => None };
            // Same length: patch the element spans in place, keeping per-element comments and
            // trailing commas exactly as they were written.
            if let (Some(n), Some(old_items)) = (node, old) {
                if old_items.len() == items.len() {
                    let mut cursor = n.start;
                    for (v, child) in items.iter().zip(old_items) {
                        out.push_str(&original[cursor..child.start]);
                        emit(v, Some(child), original, indent, nl, level + 1, out);
                        cursor = child.end;
                    }
                    out.push_str(&original[cursor..n.end]);
                    return;
                }
            }
            let comments = node.map(|n| direct_comments(original, n)).unwrap_or_default();
            out.push('[');
            out.push_str(nl);
            emit_comments(&comments, indent, nl, level, out);
            for (i, v) in items.iter().enumerate() {
                pad(out, indent, level + 1);
                let matched = old.and_then(|a| {
                    a.get(i)
                        .filter(|n| same(v, original, n))
                        .or_else(|| a.iter().find(|n| same(v, original, n)))
                        .or_else(|| a.get(i))
                });
                emit(v, matched, original, indent, nl, level + 1, out);
                if i + 1 < items.len() { out.push(','); }
                out.push_str(nl);
            }
            pad(out, indent, level);
            out.push(']');
        }
        Value::Object(map) if map.is_empty() => {
            let comments = node
                .filter(|n| matches!(&n.kind, Kind::Object(_)))
                .map(|n| direct_comments(original, n))
                .unwrap_or_default();
            if comments.is_empty() {
                out.push_str("{}");
            } else {
                out.push('{');
                out.push_str(nl);
                emit_comments(&comments, indent, nl, level, out);
                pad(out, indent, level);
                out.push('}');
            }
        }
        Value::Array(items) if items.is_empty() => {
            let comments = node
                .filter(|n| matches!(&n.kind, Kind::Array(_)))
                .map(|n| direct_comments(original, n))
                .unwrap_or_default();
            if comments.is_empty() {
                out.push_str("[]");
            } else {
                out.push('[');
                out.push_str(nl);
                emit_comments(&comments, indent, nl, level, out);
                pad(out, indent, level);
                out.push(']');
            }
        }
        // scalars: plain JSON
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
        assert!(out.contains("\"a\": 1, \"b\": 3"), "{}", out);
        assert_eq!(crate::loader::parse_json_text(&out).unwrap(), value);
    }

    #[test]
    fn editing_a_member_keeps_inter_member_and_outer_comments() {
        let text = "// file note\n{\n  \"a\": 1, // note on a\n  \"b\": [1, 2,],\n  \"c\": {\"x\": 0.20}\n}\n// tail note\n";
        let mut value = crate::loader::parse_json_text(text).unwrap();
        value["a"] = 2.into();
        let out = crate::commands::file_ops::render(&value, Some(text)).unwrap();
        assert!(out.contains("// file note"), "{}", out);
        assert!(out.contains("// note on a"), "{}", out);
        assert!(out.contains("// tail note"), "{}", out);
        assert!(out.contains("\"b\": [1, 2,]"), "{}", out);
        assert_eq!(crate::loader::parse_json_text(&out).unwrap(), value);
    }

    #[test]
    fn inserting_an_array_element_keeps_per_element_comments() {
        let text = "[\n  1, // one\n  2, // two\n  3 // three\n]";
        let node = parse(text).unwrap();
        let mut value = crate::loader::parse_json_text(text).unwrap();
        value.as_array_mut().unwrap().insert(1, 9.into());
        let out = write(&value, text, &node, "  ");
        for comment in ["// one", "// two", "// three"] {
            assert!(out.contains(comment), "{} missing in:\n{}", comment, out);
        }
        assert_eq!(crate::loader::parse_json_text(&out).unwrap(), value);
    }

    #[test]
    fn emptying_a_commented_container_keeps_its_comments() {
        let text = "{\n  \"keep\": 1,\n  \"list\": [\n    1 // one\n  ],\n  \"obj\": {\n    \"x\": 1 // ex\n  }\n}";
        let node = parse(text).unwrap();
        let mut value = crate::loader::parse_json_text(text).unwrap();
        value["list"] = serde_json::json!([]);
        value["obj"] = serde_json::json!({});
        let out = write(&value, text, &node, "  ");
        assert!(out.contains("// one"), "{}", out);
        assert!(out.contains("// ex"), "{}", out);
        assert_eq!(crate::loader::parse_json_text(&out).unwrap(), value);
    }

    #[test]
    fn integer_like_keys_in_javascript_order_still_match_the_original_object() {
        let text = "{\n  \"b\": 1,\n  \"10\": 2,\n  \"a\": 3,\n  \"2\": 4\n}";
        let node = parse(text).unwrap();
        // ECMAScript enumerates integer-like keys first in numeric order, regardless of file order.
        let round_tripped = crate::loader::parse_json_text("{\"2\":4,\"10\":2,\"b\":1,\"a\":3}").unwrap();
        assert_eq!(write(&round_tripped, text, &node, "  "), text);
    }

    #[test]
    fn crlf_large_ints_and_unclosed_comments_are_handled_safely() {
        let crlf = "{\r\n  \"a\": 1,\r\n  \"big\": 9007199254740993\r\n}";
        let node = parse(crlf).unwrap();
        let mut v = crate::loader::parse_json_text(crlf).unwrap();
        v["big"] = serde_json::json!(9007199254740994_i64);
        let out = write(&v, crlf, &node, "  ");
        assert!(out.contains("\r\n"), "CRLF should be preserved");
        assert!(out.contains("9007199254740994"), "distinct >2^53 int must be written");
        assert!(parse("{ /* unclosed").is_none());
    }
}
