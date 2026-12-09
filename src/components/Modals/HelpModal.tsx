import React, { useEffect, useState } from "react";
import {
  FileDown,
  FolderHeart,
  Keyboard,
  ShieldCheck,
  X,
} from "lucide-react";
import { useI18n } from "../../i18n/I18nContext";

interface HelpModalProps {
  onClose: () => void;
}

type HelpTab = "writing" | "organization" | "security" | "backup";

export const HelpModal: React.FC<HelpModalProps> = ({ onClose }) => {
  const { t } = useI18n();
  const [tab, setTab] = useState<HelpTab>("writing");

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
        className="w-full max-w-2xl rounded-2xl border border-bear-lightBorder dark:border-bear-darkBorder bg-white dark:bg-bear-darkSurface p-6 shadow-2xl"
      >
        <div className="flex items-center justify-between mb-4">
          <div>
            <h3 className="text-base font-semibold text-zinc-900 dark:text-zinc-100">
              {t.help.title}
            </h3>
            <p className="text-xs text-zinc-400">{t.help.subtitle}</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-zinc-400 hover:text-zinc-700 dark:hover:text-zinc-200"
            title={t.common.closeEsc}
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Tabs */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5 rounded-xl bg-zinc-100 dark:bg-bear-darkBg p-1 mb-5">
          <HelpTabBtn
            active={tab === "writing"}
            onClick={() => setTab("writing")}
            icon={<Keyboard className="h-3.5 w-3.5" />}
            label={t.help.tabs.writing}
          />
          <HelpTabBtn
            active={tab === "organization"}
            onClick={() => setTab("organization")}
            icon={<FolderHeart className="h-3.5 w-3.5" />}
            label={t.help.tabs.organization}
          />
          <HelpTabBtn
            active={tab === "security"}
            onClick={() => setTab("security")}
            icon={<ShieldCheck className="h-3.5 w-3.5" />}
            label={t.help.tabs.security}
          />
          <HelpTabBtn
            active={tab === "backup"}
            onClick={() => setTab("backup")}
            icon={<FileDown className="h-3.5 w-3.5" />}
            label={t.help.tabs.backup}
          />
        </div>

        <div className="min-h-[260px] text-xs leading-relaxed text-zinc-600 dark:text-zinc-300 space-y-3">
          {tab === "writing" && (
            <>
              <div className="rounded-xl border border-bear-lightBorder dark:border-bear-darkBorder bg-bear-lightBg/70 dark:bg-bear-darkBg/60 p-3.5 space-y-1.5">
                <h4 className="font-semibold text-zinc-900 dark:text-zinc-100">
                  {t.help.writing.modesTitle}
                </h4>
                <p>{t.help.writing.modesDesc}</p>
              </div>

              <div className="rounded-xl border border-bear-lightBorder dark:border-bear-darkBorder p-3.5">
                <h4 className="font-semibold text-zinc-900 dark:text-zinc-100 mb-2">
                  {t.help.writing.shortcutsTitle}
                </h4>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-y-1.5 gap-x-4">
                  {t.help.writing.shortcuts.map((row) => (
                    <ShortcutRow
                      key={row.keys}
                      keys={row.keys}
                      desc={row.desc}
                    />
                  ))}
                </div>
              </div>
            </>
          )}

          {tab === "organization" && (
            <>
              <div className="rounded-xl border border-bear-lightBorder dark:border-bear-darkBorder bg-bear-lightBg/70 dark:bg-bear-darkBg/60 p-3.5 space-y-1.5">
                <h4 className="font-semibold text-zinc-900 dark:text-zinc-100">
                  {t.help.organization.notebooksTitle}
                </h4>
                <p>{t.help.organization.notebooksDesc}</p>
              </div>

              <div className="rounded-xl border border-bear-lightBorder dark:border-bear-darkBorder p-3.5 space-y-1.5">
                <h4 className="font-semibold text-zinc-900 dark:text-zinc-100">
                  {t.help.organization.tagsTitle}
                </h4>
                <p>{t.help.organization.tagsDesc}</p>
              </div>
            </>
          )}

          {tab === "security" && (
            <>
              <div className="rounded-xl border border-bear-lightBorder dark:border-bear-darkBorder bg-bear-lightBg/70 dark:bg-bear-darkBg/60 p-3.5 space-y-1.5">
                <h4 className="font-semibold text-zinc-900 dark:text-zinc-100">
                  {t.help.security.cryptoTitle}
                </h4>
                <p>{t.help.security.cryptoDesc}</p>
              </div>

              <div className="rounded-xl border border-amber-500/25 bg-amber-500/10 p-3.5 space-y-1.5">
                <h4 className="font-semibold text-amber-700 dark:text-amber-300">
                  {t.help.security.secTitle}
                </h4>
                <p className="text-amber-800/90 dark:text-amber-200/90">
                  {t.help.security.secDesc}
                </p>
              </div>
            </>
          )}

          {tab === "backup" && (
            <>
              <div className="rounded-xl border border-bear-lightBorder dark:border-bear-darkBorder bg-bear-lightBg/70 dark:bg-bear-darkBg/60 p-3.5 space-y-1.5">
                <h4 className="font-semibold text-zinc-900 dark:text-zinc-100">
                  {t.help.backup.notasTitle}
                </h4>
                <p>{t.help.backup.notasDesc}</p>
              </div>

              <div className="rounded-xl border border-bear-lightBorder dark:border-bear-darkBorder p-3.5 space-y-1.5">
                <h4 className="font-semibold text-zinc-900 dark:text-zinc-100">
                  {t.help.backup.pdfTitle}
                </h4>
                <p>{t.help.backup.pdfDesc}</p>
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
};

const HelpTabBtn: React.FC<{
  active: boolean;
  onClick: () => void;
  icon: React.ReactNode;
  label: string;
}> = ({ active, onClick, icon, label }) => (
  <button
    type="button"
    onClick={onClick}
    className={`flex items-center justify-center gap-1.5 rounded-lg px-2 py-1.5 text-xs font-medium transition ${
      active
        ? "bg-white dark:bg-bear-darkSurface text-zinc-900 dark:text-zinc-100 shadow-sm"
        : "text-zinc-500 hover:text-zinc-800 dark:hover:text-zinc-200"
    }`}
  >
    {icon}
    <span className="truncate">{label}</span>
  </button>
);

const ShortcutRow: React.FC<{ keys: string; desc: string }> = ({
  keys,
  desc,
}) => (
  <div className="flex items-center justify-between gap-2">
    <span className="text-zinc-500 dark:text-zinc-400">{desc}</span>
    <kbd className="rounded bg-zinc-100 dark:bg-bear-darkBg border border-bear-lightBorder dark:border-bear-darkBorder px-1.5 py-0.5 text-[10.5px] font-mono text-zinc-700 dark:text-zinc-200 shrink-0">
      {keys}
    </kbd>
  </div>
);
