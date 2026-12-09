import React, { useState } from "react";
import {
  BookOpen,
  ChevronDown,
  ChevronRight,
  FileText,
  FolderPlus,
  Hash,
  HelpCircle,
  Inbox,
  Info,
  Lock,
  Pencil,
  Settings,
  Star,
  Trash2,
  UploadCloud,
} from "lucide-react";
import appIcon from "../assets/app-icon.png";
import { useI18n } from "../i18n/I18nContext";
import type {
  NotebookDto,
  NoteFilter,
  SidebarDataDto,
  TagTreeNode,
} from "../types/vault";

interface SidebarProps {
  data: SidebarDataDto | null;
  filter: NoteFilter;
  activeTagFilter: string | null;
  onSelectFilter: (filter: NoteFilter) => void;
  onSelectTag: (tag: string) => void;
  onNewNotebook: () => void;
  onEditNotebook: (notebook: NotebookDto) => void;
  onDeleteNotebook: (notebook: NotebookDto) => void;
  onOpenImportExport: () => void;
  onOpenSettings: () => void;
  onOpenHelp: () => void;
  onOpenAbout: () => void;
  onLockVault: () => void;
}

const TagTreeItem: React.FC<{
  node: TagTreeNode;
  depth: number;
  activeTag: string | null;
  onSelectTag: (tag: string) => void;
}> = ({ node, depth, activeTag, onSelectTag }) => {
  const [expanded, setExpanded] = useState(true);
  const hasChildren = node.children.length > 0;
  const isActive =
    activeTag?.toLowerCase() === node.full_path.toLowerCase();

  return (
    <div>
      <div
        className={`group flex items-center gap-1.5 rounded-lg px-2 py-1.5 text-[13px] cursor-pointer transition ${
          isActive
            ? "bg-bear-accent/12 text-bear-accent font-medium"
            : "text-zinc-700 dark:text-zinc-300 hover:bg-zinc-200/60 dark:hover:bg-zinc-800/70"
        }`}
        style={{ paddingLeft: `${8 + depth * 14}px` }}
        onClick={() => onSelectTag(node.full_path)}
      >
        {hasChildren ? (
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              setExpanded((v) => !v);
            }}
            className="p-0.5 text-zinc-400 hover:text-zinc-600 dark:hover:text-zinc-200"
          >
            {expanded ? (
              <ChevronDown className="h-3.5 w-3.5" />
            ) : (
              <ChevronRight className="h-3.5 w-3.5" />
            )}
          </button>
        ) : (
          <Hash className="h-3.5 w-3.5 shrink-0 text-zinc-400" />
        )}
        <span className="truncate flex-1">{node.name}</span>
        <span className="text-[11px] text-zinc-400 dark:text-zinc-500 tabular-nums">
          {node.count}
        </span>
      </div>
      {hasChildren && expanded && (
        <div>
          {node.children.map((child) => (
            <TagTreeItem
              key={child.full_path}
              node={child}
              depth={depth + 1}
              activeTag={activeTag}
              onSelectTag={onSelectTag}
            />
          ))}
        </div>
      )}
    </div>
  );
};

