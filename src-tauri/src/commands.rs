use crate::attachments::{
    detect_image_mime_from_ext, extract_attachment_ids, read_encrypted_attachment_file,
    validate_image_mime, write_encrypted_attachment_file,
};
use crate::crypto::{
    open_notas_bundle, seal_notas_bundle, NotasExportAttachment, NotasExportBundle,
    NotasExportNote, NotasExportNotebook,
};
use crate::db::{
    delete_attachment_record, get_settings, initialize_vault_db, is_vault_initialized,
    load_vault_into_memory, open_connection, persist_attachment_meta, persist_note,
    persist_notebook, rekey_database, update_settings, verify_and_derive_key,
};
use crate::enex::parse_enex_from_path;
use crate::error::{AppError, AppResult};
use crate::hashtags::{
    build_excerpt, build_visible_tag_tree, extract_tags, is_secret_note, note_matches_tag,
    query_requests_secret,
};
use crate::models::{
    AttachmentCreatedDto, AttachmentDataDto, CachedAttachmentMeta, CachedNote, CachedNotebook,
    CreateNoteInput, EnexParsedNote, ExportScope, ImportResultDto, NoteDto, NoteFilter,
    NoteSummaryDto, NotebookDto, SidebarDataDto, UpdateNoteInput, VaultRuntime, VaultStatus,
};
use base64::{engine::general_purpose::STANDARD as B64, Engine};
use chrono::Utc;
use serde::{Deserialize, Serialize};
use std::collections::HashSet;
use std::path::PathBuf;
use std::sync::Mutex;
use tauri::State;
use uuid::Uuid;

pub struct AppState {
    pub runtime: Mutex<VaultRuntime>,
}

fn require_unlocked<'a>(
    runtime: &'a VaultRuntime,
) -> AppResult<&'a [u8; 32]> {
    runtime
        .master_key
        .as_deref()
        .ok_or(AppError::VaultLocked)
}

#[tauri::command]
pub fn get_vault_status(state: State<AppState>) -> AppResult<VaultStatus> {
    let runtime = state.runtime.lock().expect("mutex poisoned");
    let conn = open_connection(&runtime.db_path)?;
    let initialized = is_vault_initialized(&conn)?;
    let (auto_lock_minutes, theme, editor_mode, language) = get_settings(&conn)?;
    Ok(VaultStatus {
        initialized,
        unlocked: runtime.is_unlocked(),
        auto_lock_minutes,
        theme,
        editor_mode,
        language,
    })
}

#[tauri::command]
pub fn setup_master_password(
    state: State<AppState>,
    master_password: String,
) -> AppResult<VaultStatus> {
    if master_password.chars().count() < 6 {
        return Err(AppError::InvalidFormat(
            "La contraseña maestra debe tener al menos 6 caracteres.".into(),
        ));
    }

    let mut runtime = state.runtime.lock().expect("mutex poisoned");
    let conn = open_connection(&runtime.db_path)?;
    let key = initialize_vault_db(&conn, &master_password)?;
    load_vault_into_memory(&conn, &key, &mut runtime)?;
    runtime.master_key = Some(key);

    // Seed an initial welcome note on first setup
    if runtime.notes.is_empty() {
        let now = Utc::now().to_rfc3339();
        let welcome_content = "# Bienvenido a ExpressNote\n\nTu bóveda personal de notas **Markdown** cifrada con **AES-256-GCM** y **Argon2id**.\n\n## Características principales\n- Escribe `#hashtags` en cualquier lugar (ej. #bienvenida #ideas/proyecto) para organizarte automáticamente.\n- Alterna entre **Edición** y **Lectura** con `Ctrl + E`.\n- Usa la etiqueta especial `#sec` para ocultar notas privadas de todas las vistas normales. Solo aparecerán cuando busques `#sec` explícitamente.\n\n- [x] Bóveda cifrada inicializada\n- [ ] Crear tu primera nota o importar desde Evernote (`.enex`)\n";
        let tags = extract_tags(welcome_content);
        let note = CachedNote {
            id: Uuid::new_v4().to_string(),
            notebook_id: None,
            title: "Bienvenido a ExpressNote".to_string(),
            content: welcome_content.to_string(),
            excerpt: build_excerpt(welcome_content, 140),
            is_secret: is_secret_note(&tags),
            tags,
            is_pinned: true,
            is_favorite: false,
            created_at: now.clone(),
            updated_at: now,
        };
        let key_ref = runtime.master_key.as_deref().unwrap();
        persist_note(&conn, key_ref, &note)?;
        runtime.notes.insert(note.id.clone(), note);
    }

    let (auto_lock_minutes, theme, editor_mode, language) = get_settings(&conn)?;
    Ok(VaultStatus {
        initialized: true,
        unlocked: true,
        auto_lock_minutes,
        theme,
        editor_mode,
        language,
    })
}

