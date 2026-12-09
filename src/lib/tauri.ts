import { invoke } from "@tauri-apps/api/core";
import { open, save } from "@tauri-apps/plugin-dialog";
import type {
  AttachmentCreatedDto,
  AttachmentDataDto,
  ConvertedImportNote,
  CreateNoteInput,
  EnexParsedNote,
  ExportScope,
  ImportResultDto,
  NoteDto,
  NoteFilter,
  NotebookDto,
  NoteSummaryDto,
  SidebarDataDto,
  UpdateNoteInput,
  VaultStatus,
} from "../types/vault";

export const api = {
  getVaultStatus: () => invoke<VaultStatus>("get_vault_status"),

  setupMasterPassword: (masterPassword: string) =>
    invoke<VaultStatus>("setup_master_password", { masterPassword }),

  unlockVault: (masterPassword: string) =>
    invoke<VaultStatus>("unlock_vault", { masterPassword }),

  lockVault: () => invoke<void>("lock_vault"),

  changeMasterPassword: (currentPassword: string, newPassword: string) =>
    invoke<void>("change_master_password", { currentPassword, newPassword }),

  updateVaultSettings: (
    autoLockMinutes: number,
    theme: string,
    editorMode?: string,
    language?: string
  ) =>
    invoke<VaultStatus>("update_vault_settings", {
      autoLockMinutes,
      theme,
      editorMode,
      language,
    }),

  getSidebarData: () => invoke<SidebarDataDto>("get_sidebar_data"),

  listNotes: (filter: NoteFilter, searchQuery: string) =>
    invoke<NoteSummaryDto[]>("list_notes", { filter, searchQuery }),

  getNote: (id: string) => invoke<NoteDto>("get_note", { id }),

  createNote: (input: CreateNoteInput) =>
    invoke<NoteDto>("create_note", { input }),

  updateNote: (input: UpdateNoteInput) =>
    invoke<NoteDto>("update_note", { input }),

  toggleNoteFavorite: (id: string) =>
    invoke<NoteDto>("toggle_note_favorite", { id }),

  writePdfFile: (filePath: string, data: number[]) =>
    invoke<void>("write_pdf_file", { filePath, data }),

  deleteNote: (id: string) => invoke<void>("delete_note", { id }),

  createNotebook: (name: string, color?: string) =>
    invoke<NotebookDto>("create_notebook", { name, color }),

  renameNotebook: (id: string, name: string, color?: string) =>
    invoke<NotebookDto>("rename_notebook", { id, name, color }),

  deleteNotebook: (id: string) => invoke<void>("delete_notebook", { id }),

  parseEnexFile: (path: string) =>
    invoke<EnexParsedNote[]>("parse_enex_file", { path }),

  importConvertedNotes: (
    notebookId: string | null,
    notes: ConvertedImportNote[]
  ) => invoke<ImportResultDto>("import_converted_notes", { notebookId, notes }),

  exportNotasFile: (
    scope: ExportScope,
    filePath: string,
    exportPassword: string
  ) =>
    invoke<number>("export_notas_file", {
      scope,
      filePath,
      exportPassword,
    }),

  importNotasFile: (filePath: string, importPassword: string) =>
    invoke<ImportResultDto>("import_notas_file", {
      filePath,
      importPassword,
    }),

  saveImageAttachment: (
    data: number[],
    mimeType: string,
    filename: string
  ) =>
    invoke<AttachmentCreatedDto>("save_image_attachment", {
      data,
      mimeType,
      filename,
    }),

  importImageAttachmentFromPath: (filePath: string) =>
    invoke<AttachmentCreatedDto>("import_image_attachment_from_path", {
      filePath,
    }),

  getAttachmentData: (id: string, allowSecret: boolean) =>
    invoke<AttachmentDataDto>("get_attachment_data", { id, allowSecret }),
};

export async function pickImageFile(): Promise<string | null> {
  const result = await open({
    multiple: false,
    title: "Insertar imagen en la nota",
    filters: [
      {
        name: "Imágenes",
        extensions: ["png", "jpg", "jpeg", "webp", "gif"],
      },
    ],
  });
  return typeof result === "string" ? result : null;
}

export async function pickPdfExportFile(
  defaultName = "nota-expressnote.pdf"
): Promise<string | null> {
  const result = await save({
    title: "Exportar nota a PDF",
    defaultPath: defaultName,
    filters: [{ name: "Documento PDF", extensions: ["pdf"] }],
  });
  return typeof result === "string" ? result : null;
}

export async function pickEnexFile(): Promise<string | null> {
  const result = await open({
    multiple: false,
    title: "Seleccionar archivo de Evernote (.enex)",
    filters: [{ name: "Evernote Export", extensions: ["enex"] }],
  });
  return typeof result === "string" ? result : null;
}

export async function pickNotasImportFile(): Promise<string | null> {
  const result = await open({
    multiple: false,
    title: "Importar archivo cifrado (.notas)",
    filters: [{ name: "ExpressNote Notas", extensions: ["notas"] }],
  });
  return typeof result === "string" ? result : null;
}

export async function pickNotasExportFile(
  defaultName = "respaldo-expressnote.notas"
): Promise<string | null> {
  const result = await save({
    title: "Exportar en formato cifrado (.notas)",
    defaultPath: defaultName,
    filters: [{ name: "ExpressNote Notas", extensions: ["notas"] }],
  });
  return typeof result === "string" ? result : null;
}
