import React from "react";
import {
  BookOpen,
  Download,
  Edit3,
  Eye,
  FileDown,
  Maximize2,
  Minimize2,
  Pin,
  Shield,
  Star,
  Trash2,
} from "lucide-react";
import { useI18n } from "../i18n/I18nContext";
import type { EditorPreference, NotebookDto, NoteDto } from "../types/vault";
import { MarkdownEditor } from "./MarkdownEditor";
import { MarkdownPreview } from "./MarkdownPreview";
import { RichTextEditor } from "./RichTextEditor";

interface EditorPaneProps {
  note: NoteDto | null;
  notebooks: NotebookDto[];
  mode: "edit" | "read";
  editorPreference: EditorPreference;
  focusMode: boolean;
  saving: boolean;
  exportingPdf: boolean;
  allowSecretAttachments: boolean;
  onToggleMode: () => void;
  onToggleFocusMode: () => void;
  onChangeTitle: (title: string) => void;
  onChangeContent: (content: string) => void;
  onChangeNotebook: (notebookId: string | null) => void;
  onTogglePin: () => void;
  onToggleFavorite: () => void;
  onExportPdf: () => void;
  onExportSingleNote: (noteId: string) => void;
  onDeleteNote: (noteId: string) => void;
  onSelectTag: (tag: string) => void;
  onNotify?: (message: string) => void;
}

