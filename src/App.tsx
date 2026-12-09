import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { EditorPane } from "./components/EditorPane";
import { LockScreen } from "./components/LockScreen";
import { AboutModal } from "./components/Modals/AboutModal";
import { ConfirmModal } from "./components/Modals/ConfirmModal";
import { HelpModal } from "./components/Modals/HelpModal";
import { ImportExportModal } from "./components/Modals/ImportExportModal";
import { NotebookModal } from "./components/Modals/NotebookModal";
import { SettingsModal } from "./components/Modals/SettingsModal";
import { NoteList } from "./components/NoteList";
import { Sidebar } from "./components/Sidebar";
import { useAutoLock } from "./hooks/useAutoLock";
import { useTheme } from "./hooks/useTheme";
import { useI18n } from "./i18n/I18nContext";
import { exportNoteToPdfFile } from "./lib/pdf";
import { api, pickPdfExportFile } from "./lib/tauri";
import type {
  EditorPreference,
  LanguagePreference,
  NotebookDto,
  NoteDto,
  NoteFilter,
  NoteSummaryDto,
  SidebarDataDto,
  VaultStatus,
} from "./types/vault";

type PendingConfirm =
  | { kind: "note"; id: string; title: string }
  | { kind: "notebook"; notebook: NotebookDto };

