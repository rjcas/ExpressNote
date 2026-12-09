use crate::crypto::{decrypt_with_key, encrypt_with_key, NONCE_LEN};
use crate::error::{AppError, AppResult};
use regex::Regex;
use std::collections::HashSet;
use std::path::{Path, PathBuf};
use std::sync::OnceLock;

fn attachment_ref_regex() -> &'static Regex {
    static RE: OnceLock<Regex> = OnceLock::new();
    RE.get_or_init(|| {
        Regex::new(r"attachment://([0-9a-fA-F\-]{36})")
            .expect("Valid attachment URI regex")
    })
}

pub fn attachments_dir(db_path: &Path) -> PathBuf {
    db_path
        .parent()
        .unwrap_or_else(|| Path::new("."))
        .join("attachments")
}

pub fn attachment_file_path(db_path: &Path, id: &str) -> PathBuf {
    attachments_dir(db_path).join(format!("{id}.enc"))
}

pub fn extract_attachment_ids(markdown: &str) -> Vec<String> {
    let mut seen = HashSet::new();
    let mut ids = Vec::new();
    for cap in attachment_ref_regex().captures_iter(markdown) {
        if let Some(m) = cap.get(1) {
            let id = m.as_str().to_lowercase();
            if seen.insert(id.clone()) {
                ids.push(id);
            }
        }
    }
    ids
}

pub fn detect_image_mime_from_ext(ext: &str) -> Option<&'static str> {
    match ext.trim().trim_start_matches('.').to_lowercase().as_str() {
        "png" => Some("image/png"),
        "jpg" | "jpeg" => Some("image/jpeg"),
        "webp" => Some("image/webp"),
        "gif" => Some("image/gif"),
        _ => None,
    }
}

pub fn validate_image_mime(mime: &str) -> AppResult<String> {
    let normalized = mime.trim().to_lowercase();
    match normalized.as_str() {
        "image/png" | "image/jpeg" | "image/jpg" | "image/webp" | "image/gif" => {
            if normalized == "image/jpg" {
                Ok("image/jpeg".to_string())
            } else {
                Ok(normalized)
            }
        }
        _ => Err(AppError::InvalidFormat(format!(
            "Formato de imagen no soportado ({mime}). Usa PNG, JPG, WEBP o GIF."
        ))),
    }
}

/// Encrypts raw image bytes with AES-256-GCM and writes `<attachments_dir>/<id>.enc`.
pub fn write_encrypted_attachment_file(
    db_path: &Path,
    key: &[u8; 32],
    id: &str,
    plaintext_bytes: &[u8],
) -> AppResult<()> {
    let dir = attachments_dir(db_path);
    std::fs::create_dir_all(&dir)?;

    let aad = format!("attachment:blob:{id}");
    let (nonce, ciphertext) = encrypt_with_key(key, plaintext_bytes, aad.as_bytes())?;

    let mut out = Vec::with_capacity(NONCE_LEN + ciphertext.len());
    out.extend_from_slice(&nonce);
    out.extend_from_slice(&ciphertext);

    std::fs::write(attachment_file_path(db_path, id), out)?;
    Ok(())
}

/// Reads and decrypts `<attachments_dir>/<id>.enc` in memory.
pub fn read_encrypted_attachment_file(
    db_path: &Path,
    key: &[u8; 32],
    id: &str,
) -> AppResult<Vec<u8>> {
    let path = attachment_file_path(db_path, id);
    if !path.exists() {
        return Err(AppError::NotFound(format!(
            "Archivo adjunto cifrado no encontrado: {id}"
        )));
    }
    let raw = std::fs::read(path)?;
    if raw.len() <= NONCE_LEN {
        return Err(AppError::Crypto("Archivo adjunto cifrado corrupto.".into()));
    }
    let (nonce, ciphertext) = raw.split_at(NONCE_LEN);
    let aad = format!("attachment:blob:{id}");
    decrypt_with_key(key, nonce, ciphertext, aad.as_bytes())
}

pub fn remove_encrypted_attachment_file(db_path: &Path, id: &str) -> AppResult<()> {
    let path = attachment_file_path(db_path, id);
    if path.exists() {
        std::fs::remove_file(path)?;
    }
    Ok(())
}
