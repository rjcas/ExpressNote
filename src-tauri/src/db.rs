use crate::attachments::{
    read_encrypted_attachment_file, remove_encrypted_attachment_file,
    write_encrypted_attachment_file,
};
use crate::crypto::{
    decrypt_with_key, derive_master_key, encrypt_with_key, generate_salt, KdfParams,
};
use crate::error::{AppError, AppResult};
use crate::hashtags::{build_excerpt, extract_tags, is_secret_note};
use crate::models::{
    CachedAttachmentMeta, CachedNote, CachedNotebook, NoteEncryptedMeta, VaultRuntime,
};
use base64::{engine::general_purpose::STANDARD as B64, Engine};
use chrono::Utc;
use rusqlite::{params, Connection, OptionalExtension};
use std::collections::HashMap;
use std::path::Path;
use zeroize::Zeroizing;

const KEY_CHECK_PLAINTEXT: &[u8] = b"EXPRESSNOTE_KEY_CHECK_V1";
const KEY_CHECK_AAD: &[u8] = b"vault_meta:key_check";

pub fn open_connection(db_path: &Path) -> AppResult<Connection> {
    if let Some(parent) = db_path.parent() {
        std::fs::create_dir_all(parent)?;
    }
    let conn = Connection::open(db_path)?;
    conn.execute_batch(
        "
        PRAGMA journal_mode = WAL;
        PRAGMA synchronous = NORMAL;
        PRAGMA foreign_keys = ON;
        ",
    )?;
    ensure_schema(&conn)?;
    Ok(conn)
}

pub fn ensure_schema(conn: &Connection) -> AppResult<()> {
    conn.execute_batch(
        "
        CREATE TABLE IF NOT EXISTS vault_meta (
            id INTEGER PRIMARY KEY CHECK (id = 1),
            kdf TEXT NOT NULL,
            salt_b64 TEXT NOT NULL,
            m_cost INTEGER NOT NULL,
            t_cost INTEGER NOT NULL,
            p_cost INTEGER NOT NULL,
            key_check_nonce BLOB NOT NULL,
            key_check_cipher BLOB NOT NULL,
            created_at TEXT NOT NULL
        );

        CREATE TABLE IF NOT EXISTS notebooks (
            id TEXT PRIMARY KEY,
            name_nonce BLOB NOT NULL,
            name_cipher BLOB NOT NULL,
            color TEXT NOT NULL DEFAULT '#D9383A',
            created_at TEXT NOT NULL,
            updated_at TEXT NOT NULL
        );

        CREATE TABLE IF NOT EXISTS notes (
            id TEXT PRIMARY KEY,
            notebook_id TEXT NULL REFERENCES notebooks(id) ON DELETE SET NULL,
            title_nonce BLOB NOT NULL,
            title_cipher BLOB NOT NULL,
            body_nonce BLOB NOT NULL,
            body_cipher BLOB NOT NULL,
            meta_nonce BLOB NOT NULL,
            meta_cipher BLOB NOT NULL,
            created_at TEXT NOT NULL,
            updated_at TEXT NOT NULL
        );

        CREATE INDEX IF NOT EXISTS idx_notes_notebook_id ON notes(notebook_id);
        CREATE INDEX IF NOT EXISTS idx_notes_updated_at ON notes(updated_at);

        CREATE TABLE IF NOT EXISTS attachments (
            id TEXT PRIMARY KEY,
            mime_nonce BLOB NOT NULL,
            mime_cipher BLOB NOT NULL,
            filename_nonce BLOB NOT NULL,
            filename_cipher BLOB NOT NULL,
            byte_size INTEGER NOT NULL,
            created_at TEXT NOT NULL
        );

        CREATE TABLE IF NOT EXISTS vault_settings (
            id INTEGER PRIMARY KEY CHECK (id = 1),
            auto_lock_minutes INTEGER NOT NULL DEFAULT 5,
            theme TEXT NOT NULL DEFAULT 'system',
            editor_mode TEXT NOT NULL DEFAULT 'markdown',
            language TEXT NOT NULL DEFAULT 'auto'
        );
        ",
    )?;

    apply_safe_migrations(conn)?;

    conn.execute(
        "INSERT OR IGNORE INTO vault_settings (id, auto_lock_minutes, theme, editor_mode, language)
         VALUES (1, 5, 'system', 'markdown', 'auto')",
        [],
    )?;
    Ok(())
}

