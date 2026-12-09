export type EditorPreference = "markdown" | "plain";
export type LanguagePreference = "auto" | "es" | "en";

export interface VaultStatus {
  initialized: boolean;
  unlocked: boolean;
  auto_lock_minutes: number;
  theme: "light" | "dark" | "system" | string;
  editor_mode: EditorPreference | string;
  language: LanguagePreference | string;
}

export interface NotebookDto {
  id: string;
  name: string;
  color: string;
  note_count: number;
  created_at: string;
  updated_at: string;
}

export interface NoteSummaryDto {
  id: string;
  notebook_id: string | null;
  notebook_name: string | null;
  title: string;
  excerpt: string;
  tags: string[];
  is_pinned: boolean;
  is_favorite: boolean;
  is_secret: boolean;
  created_at: string;
  updated_at: string;
}

export interface NoteDto {
  id: string;
  notebook_id: string | null;
  title: string;
  content: string;
  tags: string[];
  is_pinned: boolean;
  is_favorite: boolean;
  is_secret: boolean;
  created_at: string;
  updated_at: string;
}

export interface TagTreeNode {
  name: string;
  full_path: string;
  count: number;
  children: TagTreeNode[];
}

export interface SidebarDataDto {
  total_visible_notes: number;
  favorites_count: number;
  uncategorized_count: number;
  notebooks: NotebookDto[];
  tags: TagTreeNode[];
}

export type NoteFilter =
  | { type: "all" }
  | { type: "favorites" }
  | { type: "uncategorized" }
  | { type: "notebook"; notebook_id: string }
  | { type: "tag"; tag: string };

export interface CreateNoteInput {
  title?: string;
  content?: string;
  notebook_id?: string | null;
  extra_tags?: string[];
}

export interface UpdateNoteInput {
  id: string;
  title: string;
  content: string;
  notebook_id: string | null;
  is_pinned: boolean;
  is_favorite: boolean;
}

export interface EnexParsedNote {
  title: string;
  enml_html: string;
  tags: string[];
  created_at: string;
  updated_at: string;
}

export interface ConvertedImportNote {
  title: string;
  markdown: string;
  tags: string[];
  created_at: string;
  updated_at: string;
}

export interface ImportResultDto {
  imported_notes: number;
  skipped_duplicates: number;
  created_notebooks: number;
}

export type ExportScope =
  | { scope: "all" }
  | { scope: "notebook"; notebook_id: string }
  | { scope: "note"; note_id: string };

export interface AttachmentCreatedDto {
  id: string;
  filename: string;
  mime_type: string;
  markdown_ref: string;
}

export interface AttachmentDataDto {
  id: string;
  filename: string;
  mime_type: string;
  data_base64: string;
}
