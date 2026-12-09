import React, { useState } from "react";
import { Eye, EyeOff, KeyRound } from "lucide-react";
import appIcon from "../assets/app-icon.png";
import { useI18n } from "../i18n/I18nContext";

interface LockScreenProps {
  initialized: boolean;
  onUnlock: (password: string) => Promise<void>;
  onSetup: (password: string) => Promise<void>;
}

export const LockScreen: React.FC<LockScreenProps> = ({
  initialized,
  onUnlock,
  onSetup,
}) => {
  const { locale, t, setLanguagePreference } = useI18n();
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (password.length < 6) {
      setError(t.lockScreen.minLengthError);
      return;
    }

    if (!initialized && password !== confirmPassword) {
      setError(t.lockScreen.mismatchError);
      return;
    }

    setLoading(true);
    try {
      if (initialized) {
        await onUnlock(password);
      } else {
        await onSetup(password);
      }
      setPassword("");
      setConfirmPassword("");
    } catch (err) {
      setError(typeof err === "string" ? err : String(err));
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="h-screen w-screen flex items-center justify-center bg-bear-lightBg dark:bg-bear-darkBg px-4 transition-colors relative">
      {/* Subtle language toggle on Lock Screen */}
      <div className="absolute top-4 right-4 flex items-center gap-1 rounded-lg border border-bear-lightBorder dark:border-bear-darkBorder bg-white dark:bg-bear-darkSurface p-1 shadow-sm">
        <button
          type="button"
          onClick={() => setLanguagePreference("es")}
          className={`px-2 py-0.5 rounded text-[11px] font-medium transition ${
            locale === "es"
              ? "bg-bear-accent text-white"
              : "text-zinc-500 hover:text-zinc-800 dark:hover:text-zinc-200"
          }`}
        >
          ES
        </button>
        <button
          type="button"
          onClick={() => setLanguagePreference("en")}
          className={`px-2 py-0.5 rounded text-[11px] font-medium transition ${
            locale === "en"
              ? "bg-bear-accent text-white"
              : "text-zinc-500 hover:text-zinc-800 dark:hover:text-zinc-200"
          }`}
        >
          EN
        </button>
      </div>

      <div className="w-full max-w-md rounded-2xl border border-bear-lightBorder dark:border-bear-darkBorder bg-white dark:bg-bear-darkSurface p-8 shadow-xl shadow-black/5 dark:shadow-black/40">
        <div className="flex flex-col items-center text-center mb-7">
          <img
            src={appIcon}
            alt={t.appName}
            className="h-14 w-14 rounded-2xl shadow-md mb-4 object-contain"
          />
          <h1 className="text-2xl font-bold tracking-tight text-zinc-900 dark:text-zinc-100">
            {t.appName}
          </h1>
          <p className="mt-1.5 text-sm text-zinc-500 dark:text-zinc-400">
            {initialized
              ? t.lockScreen.unlockSubtitle
              : t.lockScreen.setupSubtitle}
          </p>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-xs font-medium uppercase tracking-wider text-zinc-500 dark:text-zinc-400 mb-1.5">
              {t.lockScreen.masterPasswordLabel}
            </label>
            <div className="relative">
              <KeyRound className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-zinc-400" />
              <input
                type={showPassword ? "text" : "password"}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                autoFocus
                placeholder={t.lockScreen.masterPasswordPlaceholder}
                className="w-full rounded-xl border border-bear-lightBorder dark:border-bear-darkBorder bg-bear-lightBg dark:bg-bear-darkBg pl-10 pr-10 py-2.5 text-sm text-zinc-900 dark:text-zinc-100 placeholder:text-zinc-400 focus:outline-none focus:ring-2 focus:ring-bear-accent/40 focus:border-bear-accent transition"
              />
              <button
                type="button"
                onClick={() => setShowPassword((v) => !v)}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-zinc-400 hover:text-zinc-600 dark:hover:text-zinc-200"
                tabIndex={-1}
              >
                {showPassword ? (
                  <EyeOff className="h-4 w-4" />
                ) : (
                  <Eye className="h-4 w-4" />
                )}
              </button>
            </div>
          </div>

          {!initialized && (
            <div>
              <label className="block text-xs font-medium uppercase tracking-wider text-zinc-500 dark:text-zinc-400 mb-1.5">
                {t.lockScreen.confirmPasswordLabel}
              </label>
              <input
                type={showPassword ? "text" : "password"}
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                placeholder={t.lockScreen.confirmPasswordPlaceholder}
                className="w-full rounded-xl border border-bear-lightBorder dark:border-bear-darkBorder bg-bear-lightBg dark:bg-bear-darkBg px-3.5 py-2.5 text-sm text-zinc-900 dark:text-zinc-100 placeholder:text-zinc-400 focus:outline-none focus:ring-2 focus:ring-bear-accent/40 focus:border-bear-accent transition"
              />
            </div>
          )}

          {error && (
            <div className="rounded-lg bg-red-500/10 border border-red-500/20 px-3 py-2 text-xs text-red-600 dark:text-red-400">
              {error}
            </div>
          )}

          <button
            type="submit"
            disabled={loading}
            className="w-full rounded-xl bg-bear-accent hover:bg-bear-accentHover disabled:opacity-60 text-white font-medium text-sm py-2.5 transition shadow-sm"
          >
            {loading
              ? t.lockScreen.derivingKey
              : initialized
              ? t.lockScreen.unlockButton
              : t.lockScreen.createVaultButton}
          </button>
        </form>

        <div className="mt-6 pt-4 border-t border-bear-lightBorder dark:border-bear-darkBorder text-[11px] text-center text-zinc-400 dark:text-zinc-500">
          {t.lockScreen.footerSecurity}
        </div>
      </div>
    </div>
  );
};
