import React, { useEffect, useState } from "react";
import { X } from "lucide-react";
import { useI18n } from "../../i18n/I18nContext";
import { api } from "../../lib/tauri";
import type {
  EditorPreference,
  LanguagePreference,
  VaultStatus,
} from "../../types/vault";

interface SettingsModalProps {
  status: VaultStatus;
  onClose: () => void;
  onUpdatedStatus: (next: VaultStatus) => void;
}

export const SettingsModal: React.FC<SettingsModalProps> = ({
  status,
  onClose,
  onUpdatedStatus,
}) => {
  const { preference: currentLangPref, t, setLanguagePreference } = useI18n();

  const [autoLockMinutes, setAutoLockMinutes] = useState(
    status.auto_lock_minutes
  );
  const [theme, setTheme] = useState(status.theme);
  const [editorMode, setEditorMode] = useState<EditorPreference>(
    status.editor_mode === "plain" ? "plain" : "markdown"
  );
  const [language, setLanguage] = useState<LanguagePreference>(
    status.language === "es" || status.language === "en"
      ? status.language
      : currentLangPref
  );
  const [currentPw, setCurrentPw] = useState("");
  const [newPw, setNewPw] = useState("");
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        onClose();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  const handleLanguageChange = (nextLang: LanguagePreference) => {
    setLanguage(nextLang);
    // Apply immediately so the user sees the UI switch live
    setLanguagePreference(nextLang);
  };

  const handleSavePrefs = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setError(null);
    setMessage(null);
    try {
      const updated = await api.updateVaultSettings(
        autoLockMinutes,
        theme,
        editorMode,
        language
      );
      setLanguagePreference(language);
      onUpdatedStatus(updated);
      setMessage(t.settings.prefsUpdated);
    } catch (err) {
      setError(typeof err === "string" ? err : String(err));
    } finally {
      setSaving(false);
    }
  };

  const handleChangePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setMessage(null);
    if (newPw.length < 6) {
      setError(t.settings.passwordMinError);
      return;
    }
    setSaving(true);
    try {
      await api.changeMasterPassword(currentPw, newPw);
      setCurrentPw("");
      setNewPw("");
      setMessage(t.settings.passwordChangedMsg);
    } catch (err) {
      setError(typeof err === "string" ? err : String(err));
    } finally {
      setSaving(false);
    }
  };

  return (
    <div
      onClick={onClose}
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 backdrop-blur-sm px-4"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-md rounded-2xl border border-bear-lightBorder dark:border-bear-darkBorder bg-white dark:bg-bear-darkSurface p-6 shadow-2xl space-y-5 max-h-[90vh] overflow-y-auto"
      >
        <div className="flex items-center justify-between">
          <h3 className="text-base font-semibold text-zinc-900 dark:text-zinc-100">
            {t.settings.title}
          </h3>
          <button
            onClick={onClose}
            title={t.common.closeEsc}
            className="p-1 rounded-lg text-zinc-400 hover:text-zinc-700 dark:hover:text-zinc-200"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <form onSubmit={handleSavePrefs} className="space-y-4">
          <div>
            <label className="block text-xs font-medium text-zinc-600 dark:text-zinc-300 mb-1.5">
              {t.settings.languageLabel}
            </label>
            <select
              value={language}
              onChange={(e) =>
                handleLanguageChange(e.target.value as LanguagePreference)
              }
              className="w-full rounded-xl border border-bear-lightBorder dark:border-bear-darkBorder bg-bear-lightBg dark:bg-bear-darkBg px-3 py-2 text-sm text-zinc-900 dark:text-zinc-100"
            >
              <option value="auto">{t.settings.languageAuto}</option>
              <option value="es">{t.settings.languageEs}</option>
              <option value="en">{t.settings.languageEn}</option>
            </select>
          </div>

          <div>
            <label className="block text-xs font-medium text-zinc-600 dark:text-zinc-300 mb-1.5">
              {t.settings.editorModeLabel}
            </label>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => setEditorMode("markdown")}
                className={`rounded-xl border px-3 py-2 text-left transition ${
                  editorMode === "markdown"
                    ? "border-bear-accent bg-bear-accent/10 text-bear-accent"
                    : "border-bear-lightBorder dark:border-bear-darkBorder bg-bear-lightBg dark:bg-bear-darkBg text-zinc-700 dark:text-zinc-300"
                }`}
              >
                <div className="text-xs font-semibold">
                  {t.settings.editorMarkdownTitle}
                </div>
                <div className="text-[10.5px] opacity-80">
                  {t.settings.editorMarkdownDesc}
                </div>
              </button>
              <button
                type="button"
                onClick={() => setEditorMode("plain")}
                className={`rounded-xl border px-3 py-2 text-left transition ${
                  editorMode === "plain"
                    ? "border-bear-accent bg-bear-accent/10 text-bear-accent"
                    : "border-bear-lightBorder dark:border-bear-darkBorder bg-bear-lightBg dark:bg-bear-darkBg text-zinc-700 dark:text-zinc-300"
                }`}
              >
                <div className="text-xs font-semibold">
                  {t.settings.editorPlainTitle}
                </div>
                <div className="text-[10.5px] opacity-80">
                  {t.settings.editorPlainDesc}
                </div>
              </button>
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-zinc-600 dark:text-zinc-300 mb-1.5">
              {t.settings.appearanceLabel}
            </label>
            <select
              value={theme}
              onChange={(e) => setTheme(e.target.value)}
              className="w-full rounded-xl border border-bear-lightBorder dark:border-bear-darkBorder bg-bear-lightBg dark:bg-bear-darkBg px-3 py-2 text-sm text-zinc-900 dark:text-zinc-100"
            >
              <option value="system">{t.settings.themeSystem}</option>
              <option value="light">{t.settings.themeLight}</option>
              <option value="dark">{t.settings.themeDark}</option>
            </select>
          </div>

          <div>
            <label className="block text-xs font-medium text-zinc-600 dark:text-zinc-300 mb-1.5">
              {t.settings.autoLockLabel}
            </label>
            <select
              value={autoLockMinutes}
              onChange={(e) => setAutoLockMinutes(Number(e.target.value))}
              className="w-full rounded-xl border border-bear-lightBorder dark:border-bear-darkBorder bg-bear-lightBg dark:bg-bear-darkBg px-3 py-2 text-sm text-zinc-900 dark:text-zinc-100"
            >
              <option value={1}>{t.settings.minuteOne}</option>
              <option value={3}>{t.settings.minutesMany(3)}</option>
              <option value={5}>{t.settings.minutesMany(5)}</option>
              <option value={15}>{t.settings.minutesMany(15)}</option>
              <option value={30}>{t.settings.minutesMany(30)}</option>
              <option value={0}>{t.settings.autoLockDisabled}</option>
            </select>
          </div>

          <button
            type="submit"
            disabled={saving}
            className="w-full rounded-xl bg-zinc-900 dark:bg-zinc-100 text-white dark:text-zinc-900 text-xs font-medium py-2 hover:opacity-90 transition"
          >
            {t.settings.savePrefsBtn}
          </button>
        </form>

        <div className="border-t border-bear-lightBorder dark:border-bear-darkBorder pt-4">
          <h4 className="text-xs font-semibold uppercase tracking-wider text-zinc-500 mb-3">
            {t.settings.changePasswordTitle}
          </h4>
          <form onSubmit={handleChangePassword} className="space-y-2.5">
            <input
              type="password"
              value={currentPw}
              onChange={(e) => setCurrentPw(e.target.value)}
              placeholder={t.settings.currentPasswordPlaceholder}
              className="w-full rounded-xl border border-bear-lightBorder dark:border-bear-darkBorder bg-bear-lightBg dark:bg-bear-darkBg px-3 py-2 text-xs text-zinc-900 dark:text-zinc-100"
            />
            <input
              type="password"
              value={newPw}
              onChange={(e) => setNewPw(e.target.value)}
              placeholder={t.settings.newPasswordPlaceholder}
              className="w-full rounded-xl border border-bear-lightBorder dark:border-bear-darkBorder bg-bear-lightBg dark:bg-bear-darkBg px-3 py-2 text-xs text-zinc-900 dark:text-zinc-100"
            />
            <button
              type="submit"
              disabled={saving}
              className="w-full rounded-xl bg-bear-accent hover:bg-bear-accentHover text-white text-xs font-medium py-2 transition"
            >
              {t.settings.rekeyBtn}
            </button>
          </form>
        </div>

        {message && (
          <div className="rounded-xl bg-emerald-500/10 border border-emerald-500/20 px-3 py-2 text-xs text-emerald-600 dark:text-emerald-400">
            {message}
          </div>
        )}
        {error && (
          <div className="rounded-xl bg-red-500/10 border border-red-500/20 px-3 py-2 text-xs text-red-600 dark:text-red-400">
            {error}
          </div>
        )}
      </div>
    </div>
  );
};