export const EditorPane: React.FC<EditorPaneProps> = ({
  note,
  notebooks,
  mode,
  editorPreference,
  focusMode,
  saving,
  exportingPdf,
  allowSecretAttachments,
  onToggleMode,
  onToggleFocusMode,
  onChangeTitle,
  onChangeContent,
  onChangeNotebook,
  onTogglePin,
  onToggleFavorite,
  onExportPdf,
  onExportSingleNote,
  onDeleteNote,
  onSelectTag,
  onNotify,
}) => {
  const { t } = useI18n();

  if (!note) {
    return (
      <main className="flex-1 h-full flex flex-col items-center justify-center bg-bear-lightBg dark:bg-bear-darkBg text-zinc-400 dark:text-zinc-500 px-8 text-center">
        <p className="text-sm font-medium text-zinc-500 dark:text-zinc-400">
          {t.editorPane.emptyPromptPrefix}{" "}
          <kbd className="px-1.5 py-0.5 text-xs rounded bg-zinc-200 dark:bg-zinc-800">
            Ctrl + N
          </kbd>
        </p>
        <p className="mt-2 text-xs">
          {t.editorPane.emptyHint("#hashtags", "#sec")}
        </p>
      </main>
    );
  }

  const handleToggleCheckbox = (checkboxIndex: number, nextChecked: boolean) => {
    let seen = 0;
    const updated = note.content.replace(
      /^(\s*[-*+]\s+\[)([ xX])(\])/gm,
      (full, prefix, _state, suffix) => {
        if (seen++ === checkboxIndex) {
          return `${prefix}${nextChecked ? "x" : " "}${suffix}`;
        }
        return full;
      }
    );
    onChangeContent(updated);
  };

  return (
    <main className="flex-1 h-full flex flex-col bg-bear-lightBg dark:bg-bear-darkBg overflow-hidden">
      {/* Top Action Bar */}
      <header className="h-12 px-4 flex items-center justify-between gap-3 border-b border-bear-lightBorder/80 dark:border-bear-darkBorder/80 bg-white/70 dark:bg-bear-darkBg/80 backdrop-blur-sm">
        <div className="flex items-center gap-2 min-w-0">
          <button
            onClick={onToggleFocusMode}
            title={
              focusMode ? t.editorPane.showSidebars : t.editorPane.focusMode
            }
            className="p-1.5 rounded-lg text-zinc-500 hover:text-zinc-900 dark:hover:text-zinc-100 hover:bg-zinc-200/60 dark:hover:bg-zinc-800 transition"
          >
            {focusMode ? (
              <Minimize2 className="h-4 w-4" />
            ) : (
              <Maximize2 className="h-4 w-4" />
            )}
          </button>

          {/* Notebook Selector */}
          <div className="flex items-center gap-1.5 text-xs text-zinc-600 dark:text-zinc-300 bg-zinc-100 dark:bg-bear-darkSurface rounded-lg px-2 py-1 border border-bear-lightBorder/70 dark:border-bear-darkBorder">
            <BookOpen className="h-3.5 w-3.5 text-bear-accent shrink-0" />
            <select
              value={note.notebook_id ?? ""}
              onChange={(e) => onChangeNotebook(e.target.value || null)}
              className="bg-transparent text-xs focus:outline-none cursor-pointer pr-1"
            >
              <option value="" className="dark:bg-zinc-900">
                {t.editorPane.uncategorized}
              </option>
              {notebooks.map((nb) => (
                <option key={nb.id} value={nb.id} className="dark:bg-zinc-900">
                  {nb.name}
                </option>
              ))}
            </select>
          </div>

          {note.is_secret && (
            <span className="inline-flex items-center gap-1 rounded-md bg-amber-500/15 border border-amber-500/25 px-2 py-0.5 text-[11px] font-medium text-amber-600 dark:text-amber-400">
              <Shield className="h-3 w-3" />
              {t.editorPane.secHiddenBadge}
            </span>
          )}

          {saving && (
            <span className="text-[11px] text-zinc-400 animate-pulse">
              {t.common.encrypting}
            </span>
          )}
        </div>

        {/* Right Controls: Mode Toggle (Ctrl+E), Favorite, Pin, Export PDF, Export .notas, Delete */}
        <div className="flex items-center gap-1.5">
          <button
            onClick={onToggleMode}
            title={t.editorPane.toggleModeTitle}
            className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium transition border ${
              mode === "edit"
                ? "bg-white dark:bg-bear-darkSurface border-bear-lightBorder dark:border-bear-darkBorder text-zinc-700 dark:text-zinc-200 hover:border-bear-accent/50"
                : "bg-bear-accent text-white border-bear-accent hover:bg-bear-accentHover"
            }`}
          >
            {mode === "edit" ? (
              <>
                <Eye className="h-3.5 w-3.5" />
                <span>{t.editorPane.readModeBtn}</span>
              </>
            ) : (
              <>
                <Edit3 className="h-3.5 w-3.5" />
                <span>{t.editorPane.editModeBtn}</span>
              </>
            )}
          </button>

          <button
            onClick={onToggleFavorite}
            title={
              note.is_favorite
                ? t.editorPane.favoriteRemove
                : t.editorPane.favoriteAdd
            }
            className={`p-1.5 rounded-lg transition ${
              note.is_favorite
                ? "text-amber-500 bg-amber-500/10"
                : "text-zinc-500 hover:text-amber-500 hover:bg-zinc-200/60 dark:hover:bg-zinc-800"
            }`}
          >
            <Star
              className={`h-4 w-4 ${
                note.is_favorite ? "fill-amber-400 text-amber-500" : ""
              }`}
            />
          </button>

          <button
            onClick={onTogglePin}
            title={note.is_pinned ? t.editorPane.unpinNote : t.editorPane.pinNote}
            className={`p-1.5 rounded-lg transition ${
              note.is_pinned
                ? "text-bear-accent bg-bear-accent/10"
                : "text-zinc-500 hover:text-zinc-900 dark:hover:text-zinc-100 hover:bg-zinc-200/60 dark:hover:bg-zinc-800"
            }`}
          >
            <Pin className={`h-4 w-4 ${note.is_pinned ? "fill-bear-accent" : ""}`} />
          </button>

          <button
            onClick={onExportPdf}
            disabled={exportingPdf}
            title={t.editorPane.exportPdfTitle}
            className="inline-flex items-center gap-1 rounded-lg px-2 py-1.5 text-xs font-medium text-zinc-600 dark:text-zinc-300 hover:text-bear-accent hover:bg-zinc-200/60 dark:hover:bg-zinc-800 disabled:opacity-50 transition"
          >
            <FileDown className="h-4 w-4" />
            <span className="hidden sm:inline">
              {exportingPdf ? t.editorPane.exportPdfBusy : t.editorPane.exportPdfBtn}
            </span>
          </button>

          <button
            onClick={() => onExportSingleNote(note.id)}
            title={t.editorPane.exportNotasTitle}
            className="p-1.5 rounded-lg text-zinc-500 hover:text-zinc-900 dark:hover:text-zinc-100 hover:bg-zinc-200/60 dark:hover:bg-zinc-800 transition"
          >
            <Download className="h-4 w-4" />
          </button>

          <button
            onClick={() => onDeleteNote(note.id)}
            title={t.editorPane.deleteNoteTitle}
            className="p-1.5 rounded-lg text-zinc-500 hover:text-red-500 hover:bg-red-500/10 transition"
          >
            <Trash2 className="h-4 w-4" />
          </button>
        </div>
      </header>

      {/* Title + Clickable Tags Metadata Strip */}
      <div className="px-9 pt-5 pb-2 max-w-[852px] w-full mx-auto">
        <input
          type="text"
          value={note.title}
          onChange={(e) => onChangeTitle(e.target.value)}
          placeholder={t.editorPane.titlePlaceholder}
          className="w-full bg-transparent text-2xl font-bold tracking-tight text-zinc-900 dark:text-zinc-100 placeholder:text-zinc-300 dark:placeholder:text-zinc-700 focus:outline-none"
        />
        {note.tags.length > 0 && (
          <div className="mt-2 flex flex-wrap gap-1.5">
            {note.tags.map((tag) => (
              <button
                key={tag}
                type="button"
                onClick={() => onSelectTag(tag)}
                title={t.editorPane.filterNotesWithTag(tag)}
                className={`rounded-md px-2 py-0.5 text-[11px] font-medium transition hover:ring-1 hover:ring-current ${
                  tag.toLowerCase().startsWith("#sec")
                    ? "bg-amber-500/15 text-amber-600 dark:text-amber-400"
                    : "bg-bear-accent/10 text-bear-accent"
                }`}
              >
                {tag}
              </button>
            ))}
          </div>
        )}
      </div>

      {/* Dual Mode Content Area */}
      <div className="flex-1 overflow-hidden">
        {mode === "edit" ? (
          editorPreference === "plain" ? (
            <RichTextEditor
              key={note.id}
              noteId={note.id}
              value={note.content}
              allowSecretAttachments={allowSecretAttachments}
              onChange={onChangeContent}
              onNotify={onNotify}
            />
          ) : (
            <MarkdownEditor
              key={note.id}
              noteId={note.id}
              value={note.content}
              editorPreference={editorPreference}
              onChange={onChangeContent}
              onNotify={onNotify}
            />
          )
        ) : (
          <MarkdownPreview
            content={note.content}
            allowSecret={allowSecretAttachments}
            onToggleCheckbox={handleToggleCheckbox}
            onSelectTag={onSelectTag}
          />
        )}
      </div>
    </main>
  );
};