#[tauri::command]
pub fn unlock_vault(state: State<AppState>, master_password: String) -> AppResult<VaultStatus> {
    let mut runtime = state.runtime.lock().expect("mutex poisoned");
    let conn = open_connection(&runtime.db_path)?;
    let key = verify_and_derive_key(&conn, &master_password)?;
    load_vault_into_memory(&conn, &key, &mut runtime)?;
    runtime.master_key = Some(key);
    let (auto_lock_minutes, theme, editor_mode, language) = get_settings(&conn)?;
    Ok(VaultStatus {
        initialized: true,
        unlocked: true,
        auto_lock_minutes,
        theme,
        editor_mode,
        language,
    })
}

#[tauri::command]
pub fn lock_vault(state: State<AppState>) -> AppResult<()> {
    let mut runtime = state.runtime.lock().expect("mutex poisoned");
    runtime.lock();
    Ok(())
}

#[tauri::command]
pub fn change_master_password(
    state: State<AppState>,
    current_password: String,
    new_password: String,
) -> AppResult<()> {
    if new_password.chars().count() < 6 {
        return Err(AppError::InvalidFormat(
            "La nueva contraseña maestra debe tener al menos 6 caracteres.".into(),
        ));
    }
    let mut runtime = state.runtime.lock().expect("mutex poisoned");
    let _ = require_unlocked(&runtime)?;
    let mut conn = open_connection(&runtime.db_path)?;
    let _verified = verify_and_derive_key(&conn, &current_password)?;
    let new_key = rekey_database(&mut conn, &new_password, &mut runtime)?;
    runtime.master_key = Some(new_key);
    Ok(())
}

#[tauri::command]
pub fn update_vault_settings(
    state: State<AppState>,
    auto_lock_minutes: u32,
    theme: String,
    editor_mode: Option<String>,
    language: Option<String>,
) -> AppResult<VaultStatus> {
    let runtime = state.runtime.lock().expect("mutex poisoned");
    let conn = open_connection(&runtime.db_path)?;
    let (_, _, existing_mode, existing_lang) = get_settings(&conn)?;
    let next_mode = editor_mode.unwrap_or(existing_mode);
    let next_lang = language.unwrap_or(existing_lang);
    update_settings(&conn, auto_lock_minutes, &theme, &next_mode, &next_lang)?;
    let initialized = is_vault_initialized(&conn)?;
    let (saved_minutes, saved_theme, saved_editor_mode, saved_language) = get_settings(&conn)?;
    Ok(VaultStatus {
        initialized,
        unlocked: runtime.is_unlocked(),
        auto_lock_minutes: saved_minutes,
        theme: saved_theme,
        editor_mode: saved_editor_mode,
        language: saved_language,
    })
}

#[tauri::command]
pub fn get_sidebar_data(state: State<AppState>) -> AppResult<SidebarDataDto> {
    let runtime = state.runtime.lock().expect("mutex poisoned");
    let _ = require_unlocked(&runtime)?;

    // Strictly ignore all #sec notes when computing sidebar counts and hashtag tree
    let visible_notes: Vec<&CachedNote> =
        runtime.notes.values().filter(|n| !n.is_secret).collect();

    let total_visible_notes = visible_notes.len();
    let favorites_count = visible_notes.iter().filter(|n| n.is_favorite).count();
    let uncategorized_count = visible_notes
        .iter()
        .filter(|n| n.notebook_id.is_none())
        .count();

    let mut notebooks: Vec<NotebookDto> = runtime
        .notebooks
        .values()
        .map(|nb| {
            let note_count = visible_notes
                .iter()
                .filter(|n| n.notebook_id.as_deref() == Some(nb.id.as_str()))
                .count();
            NotebookDto {
                id: nb.id.clone(),
                name: nb.name.clone(),
                color: nb.color.clone(),
                note_count,
                created_at: nb.created_at.clone(),
                updated_at: nb.updated_at.clone(),
            }
        })
        .collect();

    notebooks.sort_by(|a, b| a.name.to_lowercase().cmp(&b.name.to_lowercase()));
    let tags = build_visible_tag_tree(visible_notes.into_iter());

    Ok(SidebarDataDto {
        total_visible_notes,
        favorites_count,
        uncategorized_count,
        notebooks,
        tags,
    })
}