fn column_exists(conn: &Connection, table: &str, column: &str) -> AppResult<bool> {
    let sql = format!("PRAGMA table_info({table})");
    let mut stmt = conn.prepare(&sql)?;
    let rows = stmt.query_map([], |r| r.get::<_, String>(1))?;
    for row in rows {
        if row?.eq_ignore_ascii_case(column) {
            return Ok(true);
        }
    }
    Ok(false)
}

/// Idempotent schema migrations: never drops or truncates existing user data.
pub fn apply_safe_migrations(conn: &Connection) -> AppResult<()> {
    if !column_exists(conn, "notes", "is_favorite")? {
        conn.execute(
            "ALTER TABLE notes ADD COLUMN is_favorite INTEGER NOT NULL DEFAULT 0",
            [],
        )?;
    }
    if !column_exists(conn, "vault_settings", "editor_mode")? {
        conn.execute(
            "ALTER TABLE vault_settings ADD COLUMN editor_mode TEXT NOT NULL DEFAULT 'markdown'",
            [],
        )?;
    }
    if !column_exists(conn, "vault_settings", "language")? {
        conn.execute(
            "ALTER TABLE vault_settings ADD COLUMN language TEXT NOT NULL DEFAULT 'auto'",
            [],
        )?;
    }
    Ok(())
}

pub fn is_vault_initialized(conn: &Connection) -> AppResult<bool> {
    let exists: Option<i64> = conn
        .query_row("SELECT id FROM vault_meta WHERE id = 1", [], |r| r.get(0))
        .optional()?;
    Ok(exists.is_some())
}

pub fn get_settings(conn: &Connection) -> AppResult<(u32, String, String, String)> {
    let row = conn.query_row(
        "SELECT auto_lock_minutes, theme, editor_mode, language FROM vault_settings WHERE id = 1",
        [],
        |r| {
            Ok((
                r.get::<_, u32>(0)?,
                r.get::<_, String>(1)?,
                r.get::<_, String>(2)?,
                r.get::<_, String>(3)?,
            ))
        },
    )?;
    Ok(row)
}

pub fn update_settings(
    conn: &Connection,
    auto_lock_minutes: u32,
    theme: &str,
    editor_mode: &str,
    language: &str,
) -> AppResult<()> {
    let normalized_mode = if editor_mode == "plain" {
        "plain"
    } else {
        "markdown"
    };
    let normalized_lang = match language {
        "es" | "en" | "auto" => language,
        _ => "auto",
    };
    conn.execute(
        "UPDATE vault_settings SET auto_lock_minutes = ?1, theme = ?2, editor_mode = ?3, language = ?4 WHERE id = 1",
        params![auto_lock_minutes, theme, normalized_mode, normalized_lang],
    )?;
    Ok(())
}

pub fn initialize_vault_db(conn: &Connection, master_password: &str) -> AppResult<Zeroizing<[u8; 32]>> {
    if is_vault_initialized(conn)? {
        return Err(AppError::VaultAlreadyInitialized);
    }

    let salt = generate_salt();
    let kdf_params = KdfParams::default();
    let key = derive_master_key(master_password, &salt, &kdf_params)?;
    let (check_nonce, check_cipher) = encrypt_with_key(&key, KEY_CHECK_PLAINTEXT, KEY_CHECK_AAD)?;
    let now = Utc::now().to_rfc3339();

    conn.execute(
        "INSERT INTO vault_meta (
            id, kdf, salt_b64, m_cost, t_cost, p_cost,
            key_check_nonce, key_check_cipher, created_at
        ) VALUES (1, 'argon2id', ?1, ?2, ?3, ?4, ?5, ?6, ?7)",
        params![
            B64.encode(salt),
            kdf_params.m_cost,
            kdf_params.t_cost,
            kdf_params.p_cost,
            check_nonce.to_vec(),
            check_cipher,
            now
        ],
    )?;

    Ok(key)
}

