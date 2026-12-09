import React, { useEffect, useLayoutEffect, useRef, useState } from "react";
import {
  Hash,
  Pin,
  PinOff,
  Plus,
  Search,
  ShieldAlert,
  Star,
  Trash2,
  X,
} from "lucide-react";
import { useI18n } from "../i18n/I18nContext";
import type { NoteSummaryDto } from "../types/vault";

interface NoteListProps {
  notes: NoteSummaryDto[];
  selectedNoteId: string | null;
  searchQuery: string;
  activeTagFilter: string | null;
  sectionTitle: string;
  searchInputRef: React.RefObject<HTMLInputElement>;
  onSearchChange: (q: string) => void;
  onSelectNote: (id: string) => void;
  onCreateNote: () => void;
  onToggleFavorite: (id: string) => void;
  onTogglePin: (id: string) => void;
  onDeleteNote: (id: string, title?: string) => void;
  onSelectTag: (tag: string) => void;
  onClearTagFilter: () => void;
}

interface ContextMenuState {
  note: NoteSummaryDto;
  x: number;
  y: number;
}

function formatDate(iso: string, locale: "es" | "en"): string {
  try {
    const date = new Date(iso);
    const now = new Date();
    const sameDay = date.toDateString() === now.toDateString();
    const intlLocale = locale === "es" ? "es-ES" : "en-US";
    if (sameDay) {
      return date.toLocaleTimeString(intlLocale, {
        hour: "2-digit",
        minute: "2-digit",
      });
    }
    return date.toLocaleDateString(intlLocale, {
      day: "2-digit",
      month: "short",
    });
  } catch {
    return "";
  }
}