#[tauri::command]
pub fn list_notes(
    state: State<AppState>,
    filter: NoteFilter,
    search_query: String,
) -> AppResult<Vec<NoteSummaryDto>> {
    let runtime = state.runtime.lock().expect("mutex poisoned");
    let _ = require_unlocked(&runtime)?;

    let trimmed_query = search_query.trim();
    let secret_mode = query_requests_secret(trimmed_query);

    // Tokenize search query: separate #tag tokens from free-text terms
    let mut query_tags: Vec<String> = Vec::new();
    let mut text_terms: Vec<String> = Vec::new();
    for token in trimmed_query.split_whitespace() {
        if token.starts_with('#') && token.len() > 1 {
            query_tags.push(token.to_lowercase());
        } else {
            text_terms.push(token.to_lowercase());
        }
    }

    let mut results: Vec<NoteSummaryDto> = runtime
        .notes
        .values()
        .filter(|note| {
            if secret_mode {
                // In #sec recovery mode, ONLY show #sec notes matching optional extra tags/terms
                if !note.is_secret {
                    return false;
                }
            } else {
                // Outside #sec search, NEVER expose #sec notes in ANY view
                if note.is_secret {
                    return false;
                }
                match &filter {
                    NoteFilter::All => {}
                    NoteFilter::Favorites => {
                        if !note.is_favorite {
                            return false;
                        }
                    }
                    NoteFilter::Uncategorized => {
                        if note.notebook_id.is_some() {
                            return false;
                        }
                    }
                    NoteFilter::Notebook { notebook_id } => {
                        if note.notebook_id.as_deref() != Some(notebook_id.as_str()) {
                            return false;
                        }
                    }
                    NoteFilter::Tag { tag } => {
                        if !note_matches_tag(&note.tags, tag) {
                            return false;
                        }
                    }
                }
            }

            // Apply search query tag filters
            for qtag in &query_tags {
                if !note_matches_tag(&note.tags, qtag) {
                    return false;
                }
            }

            // Apply free-text filters against title, content, and tags
            if !text_terms.is_empty() {
                let haystack_title = note.title.to_lowercase();
                let haystack_content = note.content.to_lowercase();
                for term in &text_terms {
                    if !haystack_title.contains(term) && !haystack_content.contains(term) {
                        return false;
                    }
                }
            }

            true
        })
        .map(|note| NoteSummaryDto {
            id: note.id.clone(),
            notebook_id: note.notebook_id.clone(),
            notebook_name: note
                .notebook_id
                .as_ref()
                .and_then(|nid| runtime.notebooks.get(nid).map(|nb| nb.name.clone())),
            title: note.title.clone(),
            excerpt: note.excerpt.clone(),
            tags: note.tags.clone(),
            is_pinned: note.is_pinned,
            is_favorite: note.is_favorite,
            is_secret: note.is_secret,
            created_at: note.created_at.clone(),
            updated_at: note.updated_at.clone(),
        })
        .collect();

    results.sort_by(|a, b| {
        b.is_pinned
            .cmp(&a.is_pinned)
            .then_with(|| b.updated_at.cmp(&a.updated_at))
    });

    Ok(results)
}

#[tauri::command]
pub fn get_note(state: State<AppState>, id: String) -> AppResult<NoteDto> {
    let runtime = state.runtime.lock().expect("mutex poisoned");
    let _ = require_unlocked(&runtime)?;

    let note = runtime
        .notes
        .get(&id)
        .ok_or_else(|| AppError::NotFound("Nota no encontrada.".into()))?;

    Ok(NoteDto {
        id: note.id.clone(),
        notebook_id: note.notebook_id.clone(),
        title: note.title.clone(),
        content: note.content.clone(),
        tags: note.tags.clone(),
        is_pinned: note.is_pinned,
        is_favorite: note.is_favorite,
        is_secret: note.is_secret,
        created_at: note.created_at.clone(),
        updated_at: note.updated_at.clone(),
    })
}