pub fn verify_and_derive_key(conn: &Connection, master_password: &str) -> AppResult<Zeroizing<[u8; 32]>> {
    let row = conn
        .query_row(
            "SELECT salt_b64, m_cost, t_cost, p_cost, key_check_nonce, key_check_cipher
             FROM vault_meta WHERE id = 1",
            [],
            |r| {
                Ok((
                    r.get::<_, String>(0)?,
                    r.get::<_, u32>(1)?,
                    r.get::<_, u32>(2)?,
                    r.get::<_, u32>(3)?,
                    r.get::<_, Vec<u8>>(4)?,
                    r.get::<_, Vec<u8>>(5)?,
                ))
            },
        )
        .optional()?
        .ok_or(AppError::VaultNotInitialized)?;

    let (salt_b64, m_cost, t_cost, p_cost, check_nonce, check_cipher) = row;
    let salt_bytes = B64
        .decode(&salt_b64)
        .map_err(|e| AppError::Crypto(format!("Salt inválida: {e}")))?;

    let kdf_params = KdfParams {
        m_cost,
        t_cost,
        p_cost,
    };
    let key = derive_master_key(master_password, &salt_bytes, &kdf_params)?;

    let decrypted = decrypt_with_key(&key, &check_nonce, &check_cipher, KEY_CHECK_AAD)
        .map_err(|_| AppError::InvalidCredentials)?;

    if decrypted.as_slice() != KEY_CHECK_PLAINTEXT {
        return Err(AppError::InvalidCredentials);
    }

    Ok(key)
}