export const NoteList: React.FC<NoteListProps> = ({
  notes,
  selectedNoteId,
  searchQuery,
  activeTagFilter,
  sectionTitle,
  searchInputRef,
  onSearchChange,
  onSelectNote,
  onCreateNote,
  onToggleFavorite,
  onTogglePin,
  onDeleteNote,
  onSelectTag,
  onClearTagFilter,
}) => {
  const { locale, t } = useI18n();
  const secretModeActive = /(^|\s)#sec(\/|\s|$)/i.test(searchQuery);
  const [contextMenu, setContextMenu] = useState<ContextMenuState | null>(null);
  const [menuPos, setMenuPos] = useState<{ left: number; top: number }>({
    left: 0,
    top: 0,
  });
  const menuRef = useRef<HTMLDivElement>(null);

  // Respect #sec hiding / filter changes: dismiss context menu if the note leaves the visible list
  useEffect(() => {
    if (!contextMenu) return;
    if (!notes.some((n) => n.id === contextMenu.note.id)) {
      setContextMenu(null);
    }
  }, [notes, contextMenu]);

  // Adjust floating menu position so it never overflows the bottom or right edge of the viewport
  useLayoutEffect(() => {
    if (!contextMenu || !menuRef.current) return;
    const pad = 8;
    const rect = menuRef.current.getBoundingClientRect();
    const maxLeft = Math.max(pad, window.innerWidth - rect.width - pad);
    const maxTop = Math.max(pad, window.innerHeight - rect.height - pad);
    setMenuPos({
      left: Math.max(pad, Math.min(contextMenu.x, maxLeft)),
      top: Math.max(pad, Math.min(contextMenu.y, maxTop)),
    });
  }, [contextMenu]);

  // Close context menu on outside click, scroll, Escape, resize, or window blur
  useEffect(() => {
    if (!contextMenu) return;

    const handleMouseDown = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setContextMenu(null);
      }
    };
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault();
        setContextMenu(null);
      }
    };
    const handleScroll = () => {
      setContextMenu(null);
    };
    const handleDismiss = () => {
      setContextMenu(null);
    };

    window.addEventListener("mousedown", handleMouseDown, true);
    window.addEventListener("keydown", handleKeyDown);
    window.addEventListener("scroll", handleScroll, true);
    window.addEventListener("resize", handleDismiss);
    window.addEventListener("blur", handleDismiss);

    return () => {
      window.removeEventListener("mousedown", handleMouseDown, true);
      window.removeEventListener("keydown", handleKeyDown);
      window.removeEventListener("scroll", handleScroll, true);
      window.removeEventListener("resize", handleDismiss);
      window.removeEventListener("blur", handleDismiss);
    };
  }, [contextMenu]);

  const handleCardContextMenu = (
    e: React.MouseEvent<HTMLDivElement>,
    note: NoteSummaryDto
  ) => {
    e.preventDefault();
    e.stopPropagation();
    const pad = 8;
    setMenuPos({
      left: Math.max(pad, Math.min(e.clientX, window.innerWidth - 216)),
      top: Math.max(pad, Math.min(e.clientY, window.innerHeight - 148)),
    });
    setContextMenu({
      note,
      x: e.clientX,
      y: e.clientY,
    });
  };

  return (
    <section className="w-[300px] min-w-[280px] max-w-[320px] h-full flex flex-col border-r border-bear-lightBorder dark:border-bear-darkBorder bg-white dark:bg-bear-darkBg">
      {/* Header + New Note */}
      <div className="h-12 px-3.5 flex items-center justify-between border-b border-bear-lightBorder/70 dark:border-bear-darkBorder/70">
        <h2 className="text-sm font-semibold text-zinc-900 dark:text-zinc-100 truncate">
          {secretModeActive ? t.noteList.privateSearchTitle : sectionTitle}
        </h2>
        <button
          onClick={onCreateNote}
          title={t.noteList.newNoteTitle}
          className="inline-flex items-center gap-1 rounded-lg bg-bear-accent hover:bg-bear-accentHover text-white px-2.5 py-1 text-xs font-medium transition shadow-sm"
        >
          <Plus className="h-3.5 w-3.5" />
          {t.noteList.newNoteBtn}
        </button>
      </div>

      {/* Instant Search */}
      <div className="p-2.5 border-b border-bear-lightBorder/60 dark:border-bear-darkBorder/60">
        <div className="relative">
          <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-zinc-400" />
          <input
            ref={searchInputRef}
            type="text"
            value={searchQuery}
            onChange={(e) => onSearchChange(e.target.value)}
            placeholder={t.noteList.searchPlaceholder}
            className="w-full rounded-lg border border-bear-lightBorder dark:border-bear-darkBorder bg-bear-lightSidebar/80 dark:bg-bear-darkSurface pl-8 pr-7 py-1.5 text-xs text-zinc-900 dark:text-zinc-100 placeholder:text-zinc-400 focus:outline-none focus:ring-2 focus:ring-bear-accent/30 focus:border-bear-accent transition"
          />
          {searchQuery && (
            <button
              onClick={() => onSearchChange("")}
              className="absolute right-2 top-1/2 -translate-y-1/2 text-zinc-400 hover:text-zinc-700 dark:hover:text-zinc-200"
              title={t.noteList.clearSearchTitle}
            >
              <X className="h-3.5 w-3.5" />
            </button>
          )}
        </div>

        {activeTagFilter && (
          <div className="mt-2 flex items-center justify-between gap-2 rounded-md bg-bear-accent/10 border border-bear-accent/25 px-2 py-1 text-[11px] text-bear-accent">
            <span className="inline-flex items-center gap-1 truncate font-medium">
              <Hash className="h-3 w-3 shrink-0" />
              {t.noteList.filteringTag(activeTagFilter)}
            </span>
            <button
              type="button"
              onClick={onClearTagFilter}
              className="inline-flex items-center gap-0.5 text-bear-accent hover:opacity-75 shrink-0"
              title={t.noteList.clearTagFilterTitle}
            >
              <X className="h-3 w-3" />
              {t.common.clear}
            </button>
          </div>
        )}

        {secretModeActive && (
          <div className="mt-2 flex items-center gap-1.5 rounded-md bg-amber-500/10 border border-amber-500/20 px-2 py-1 text-[11px] text-amber-600 dark:text-amber-400">
            <ShieldAlert className="h-3.5 w-3.5 shrink-0" />
            <span>{t.noteList.secBanner}</span>
          </div>
        )}
      </div>

      {/* Cards List */}
      <div className="flex-1 overflow-y-auto divide-y divide-bear-lightBorder/50 dark:divide-bear-darkBorder/50">
        {notes.length === 0 ? (
          <div className="px-6 py-12 text-center text-xs text-zinc-400 dark:text-zinc-500">
            {searchQuery || activeTagFilter
              ? t.noteList.emptySearch
              : t.noteList.emptyView}
          </div>
        ) : (
          notes.map((note) => {
            const selected = note.id === selectedNoteId;
            const menuTarget = contextMenu?.note.id === note.id;
            return (
              <div
                key={note.id}
                onClick={() => onSelectNote(note.id)}
                onContextMenu={(e) => handleCardContextMenu(e, note)}
                className={`group px-3.5 py-3 cursor-pointer transition border-l-2 ${
                  selected
                    ? "bg-bear-accent/8 dark:bg-bear-accent/12 border-l-bear-accent"
                    : note.is_favorite
                    ? "bg-amber-500/[0.03] border-l-amber-400/60 hover:bg-amber-500/[0.06]"
                    : "border-l-transparent hover:bg-zinc-50 dark:hover:bg-bear-darkSurface/70"
                } ${
                  menuTarget
                    ? "ring-1 ring-inset ring-bear-accent/40"
                    : ""
                }`}
              >
                <div className="flex items-start justify-between gap-2">
                  <h3 className="text-[13.5px] font-semibold text-zinc-900 dark:text-zinc-100 line-clamp-1">
                    {note.title || t.noteList.untitled}
                  </h3>
                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        onToggleFavorite(note.id);
                      }}
                      title={
                        note.is_favorite
                          ? t.noteList.removeFavoriteTitle
                          : t.noteList.addFavoriteTitle
                      }
                      className={`p-0.5 rounded transition ${
                        note.is_favorite
                          ? "text-amber-500 opacity-100"
                          : "text-zinc-300 dark:text-zinc-600 opacity-0 group-hover:opacity-100 hover:text-amber-500"
                      }`}
                    >
                      <Star
                        className={`h-3.5 w-3.5 ${
                          note.is_favorite ? "fill-amber-400 text-amber-500" : ""
                        }`}
                      />
                    </button>
                    {note.is_pinned && (
                      <Pin className="h-3 w-3 text-bear-accent fill-bear-accent" />
                    )}
                    <span className="text-[11px] text-zinc-400 tabular-nums">
                      {formatDate(note.updated_at, locale)}
                    </span>
                  </div>
                </div>

                <p className="mt-1 text-xs text-zinc-500 dark:text-zinc-400 line-clamp-2 leading-relaxed">
                  {note.excerpt || t.noteList.emptyNoteExcerpt}
                </p>

                {(note.notebook_name || note.tags.length > 0) && (
                  <div className="mt-2 flex flex-wrap items-center gap-1">
                    {note.notebook_name && (
                      <span className="inline-flex items-center rounded bg-zinc-100 dark:bg-zinc-800 px-1.5 py-0.5 text-[10.5px] font-medium text-zinc-600 dark:text-zinc-300">
                        {note.notebook_name}
                      </span>
                    )}
                    {note.tags.slice(0, 3).map((tag) => (
                      <button
                        key={tag}
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          onSelectTag(tag);
                        }}
                        title={t.noteList.filterByTagTitle(tag)}
                        className={`inline-flex items-center rounded px-1.5 py-0.5 text-[10.5px] font-medium transition hover:ring-1 hover:ring-current ${
                          tag.toLowerCase().startsWith("#sec")
                            ? "bg-amber-500/15 text-amber-600 dark:text-amber-400"
                            : "bg-bear-accent/10 text-bear-accent"
                        }`}
                      >
                        {tag}
                      </button>
                    ))}
                    {note.tags.length > 3 && (
                      <span className="text-[10.5px] text-zinc-400">
                        +{note.tags.length - 3}
                      </span>
                    )}
                  </div>
                )}
              </div>
            );
          })
        )}
      </div>

      {contextMenu && (
        <div
          ref={menuRef}
          role="menu"
          style={{ left: menuPos.left, top: menuPos.top }}
          onContextMenu={(e) => e.preventDefault()}
          className="fixed z-50 min-w-[205px] rounded-xl border border-bear-lightBorder dark:border-bear-darkBorder bg-white/95 dark:bg-bear-darkSurface/95 backdrop-blur-md p-1.5 shadow-xl text-xs"
        >
          <button
            type="button"
            role="menuitem"
            onClick={() => {
              const targetId = contextMenu.note.id;
              setContextMenu(null);
              onTogglePin(targetId);
            }}
            className="w-full flex items-center gap-2.5 px-2.5 py-1.5 rounded-lg text-left text-zinc-700 dark:text-zinc-200 hover:bg-zinc-100 dark:hover:bg-zinc-800/80 transition"
          >
            {contextMenu.note.is_pinned ? (
              <PinOff className="h-3.5 w-3.5 text-bear-accent shrink-0" />
            ) : (
              <Pin className="h-3.5 w-3.5 text-zinc-500 dark:text-zinc-400 shrink-0" />
            )}
            <span>
              {contextMenu.note.is_pinned
                ? t.noteList.contextUnpin
                : t.noteList.contextPin}
            </span>
          </button>

          <button
            type="button"
            role="menuitem"
            onClick={() => {
              const targetId = contextMenu.note.id;
              setContextMenu(null);
              onToggleFavorite(targetId);
            }}
            className="w-full flex items-center gap-2.5 px-2.5 py-1.5 rounded-lg text-left text-zinc-700 dark:text-zinc-200 hover:bg-zinc-100 dark:hover:bg-zinc-800/80 transition"
          >
            <Star
              className={`h-3.5 w-3.5 shrink-0 ${
                contextMenu.note.is_favorite
                  ? "fill-amber-400 text-amber-500"
                  : "text-zinc-500 dark:text-zinc-400"
              }`}
            />
            <span>
              {contextMenu.note.is_favorite
                ? t.noteList.contextFavoriteRemove
                : t.noteList.contextFavoriteAdd}
            </span>
          </button>

          <div className="my-1 border-t border-bear-lightBorder/70 dark:border-bear-darkBorder/70" />

          <button
            type="button"
            role="menuitem"
            onClick={() => {
              const targetId = contextMenu.note.id;
              const targetTitle = contextMenu.note.title || t.noteList.untitled;
              setContextMenu(null);
              onDeleteNote(targetId, targetTitle);
            }}
            className="w-full flex items-center gap-2.5 px-2.5 py-1.5 rounded-lg text-left text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-500/10 transition"
          >
            <Trash2 className="h-3.5 w-3.5 shrink-0" />
            <span>{t.noteList.contextDelete}</span>
          </button>
        </div>
      )}
    </section>
  );
};
