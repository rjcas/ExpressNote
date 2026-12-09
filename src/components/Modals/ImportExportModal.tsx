import React, { useEffect, useState } from "react";
import { Download, FileCode2, Lock, Upload, X } from "lucide-react";
import { useI18n } from "../../i18n/I18nContext";
import { convertEnexNotesToMarkdown } from "../../lib/enex";
import {
  api,
  pickEnexFile,
  pickNotasExportFile,
  pickNotasImportFile,
} from "../../lib/tauri";
import type { ExportScope, NotebookDto } from "../../types/vault";

interface ImportExportModalProps {
  notebooks: NotebookDto[];
  selectedNoteId: string | null;
  initialTab?: "enex" | "export" | "import_notas";
  initialExportNoteId?: string | null;
  onClose: () => void;
  onSuccessRefresh: (message: string) => Promise<void>;
}

export const ImportExportModal: React.FC<ImportExportModalProps> = ({
  notebooks,
  selectedNoteId,
  initialTab = "enex",
  initialExportNoteId = null,
  onClose,
  onSuccessRefresh,
}) => {
  const { t } = useI18n();
  const [tab, setTab] = useState<"enex" | "export" | "import_notas">(initialTab);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [enexTargetNotebook, setEnexTargetNotebook] = useState<string>("");

  const [exportScopeType, setExportScopeType] = useState<
    "all" | "notebook" | "note"
  >(initialExportNoteId ? "note" : "all");
  const [exportNotebookId, setExportNotebookId] = useState<string>(
    notebooks[0]?.id ?? ""
  );
  const [exportPassword, setExportPassword] = useState("");

  const [importNotasPath, setImportNotasPath] = useState<string | null>(null);
  const [importPassword, setImportPassword] = useState("");

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  const handleImportEnex = async () => {
    setError(null);
    const path = await pickEnexFile();
    if (!path) return;

    setBusy(true);
    try {
      const parsed = await api.parseEnexFile(path);
      if (parsed.length === 0) {
        setError(t.importExport.enexEmptyError);
        return;
      }
      const converted = convertEnexNotesToMarkdown(parsed);
      const res = await api.importConvertedNotes(
        enexTargetNotebook || null,
        converted
      );
      await onSuccessRefresh(t.importExport.enexSuccess(res.imported_notes));
      onClose();
    } catch (err) {
      setError(typeof err === "string" ? err : String(err));
    } finally {
      setBusy(false);
    }
  };

  const handleExportNotas = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (exportPassword.length < 4) {
      setError(t.importExport.exportPasswordError);
      return;
    }

    let scope: ExportScope = { scope: "all" };
    if (exportScopeType === "notebook") {
      if (!exportNotebookId) {
        setError(t.importExport.exportSelectNotebookError);
        return;
      }
      scope = { scope: "notebook", notebook_id: exportNotebookId };
    } else if (exportScopeType === "note") {
      const targetId = initialExportNoteId ?? selectedNoteId;
      if (!targetId) {
        setError(t.importExport.exportNoNoteError);
        return;
      }
      scope = { scope: "note", note_id: targetId };
    }

    const filePath = await pickNotasExportFile(
      exportScopeType === "note"
        ? "nota-expressnote.notas"
        : "respaldo-expressnote.notas"
    );
    if (!filePath) return;

    setBusy(true);
    try {
      const count = await api.exportNotasFile(scope, filePath, exportPassword);
      await onSuccessRefresh(t.importExport.exportSuccess(count));
      onClose();
    } catch (err) {
      setError(typeof err === "string" ? err : String(err));
    } finally {
      setBusy(false);
    }
  };

  const handleSelectNotasFile = async () => {
    setError(null);
    const path = await pickNotasImportFile();
    if (path) {
      setImportNotasPath(path);
    }
  };

  const handleImportNotas = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (!importNotasPath) {
      setError(t.importExport.importSelectFileError);
      return;
    }
    if (!importPassword) {
      setError(t.importExport.importEnterPasswordError);
      return;
    }

    setBusy(true);
    try {
      const res = await api.importNotasFile(importNotasPath, importPassword);
      await onSuccessRefresh(
        t.importExport.importSuccess(res.imported_notes, res.skipped_duplicates)
      );
      onClose();
    } catch (err) {
      setError(typeof err === "string" ? err : String(err));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div
      onClick={onClose}
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 backdrop-blur-sm px-4"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-lg rounded-2xl border border-bear-lightBorder dark:border-bear-darkBorder bg-white dark:bg-bear-darkSurface p-6 shadow-2xl"
      >
        <div className="flex items-center justify-between mb-4">
          <h3 className="text-base font-semibold text-zinc-900 dark:text-zinc-100">
            {t.importExport.title}
          </h3>
          <button
            onClick={onClose}
            className="p-1 rounded-lg text-zinc-400 hover:text-zinc-700 dark:hover:text-zinc-200"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Tabs */}
        <div className="grid grid-cols-3 gap-1.5 rounded-xl bg-zinc-100 dark:bg-bear-darkBg p-1 mb-5">
          <TabBtn
            active={tab === "enex"}
            onClick={() => {
              setTab("enex");
              setError(null);
            }}
            icon={<FileCode2 className="h-3.5 w-3.5" />}
            label={t.importExport.tabEnex}
          />
          <TabBtn
            active={tab === "export"}
            onClick={() => {
              setTab("export");
              setError(null);
            }}
            icon={<Download className="h-3.5 w-3.5" />}
            label={t.importExport.tabExport}
          />
          <TabBtn
            active={tab === "import_notas"}
            onClick={() => {
              setTab("import_notas");
              setError(null);
            }}
            icon={<Upload className="h-3.5 w-3.5" />}
            label={t.importExport.tabImport}
          />
        </div>

        {tab === "enex" && (
          <div className="space-y-4">
            <p className="text-xs text-zinc-500 dark:text-zinc-400 leading-relaxed">
              {t.importExport.enexDesc}
            </p>
            <div>
              <label className="block text-xs font-medium text-zinc-600 dark:text-zinc-300 mb-1.5">
                {t.importExport.enexDestNotebook}
              </label>
              <select
                value={enexTargetNotebook}
                onChange={(e) => setEnexTargetNotebook(e.target.value)}
                className="w-full rounded-xl border border-bear-lightBorder dark:border-bear-darkBorder bg-bear-lightBg dark:bg-bear-darkBg px-3 py-2 text-sm text-zinc-900 dark:text-zinc-100"
              >
                <option value="">{t.importExport.enexNoNotebook}</option>
                {notebooks.map((nb) => (
                  <option key={nb.id} value={nb.id}>
                    {nb.name}
                  </option>
                ))}
              </select>
            </div>
            <button
              type="button"
              onClick={handleImportEnex}
              disabled={busy}
              className="w-full rounded-xl bg-bear-accent hover:bg-bear-accentHover text-white font-medium text-sm py-2.5 transition disabled:opacity-60"
            >
              {busy ? t.importExport.enexBusy : t.importExport.enexSelectBtn}
            </button>
          </div>
        )}

        {tab === "export" && (
          <form onSubmit={handleExportNotas} className="space-y-4">
            <p className="text-xs text-zinc-500 dark:text-zinc-400 leading-relaxed">
              {t.importExport.exportDesc}
            </p>

            <div>
              <label className="block text-xs font-medium text-zinc-600 dark:text-zinc-300 mb-1.5">
                {t.importExport.exportScopeLabel}
              </label>
              <select
                value={exportScopeType}
                onChange={(e) =>
                  setExportScopeType(
                    e.target.value as "all" | "notebook" | "note"
                  )
                }
                className="w-full rounded-xl border border-bear-lightBorder dark:border-bear-darkBorder bg-bear-lightBg dark:bg-bear-darkBg px-3 py-2 text-sm text-zinc-900 dark:text-zinc-100"
              >
                <option value="all">{t.importExport.exportScopeAll}</option>
                <option value="notebook" disabled={notebooks.length === 0}>
                  {t.importExport.exportScopeNotebook}
                </option>
                <option
                  value="note"
                  disabled={!initialExportNoteId && !selectedNoteId}
                >
                  {t.importExport.exportScopeNote}
                </option>
              </select>
            </div>

            {exportScopeType === "notebook" && (
              <div>
                <label className="block text-xs font-medium text-zinc-600 dark:text-zinc-300 mb-1.5">
                  {t.importExport.exportNotebookLabel}
                </label>
                <select
                  value={exportNotebookId}
                  onChange={(e) => setExportNotebookId(e.target.value)}
                  className="w-full rounded-xl border border-bear-lightBorder dark:border-bear-darkBorder bg-bear-lightBg dark:bg-bear-darkBg px-3 py-2 text-sm text-zinc-900 dark:text-zinc-100"
                >
                  {notebooks.map((nb) => (
                    <option key={nb.id} value={nb.id}>
                      {nb.name}
                    </option>
                  ))}
                </select>
              </div>
            )}

            <div>
              <label className="block text-xs font-medium text-zinc-600 dark:text-zinc-300 mb-1.5">
                {t.importExport.exportPasswordLabel}
              </label>
              <input
                type="password"
                value={exportPassword}
                onChange={(e) => setExportPassword(e.target.value)}
                placeholder={t.importExport.exportPasswordPlaceholder}
                className="w-full rounded-xl border border-bear-lightBorder dark:border-bear-darkBorder bg-bear-lightBg dark:bg-bear-darkBg px-3 py-2 text-sm text-zinc-900 dark:text-zinc-100 focus:outline-none focus:ring-2 focus:ring-bear-accent/40"
              />
            </div>

            <button
              type="submit"
              disabled={busy}
              className="w-full rounded-xl bg-bear-accent hover:bg-bear-accentHover text-white font-medium text-sm py-2.5 transition disabled:opacity-60"
            >
              {busy ? t.importExport.exportBusy : t.importExport.exportBtn}
            </button>
          </form>
        )}

        {tab === "import_notas" && (
          <form onSubmit={handleImportNotas} className="space-y-4">
            <p className="text-xs text-zinc-500 dark:text-zinc-400 leading-relaxed">
              {t.importExport.importDesc}
            </p>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={handleSelectNotasFile}
                className="px-3.5 py-2 rounded-xl border border-bear-lightBorder dark:border-bear-darkBorder text-xs font-medium text-zinc-700 dark:text-zinc-200 hover:bg-zinc-100 dark:hover:bg-zinc-800 shrink-0"
              >
                {t.importExport.importChooseBtn}
              </button>
              <span className="text-xs text-zinc-500 truncate">
                {importNotasPath ?? t.importExport.importNoFile}
              </span>
            </div>

            <div>
              <label className="block text-xs font-medium text-zinc-600 dark:text-zinc-300 mb-1.5">
                {t.importExport.importPasswordLabel}
              </label>
              <div className="relative">
                <Lock className="absolute left-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-zinc-400" />
                <input
                  type="password"
                  value={importPassword}
                  onChange={(e) => setImportPassword(e.target.value)}
                  placeholder={t.importExport.importPasswordPlaceholder}
                  className="w-full rounded-xl border border-bear-lightBorder dark:border-bear-darkBorder bg-bear-lightBg dark:bg-bear-darkBg pl-9 pr-3 py-2 text-sm text-zinc-900 dark:text-zinc-100 focus:outline-none focus:ring-2 focus:ring-bear-accent/40"
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={busy}
              className="w-full rounded-xl bg-bear-accent hover:bg-bear-accentHover text-white font-medium text-sm py-2.5 transition disabled:opacity-60"
            >
              {busy ? t.importExport.importBusy : t.importExport.importBtn}
            </button>
          </form>
        )}

        {error && (
          <div className="mt-4 rounded-xl bg-red-500/10 border border-red-500/20 px-3 py-2 text-xs text-red-600 dark:text-red-400">
            {error}
          </div>
        )}
      </div>
    </div>
  );
};

const TabBtn: React.FC<{
  active: boolean;
  onClick: () => void;
  icon: React.ReactNode;
  label: string;
}> = ({ active, onClick, icon, label }) => (
  <button
    type="button"
    onClick={onClick}
    className={`flex items-center justify-center gap-1.5 rounded-lg py-1.5 text-xs font-medium transition ${
      active
        ? "bg-white dark:bg-bear-darkSurface text-zinc-900 dark:text-zinc-100 shadow-sm"
        : "text-zinc-500 hover:text-zinc-800 dark:hover:text-zinc-200"
    }`}
  >
    {icon}
    <span>{label}</span>
  </button>
);