pub fn load_vault_into_memory(
    conn: &Connection,
    key: &[u8; 32],
    runtime: &mut VaultRuntime,
) -> AppResult<()> {
    let mut notebooks = HashMap::new();
    {
        let mut stmt = conn.prepare(
            "SELECT id, name_nonce, name_cipher, color, created_at, updated_at FROM notebooks",
        )?;
        let rows = stmt.query_map([], |r| {
            Ok((
                r.get::<_, String>(0)?,
                r.get::<_, Vec<u8>>(1)?,
                r.get::<_, Vec<u8>>(2)?,
                r.get::<_, String>(3)?,
                r.get::<_, String>(4)?,
                r.get::<_, String>(5)?,
            ))
        })?;

        for row in rows {
            let (id, nonce, cipher, color, created_at, updated_at) = row?;
            let aad = format!("notebook:name:{id}");
            let name_bytes = decrypt_with_key(key, &nonce, &cipher, aad.as_bytes())?;
            let name = String::from_utf8(name_bytes)
                .map_err(|e| AppError::Crypto(format!("UTF-8 inválido en libreta: {e}")))?;
            notebooks.insert(
                id.clone(),
                CachedNotebook {
                    id,
                    name,
                    color,
                    created_at,
                    updated_at,
                },
            );
        }
    }

    let mut notes = HashMap::new();
    {
        let mut stmt = conn.prepare(
            "SELECT id, notebook_id, title_nonce, title_cipher, body_nonce, body_cipher,
                    meta_nonce, meta_cipher, is_favorite, created_at, updated_at
             FROM notes",
        )?;
        let rows = stmt.query_map([], |r| {
            Ok((
                r.get::<_, String>(0)?,
                r.get::<_, Option<String>>(1)?,
                r.get::<_, Vec<u8>>(2)?,
                r.get::<_, Vec<u8>>(3)?,
                r.get::<_, Vec<u8>>(4)?,
                r.get::<_, Vec<u8>>(5)?,
                r.get::<_, Vec<u8>>(6)?,
                r.get::<_, Vec<u8>>(7)?,
                r.get::<_, i64>(8)?,
                r.get::<_, String>(9)?,
                r.get::<_, String>(10)?,
            ))
        })?;

        for row in rows {
            let (
                id,
                notebook_id,
                title_nonce,
                title_cipher,
                body_nonce,
                body_cipher,
                meta_nonce,
                meta_cipher,
                db_is_favorite,
                created_at,
                updated_at,
            ) = row?;

            let title_bytes = decrypt_with_key(
                key,
                &title_nonce,
                &title_cipher,
                format!("note:title:{id}").as_bytes(),
            )?;
            let body_bytes = decrypt_with_key(
                key,
                &body_nonce,
                &body_cipher,
                format!("note:body:{id}").as_bytes(),
            )?;
            let meta_bytes = decrypt_with_key(
                key,
                &meta_nonce,
                &meta_cipher,
                format!("note:meta:{id}").as_bytes(),
            )?;

            let title = String::from_utf8(title_bytes)
                .map_err(|e| AppError::Crypto(format!("UTF-8 inválido en título: {e}")))?;
            let content = String::from_utf8(body_bytes)
                .map_err(|e| AppError::Crypto(format!("UTF-8 inválido en cuerpo: {e}")))?;
            let meta: NoteEncryptedMeta = serde_json::from_slice(&meta_bytes)?;

            // Recompute tags dynamically from body + preserve any legacy metadata tags
            let mut tags = extract_tags(&content);
            for t in meta.tags {
                if !tags.iter().any(|existing| existing.eq_ignore_ascii_case(&t)) {
                    tags.push(t);
                }
            }
            let is_secret = meta.is_secret || is_secret_note(&tags);
            let excerpt = build_excerpt(&content, 140);

            notes.insert(
                id.clone(),
                CachedNote {
                    id,
                    notebook_id,
                    title,
                    content,
                    excerpt,
                    tags,
                    is_secret,
                    is_pinned: meta.is_pinned,
                    is_favorite: meta.is_favorite || db_is_favorite != 0,
                    created_at,
                    updated_at,
                },
            );
        }
    }

    let mut attachments = HashMap::new();
    {
        let mut stmt = conn.prepare(
            "SELECT id, mime_nonce, mime_cipher, filename_nonce, filename_cipher, byte_size, created_at
             FROM attachments",
        )?;
        let rows = stmt.query_map([], |r| {
            Ok((
                r.get::<_, String>(0)?,
                r.get::<_, Vec<u8>>(1)?,
                r.get::<_, Vec<u8>>(2)?,
                r.get::<_, Vec<u8>>(3)?,
                r.get::<_, Vec<u8>>(4)?,
                r.get::<_, i64>(5)?,
                r.get::<_, String>(6)?,
            ))
        })?;

        for row in rows {
            let (id, mime_nonce, mime_cipher, fn_nonce, fn_cipher, byte_size, created_at) = row?;
            let mime_bytes = decrypt_with_key(
                key,
                &mime_nonce,
                &mime_cipher,
                format!("attachment:mime:{id}").as_bytes(),
            )?;
            let fn_bytes = decrypt_with_key(
                key,
                &fn_nonce,
                &fn_cipher,
                format!("attachment:filename:{id}").as_bytes(),
            )?;
            let mime_type = String::from_utf8(mime_bytes)
                .map_err(|e| AppError::Crypto(format!("UTF-8 inválido en MIME: {e}")))?;
            let filename = String::from_utf8(fn_bytes)
                .map_err(|e| AppError::Crypto(format!("UTF-8 inválido en nombre: {e}")))?;

            attachments.insert(
                id.clone(),
                CachedAttachmentMeta {
                    id,
                    mime_type,
                    filename,
                    byte_size: byte_size.max(0) as usize,
                    created_at,
                },
            );
        }
    }

    runtime.notebooks = notebooks;
    runtime.notes = notes;
    runtime.attachments = attachments;
    Ok(())
}