#[tauri::command]
pub fn create_note(state: State<AppState>, input: CreateNoteInput) -> AppResult<NoteDto> {
    let mut runtime = state.runtime.lock().expect("mutex poisoned");
    let key = *require_unlocked(&runtime)?;
    let conn = open_connection(&runtime.db_path)?;

    let now = Utc::now().to_rfc3339();
    let title = input
        .title
        .filter(|t| !t.trim().is_empty())
        .unwrap_or_else(|| "Nota sin título".to_string());
    let mut content = input.content.unwrap_or_else(|| format!("# {title}\n\n"));

    if let Some(extra) = input.extra_tags {
        let mut additions = Vec::new();
        for tag in extra {
            let formatted = if tag.starts_with('#') {
                tag
            } else {
                format!("#{tag}")
            };
            if !content.contains(&formatted) {
                additions.push(formatted);
            }
        }
        if !additions.is_empty() {
            if !content.ends_with('\n') {
                content.push('\n');
            }
            content.push('\n');
            content.push_str(&additions.join(" "));
        }
    }

    let tags = extract_tags(&content);
    let is_secret = is_secret_note(&tags);
    let note = CachedNote {
        id: Uuid::new_v4().to_string(),
        notebook_id: input.notebook_id,
        title,
        content: content.clone(),
        excerpt: build_excerpt(&content, 140),
        tags,
        is_secret,
        is_pinned: false,
        is_favorite: false,
        created_at: now.clone(),
        updated_at: now,
    };

    persist_note(&conn, &key, &note)?;
    let dto = NoteDto {
        id: note.id.clone(),
        notebook_id: note.notebook_id.clone(),
        title: note.title.clone(),
        content: note.content.clone(),
        tags: note.tags.clone(),
        is_pinned: note.is_pinned,
        is_favorite: note.is_favorite,
        is_secret: note.is_secret,
        created_at: note.created_at.clone(),
        updated_at: note.updated_at.clone(),
    };
    runtime.notes.insert(note.id.clone(), note);
    Ok(dto)
}

#[tauri::command]
pub fn update_note(state: State<AppState>, input: UpdateNoteInput) -> AppResult<NoteDto> {
    let mut runtime = state.runtime.lock().expect("mutex poisoned");
    let key = *require_unlocked(&runtime)?;
    let conn = open_connection(&runtime.db_path)?;

    let existing = runtime
        .notes
        .get(&input.id)
        .ok_or_else(|| AppError::NotFound("Nota no encontrada.".into()))?
        .clone();

    let title = if input.title.trim().is_empty() {
        infer_title_from_markdown(&input.content).unwrap_or_else(|| "Nota sin título".to_string())
    } else {
        input.title
    };

    let tags = extract_tags(&input.content);
    let is_secret = is_secret_note(&tags);
    let now = Utc::now().to_rfc3339();

    let updated = CachedNote {
        id: existing.id,
        notebook_id: input.notebook_id,
        title,
        content: input.content.clone(),
        excerpt: build_excerpt(&input.content, 140),
        tags,
        is_secret,
        is_pinned: input.is_pinned,
        is_favorite: input.is_favorite,
        created_at: existing.created_at,
        updated_at: now,
    };

    persist_note(&conn, &key, &updated)?;
    let dto = NoteDto {
        id: updated.id.clone(),
        notebook_id: updated.notebook_id.clone(),
        title: updated.title.clone(),
        content: updated.content.clone(),
        tags: updated.tags.clone(),
        is_pinned: updated.is_pinned,
        is_favorite: updated.is_favorite,
        is_secret: updated.is_secret,
        created_at: updated.created_at.clone(),
        updated_at: updated.updated_at.clone(),
    };
    runtime.notes.insert(updated.id.clone(), updated);
    Ok(dto)
}

#[tauri::command]
pub fn toggle_note_favorite(state: State<AppState>, id: String) -> AppResult<NoteDto> {
    let mut runtime = state.runtime.lock().expect("mutex poisoned");
    let key = *require_unlocked(&runtime)?;
    let conn = open_connection(&runtime.db_path)?;

    let mut updated = runtime
        .notes
        .get(&id)
        .ok_or_else(|| AppError::NotFound("Nota no encontrada.".into()))?
        .clone();

    updated.is_favorite = !updated.is_favorite;
    persist_note(&conn, &key, &updated)?;

    let dto = NoteDto {
        id: updated.id.clone(),
        notebook_id: updated.notebook_id.clone(),
        title: updated.title.clone(),
        content: updated.content.clone(),
        tags: updated.tags.clone(),
        is_pinned: updated.is_pinned,
        is_favorite: updated.is_favorite,
        is_secret: updated.is_secret,
        created_at: updated.created_at.clone(),
        updated_at: updated.updated_at.clone(),
    };
    runtime.notes.insert(updated.id.clone(), updated);
    Ok(dto)
}

#[tauri::command]
pub fn write_pdf_file(
    state: State<AppState>,
    file_path: String,
    data: Vec<u8>,
) -> AppResult<()> {
    let runtime = state.runtime.lock().expect("mutex poisoned");
    let _ = require_unlocked(&runtime)?;
    if data.is_empty() {
        return Err(AppError::InvalidFormat("El PDF generado está vacío.".into()));
    }
    std::fs::write(&file_path, data)?;
    Ok(())
}

