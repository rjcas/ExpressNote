use serde::{Deserialize, Serialize};
use std::collections::HashMap;
use std::path::PathBuf;
use zeroize::Zeroizing;

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct VaultStatus {
    pub initialized: bool,
    pub unlocked: bool,
    pub auto_lock_minutes: u32,
    pub theme: String,
    pub editor_mode: String,
    pub language: String,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct NotebookDto {
    pub id: String,
    pub name: String,
    pub color: String,
    pub note_count: usize,
    pub created_at: String,
    pub updated_at: String,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct NoteSummaryDto {
    pub id: String,
    pub notebook_id: Option<String>,
    pub notebook_name: Option<String>,
    pub title: String,
    pub excerpt: String,
    pub tags: Vec<String>,
    pub is_pinned: bool,
    pub is_favorite: bool,
    pub is_secret: bool,
    pub created_at: String,
    pub updated_at: String,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct NoteDto {
    pub id: String,
    pub notebook_id: Option<String>,
    pub title: String,
    pub content: String,
    pub tags: Vec<String>,
    pub is_pinned: bool,
    pub is_favorite: bool,
    pub is_secret: bool,
    pub created_at: String,
    pub updated_at: String,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct TagTreeNode {
    pub name: String,
    pub full_path: String,
    pub count: usize,
    pub children: Vec<TagTreeNode>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct SidebarDataDto {
    pub total_visible_notes: usize,
    pub favorites_count: usize,
    pub uncategorized_count: usize,
    pub notebooks: Vec<NotebookDto>,
    pub tags: Vec<TagTreeNode>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(tag = "type", rename_all = "snake_case")]
pub enum NoteFilter {
    All,
    Favorites,
    Uncategorized,
    Notebook { notebook_id: String },
    Tag { tag: String },
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct CreateNoteInput {
    pub title: Option<String>,
    pub content: Option<String>,
    pub notebook_id: Option<String>,
    pub extra_tags: Option<Vec<String>>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct UpdateNoteInput {
    pub id: String,
    pub title: String,
    pub content: String,
    pub notebook_id: Option<String>,
    pub is_pinned: bool,
    #[serde(default)]
    pub is_favorite: bool,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct NoteEncryptedMeta {
    pub tags: Vec<String>,
    pub is_secret: bool,
    pub is_pinned: bool,
    #[serde(default)]
    pub is_favorite: bool,
}

/// Decrypted note cached in RAM while the vault is unlocked.
/// Dropped and cleared immediately upon lock / auto-lock.
#[derive(Debug, Clone)]
pub struct CachedNote {
    pub id: String,
    pub notebook_id: Option<String>,
    pub title: String,
    pub content: String,
    pub excerpt: String,
    pub tags: Vec<String>,
    pub is_secret: bool,
    pub is_pinned: bool,
    pub is_favorite: bool,
    pub created_at: String,
    pub updated_at: String,
}

#[derive(Debug, Clone)]
pub struct CachedNotebook {
    pub id: String,
    pub name: String,
    pub color: String,
    pub created_at: String,
    pub updated_at: String,
}

#[derive(Debug, Clone)]
pub struct CachedAttachmentMeta {
    pub id: String,
    pub mime_type: String,
    pub filename: String,
    pub byte_size: usize,
    pub created_at: String,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct AttachmentCreatedDto {
    pub id: String,
    pub filename: String,
    pub mime_type: String,
    pub markdown_ref: String,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct AttachmentDataDto {
    pub id: String,
    pub filename: String,
    pub mime_type: String,
    pub data_base64: String,
}

pub struct VaultRuntime {
    pub db_path: PathBuf,
    pub master_key: Option<Zeroizing<[u8; 32]>>,
    pub notebooks: HashMap<String, CachedNotebook>,
    pub notes: HashMap<String, CachedNote>,
    pub attachments: HashMap<String, CachedAttachmentMeta>,
}

impl VaultRuntime {
    pub fn new(db_path: PathBuf) -> Self {
        Self {
            db_path,
            master_key: None,
            notebooks: HashMap::new(),
            notes: HashMap::new(),
            attachments: HashMap::new(),
        }
    }

    pub fn lock(&mut self) {
        self.master_key = None; // Zeroizing<[u8; 32]> wipes memory on Drop
        self.notebooks.clear();
        self.notes.clear();
        self.attachments.clear();
    }

    pub fn is_unlocked(&self) -> bool {
        self.master_key.is_some()
    }
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct EnexParsedNote {
    pub title: String,
    pub enml_html: String,
    pub tags: Vec<String>,
    pub created_at: String,
    pub updated_at: String,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct ImportResultDto {
    pub imported_notes: usize,
    pub skipped_duplicates: usize,
    pub created_notebooks: usize,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(tag = "scope", rename_all = "snake_case")]
pub enum ExportScope {
    All,
    Notebook { notebook_id: String },
    Note { note_id: String },
}