pub fn persist_attachment_meta(
    conn: &Connection,
    key: &[u8; 32],
    att: &CachedAttachmentMeta,
) -> AppResult<()> {
    let (mime_nonce, mime_cipher) = encrypt_with_key(
        key,
        att.mime_type.as_bytes(),
        format!("attachment:mime:{}", att.id).as_bytes(),
    )?;
    let (fn_nonce, fn_cipher) = encrypt_with_key(
        key,
        att.filename.as_bytes(),
        format!("attachment:filename:{}", att.id).as_bytes(),
    )?;

    conn.execute(
        "INSERT INTO attachments (
            id, mime_nonce, mime_cipher, filename_nonce, filename_cipher, byte_size, created_at
        ) VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7)
        ON CONFLICT(id) DO UPDATE SET
            mime_nonce = excluded.mime_nonce,
            mime_cipher = excluded.mime_cipher,
            filename_nonce = excluded.filename_nonce,
            filename_cipher = excluded.filename_cipher,
            byte_size = excluded.byte_size",
        params![
            att.id,
            mime_nonce.to_vec(),
            mime_cipher,
            fn_nonce.to_vec(),
            fn_cipher,
            att.byte_size as i64,
            att.created_at
        ],
    )?;
    Ok(())
}

pub fn delete_attachment_record(
    conn: &Connection,
    db_path: &Path,
    id: &str,
) -> AppResult<()> {
    conn.execute("DELETE FROM attachments WHERE id = ?1", [id])?;
    remove_encrypted_attachment_file(db_path, id)?;
    Ok(())
}

pub fn persist_notebook(
    conn: &Connection,
    key: &[u8; 32],
    nb: &CachedNotebook,
) -> AppResult<()> {
    let aad = format!("notebook:name:{}", nb.id);
    let (nonce, cipher) = encrypt_with_key(key, nb.name.as_bytes(), aad.as_bytes())?;
    conn.execute(
        "INSERT INTO notebooks (id, name_nonce, name_cipher, color, created_at, updated_at)
         VALUES (?1, ?2, ?3, ?4, ?5, ?6)
         ON CONFLICT(id) DO UPDATE SET
           name_nonce = excluded.name_nonce,
           name_cipher = excluded.name_cipher,
           color = excluded.color,
           updated_at = excluded.updated_at",
        params![
            nb.id,
            nonce.to_vec(),
            cipher,
            nb.color,
            nb.created_at,
            nb.updated_at
        ],
    )?;
    Ok(())
}

pub fn persist_note(conn: &Connection, key: &[u8; 32], note: &CachedNote) -> AppResult<()> {
    let (title_nonce, title_cipher) = encrypt_with_key(
        key,
        note.title.as_bytes(),
        format!("note:title:{}", note.id).as_bytes(),
    )?;
    let (body_nonce, body_cipher) = encrypt_with_key(
        key,
        note.content.as_bytes(),
        format!("note:body:{}", note.id).as_bytes(),
    )?;
    let meta = NoteEncryptedMeta {
        tags: note.tags.clone(),
        is_secret: note.is_secret,
        is_pinned: note.is_pinned,
        is_favorite: note.is_favorite,
    };
    let meta_json = serde_json::to_vec(&meta)?;
    let (meta_nonce, meta_cipher) = encrypt_with_key(
        key,
        &meta_json,
        format!("note:meta:{}", note.id).as_bytes(),
    )?;

    conn.execute(
        "INSERT INTO notes (
            id, notebook_id, title_nonce, title_cipher,
            body_nonce, body_cipher, meta_nonce, meta_cipher,
            is_favorite, created_at, updated_at
        ) VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9, ?10, ?11)
        ON CONFLICT(id) DO UPDATE SET
            notebook_id = excluded.notebook_id,
            title_nonce = excluded.title_nonce,
            title_cipher = excluded.title_cipher,
            body_nonce = excluded.body_nonce,
            body_cipher = excluded.body_cipher,
            meta_nonce = excluded.meta_nonce,
            meta_cipher = excluded.meta_cipher,
            is_favorite = excluded.is_favorite,
            updated_at = excluded.updated_at",
        params![
            note.id,
            note.notebook_id,
            title_nonce.to_vec(),
            title_cipher,
            body_nonce.to_vec(),
            body_cipher,
            meta_nonce.to_vec(),
            meta_cipher,
            if note.is_favorite { 1 } else { 0 },
            note.created_at,
            note.updated_at
        ],
    )?;
    Ok(())
}