fn infer_title_from_markdown(content: &str) -> Option<String> {
    for line in content.lines() {
        let trimmed = line.trim().trim_start_matches('#').trim();
        if !trimmed.is_empty() {
            return Some(trimmed.chars().take(80).collect());
        }
    }
    None
}

#[tauri::command]
pub fn delete_note(state: State<AppState>, id: String) -> AppResult<()> {
    let mut runtime = state.runtime.lock().expect("mutex poisoned");
    let _ = require_unlocked(&runtime)?;
    let mut conn = open_connection(&runtime.db_path)?;

    let removed_note = runtime.notes.remove(&id);
    conn.execute("DELETE FROM notes WHERE id = ?1", [&id])?;

    // Clean up orphaned .enc attachment files that are no longer referenced by any remaining note
    if let Some(deleted) = removed_note {
        let candidate_ids = extract_attachment_ids(&deleted.content);
        if !candidate_ids.is_empty() {
            let still_referenced: HashSet<String> = runtime
                .notes
                .values()
                .flat_map(|n| extract_attachment_ids(&n.content))
                .collect();

            for att_id in candidate_ids {
                if !still_referenced.contains(&att_id) {
                    let _ = delete_attachment_record(&conn, &runtime.db_path, &att_id);
                    runtime.attachments.remove(&att_id);
                }
            }
        }
    }
    let _ = &mut conn;
    Ok(())
}

fn store_encrypted_attachment(
    runtime: &mut VaultRuntime,
    bytes: &[u8],
    mime_type: String,
    filename: String,
) -> AppResult<AttachmentCreatedDto> {
    if bytes.is_empty() {
        return Err(AppError::InvalidFormat("La imagen está vacía.".into()));
    }
    let validated_mime = validate_image_mime(&mime_type)?;
    let key = *require_unlocked(runtime)?;
    let conn = open_connection(&runtime.db_path)?;

    let id = Uuid::new_v4().to_string();
    let clean_name = if filename.trim().is_empty() {
        "imagen".to_string()
    } else {
        filename.trim().to_string()
    };

    write_encrypted_attachment_file(&runtime.db_path, &key, &id, bytes)?;

    let meta = CachedAttachmentMeta {
        id: id.clone(),
        mime_type: validated_mime.clone(),
        filename: clean_name.clone(),
        byte_size: bytes.len(),
        created_at: Utc::now().to_rfc3339(),
    };
    persist_attachment_meta(&conn, &key, &meta)?;
    runtime.attachments.insert(id.clone(), meta);

    let alt_text = PathBuf::from(&clean_name)
        .file_stem()
        .and_then(|s| s.to_str())
        .filter(|s| !s.is_empty())
        .unwrap_or("imagen")
        .to_string();

    Ok(AttachmentCreatedDto {
        id: id.clone(),
        filename: clean_name,
        mime_type: validated_mime,
        markdown_ref: format!("![{alt_text}](attachment://{id})"),
    })
}

#[tauri::command]
pub fn save_image_attachment(
    state: State<AppState>,
    data: Vec<u8>,
    mime_type: String,
    filename: String,
) -> AppResult<AttachmentCreatedDto> {
    let mut runtime = state.runtime.lock().expect("mutex poisoned");
    store_encrypted_attachment(&mut runtime, &data, mime_type, filename)
}

#[tauri::command]
pub fn import_image_attachment_from_path(
    state: State<AppState>,
    file_path: String,
) -> AppResult<AttachmentCreatedDto> {
    let path = PathBuf::from(&file_path);
    let ext = path
        .extension()
        .and_then(|e| e.to_str())
        .ok_or_else(|| AppError::InvalidFormat("Archivo sin extensión de imagen.".into()))?;
    let mime = detect_image_mime_from_ext(ext).ok_or_else(|| {
        AppError::InvalidFormat(format!(
            "Extensión .{ext} no soportada. Usa PNG, JPG, JPEG, WEBP o GIF."
        ))
    })?;
    let filename = path
        .file_name()
        .and_then(|n| n.to_str())
        .unwrap_or("imagen")
        .to_string();
    let bytes = std::fs::read(&path)?;

    let mut runtime = state.runtime.lock().expect("mutex poisoned");
    store_encrypted_attachment(&mut runtime, &bytes, mime.to_string(), filename)
}

