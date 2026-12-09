use crate::error::{AppError, AppResult};
use crate::models::EnexParsedNote;
use chrono::{NaiveDateTime, TimeZone, Utc};
use quick_xml::events::Event;
use quick_xml::Reader;
use regex::Regex;
use std::path::Path;

fn parse_evernote_timestamp(raw: &str) -> String {
    let trimmed = raw.trim();
    if let Ok(naive) = NaiveDateTime::parse_from_str(trimmed, "%Y%m%dT%H%M%SZ") {
        return Utc.from_utc_datetime(&naive).to_rfc3339();
    }
    Utc::now().to_rfc3339()
}

/// Normalizes Evernote ENML markup into standard HTML ready for Turndown Markdown conversion.
fn normalize_enml_to_html(enml: &str) -> String {
    // Extract inner content of <en-note>...</en-note> if present
    let re_en_note = Regex::new(r"(?is)<en-note[^>]*>(.*)</en-note>").expect("valid regex");
    let body = if let Some(caps) = re_en_note.captures(enml) {
        caps.get(1).map(|m| m.as_str()).unwrap_or(enml)
    } else {
        enml
    };

    // Convert <en-todo checked="true"/> and <en-todo/> into HTML checkboxes
    let re_checked =
        Regex::new(r#"(?is)<en-todo\b[^>]*checked\s*=\s*["']true["'][^>]*/?>"#).expect("valid");
    let step1 = re_checked.replace_all(body, r#"<input type="checkbox" checked /> "#);

    let re_unchecked = Regex::new(r"(?is)<en-todo\b[^>]*/?>").expect("valid");
    let step2 = re_unchecked.replace_all(&step1, r#"<input type="checkbox" /> "#);

    // Strip XML declaration and DOCTYPE if any remained
    let re_xml_decl = Regex::new(r"(?is)<\?xml[^?]*\?>|<!DOCTYPE[^>]*>").expect("valid");
    re_xml_decl.replace_all(&step2, "").trim().to_string()
}

pub fn parse_enex_from_path(path: &Path) -> AppResult<Vec<EnexParsedNote>> {
    let xml = std::fs::read_to_string(path)?;
    parse_enex_str(&xml)
}

pub fn parse_enex_str(xml: &str) -> AppResult<Vec<EnexParsedNote>> {
    let mut reader = Reader::from_str(xml);
    reader.config_mut().trim_text(false);

    let mut notes = Vec::new();
    let mut in_note = false;
    let mut current_field: Option<String> = None;

    let mut title = String::new();
    let mut content = String::new();
    let mut created = String::new();
    let mut updated = String::new();
    let mut tags: Vec<String> = Vec::new();
    let mut tag_buf = String::new();

    let mut buf = Vec::new();
    loop {
        match reader.read_event_into(&mut buf) {
            Ok(Event::Start(e)) => {
                let name = String::from_utf8_lossy(e.name().as_ref()).to_lowercase();
                if name == "note" {
                    in_note = true;
                    title.clear();
                    content.clear();
                    created.clear();
                    updated.clear();
                    tags.clear();
                } else if in_note {
                    current_field = Some(name);
                    tag_buf.clear();
                }
            }
            Ok(Event::End(e)) => {
                let name = String::from_utf8_lossy(e.name().as_ref()).to_lowercase();
                if name == "note" && in_note {
                    let now = Utc::now().to_rfc3339();
                    let created_iso = if created.is_empty() {
                        now.clone()
                    } else {
                        parse_evernote_timestamp(&created)
                    };
                    let updated_iso = if updated.is_empty() {
                        created_iso.clone()
                    } else {
                        parse_evernote_timestamp(&updated)
                    };

                    let formatted_tags = tags
                        .iter()
                        .map(|t| {
                            let clean = t.trim().replace(' ', "_");
                            if clean.starts_with('#') {
                                clean
                            } else {
                                format!("#{clean}")
                            }
                        })
                        .filter(|t| t.len() > 1)
                        .collect();

                    notes.push(EnexParsedNote {
                        title: if title.trim().is_empty() {
                            "Nota importada de Evernote".to_string()
                        } else {
                            title.trim().to_string()
                        },
                        enml_html: normalize_enml_to_html(&content),
                        tags: formatted_tags,
                        created_at: created_iso,
                        updated_at: updated_iso,
                    });
                    in_note = false;
                    current_field = None;
                } else if in_note && current_field.as_deref() == Some(name.as_str()) {
                    if name == "tag" && !tag_buf.trim().is_empty() {
                        tags.push(tag_buf.trim().to_string());
                    }
                    current_field = None;
                }
            }
            Ok(Event::Text(e)) => {
                if in_note {
                    let text = e
                        .unescape()
                        .map_err(|err| AppError::InvalidFormat(format!("XML inválido: {err}")))?;
                    match current_field.as_deref() {
                        Some("title") => title.push_str(&text),
                        Some("content") => content.push_str(&text),
                        Some("created") => created.push_str(&text),
                        Some("updated") => updated.push_str(&text),
                        Some("tag") => tag_buf.push_str(&text),
                        _ => {}
                    }
                }
            }
            Ok(Event::CData(e)) => {
                if in_note && current_field.as_deref() == Some("content") {
                    let text = String::from_utf8_lossy(e.as_ref());
                    content.push_str(&text);
                }
            }
            Ok(Event::Eof) => break,
            Err(err) => {
                return Err(AppError::InvalidFormat(format!(
                    "Error al leer archivo .enex: {err}"
                )));
            }
            _ => {}
        }
        buf.clear();
    }

    Ok(notes)
}
