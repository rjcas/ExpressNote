use crate::models::{CachedNote, TagTreeNode};
use regex::Regex;
use std::collections::{BTreeMap, HashSet};
use std::sync::OnceLock;

fn hashtag_regex() -> &'static Regex {
    static RE: OnceLock<Regex> = OnceLock::new();
    RE.get_or_init(|| {
        // Matches #tag or #parent/child preceded by start-of-string or whitespace.
        // Excludes headings (`# Title`), URLs (`http://...#frag`), and pure numeric `#123`.
        Regex::new(
            r"(?m)(?:^|[\s(\[])(#[\p{L}][\p{L}\p{N}_\-]*(?:/[\p{L}\p{N}_\-]+)*)",
        )
        .expect("Valid hashtag regex")
    })
}

fn fenced_code_regex() -> &'static Regex {
    static RE: OnceLock<Regex> = OnceLock::new();
    RE.get_or_init(|| Regex::new(r"(?s)```.*?```|~~~.*?~~~").expect("Valid code block regex"))
}

fn inline_code_regex() -> &'static Regex {
    static RE: OnceLock<Regex> = OnceLock::new();
    RE.get_or_init(|| Regex::new(r"`[^`\n]+`").expect("Valid inline code regex"))
}

/// Extracts unique normalized hashtags (without duplicates, preserving first-seen casing, lowercase lookup).
pub fn extract_tags(content: &str) -> Vec<String> {
    let without_fenced = fenced_code_regex().replace_all(content, " ");
    let clean_text = inline_code_regex().replace_all(&without_fenced, " ");

    let mut seen = HashSet::new();
    let mut tags = Vec::new();

    for cap in hashtag_regex().captures_iter(&clean_text) {
        if let Some(m) = cap.get(1) {
            let tag = m.as_str().trim_end_matches('/');
            let lower = tag.to_lowercase();
            if seen.insert(lower) {
                tags.push(tag.to_string());
            }
        }
    }

    tags
}

/// Returns true if a note carries the privacy tag `#sec` (or `#sec/...`), case-insensitive.
pub fn is_secret_tag(tag: &str) -> bool {
    let normalized = tag.trim().trim_start_matches('#').to_lowercase();
    normalized == "sec" || normalized.starts_with("sec/")
}

pub fn is_secret_note(tags: &[String]) -> bool {
    tags.iter().any(|t| is_secret_tag(t))
}

/// Returns true if the search query explicitly requests `#sec` recovery mode.
pub fn query_requests_secret(query: &str) -> bool {
    query
        .split_whitespace()
        .any(|token| {
            let trimmed = token.trim_matches(|c: char| !c.is_alphanumeric() && c != '#' && c != '/' && c != '_' && c != '-');
            trimmed.starts_with('#') && is_secret_tag(trimmed)
        })
}

/// Checks if a note's tags match a selected tag filter (either exact or child subtag).
pub fn note_matches_tag(note_tags: &[String], target_tag: &str) -> bool {
    let target = target_tag.trim().trim_start_matches('#').to_lowercase();
    note_tags.iter().any(|t| {
        let current = t.trim_start_matches('#').to_lowercase();
        current == target || current.starts_with(&format!("{target}/"))
    })
}

/// Builds a hierarchical hashtag tree strictly from visible (non-secret) notes.
pub fn build_visible_tag_tree<'a, I>(notes: I) -> Vec<TagTreeNode>
where
    I: Iterator<Item = &'a CachedNote>,
{
    #[derive(Default)]
    struct TempNode {
        display_name: String,
        full_path: String,
        note_ids: HashSet<String>,
        children: BTreeMap<String, TempNode>,
    }

    fn insert_parts(
        map: &mut BTreeMap<String, TempNode>,
        parts: &[&str],
        path_acc: &mut String,
        note_id: &str,
    ) {
        let Some((&part, rest)) = parts.split_first() else {
            return;
        };
        if !path_acc.is_empty() {
            path_acc.push('/');
        }
        path_acc.push_str(part);
        let key = part.to_lowercase();

        let entry = map.entry(key).or_insert_with(|| TempNode {
            display_name: part.to_string(),
            full_path: format!("#{path_acc}"),
            note_ids: HashSet::new(),
            children: BTreeMap::new(),
        });
        entry.note_ids.insert(note_id.to_string());

        if !rest.is_empty() {
            insert_parts(&mut entry.children, rest, path_acc, note_id);
        }
    }

    let mut roots: BTreeMap<String, TempNode> = BTreeMap::new();

    for note in notes {
        if note.is_secret {
            continue;
        }
        for tag in &note.tags {
            if is_secret_tag(tag) {
                continue;
            }
            let raw = tag.trim_start_matches('#');
            let parts: Vec<&str> = raw.split('/').filter(|p| !p.is_empty()).collect();
            if parts.is_empty() {
                continue;
            }

            let mut path_acc = String::new();
            insert_parts(&mut roots, &parts, &mut path_acc, &note.id);
        }
    }

    fn convert(map: BTreeMap<String, TempNode>) -> Vec<TagTreeNode> {
        map.into_values()
            .map(|node| TagTreeNode {
                name: node.display_name,
                full_path: node.full_path,
                count: node.note_ids.len(),
                children: convert(node.children),
            })
            .collect()
    }

    convert(roots)
}

/// Generates a clean plain-text excerpt from Markdown content for the center note list.
pub fn build_excerpt(markdown: &str, max_chars: usize) -> String {
    let mut lines = Vec::new();
    for line in markdown.lines() {
        let trimmed = line.trim();
        if trimmed.is_empty() || trimmed.starts_with("```") || trimmed.starts_with("---") {
            continue;
        }
        let cleaned = trimmed
            .trim_start_matches('#')
            .trim_start_matches('>')
            .trim_start_matches("- [ ]")
            .trim_start_matches("- [x]")
            .trim_start_matches("- [X]")
            .trim_start_matches("- ")
            .trim_start_matches("* ")
            .replace("**", "")
            .replace("__", "")
            .replace('`', "");
        let cleaned = cleaned.trim();
        if !cleaned.is_empty() {
            lines.push(cleaned.to_string());
        }
        if lines.join(" ").chars().count() >= max_chars {
            break;
        }
    }

    let joined = lines.join(" ");
    let chars: Vec<char> = joined.chars().collect();
    if chars.len() <= max_chars {
        joined
    } else {
        let truncated: String = chars.into_iter().take(max_chars).collect();
        format!("{}…", truncated.trim_end())
    }
}