#[tauri::command]
pub fn get_attachment_data(
    state: State<AppState>,
    id: String,
    allow_secret: bool,
) -> AppResult<AttachmentDataDto> {
    let runtime = state.runtime.lock().expect("mutex poisoned");
    let key = require_unlocked(&runtime)?;

    let normalized_id = id.trim().to_lowercase();
    let meta = runtime
        .attachments
        .get(&normalized_id)
        .ok_or_else(|| AppError::NotFound("Imagen adjunta no encontrada.".into()))?;

    // Privacy check: if an image belongs ONLY to #sec notes, deny access unless #sec mode is active
    let mut has_visible_ref = false;
    let mut has_secret_ref = false;
    for note in runtime.notes.values() {
        if extract_attachment_ids(&note.content).contains(&normalized_id) {
            if note.is_secret {
                has_secret_ref = true;
            } else {
                has_visible_ref = true;
            }
        }
    }
    if has_secret_ref && !has_visible_ref && !allow_secret {
        return Err(AppError::NotFound(
            "Adjunto protegido bajo #sec. Búscalo explícitamente con #sec.".into(),
        ));
    }

    let plain_bytes = read_encrypted_attachment_file(&runtime.db_path, key, &normalized_id)?;
    Ok(AttachmentDataDto {
        id: meta.id.clone(),
        filename: meta.filename.clone(),
        mime_type: meta.mime_type.clone(),
        data_base64: B64.encode(plain_bytes),
    })
}

#[tauri::command]
pub fn create_notebook(
    state: State<AppState>,
    name: String,
    color: Option<String>,
) -> AppResult<NotebookDto> {
    let trimmed = name.trim();
    if trimmed.is_empty() {
        return Err(AppError::InvalidFormat(
            "El nombre de la libreta no puede estar vacío.".into(),
        ));
    }

    let mut runtime = state.runtime.lock().expect("mutex poisoned");
    let key = *require_unlocked(&runtime)?;
    let conn = open_connection(&runtime.db_path)?;

    let now = Utc::now().to_rfc3339();
    let nb = CachedNotebook {
        id: Uuid::new_v4().to_string(),
        name: trimmed.to_string(),
        color: color.unwrap_or_else(|| "#D9383A".to_string()),
        created_at: now.clone(),
        updated_at: now,
    };

    persist_notebook(&conn, &key, &nb)?;
    let dto = NotebookDto {
        id: nb.id.clone(),
        name: nb.name.clone(),
        color: nb.color.clone(),
        note_count: 0,
        created_at: nb.created_at.clone(),
        updated_at: nb.updated_at.clone(),
    };
    runtime.notebooks.insert(nb.id.clone(), nb);
    Ok(dto)
}

#[tauri::command]
pub fn rename_notebook(
    state: State<AppState>,
    id: String,
    name: String,
    color: Option<String>,
) -> AppResult<NotebookDto> {
    let trimmed = name.trim();
    if trimmed.is_empty() {
        return Err(AppError::InvalidFormat(
            "El nombre de la libreta no puede estar vacío.".into(),
        ));
    }

    let mut runtime = state.runtime.lock().expect("mutex poisoned");
    let key = *require_unlocked(&runtime)?;
    let conn = open_connection(&runtime.db_path)?;

    let existing = runtime
        .notebooks
        .get(&id)
        .ok_or_else(|| AppError::NotFound("Libreta no encontrada.".into()))?
        .clone();

    let updated = CachedNotebook {
        id: existing.id,
        name: trimmed.to_string(),
        color: color.unwrap_or(existing.color),
        created_at: existing.created_at,
        updated_at: Utc::now().to_rfc3339(),
    };

    persist_notebook(&conn, &key, &updated)?;
    let note_count = runtime
        .notes
        .values()
        .filter(|n| !n.is_secret && n.notebook_id.as_deref() == Some(updated.id.as_str()))
        .count();

    let dto = NotebookDto {
        id: updated.id.clone(),
        name: updated.name.clone(),
        color: updated.color.clone(),
        note_count,
        created_at: updated.created_at.clone(),
        updated_at: updated.updated_at.clone(),
    };
    runtime.notebooks.insert(updated.id.clone(), updated);
    Ok(dto)
}

#[tauri::command]
pub fn delete_notebook(state: State<AppState>, id: String) -> AppResult<()> {
    let mut runtime = state.runtime.lock().expect("mutex poisoned");
    let _ = require_unlocked(&runtime)?;
    let conn = open_connection(&runtime.db_path)?;

    // Foreign key ON DELETE SET NULL moves notes to "Sin libreta" in DB
    conn.execute("DELETE FROM notebooks WHERE id = ?1", [&id])?;
    runtime.notebooks.remove(&id);
    for note in runtime.notes.values_mut() {
        if note.notebook_id.as_deref() == Some(id.as_str()) {
            note.notebook_id = None;
        }
    }
    Ok(())
}

