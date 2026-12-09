import React, { useEffect } from "react";
import { ShieldCheck, X } from "lucide-react";
import appIcon from "../../assets/app-icon.png";
import { useI18n } from "../../i18n/I18nContext";

interface AboutModalProps {
  onClose: () => void;
}

export const AboutModal: React.FC<AboutModalProps> = ({ onClose }) => {
  const { t } = useI18n();

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        onClose();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  return (
    <div
      onClick={onClose}
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-sm px-4"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-md rounded-2xl border border-bear-lightBorder dark:border-bear-darkBorder bg-white dark:bg-bear-darkSurface p-6 shadow-2xl text-center relative"
      >
        <button
          type="button"
          onClick={onClose}
          title={t.common.closeEsc}
          className="absolute right-4 top-4 p-1.5 rounded-lg text-zinc-400 hover:text-zinc-700 dark:hover:text-zinc-200"
        >
          <X className="h-4 w-4" />
        </button>

        <div className="flex flex-col items-center">
          <img
            src={appIcon}
            alt={t.appName}
            className="h-16 w-16 rounded-2xl shadow-md mb-3 object-contain"
          />
          <h3 className="text-xl font-bold tracking-tight text-zinc-900 dark:text-zinc-100">
            {t.appName}
          </h3>
          <span className="mt-1 inline-flex items-center rounded-full bg-bear-accent/10 px-2.5 py-0.5 text-xs font-semibold text-bear-accent">
            {t.about.version}
          </span>

          <p className="mt-4 text-xs leading-relaxed text-zinc-600 dark:text-zinc-300">
            {t.about.description}
          </p>

          <div className="mt-4 w-full rounded-xl border border-bear-lightBorder dark:border-bear-darkBorder bg-bear-lightBg dark:bg-bear-darkBg px-3.5 py-2.5 flex items-center justify-center gap-2 text-[11.5px] text-zinc-500 dark:text-zinc-400">
            <ShieldCheck className="h-4 w-4 text-bear-accent shrink-0" />
            <span>{t.about.platformBadge}</span>
          </div>

          <p className="mt-5 pt-4 border-t border-bear-lightBorder dark:border-bear-darkBorder w-full text-[11.5px] font-medium text-zinc-500 dark:text-zinc-400">
            {t.about.copyright}
          </p>
        </div>
      </div>
    </div>
  );
};