export const Sidebar: React.FC<SidebarProps> = ({
  data,
  filter,
  activeTagFilter,
  onSelectFilter,
  onSelectTag,
  onNewNotebook,
  onEditNotebook,
  onDeleteNotebook,
  onOpenImportExport,
  onOpenSettings,
  onOpenHelp,
  onOpenAbout,
  onLockVault,
}) => {
  const { t } = useI18n();
  const activeTag =
    activeTagFilter ?? (filter.type === "tag" ? filter.tag : null);

  return (
    <aside className="w-60 shrink-0 h-full flex flex-col border-r border-bear-lightBorder dark:border-bear-darkBorder bg-bear-lightSidebar dark:bg-bear-darkSidebar select-none">
      {/* App Header with real app icon */}
      <div className="h-12 px-4 flex items-center justify-between border-b border-bear-lightBorder/70 dark:border-bear-darkBorder/70">
        <div className="flex items-center gap-2.5">
          <img
            src={appIcon}
            alt={t.appName}
            className="h-6 w-6 rounded-md object-contain"
          />
          <span className="font-semibold text-sm tracking-tight text-zinc-900 dark:text-zinc-100">
            {t.appName}
          </span>
        </div>
        <button
          onClick={onLockVault}
          title={t.sidebar.lockVaultTitle}
          className="p-1.5 rounded-lg text-zinc-500 hover:text-bear-accent hover:bg-zinc-200/70 dark:hover:bg-zinc-800 transition"
        >
          <Lock className="h-4 w-4" />
        </button>
      </div>

      {/* Main Navigation */}
      <div className="flex-1 overflow-y-auto px-2.5 py-3 space-y-5">
        <div className="space-y-0.5">
          <button
            onClick={() => onSelectFilter({ type: "all" })}
            className={`w-full flex items-center gap-2.5 rounded-lg px-2.5 py-1.5 text-[13px] transition ${
              filter.type === "all" && !activeTagFilter
                ? "bg-bear-accent/12 text-bear-accent font-medium"
                : "text-zinc-700 dark:text-zinc-300 hover:bg-zinc-200/60 dark:hover:bg-zinc-800/70"
            }`}
          >
            <FileText className="h-4 w-4 shrink-0" />
            <span className="flex-1 text-left">{t.sidebar.allNotes}</span>
            <span className="text-[11px] text-zinc-400 tabular-nums">
              {data?.total_visible_notes ?? 0}
            </span>
          </button>

          <button
            onClick={() => onSelectFilter({ type: "favorites" })}
            className={`w-full flex items-center gap-2.5 rounded-lg px-2.5 py-1.5 text-[13px] transition ${
              filter.type === "favorites"
                ? "bg-amber-500/12 text-amber-600 dark:text-amber-400 font-medium"
                : "text-zinc-700 dark:text-zinc-300 hover:bg-zinc-200/60 dark:hover:bg-zinc-800/70"
            }`}
          >
            <Star
              className={`h-4 w-4 shrink-0 ${
                filter.type === "favorites"
                  ? "fill-amber-400 text-amber-500"
                  : "text-amber-500"
              }`}
            />
            <span className="flex-1 text-left">{t.sidebar.favorites}</span>
            <span className="text-[11px] text-zinc-400 tabular-nums">
              {data?.favorites_count ?? 0}
            </span>
          </button>

          <button
            onClick={() => onSelectFilter({ type: "uncategorized" })}
            className={`w-full flex items-center gap-2.5 rounded-lg px-2.5 py-1.5 text-[13px] transition ${
              filter.type === "uncategorized"
                ? "bg-bear-accent/12 text-bear-accent font-medium"
                : "text-zinc-700 dark:text-zinc-300 hover:bg-zinc-200/60 dark:hover:bg-zinc-800/70"
            }`}
          >
            <Inbox className="h-4 w-4 shrink-0" />
            <span className="flex-1 text-left">{t.sidebar.uncategorized}</span>
            <span className="text-[11px] text-zinc-400 tabular-nums">
              {data?.uncategorized_count ?? 0}
            </span>
          </button>
        </div>

        {/* Notebooks */}
        <div>
          <div className="px-2.5 mb-1.5 flex items-center justify-between">
            <span className="text-[11px] font-semibold uppercase tracking-wider text-zinc-400 dark:text-zinc-500">
              {t.sidebar.notebooks}
            </span>
            <button
              onClick={onNewNotebook}
              title={t.sidebar.newNotebookTitle}
              className="p-1 rounded-md text-zinc-400 hover:text-zinc-700 dark:hover:text-zinc-200 hover:bg-zinc-200/60 dark:hover:bg-zinc-800 transition"
            >
              <FolderPlus className="h-3.5 w-3.5" />
            </button>
          </div>
          <div className="space-y-0.5">
            {data?.notebooks.length === 0 && (
              <p className="px-2.5 py-1 text-xs text-zinc-400 italic">
                {t.sidebar.noNotebooks}
              </p>
            )}
            {data?.notebooks.map((nb) => {
              const active =
                filter.type === "notebook" && filter.notebook_id === nb.id;
              return (
                <div
                  key={nb.id}
                  onClick={() =>
                    onSelectFilter({ type: "notebook", notebook_id: nb.id })
                  }
                  className={`group flex items-center gap-2 rounded-lg px-2.5 py-1.5 text-[13px] cursor-pointer transition ${
                    active
                      ? "bg-bear-accent/12 text-bear-accent font-medium"
                      : "text-zinc-700 dark:text-zinc-300 hover:bg-zinc-200/60 dark:hover:bg-zinc-800/70"
                  }`}
                >
                  <BookOpen
                    className="h-3.5 w-3.5 shrink-0"
                    style={{ color: nb.color }}
                  />
                  <span className="flex-1 truncate">{nb.name}</span>
                  <div className="hidden group-hover:flex items-center gap-0.5">
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        onEditNotebook(nb);
                      }}
                      className="p-0.5 rounded text-zinc-400 hover:text-zinc-700 dark:hover:text-zinc-200"
                    >
                      <Pencil className="h-3 w-3" />
                    </button>
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        onDeleteNotebook(nb);
                      }}
                      className="p-0.5 rounded text-zinc-400 hover:text-red-500"
                    >
                      <Trash2 className="h-3 w-3" />
                    </button>
                  </div>
                  <span className="group-hover:hidden text-[11px] text-zinc-400 tabular-nums">
                    {nb.note_count}
                  </span>
                </div>
              );
            })}
          </div>
        </div>

        {/* Dynamic Hashtag Tree (strictly excludes #sec) */}
        <div>
          <div className="px-2.5 mb-1.5 flex items-center justify-between">
            <span className="text-[11px] font-semibold uppercase tracking-wider text-zinc-400 dark:text-zinc-500">
              {t.sidebar.tags}
            </span>
          </div>
          <div className="space-y-0.5">
            {data?.tags.length === 0 && (
              <p className="px-2.5 py-1 text-xs text-zinc-400 italic">
                {t.sidebar.tagsHint}
              </p>
            )}
            {data?.tags.map((node) => (
              <TagTreeItem
                key={node.full_path}
                node={node}
                depth={0}
                activeTag={activeTag}
                onSelectTag={onSelectTag}
              />
            ))}
          </div>
        </div>
      </div>

      {/* Footer Actions */}
      <div className="p-2.5 border-t border-bear-lightBorder/70 dark:border-bear-darkBorder/70 space-y-1">
        <button
          onClick={onOpenImportExport}
          className="w-full flex items-center gap-2.5 rounded-lg px-2.5 py-1.5 text-[13px] text-zinc-600 dark:text-zinc-300 hover:bg-zinc-200/60 dark:hover:bg-zinc-800/70 transition"
        >
          <UploadCloud className="h-4 w-4 text-zinc-400" />
          <span>{t.sidebar.importExport}</span>
        </button>
        <button
          onClick={onOpenSettings}
          className="w-full flex items-center gap-2.5 rounded-lg px-2.5 py-1.5 text-[13px] text-zinc-600 dark:text-zinc-300 hover:bg-zinc-200/60 dark:hover:bg-zinc-800/70 transition"
        >
          <Settings className="h-4 w-4 text-zinc-400" />
          <span>{t.sidebar.settings}</span>
        </button>
        <div className="pt-1 mt-1 border-t border-bear-lightBorder/50 dark:border-bear-darkBorder/50 grid grid-cols-2 gap-1">
          <button
            onClick={onOpenHelp}
            title={t.sidebar.helpTitle}
            className="flex items-center justify-center gap-1.5 rounded-lg px-2 py-1.5 text-xs text-zinc-500 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-zinc-100 hover:bg-zinc-200/60 dark:hover:bg-zinc-800/70 transition"
          >
            <HelpCircle className="h-3.5 w-3.5" />
            <span>{t.sidebar.help}</span>
          </button>
          <button
            onClick={onOpenAbout}
            title={t.sidebar.aboutTitle}
            className="flex items-center justify-center gap-1.5 rounded-lg px-2 py-1.5 text-xs text-zinc-500 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-zinc-100 hover:bg-zinc-200/60 dark:hover:bg-zinc-800/70 transition"
          >
            <Info className="h-3.5 w-3.5" />
            <span>{t.sidebar.about}</span>
          </button>
        </div>
      </div>
    </aside>
  );
};