#[tauri::command]
pub fn parse_enex_file(
    state: State<AppState>,
    path: String,
) -> AppResult<Vec<EnexParsedNote>> {
    let runtime = state.runtime.lock().expect("mutex poisoned");
    let _ = require_unlocked(&runtime)?;
    parse_enex_from_path(&PathBuf::from(path))
}

#[derive(Debug, Deserialize, Serialize)]
pub struct ConvertedImportNote {
    pub title: String,
    pub markdown: String,
    pub tags: Vec<String>,
    pub created_at: String,
    pub updated_at: String,
}

#[tauri::command]
pub fn import_converted_notes(
    state: State<AppState>,
    notebook_id: Option<String>,
    notes: Vec<ConvertedImportNote>,
) -> AppResult<ImportResultDto> {
    let mut runtime = state.runtime.lock().expect("mutex poisoned");
    let key = *require_unlocked(&runtime)?;
    let mut conn = open_connection(&runtime.db_path)?;

    let tx = conn.transaction()?;
    let mut imported_notes = 0usize;

    for item in notes {
        let mut content = item.markdown;
        // Append Evernote tags as #hashtags if not already present in the body
        let mut extra_tags = Vec::new();
        for tag in &item.tags {
            let normalized = if tag.starts_with('#') {
                tag.clone()
            } else {
                format!("#{tag}")
            };
            if !content.contains(&normalized) {
                extra_tags.push(normalized);
            }
        }
        if !extra_tags.is_empty() {
            if !content.ends_with('\n') {
                content.push('\n');
            }
            content.push('\n');
            content.push_str(&extra_tags.join(" "));
        }

        let extracted = extract_tags(&content);
        let note = CachedNote {
            id: Uuid::new_v4().to_string(),
            notebook_id: notebook_id.clone(),
            title: item.title,
            content: content.clone(),
            excerpt: build_excerpt(&content, 140),
            is_secret: is_secret_note(&extracted),
            tags: extracted,
            is_pinned: false,
            is_favorite: false,
            created_at: item.created_at,
            updated_at: item.updated_at,
        };

        persist_note(&tx, &key, &note)?;
        runtime.notes.insert(note.id.clone(), note);
        imported_notes += 1;
    }

    tx.commit()?;
    Ok(ImportResultDto {
        imported_notes,
        skipped_duplicates: 0,
        created_notebooks: 0,
    })
}

#[tauri::command]
pub fn export_notas_file(
    state: State<AppState>,
    scope: ExportScope,
    file_path: String,
    export_password: String,
) -> AppResult<usize> {
    let runtime = state.runtime.lock().expect("mutex poisoned");
    let key = *require_unlocked(&runtime)?;

    if export_password.chars().count() < 4 {
        return Err(AppError::InvalidFormat(
            "La contraseña de exportación debe tener al menos 4 caracteres.".into(),
        ));
    }

    let (scope_label, selected_notes): (&str, Vec<&CachedNote>) = match &scope {
        ExportScope::All => ("all", runtime.notes.values().collect()),
        ExportScope::Notebook { notebook_id } => (
            "notebook",
            runtime
                .notes
                .values()
                .filter(|n| n.notebook_id.as_deref() == Some(notebook_id.as_str()))
                .collect(),
        ),
        ExportScope::Note { note_id } => {
            let note = runtime
                .notes
                .get(note_id)
                .ok_or_else(|| AppError::NotFound("Nota no encontrada para exportar.".into()))?;
            ("note", vec![note])
        }
    };

    let referenced_notebook_ids: HashSet<&str> = selected_notes
        .iter()
        .filter_map(|n| n.notebook_id.as_deref())
        .collect();

    let notebooks: Vec<NotasExportNotebook> = runtime
        .notebooks
        .values()
        .filter(|nb| match &scope {
            ExportScope::All => true,
            ExportScope::Notebook { notebook_id } => nb.id == *notebook_id,
            ExportScope::Note { .. } => referenced_notebook_ids.contains(nb.id.as_str()),
        })
        .map(|nb| NotasExportNotebook {
            id: nb.id.clone(),
            name: nb.name.clone(),
            color: nb.color.clone(),
            created_at: nb.created_at.clone(),
            updated_at: nb.updated_at.clone(),
        })
        .collect();

    let notes: Vec<NotasExportNote> = selected_notes
        .iter()
        .map(|n| NotasExportNote {
            id: n.id.clone(),
            notebook_id: n.notebook_id.clone(),
            title: n.title.clone(),
            content: n.content.clone(),
            tags: n.tags.clone(),
            is_secret: n.is_secret,
            is_pinned: n.is_pinned,
            is_favorite: n.is_favorite,
            created_at: n.created_at.clone(),
            updated_at: n.updated_at.clone(),
        })
        .collect();

    let referenced_attachment_ids: HashSet<String> = selected_notes
        .iter()
        .flat_map(|n| extract_attachment_ids(&n.content))
        .collect();

    let mut attachments = Vec::new();
    for att_id in referenced_attachment_ids {
        if let Some(meta) = runtime.attachments.get(&att_id) {
            if let Ok(plain) = read_encrypted_attachment_file(&runtime.db_path, &key, &att_id) {
                attachments.push(NotasExportAttachment {
                    id: meta.id.clone(),
                    mime_type: meta.mime_type.clone(),
                    filename: meta.filename.clone(),
                    data_b64: B64.encode(plain),
                    created_at: meta.created_at.clone(),
                });
            }
        }
    }

    let count = notes.len();
    let bundle = NotasExportBundle {
        schema_version: 1,
        exported_at: Utc::now().to_rfc3339(),
        scope: scope_label.to_string(),
        notebooks,
        notes,
        attachments,
    };

    let sealed_bytes = seal_notas_bundle(&bundle, &export_password)?;
    std::fs::write(&file_path, sealed_bytes)?;
    Ok(count)
}