export function App() {
  const { locale, t, setLanguagePreference } = useI18n();
  const [status, setStatus] = useState<VaultStatus | null>(null);
  const [sidebarData, setSidebarData] = useState<SidebarDataDto | null>(null);
  const [filter, setFilter] = useState<NoteFilter>({ type: "all" });
  const [searchQuery, setSearchQuery] = useState("");
  const [notes, setNotes] = useState<NoteSummaryDto[]>([]);
  const [activeNote, setActiveNote] = useState<NoteDto | null>(null);
  const [editorMode, setEditorMode] = useState<"edit" | "read">("edit");
  const [focusMode, setFocusMode] = useState(false);
  const [saving, setSaving] = useState(false);
  const [exportingPdf, setExportingPdf] = useState(false);
  const [startupError, setStartupError] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);

  // Modals
  const [notebookModal, setNotebookModal] = useState<{
    open: boolean;
    editing: NotebookDto | null;
  }>({ open: false, editing: null });
  const [importExportModal, setImportExportModal] = useState<{
    open: boolean;
    tab: "enex" | "export" | "import_notas";
    exportNoteId: string | null;
  }>({ open: false, tab: "enex", exportNoteId: null });
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [helpOpen, setHelpOpen] = useState(false);
  const [aboutOpen, setAboutOpen] = useState(false);
  const [pendingConfirm, setPendingConfirm] = useState<PendingConfirm | null>(
    null
  );

  const searchInputRef = useRef<HTMLInputElement>(null);
  const saveTimerRef = useRef<number | null>(null);

  useTheme(status?.theme ?? "system");

  const editorPreference: EditorPreference =
    status?.editor_mode === "plain" ? "plain" : "markdown";

  const showToast = useCallback((msg: string) => {
    setToast(msg);
    window.setTimeout(() => setToast(null), 3600);
  }, []);

  const syncLanguageFromStatus = useCallback(
    (st: VaultStatus) => {
      const lang = st.language;
      if (lang === "es" || lang === "en") {
        setLanguagePreference(lang as LanguagePreference);
      }
    },
    [setLanguagePreference]
  );

  const refreshStatus = useCallback(async () => {
    try {
      setStartupError(null);
      const st = await api.getVaultStatus();
      setStatus(st);
      syncLanguageFromStatus(st);
    } catch (err) {
      setStartupError(typeof err === "string" ? err : String(err));
    }
  }, [syncLanguageFromStatus]);

  useEffect(() => {
    refreshStatus();
  }, [refreshStatus]);

  const refreshWorkspace = useCallback(
    async (currentFilter: NoteFilter = filter, query: string = searchQuery) => {
      const [sb, list] = await Promise.all([
        api.getSidebarData(),
        api.listNotes(currentFilter, query),
      ]);
      setSidebarData(sb);
      setNotes(list);
      return list;
    },
    [filter, searchQuery]
  );

  useEffect(() => {
    if (!status?.unlocked) return;
    let cancelled = false;
    (async () => {
      const list = await refreshWorkspace(filter, searchQuery);
      if (cancelled) return;
      if (activeNote && !list.some((n) => n.id === activeNote.id)) {
        setActiveNote(list.length > 0 ? await api.getNote(list[0].id) : null);
      } else if (!activeNote && list.length > 0) {
        setActiveNote(await api.getNote(list[0].id));
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [status?.unlocked, filter, searchQuery]);

  const handleLock = useCallback(async () => {
    if (saveTimerRef.current) {
      window.clearTimeout(saveTimerRef.current);
      saveTimerRef.current = null;
    }
    await api.lockVault();
    setActiveNote(null);
    setNotes([]);
    setSidebarData(null);
    setSearchQuery("");
    setHelpOpen(false);
    setAboutOpen(false);
    setSettingsOpen(false);
    setPendingConfirm(null);
    setStatus((prev) => (prev ? { ...prev, unlocked: false } : prev));
  }, []);

  useAutoLock(
    Boolean(status?.unlocked),
    status?.auto_lock_minutes ?? 5,
    handleLock
  );

  const handleUnlock = async (password: string) => {
    const st = await api.unlockVault(password);
    setStatus(st);
    syncLanguageFromStatus(st);
  };

  const handleSetup = async (password: string) => {
    const st = await api.setupMasterPassword(password);
    setStatus(st);
    syncLanguageFromStatus(st);
  };

  const handleSelectNote = async (id: string) => {
    const note = await api.getNote(id);
    setActiveNote(note);
  };

  const handleCreateNote = useCallback(async () => {
    const notebookId =
      filter.type === "notebook" ? filter.notebook_id : null;
    const extraTags = filter.type === "tag" ? [filter.tag] : undefined;
    const defaultTitle = t.toasts.newNoteDefaultTitle;

    const created = await api.createNote({
      title: defaultTitle,
      content:
        filter.type === "tag"
          ? `# ${defaultTitle}\n\n${filter.tag}\n\n`
          : editorPreference === "plain"
          ? ""
          : `# ${defaultTitle}\n\n`,
      notebook_id: notebookId,
      extra_tags: extraTags,
    });
    await refreshWorkspace(filter, searchQuery);
    setActiveNote(created);
    setEditorMode("edit");
  }, [filter, searchQuery, refreshWorkspace, editorPreference, t]);

  const scheduleSave = useCallback(
    (nextNote: NoteDto) => {
      if (saveTimerRef.current) {
        window.clearTimeout(saveTimerRef.current);
      }
      setSaving(true);
      saveTimerRef.current = window.setTimeout(async () => {
        try {
          const saved = await api.updateNote({
            id: nextNote.id,
            title: nextNote.title,
            content: nextNote.content,
            notebook_id: nextNote.notebook_id,
            is_pinned: nextNote.is_pinned,
            is_favorite: nextNote.is_favorite,
          });
          setActiveNote((curr) =>
            curr && curr.id === saved.id ? saved : curr
          );
          const updatedList = await refreshWorkspace(filter, searchQuery);
          if (!updatedList.some((n) => n.id === saved.id)) {
            setActiveNote(
              updatedList.length > 0
                ? await api.getNote(updatedList[0].id)
                : null
            );
            if (saved.is_secret) {
              showToast(t.toasts.secHidden);
            }
          }
        } finally {
          setSaving(false);
        }
      }, 350);
    },
    [filter, searchQuery, refreshWorkspace, showToast, t]
  );

  const patchActiveNote = (patch: Partial<NoteDto>) => {
    if (!activeNote) return;
    const next = { ...activeNote, ...patch };
    setActiveNote(next);
    scheduleSave(next);
  };

  const handleToggleFavorite = useCallback(
    async (id: string) => {
      const updated = await api.toggleNoteFavorite(id);
      setActiveNote((curr) => (curr && curr.id === updated.id ? updated : curr));
      await refreshWorkspace(filter, searchQuery);
      showToast(
        updated.is_favorite ? t.toasts.favoriteAdded : t.toasts.favoriteRemoved
      );
    },
    [filter, searchQuery, refreshWorkspace, showToast, t]
  );

  const handleTogglePin = useCallback(
    async (id: string) => {
      if (activeNote && activeNote.id === id) {
        if (saveTimerRef.current) {
          window.clearTimeout(saveTimerRef.current);
          saveTimerRef.current = null;
          setSaving(false);
        }
        const saved = await api.updateNote({
          id: activeNote.id,
          title: activeNote.title,
          content: activeNote.content,
          notebook_id: activeNote.notebook_id,
          is_pinned: !activeNote.is_pinned,
          is_favorite: activeNote.is_favorite,
        });
        setActiveNote((curr) => (curr && curr.id === saved.id ? saved : curr));
        const updatedList = await refreshWorkspace(filter, searchQuery);
        if (!updatedList.some((n) => n.id === saved.id)) {
          setActiveNote(
            updatedList.length > 0 ? await api.getNote(updatedList[0].id) : null
          );
          if (saved.is_secret) {
            showToast(t.toasts.secHidden);
          }
        }
        return;
      }

      const target = await api.getNote(id);
      const saved = await api.updateNote({
        id: target.id,
        title: target.title,
        content: target.content,
        notebook_id: target.notebook_id,
        is_pinned: !target.is_pinned,
        is_favorite: target.is_favorite,
      });
      setActiveNote((curr) => (curr && curr.id === saved.id ? saved : curr));
      await refreshWorkspace(filter, searchQuery);
    },
    [activeNote, filter, searchQuery, refreshWorkspace, showToast, t]
  );

  const requestDeleteNote = useCallback(
    (noteId: string, noteTitle?: string) => {
      const resolvedTitle =
        noteTitle?.trim() ||
        notes.find((n) => n.id === noteId)?.title ||
        (activeNote?.id === noteId ? activeNote.title : "") ||
        t.noteList.untitled;
      setPendingConfirm({ kind: "note", id: noteId, title: resolvedTitle });
    },
    [notes, activeNote, t]
  );

  const handleExportPdf = useCallback(async () => {
    if (!activeNote) return;
    const safeName = (activeNote.title || "note")
      .replace(/[<>:"/\\|?*]+/g, "_")
      .trim()
      .slice(0, 64);
    const targetPath = await pickPdfExportFile(`${safeName || "note"}.pdf`);
    if (!targetPath) return;

    setExportingPdf(true);
    try {
      const allowSecret = Boolean(
        activeNote.is_secret && /(^|\s)#sec(\/|\s|$)/i.test(searchQuery)
      );
      await exportNoteToPdfFile(activeNote, targetPath, allowSecret, locale);
      showToast(t.toasts.pdfExported);
    } catch (err) {
      showToast(
        t.toasts.pdfError(typeof err === "string" ? err : String(err))
      );
    } finally {
      setExportingPdf(false);
    }
  }, [activeNote, searchQuery, locale, showToast, t]);

  const confirmDeleteAction = async () => {
    if (!pendingConfirm) return;
    const action = pendingConfirm;
    setPendingConfirm(null);

    if (action.kind === "note") {
      if (activeNote?.id === action.id && saveTimerRef.current) {
        window.clearTimeout(saveTimerRef.current);
        saveTimerRef.current = null;
        setSaving(false);
      }
      await api.deleteNote(action.id);
      const list = await refreshWorkspace(filter, searchQuery);
      if (
        !activeNote ||
        activeNote.id === action.id ||
        !list.some((n) => n.id === activeNote.id)
      ) {
        setActiveNote(list.length > 0 ? await api.getNote(list[0].id) : null);
      }
      showToast(t.toasts.noteDeleted);
    } else {
      await api.deleteNotebook(action.notebook.id);
      if (
        filter.type === "notebook" &&
        filter.notebook_id === action.notebook.id
      ) {
        setFilter({ type: "all" });
      } else {
        await refreshWorkspace(filter, searchQuery);
      }
      showToast(t.toasts.notebookDeleted(action.notebook.name));
    }
  };

  const handleSelectTag = useCallback(
    (rawTag: string) => {
      const normalized = rawTag.startsWith("#") ? rawTag : `#${rawTag}`;
      if (searchQuery.trim().toLowerCase() === normalized.toLowerCase()) {
        setSearchQuery("");
        return;
      }
      setFilter({ type: "all" });
      setSearchQuery(normalized);
      setFocusMode(false);
    },
    [searchQuery]
  );

  const activeTagFilter = useMemo(() => {
    if (filter.type === "tag") return filter.tag;
    const trimmed = searchQuery.trim();
    if (/^#[\p{L}][\p{L}\p{N}_\-]*(?:\/[\p{L}\p{N}_\-]+)*$/u.test(trimmed)) {
      return trimmed;
    }
    return null;
  }, [filter, searchQuery]);

  // Global keyboard shortcuts (F1 Help works anywhere; Ctrl shortcuts when unlocked)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "F1") {
        e.preventDefault();
        setHelpOpen(true);
        return;
      }
      if (!status?.unlocked) return;
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "e") {
        e.preventDefault();
        setEditorMode((m) => (m === "edit" ? "read" : "edit"));
      } else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "n") {
        e.preventDefault();
        handleCreateNote();
      } else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "l") {
        e.preventDefault();
        handleLock();
      } else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "f") {
        e.preventDefault();
        setFocusMode(false);
        searchInputRef.current?.focus();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [status?.unlocked, handleCreateNote, handleLock]);

  const sectionTitle = useMemo(() => {
    if (activeTagFilter) {
      return activeTagFilter;
    }
    switch (filter.type) {
      case "all":
        return t.sidebar.allNotes;
      case "favorites":
        return t.sidebar.favorites;
      case "uncategorized":
        return t.sidebar.uncategorized;
      case "notebook":
        return (
          sidebarData?.notebooks.find((n) => n.id === filter.notebook_id)
            ?.name ?? t.sidebar.notebooks
        );
      case "tag":
        return filter.tag;
    }
  }, [filter, sidebarData, activeTagFilter, t]);

  if (startupError) {
    return (
      <div className="h-screen w-screen flex items-center justify-center bg-bear-lightBg dark:bg-bear-darkBg px-4">
        <div className="w-full max-w-md rounded-2xl border border-red-500/25 bg-white dark:bg-bear-darkSurface p-6 shadow-xl text-center space-y-4">
          <h2 className="text-base font-semibold text-zinc-900 dark:text-zinc-100">
            {t.startupErrorTitle}
          </h2>
          <p className="text-xs text-red-600 dark:text-red-400 break-words">
            {startupError}
          </p>
          <button
            type="button"
            onClick={() => void refreshStatus()}
            className="rounded-xl bg-bear-accent hover:bg-bear-accentHover text-white px-4 py-2 text-xs font-medium transition"
          >
            {t.retry}
          </button>
        </div>
      </div>
    );
  }

  if (!status) {
    return (
      <div className="h-screen w-screen flex items-center justify-center bg-bear-lightBg dark:bg-bear-darkBg text-sm text-zinc-400">
        {t.appStarting}
      </div>
    );
  }

  if (!status.unlocked) {
    return (
      <>
        <LockScreen
          initialized={status.initialized}
          onUnlock={handleUnlock}
          onSetup={handleSetup}
        />
        {helpOpen && <HelpModal onClose={() => setHelpOpen(false)} />}
      </>
    );
  }

  return (
    <div className="h-screen w-screen flex overflow-hidden bg-bear-lightBg dark:bg-bear-darkBg">
      {!focusMode && (
        <>
          <Sidebar
            data={sidebarData}
            filter={filter}
            activeTagFilter={activeTagFilter}
            onSelectFilter={(f) => {
              setFilter(f);
              setSearchQuery("");
            }}
            onSelectTag={handleSelectTag}
            onNewNotebook={() =>
              setNotebookModal({ open: true, editing: null })
            }
            onEditNotebook={(nb) =>
              setNotebookModal({ open: true, editing: nb })
            }
            onDeleteNotebook={(nb) =>
              setPendingConfirm({ kind: "notebook", notebook: nb })
            }
            onOpenImportExport={() =>
              setImportExportModal({
                open: true,
                tab: "enex",
                exportNoteId: null,
              })
            }
            onOpenSettings={() => setSettingsOpen(true)}
            onOpenHelp={() => setHelpOpen(true)}
            onOpenAbout={() => setAboutOpen(true)}
            onLockVault={handleLock}
          />

          <NoteList
            notes={notes}
            selectedNoteId={activeNote?.id ?? null}
            searchQuery={searchQuery}
            activeTagFilter={activeTagFilter}
            sectionTitle={sectionTitle}
            searchInputRef={searchInputRef}
            onSearchChange={setSearchQuery}
            onSelectNote={handleSelectNote}
            onCreateNote={handleCreateNote}
            onToggleFavorite={handleToggleFavorite}
            onTogglePin={handleTogglePin}
            onDeleteNote={requestDeleteNote}
            onSelectTag={handleSelectTag}
            onClearTagFilter={() => {
              setSearchQuery("");
              if (filter.type === "tag") {
                setFilter({ type: "all" });
              }
            }}
          />
        </>
      )}

      <EditorPane
        note={activeNote}
        notebooks={sidebarData?.notebooks ?? []}
        mode={editorMode}
        editorPreference={editorPreference}
        focusMode={focusMode}
        saving={saving}
        exportingPdf={exportingPdf}
        allowSecretAttachments={Boolean(
          activeNote?.is_secret && /(^|\s)#sec(\/|\s|$)/i.test(searchQuery)
        )}
        onToggleMode={() =>
          setEditorMode((m) => (m === "edit" ? "read" : "edit"))
        }
        onToggleFocusMode={() => setFocusMode((v) => !v)}
        onChangeTitle={(title) => patchActiveNote({ title })}
        onChangeContent={(content) => patchActiveNote({ content })}
        onChangeNotebook={(notebook_id) => patchActiveNote({ notebook_id })}
        onTogglePin={() =>
          activeNote && patchActiveNote({ is_pinned: !activeNote.is_pinned })
        }
        onToggleFavorite={() =>
          activeNote && void handleToggleFavorite(activeNote.id)
        }
        onExportPdf={() => void handleExportPdf()}
        onExportSingleNote={(noteId) =>
          setImportExportModal({
            open: true,
            tab: "export",
            exportNoteId: noteId,
          })
        }
        onDeleteNote={(noteId) => requestDeleteNote(noteId)}
        onSelectTag={handleSelectTag}
        onNotify={showToast}
      />

      {notebookModal.open && (
        <NotebookModal
          notebook={notebookModal.editing}
          onClose={() => setNotebookModal({ open: false, editing: null })}
          onSave={async (name, color) => {
            if (notebookModal.editing) {
              await api.renameNotebook(notebookModal.editing.id, name, color);
            } else {
              await api.createNotebook(name, color);
            }
            await refreshWorkspace(filter, searchQuery);
          }}
        />
      )}

      {importExportModal.open && (
        <ImportExportModal
          notebooks={sidebarData?.notebooks ?? []}
          selectedNoteId={activeNote?.id ?? null}
          initialTab={importExportModal.tab}
          initialExportNoteId={importExportModal.exportNoteId}
          onClose={() =>
            setImportExportModal({
              open: false,
              tab: "enex",
              exportNoteId: null,
            })
          }
          onSuccessRefresh={async (msg) => {
            await refreshWorkspace(filter, searchQuery);
            showToast(msg);
          }}
        />
      )}

      {settingsOpen && (
        <SettingsModal
          status={status}
          onClose={() => setSettingsOpen(false)}
          onUpdatedStatus={(next) => {
            setStatus(next);
            syncLanguageFromStatus(next);
          }}
        />
      )}

      {helpOpen && <HelpModal onClose={() => setHelpOpen(false)} />}

      {aboutOpen && <AboutModal onClose={() => setAboutOpen(false)} />}

      {pendingConfirm && (
        <ConfirmModal
          title={
            pendingConfirm.kind === "note"
              ? t.confirm.deleteNoteTitle
              : t.confirm.deleteNotebookTitle
          }
          message={
            pendingConfirm.kind === "note"
              ? t.confirm.deleteNoteMessage(pendingConfirm.title)
              : t.confirm.deleteNotebookMessage(pendingConfirm.notebook.name)
          }
          onConfirm={() => void confirmDeleteAction()}
          onCancel={() => setPendingConfirm(null)}
        />
      )}

      {toast && (
        <div className="fixed bottom-4 right-4 z-50 rounded-xl bg-zinc-900 dark:bg-zinc-100 text-white dark:text-zinc-900 px-4 py-2.5 text-xs font-medium shadow-lg">
          {toast}
        </div>
      )}
    </div>
  );
}

export default App;
