import React, { useEffect, useState } from "react";
import { X } from "lucide-react";
import { useI18n } from "../../i18n/I18nContext";
import type { NotebookDto } from "../../types/vault";

const PRESET_COLORS = [
  "#D9383A",
  "#4F46E5",
  "#0EA5E9",
  "#10B981",
  "#F59E0B",
  "#8B5CF6",
  "#EC4899",
  "#64748B",
];

interface NotebookModalProps {
  notebook: NotebookDto | null;
  onClose: () => void;
  onSave: (name: string, color: string) => Promise<void>;
}

export const NotebookModal: React.FC<NotebookModalProps> = ({
  notebook,
  onClose,
  onSave,
}) => {
  const { t } = useI18n();
  const [name, setName] = useState(notebook?.name ?? "");
  const [color, setColor] = useState(notebook?.color ?? PRESET_COLORS[0]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) {
      setError(t.notebookModal.nameRequiredError);
      return;
    }
    setLoading(true);
    setError(null);
    try {
      await onSave(name.trim(), color);
      onClose();
    } catch (err) {
      setError(typeof err === "string" ? err : String(err));
    } finally {
      setLoading(false);
    }
  };

  return (
    <div
      onClick={onClose}
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 backdrop-blur-sm px-4"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-sm rounded-2xl border border-bear-lightBorder dark:border-bear-darkBorder bg-white dark:bg-bear-darkSurface p-6 shadow-2xl"
      >
        <div className="flex items-center justify-between mb-4">
          <h3 className="text-base font-semibold text-zinc-900 dark:text-zinc-100">
            {notebook ? t.notebookModal.editTitle : t.notebookModal.newTitle}
          </h3>
          <button
            onClick={onClose}
            className="p-1 rounded-lg text-zinc-400 hover:text-zinc-700 dark:hover:text-zinc-200"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-xs font-medium text-zinc-500 dark:text-zinc-400 mb-1.5">
              {t.notebookModal.nameLabel}
            </label>
            <input
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              autoFocus
              placeholder={t.notebookModal.namePlaceholder}
              className="w-full rounded-xl border border-bear-lightBorder dark:border-bear-darkBorder bg-bear-lightBg dark:bg-bear-darkBg px-3 py-2 text-sm text-zinc-900 dark:text-zinc-100 focus:outline-none focus:ring-2 focus:ring-bear-accent/40"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-zinc-500 dark:text-zinc-400 mb-2">
              {t.notebookModal.colorLabel}
            </label>
            <div className="flex items-center gap-2">
              {PRESET_COLORS.map((c) => (
                <button
                  key={c}
                  type="button"
                  onClick={() => setColor(c)}
                  className={`h-6 w-6 rounded-full transition transform ${
                    color === c
                      ? "scale-110 ring-2 ring-offset-2 ring-zinc-400 dark:ring-offset-bear-darkSurface"
                      : "opacity-80 hover:opacity-100"
                  }`}
                  style={{ backgroundColor: c }}
                />
              ))}
            </div>
          </div>

          {error && <p className="text-xs text-red-500">{error}</p>}

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="px-3.5 py-2 rounded-xl text-xs font-medium text-zinc-600 dark:text-zinc-300 hover:bg-zinc-100 dark:hover:bg-zinc-800"
            >
              {t.common.cancel}
            </button>
            <button
              type="submit"
              disabled={loading}
              className="px-4 py-2 rounded-xl bg-bear-accent hover:bg-bear-accentHover text-white text-xs font-medium disabled:opacity-60"
            >
              {loading ? t.common.saving : t.common.save}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