#[tauri::command]
pub fn import_notas_file(
    state: State<AppState>,
    file_path: String,
    import_password: String,
) -> AppResult<ImportResultDto> {
    let raw_bytes = std::fs::read(&file_path)?;
    let bundle = open_notas_bundle(&raw_bytes, &import_password)?;

    let mut runtime = state.runtime.lock().expect("mutex poisoned");
    let key = *require_unlocked(&runtime)?;
    let mut conn = open_connection(&runtime.db_path)?;

    let tx = conn.transaction()?;
    let mut created_notebooks = 0usize;
    let mut imported_notes = 0usize;
    let mut skipped_duplicates = 0usize;

    for nb in bundle.notebooks {
        if !runtime.notebooks.contains_key(&nb.id) {
            let cached = CachedNotebook {
                id: nb.id.clone(),
                name: nb.name,
                color: nb.color,
                created_at: nb.created_at,
                updated_at: nb.updated_at,
            };
            persist_notebook(&tx, &key, &cached)?;
            runtime.notebooks.insert(cached.id.clone(), cached);
            created_notebooks += 1;
        }
    }

    for item in bundle.notes {
        if runtime.notes.contains_key(&item.id) {
            skipped_duplicates += 1;
            continue;
        }

        let mut tags = extract_tags(&item.content);
        for t in item.tags {
            if !tags.iter().any(|existing| existing.eq_ignore_ascii_case(&t)) {
                tags.push(t);
            }
        }
        let is_secret = item.is_secret || is_secret_note(&tags);

        let note = CachedNote {
            id: item.id,
            notebook_id: item
                .notebook_id
                .filter(|nid| runtime.notebooks.contains_key(nid)),
            title: item.title,
            content: item.content.clone(),
            excerpt: build_excerpt(&item.content, 140),
            tags,
            is_secret,
            is_pinned: item.is_pinned,
            is_favorite: item.is_favorite,
            created_at: item.created_at,
            updated_at: item.updated_at,
        };

        persist_note(&tx, &key, &note)?;
        runtime.notes.insert(note.id.clone(), note);
        imported_notes += 1;
    }

    for att in bundle.attachments {
        if runtime.attachments.contains_key(&att.id) {
            continue;
        }
        let plain_bytes = B64
            .decode(&att.data_b64)
            .map_err(|e| AppError::InvalidFormat(format!("Imagen adjunta corrupta en .notas: {e}")))?;
        write_encrypted_attachment_file(&runtime.db_path, &key, &att.id, &plain_bytes)?;
        let cached = CachedAttachmentMeta {
            id: att.id.clone(),
            mime_type: att.mime_type,
            filename: att.filename,
            byte_size: plain_bytes.len(),
            created_at: att.created_at,
        };
        persist_attachment_meta(&tx, &key, &cached)?;
        runtime.attachments.insert(cached.id.clone(), cached);
    }

    tx.commit()?;
    Ok(ImportResultDto {
        imported_notes,
        skipped_duplicates,
        created_notebooks,
    })
}