pub fn rekey_database(
    conn: &mut Connection,
    new_password: &str,
    runtime: &mut VaultRuntime,
) -> AppResult<Zeroizing<[u8; 32]>> {
    let salt = generate_salt();
    let kdf_params = KdfParams::default();
    let new_key = derive_master_key(new_password, &salt, &kdf_params)?;
    let (check_nonce, check_cipher) =
        encrypt_with_key(&new_key, KEY_CHECK_PLAINTEXT, KEY_CHECK_AAD)?;

    let tx = conn.transaction()?;
    tx.execute(
        "UPDATE vault_meta SET salt_b64 = ?1, m_cost = ?2, t_cost = ?3, p_cost = ?4,
         key_check_nonce = ?5, key_check_cipher = ?6 WHERE id = 1",
        params![
            B64.encode(salt),
            kdf_params.m_cost,
            kdf_params.t_cost,
            kdf_params.p_cost,
            check_nonce.to_vec(),
            check_cipher
        ],
    )?;

    for nb in runtime.notebooks.values() {
        persist_notebook(&tx, &new_key, nb)?;
    }
    for note in runtime.notes.values() {
        persist_note(&tx, &new_key, note)?;
    }
    if let Some(old_key) = runtime.master_key.as_deref() {
        for att in runtime.attachments.values() {
            persist_attachment_meta(&tx, &new_key, att)?;
            if let Ok(plain_bytes) =
                read_encrypted_attachment_file(&runtime.db_path, old_key, &att.id)
            {
                write_encrypted_attachment_file(&runtime.db_path, &new_key, &att.id, &plain_bytes)?;
            }
        }
    }
    tx.commit()?;

    Ok(new_key)
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn migrates_v010_schema_preserving_existing_rows() {
        let conn = Connection::open_in_memory().expect("in-memory sqlite");
        conn.execute_batch(
            "
            CREATE TABLE vault_settings (
                id INTEGER PRIMARY KEY CHECK (id = 1),
                auto_lock_minutes INTEGER NOT NULL DEFAULT 5,
                theme TEXT NOT NULL DEFAULT 'system'
            );
            INSERT INTO vault_settings (id, auto_lock_minutes, theme) VALUES (1, 15, 'dark');

            CREATE TABLE notes (
                id TEXT PRIMARY KEY,
                notebook_id TEXT NULL,
                title_nonce BLOB NOT NULL,
                title_cipher BLOB NOT NULL,
                body_nonce BLOB NOT NULL,
                body_cipher BLOB NOT NULL,
                meta_nonce BLOB NOT NULL,
                meta_cipher BLOB NOT NULL,
                created_at TEXT NOT NULL,
                updated_at TEXT NOT NULL
            );
            INSERT INTO notes (
                id, notebook_id, title_nonce, title_cipher, body_nonce, body_cipher,
                meta_nonce, meta_cipher, created_at, updated_at
            ) VALUES (
                'note-1', NULL, x'00', x'01', x'00', x'01', x'00', x'01', '2026-01-01', '2026-01-01'
            );
            ",
        )
        .expect("seed v0.1.0 schema");

        ensure_schema(&conn).expect("migration succeeds");
        ensure_schema(&conn).expect("migration is idempotent");

        let (mins, theme, mode, lang) = get_settings(&conn).expect("get_settings succeeds");
        assert_eq!(mins, 15);
        assert_eq!(theme, "dark");
        assert_eq!(mode, "markdown");
        assert_eq!(lang, "auto");

        let is_fav: i64 = conn
            .query_row("SELECT is_favorite FROM notes WHERE id = 'note-1'", [], |r| r.get(0))
            .expect("is_favorite column added with default 0");
        assert_eq!(is_fav, 0);
    }
}
