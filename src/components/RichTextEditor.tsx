import React, { useCallback, useEffect, useRef, useState } from "react";
import {
  EditorContent,
  NodeViewWrapper,
  ReactNodeViewRenderer,
  useEditor,
  type NodeViewProps,
} from "@tiptap/react";
import StarterKit from "@tiptap/starter-kit";
import Image from "@tiptap/extension-image";
import Placeholder from "@tiptap/extension-placeholder";
import {
  Table,
  TableCell,
  TableHeader,
  TableRow,
} from "@tiptap/extension-table";
import TaskItem from "@tiptap/extension-task-item";
import TaskList from "@tiptap/extension-task-list";
import TextAlign from "@tiptap/extension-text-align";
import { getCurrentWebview } from "@tauri-apps/api/webview";
import {
  AlignCenter,
  AlignLeft,
  AlignRight,
  Bold,
  CheckSquare,
  Columns3,
  Heading1,
  Heading2,
  Heading3,
  ImageOff,
  ImagePlus,
  Italic,
  Link2,
  List,
  ListOrdered,
  Lock,
  Minus,
  Plus,
  Rows3,
  Strikethrough,
  Table as TableIcon,
  Trash2,
  Underline as UnderlineIcon,
} from "lucide-react";
import { useI18n } from "../i18n/I18nContext";
import { markdownToRichHtml, richHtmlToMarkdown } from "../lib/markdownRich";
import { api, pickImageFile } from "../lib/tauri";

interface RichTextEditorProps {
  value: string;
  noteId: string;
  allowSecretAttachments: boolean;
  onChange: (nextMarkdown: string) => void;
  onNotify?: (message: string) => void;
}

const IMAGE_EXT_REGEX = /\.(png|jpe?g|webp|gif)$/i;

const RichImageNodeView: React.FC<
  NodeViewProps & { allowSecret: boolean }
> = ({ node, selected, allowSecret }) => {
  const { t } = useI18n();
  const src = String(node.attrs.src || "");
  const alt = String(node.attrs.alt || "");
  const isAttachment = src.startsWith("attachment://");

  const [objectUrl, setObjectUrl] = useState<string | null>(
    isAttachment ? null : src
  );
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!isAttachment) {
      setObjectUrl(src);
      setError(null);
      return;
    }

    const attachmentId = src.slice("attachment://".length).trim();
    let cancelled = false;
    let createdUrl: string | null = null;
    setObjectUrl(null);
    setError(null);

    (async () => {
      try {
        const res = await api.getAttachmentData(attachmentId, allowSecret);
        if (cancelled) return;
        const binary = atob(res.data_base64);
        const bytes = new Uint8Array(binary.length);
        for (let i = 0; i < binary.length; i++) {
          bytes[i] = binary.charCodeAt(i);
        }
        const blob = new Blob([bytes], { type: res.mime_type });
        createdUrl = URL.createObjectURL(blob);
        setObjectUrl(createdUrl);
      } catch (err) {
        if (!cancelled) {
          setError(typeof err === "string" ? err : String(err));
        }
      }
    })();

    return () => {
      cancelled = true;
      if (createdUrl) {
        URL.revokeObjectURL(createdUrl);
      }
    };
  }, [src, isAttachment, allowSecret]);

  return (
    <NodeViewWrapper className="my-3 block">
      {error ? (
        <div className="flex items-center gap-2 rounded-xl border border-amber-500/25 bg-amber-500/10 px-3.5 py-2.5 text-xs text-amber-600 dark:text-amber-400">
          <ImageOff className="h-4 w-4 shrink-0" />
          <span>{error}</span>
        </div>
      ) : !objectUrl ? (
        <div className="flex h-32 w-full items-center justify-center gap-2 rounded-xl border border-bear-lightBorder dark:border-bear-darkBorder bg-zinc-100/70 dark:bg-bear-darkSurface text-xs text-zinc-400 animate-pulse">
          <Lock className="h-3.5 w-3.5" />
          <span>{t.common.decryptingImage}</span>
        </div>
      ) : (
        <img
          src={objectUrl}
          alt={alt}
          className={`max-w-full max-h-[500px] w-auto h-auto rounded-xl border bg-zinc-50 dark:bg-bear-darkSurface object-contain transition ${
            selected
              ? "border-bear-accent ring-2 ring-bear-accent/40"
              : "border-bear-lightBorder dark:border-bear-darkBorder"
          }`}
        />
      )}
    </NodeViewWrapper>
  );
};

export const RichTextEditor: React.FC<RichTextEditorProps> = ({
  value,
  noteId,
  allowSecretAttachments,
  onChange,
  onNotify,
}) => {
  const { locale, t } = useI18n();
  const onChangeRef = useRef(onChange);
  const onNotifyRef = useRef(onNotify);
  const allowSecretRef = useRef(allowSecretAttachments);
  const tRef = useRef(t);
  onChangeRef.current = onChange;
  onNotifyRef.current = onNotify;
  allowSecretRef.current = allowSecretAttachments;
  tRef.current = t;

  const lastEmittedMarkdownRef = useRef<string>(value);
  const [, forceToolbarTick] = useState(0);

  const [tablePopoverOpen, setTablePopoverOpen] = useState(false);
  const [hoverGrid, setHoverGrid] = useState<{ rows: number; cols: number }>({
    rows: 3,
    cols: 3,
  });
  const [customRows, setCustomRows] = useState(3);
  const [customCols, setCustomCols] = useState(3);

  const [linkPopoverOpen, setLinkPopoverOpen] = useState(false);
  const [linkText, setLinkText] = useState("");
  const [linkUrl, setLinkUrl] = useState("https://");

  const [isDragging, setIsDragging] = useState(false);
  const [uploadingImage, setUploadingImage] = useState(false);

  const encryptAndInsertBlobFileRef = useRef<
    ((file: File) => Promise<void>) | null
  >(null);

  const EncryptedImageExtension = useRef(
    Image.extend({
      addNodeView() {
        return ReactNodeViewRenderer((props) => (
          <RichImageNodeView
            {...props}
            allowSecret={allowSecretRef.current}
          />
        ));
      },
    }).configure({
      allowBase64: true,
      inline: false,
    })
  ).current;

  const editor = useEditor(
    {
      extensions: [
        StarterKit.configure({
          link: {
            openOnClick: false,
            autolink: true,
            defaultProtocol: "https",
          },
        }),
        TaskList,
        TaskItem.configure({
          nested: true,
        }),
        TextAlign.configure({
          types: ["heading", "paragraph"],
          defaultAlignment: "left",
        }),
        Table.configure({
          resizable: true,
        }),
        TableRow,
        TableHeader,
        TableCell,
        EncryptedImageExtension,
        Placeholder.configure({
          placeholder: () => tRef.current.toolbar.placeholderRich,
        }),
      ],
      content: markdownToRichHtml(value),
      editorProps: {
        attributes: {
          class: "bear-prose focus:outline-none",
        },
        handlePaste(_view, event) {
          const items = event.clipboardData?.items;
          if (!items) return false;
          for (const item of Array.from(items)) {
            if (item.type.startsWith("image/")) {
              const file = item.getAsFile();
              if (file && encryptAndInsertBlobFileRef.current) {
                event.preventDefault();
                void encryptAndInsertBlobFileRef.current(file);
                return true;
              }
            }
          }
          return false;
        },
        handleDrop(_view, event) {
          setIsDragging(false);
          const files = event.dataTransfer?.files;
          if (!files || files.length === 0) return false;
          const imageFiles = Array.from(files).filter(
            (f) => f.type.startsWith("image/") || IMAGE_EXT_REGEX.test(f.name)
          );
          if (imageFiles.length > 0 && encryptAndInsertBlobFileRef.current) {
            event.preventDefault();
            void (async () => {
              for (const f of imageFiles) {
                await encryptAndInsertBlobFileRef.current?.(f);
              }
            })();
            return true;
          }
          return false;
        },
      },
      onUpdate({ editor: ed }) {
        const md = richHtmlToMarkdown(ed.getHTML());
        lastEmittedMarkdownRef.current = md;
        onChangeRef.current(md);
      },
      onSelectionUpdate() {
        forceToolbarTick((tick) => tick + 1);
      },
      onTransaction() {
        forceToolbarTick((tick) => tick + 1);
      },
    },
    [noteId]
  );

  // Refresh placeholder attribute when active language switches
  useEffect(() => {
    if (!editor || editor.isDestroyed) return;
    editor.view.dispatch(editor.state.tr);
  }, [locale, editor]);

  // Sync external value changes (e.g., Preview checkbox toggle)
  useEffect(() => {
    if (!editor || editor.isDestroyed) return;
    if (value === lastEmittedMarkdownRef.current) return;
    lastEmittedMarkdownRef.current = value;
    editor.commands.setContent(markdownToRichHtml(value), {
      emitUpdate: false,
    });
  }, [value, editor]);

  const insertImageMarkdownRef = useCallback(
    (src: string, alt: string) => {
      if (!editor || editor.isDestroyed) return;
      editor.chain().focus().setImage({ src, alt }).run();
    },
    [editor]
  );

  const encryptAndInsertBlobFile = useCallback(
    async (file: File) => {
      setUploadingImage(true);
      try {
        const buffer = await file.arrayBuffer();
        const bytes = Array.from(new Uint8Array(buffer));
        const mime = file.type || "image/png";
        const filename = file.name || `capture-${Date.now()}.png`;
        const created = await api.saveImageAttachment(bytes, mime, filename);
        insertImageMarkdownRef(`attachment://${created.id}`, created.filename);
        onNotifyRef.current?.(
          tRef.current.toolbar.imageSavedToast(created.filename)
        );
      } catch (err) {
        onNotifyRef.current?.(typeof err === "string" ? err : String(err));
      } finally {
        setUploadingImage(false);
      }
    },
    [insertImageMarkdownRef]
  );
  encryptAndInsertBlobFileRef.current = encryptAndInsertBlobFile;

  const encryptAndInsertPaths = useCallback(
    async (paths: string[]) => {
      const imagePaths = paths.filter((p) => IMAGE_EXT_REGEX.test(p));
      if (imagePaths.length === 0) {
        onNotifyRef.current?.(tRef.current.toolbar.unsupportedImageMsg);
        return;
      }
      setUploadingImage(true);
      try {
        for (const p of imagePaths) {
          const created = await api.importImageAttachmentFromPath(p);
          insertImageMarkdownRef(
            `attachment://${created.id}`,
            created.filename
          );
        }
        onNotifyRef.current?.(
          imagePaths.length === 1
            ? tRef.current.toolbar.imageInsertedOne
            : tRef.current.toolbar.imageInsertedMany(imagePaths.length)
        );
      } catch (err) {
        onNotifyRef.current?.(typeof err === "string" ? err : String(err));
      } finally {
        setUploadingImage(false);
      }
    },
    [insertImageMarkdownRef]
  );

  useEffect(() => {
    let unlisten: (() => void) | undefined;
    let active = true;

    (async () => {
      try {
        const webview = getCurrentWebview();
        const fn = await webview.onDragDropEvent((event) => {
          if (!active) return;
          if (event.payload.type === "over" || event.payload.type === "enter") {
            setIsDragging(true);
          } else if (event.payload.type === "leave") {
            setIsDragging(false);
          } else if (event.payload.type === "drop") {
            setIsDragging(false);
            if (event.payload.paths.length > 0) {
              void encryptAndInsertPaths(event.payload.paths);
            }
          }
        });
        unlisten = fn;
      } catch {
        // fallback handled by ProseMirror handleDrop
      }
    })();

    return () => {
      active = false;
      unlisten?.();
    };
  }, [encryptAndInsertPaths]);

  const handleToolbarImagePick = async () => {
    const path = await pickImageFile();
    if (path) {
      await encryptAndInsertPaths([path]);
    }
  };

  const handleInsertTable = (rows: number, cols: number) => {
    if (!editor || editor.isDestroyed) return;
    const safeRows = Math.max(1, Math.min(20, rows));
    const safeCols = Math.max(1, Math.min(12, cols));
    editor
      .chain()
      .focus()
      .insertTable({ rows: safeRows, cols: safeCols, withHeaderRow: true })
      .run();
    setTablePopoverOpen(false);
  };

  const openLinkPopover = () => {
    if (!editor || editor.isDestroyed) return;
    const { from, to } = editor.state.selection;
    const selectedText = editor.state.doc.textBetween(from, to, " ");
    const currentHref = editor.getAttributes("link").href as string | undefined;
    setLinkText(selectedText);
    setLinkUrl(currentHref || "https://");
    setTablePopoverOpen(false);
    setLinkPopoverOpen((v) => !v);
  };

  const applyLink = (e: React.FormEvent) => {
    e.preventDefault();
    if (!editor || editor.isDestroyed) return;
    const url = linkUrl.trim();
    if (!url) {
      editor.chain().focus().unsetLink().run();
      setLinkPopoverOpen(false);
      return;
    }

    const { from, to } = editor.state.selection;
    const cleanText = linkText.trim();
    if (from === to && cleanText) {
      editor
        .chain()
        .focus()
        .insertContent({
          type: "text",
          text: cleanText,
          marks: [{ type: "link", attrs: { href: url } }],
        })
        .run();
    } else if (
      from !== to &&
      cleanText &&
      cleanText !== editor.state.doc.textBetween(from, to, " ")
    ) {
      editor
        .chain()
        .focus()
        .insertContentAt(
          { from, to },
          {
            type: "text",
            text: cleanText,
            marks: [{ type: "link", attrs: { href: url } }],
          }
        )
        .run();
    } else {
      editor.chain().focus().extendMarkRange("link").setLink({ href: url }).run();
    }
    setLinkPopoverOpen(false);
  };

  const isReady = Boolean(editor && !editor.isDestroyed);
  const isNodeActive = (name: string, attrs?: Record<string, unknown>) =>
    Boolean(isReady && editor?.isActive(name, attrs));
  const isAttrsActive = (attrs: Record<string, unknown>) =>
    Boolean(isReady && editor?.isActive(attrs));
  const withChain = (fn: (ed: NonNullable<typeof editor>) => void) => {
    if (!editor || editor.isDestroyed) return;
    fn(editor);
  };

  const inTable = isNodeActive("table");

  return (
    <div className="relative flex flex-col h-full">
      {/* Rich Visual Toolbar */}
      <div className="relative px-4 py-1.5 flex flex-wrap items-center justify-center gap-1 border-b border-bear-lightBorder/60 dark:border-bear-darkBorder/60 bg-bear-lightBg/80 dark:bg-bear-darkBg/80 backdrop-blur-sm z-20">
        <RichBtn
          title={t.toolbar.h1}
          active={isNodeActive("heading", { level: 1 })}
          onClick={() =>
            withChain((ed) => ed.chain().focus().toggleHeading({ level: 1 }).run())
          }
          icon={<Heading1 className="h-3.5 w-3.5" />}
        />
        <RichBtn
          title={t.toolbar.h2}
          active={isNodeActive("heading", { level: 2 })}
          onClick={() =>
            withChain((ed) => ed.chain().focus().toggleHeading({ level: 2 }).run())
          }
          icon={<Heading2 className="h-3.5 w-3.5" />}
        />
        <RichBtn
          title={t.toolbar.h3}
          active={isNodeActive("heading", { level: 3 })}
          onClick={() =>
            withChain((ed) => ed.chain().focus().toggleHeading({ level: 3 }).run())
          }
          icon={<Heading3 className="h-3.5 w-3.5" />}
        />

        <div className="h-4 w-px bg-bear-lightBorder dark:bg-bear-darkBorder mx-1" />

        <RichBtn
          title={t.toolbar.bold}
          active={isNodeActive("bold")}
          onClick={() =>
            withChain((ed) => ed.chain().focus().toggleBold().run())
          }
          icon={<Bold className="h-3.5 w-3.5" />}
        />
        <RichBtn
          title={t.toolbar.italic}
          active={isNodeActive("italic")}
          onClick={() =>
            withChain((ed) => ed.chain().focus().toggleItalic().run())
          }
          icon={<Italic className="h-3.5 w-3.5" />}
        />
        <RichBtn
          title={t.toolbar.underline}
          active={isNodeActive("underline")}
          onClick={() =>
            withChain((ed) => ed.chain().focus().toggleUnderline().run())
          }
          icon={<UnderlineIcon className="h-3.5 w-3.5" />}
        />
        <RichBtn
          title={t.toolbar.strike}
          active={isNodeActive("strike")}
          onClick={() =>
            withChain((ed) => ed.chain().focus().toggleStrike().run())
          }
          icon={<Strikethrough className="h-3.5 w-3.5" />}
        />

        <div className="h-4 w-px bg-bear-lightBorder dark:bg-bear-darkBorder mx-1" />

        <RichBtn
          title={t.toolbar.bulletList}
          active={isNodeActive("bulletList")}
          onClick={() =>
            withChain((ed) => ed.chain().focus().toggleBulletList().run())
          }
          icon={<List className="h-3.5 w-3.5" />}
        />
        <RichBtn
          title={t.toolbar.orderedList}
          active={isNodeActive("orderedList")}
          onClick={() =>
            withChain((ed) => ed.chain().focus().toggleOrderedList().run())
          }
          icon={<ListOrdered className="h-3.5 w-3.5" />}
        />
        <RichBtn
          title={t.toolbar.checklist}
          active={isNodeActive("taskList")}
          onClick={() =>
            withChain((ed) => ed.chain().focus().toggleTaskList().run())
          }
          icon={<CheckSquare className="h-3.5 w-3.5" />}
        />

        <div className="h-4 w-px bg-bear-lightBorder dark:bg-bear-darkBorder mx-1" />

        <RichBtn
          title={t.toolbar.alignLeft}
          active={
            isAttrsActive({ textAlign: "left" }) ||
            (!isAttrsActive({ textAlign: "center" }) &&
              !isAttrsActive({ textAlign: "right" }))
          }
          onClick={() =>
            withChain((ed) => ed.chain().focus().setTextAlign("left").run())
          }
          icon={<AlignLeft className="h-3.5 w-3.5" />}
        />
        <RichBtn
          title={t.toolbar.alignCenter}
          active={isAttrsActive({ textAlign: "center" })}
          onClick={() =>
            withChain((ed) => ed.chain().focus().setTextAlign("center").run())
          }
          icon={<AlignCenter className="h-3.5 w-3.5" />}
        />
        <RichBtn
          title={t.toolbar.alignRight}
          active={isAttrsActive({ textAlign: "right" })}
          onClick={() =>
            withChain((ed) => ed.chain().focus().setTextAlign("right").run())
          }
          icon={<AlignRight className="h-3.5 w-3.5" />}
        />

        <div className="h-4 w-px bg-bear-lightBorder dark:bg-bear-darkBorder mx-1" />

        {/* Link Button + Popover */}
        <div className="relative">
          <RichBtn
            title={t.toolbar.link}
            active={isNodeActive("link") || linkPopoverOpen}
            onClick={openLinkPopover}
            icon={<Link2 className="h-3.5 w-3.5" />}
          />
          {linkPopoverOpen && (
            <form
              onSubmit={applyLink}
              className="absolute left-1/2 -translate-x-1/2 top-9 z-40 w-72 rounded-xl border border-bear-lightBorder dark:border-bear-darkBorder bg-white dark:bg-bear-darkSurface p-3.5 shadow-2xl space-y-2.5"
            >
              <div className="text-xs font-semibold text-zinc-900 dark:text-zinc-100">
                {t.toolbar.linkInsertTitle}
              </div>
              <div>
                <label className="block text-[11px] text-zinc-500 mb-1">
                  {t.toolbar.linkTextLabel}
                </label>
                <input
                  type="text"
                  value={linkText}
                  onChange={(e) => setLinkText(e.target.value)}
                  placeholder={t.toolbar.linkTextPlaceholder}
                  className="w-full rounded-lg border border-bear-lightBorder dark:border-bear-darkBorder bg-bear-lightBg dark:bg-bear-darkBg px-2.5 py-1.5 text-xs text-zinc-900 dark:text-zinc-100 focus:outline-none focus:ring-2 focus:ring-bear-accent/30"
                />
              </div>
              <div>
                <label className="block text-[11px] text-zinc-500 mb-1">
                  {t.toolbar.linkUrlLabel}
                </label>
                <input
                  type="text"
                  value={linkUrl}
                  onChange={(e) => setLinkUrl(e.target.value)}
                  placeholder="https://..."
                  autoFocus
                  className="w-full rounded-lg border border-bear-lightBorder dark:border-bear-darkBorder bg-bear-lightBg dark:bg-bear-darkBg px-2.5 py-1.5 text-xs text-zinc-900 dark:text-zinc-100 focus:outline-none focus:ring-2 focus:ring-bear-accent/30"
                />
              </div>
              <div className="flex items-center justify-between pt-1">
                {isNodeActive("link") ? (
                  <button
                    type="button"
                    onClick={() => {
                      withChain((ed) => ed.chain().focus().unsetLink().run());
                      setLinkPopoverOpen(false);
                    }}
                    className="text-[11px] text-red-500 hover:underline"
                  >
                    {t.toolbar.linkRemove}
                  </button>
                ) : (
                  <span />
                )}
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => setLinkPopoverOpen(false)}
                    className="px-2.5 py-1 rounded-lg text-[11px] text-zinc-500 hover:bg-zinc-100 dark:hover:bg-zinc-800"
                  >
                    {t.common.cancel}
                  </button>
                  <button
                    type="submit"
                    className="px-3 py-1 rounded-lg bg-bear-accent hover:bg-bear-accentHover text-white text-[11px] font-medium"
                  >
                    {t.common.apply}
                  </button>
                </div>
              </div>
            </form>
          )}
        </div>

        {/* Interactive Table Picker (8x8 grid + custom rows/cols) */}
        <div className="relative">
          <RichBtn
            title={t.toolbar.table}
            active={tablePopoverOpen || inTable}
            onClick={() => {
              setLinkPopoverOpen(false);
              setTablePopoverOpen((v) => !v);
            }}
            icon={<TableIcon className="h-3.5 w-3.5" />}
          />
          {tablePopoverOpen && (
            <div className="absolute left-1/2 -translate-x-1/2 top-9 z-40 w-64 rounded-xl border border-bear-lightBorder dark:border-bear-darkBorder bg-white dark:bg-bear-darkSurface p-3.5 shadow-2xl space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-zinc-900 dark:text-zinc-100">
                  {t.toolbar.tableTitle}
                </span>
                <span className="text-[11px] font-medium text-bear-accent tabular-nums">
                  {hoverGrid.rows} × {hoverGrid.cols}
                </span>
              </div>

              <div
                className="grid grid-cols-8 gap-1 p-1.5 rounded-lg bg-bear-lightBg dark:bg-bear-darkBg border border-bear-lightBorder/70 dark:border-bear-darkBorder"
                onMouseLeave={() =>
                  setHoverGrid({ rows: customRows, cols: customCols })
                }
              >
                {Array.from({ length: 8 }).map((_, rIdx) =>
                  Array.from({ length: 8 }).map((__, cIdx) => {
                    const r = rIdx + 1;
                    const c = cIdx + 1;
                    const active = r <= hoverGrid.rows && c <= hoverGrid.cols;
                    return (
                      <button
                        key={`${r}-${c}`}
                        type="button"
                        onMouseEnter={() => {
                          setHoverGrid({ rows: r, cols: c });
                          setCustomRows(r);
                          setCustomCols(c);
                        }}
                        onClick={() => handleInsertTable(r, c)}
                        className={`h-5 w-5 rounded-[3px] border transition ${
                          active
                            ? "bg-bear-accent/80 border-bear-accent"
                            : "bg-white dark:bg-bear-darkSurface border-zinc-300 dark:border-zinc-700 hover:border-bear-accent/60"
                        }`}
                        title={t.toolbar.tableGridCellTitle(r, c)}
                      />
                    );
                  })
                )}
              </div>

              <div className="pt-2 border-t border-bear-lightBorder/70 dark:border-bear-darkBorder space-y-2">
                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="block text-[10.5px] text-zinc-500 mb-0.5">
                      {t.toolbar.tableRows}
                    </label>
                    <input
                      type="number"
                      min={1}
                      max={20}
                      value={customRows}
                      onChange={(e) => {
                        const val = Math.max(
                          1,
                          Math.min(20, Number(e.target.value) || 1)
                        );
                        setCustomRows(val);
                        setHoverGrid({
                          rows: Math.min(8, val),
                          cols: Math.min(8, customCols),
                        });
                      }}
                      className="w-full rounded-lg border border-bear-lightBorder dark:border-bear-darkBorder bg-bear-lightBg dark:bg-bear-darkBg px-2 py-1 text-xs text-zinc-900 dark:text-zinc-100"
                    />
                  </div>
                  <div>
                    <label className="block text-[10.5px] text-zinc-500 mb-0.5">
                      {t.toolbar.tableCols}
                    </label>
                    <input
                      type="number"
                      min={1}
                      max={12}
                      value={customCols}
                      onChange={(e) => {
                        const val = Math.max(
                          1,
                          Math.min(12, Number(e.target.value) || 1)
                        );
                        setCustomCols(val);
                        setHoverGrid({
                          rows: Math.min(8, customRows),
                          cols: Math.min(8, val),
                        });
                      }}
                      className="w-full rounded-lg border border-bear-lightBorder dark:border-bear-darkBorder bg-bear-lightBg dark:bg-bear-darkBg px-2 py-1 text-xs text-zinc-900 dark:text-zinc-100"
                    />
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => handleInsertTable(customRows, customCols)}
                  className="w-full rounded-lg bg-bear-accent hover:bg-bear-accentHover text-white text-xs font-medium py-1.5 transition"
                >
                  {t.toolbar.tableInsertBtn(customRows, customCols)}
                </button>
              </div>
            </div>
          )}
        </div>

        <RichBtn
          title={t.toolbar.hr}
          active={false}
          onClick={() =>
            withChain((ed) => ed.chain().focus().setHorizontalRule().run())
          }
          icon={<Minus className="h-3.5 w-3.5" />}
        />

        <RichBtn
          title={t.toolbar.insertImage}
          active={false}
          onClick={handleToolbarImagePick}
          icon={<ImagePlus className="h-3.5 w-3.5" />}
        />
      </div>

      {/* Contextual Table Bar */}
      {inTable && (
        <div className="px-4 py-1 flex flex-wrap items-center justify-center gap-1.5 border-b border-bear-accent/20 bg-bear-accent/5 dark:bg-bear-accent/10 text-[11px]">
          <span className="font-medium text-bear-accent mr-1">
            {t.toolbar.tableContextLabel}
          </span>
          <TableActionBtn
            onClick={() => withChain((ed) => ed.chain().focus().addRowAfter().run())}
            icon={<Plus className="h-3 w-3" />}
            label={t.toolbar.tableAddRow}
            title={t.toolbar.tableAddRowTitle}
          />
          <TableActionBtn
            onClick={() =>
              withChain((ed) => ed.chain().focus().addColumnAfter().run())
            }
            icon={<Columns3 className="h-3 w-3" />}
            label={t.toolbar.tableAddCol}
            title={t.toolbar.tableAddColTitle}
          />
          <TableActionBtn
            onClick={() => withChain((ed) => ed.chain().focus().deleteRow().run())}
            icon={<Minus className="h-3 w-3" />}
            label={t.toolbar.tableDelRow}
            title={t.toolbar.tableDelRowTitle}
          />
          <TableActionBtn
            onClick={() =>
              withChain((ed) => ed.chain().focus().deleteColumn().run())
            }
            icon={<Rows3 className="h-3 w-3" />}
            label={t.toolbar.tableDelCol}
            title={t.toolbar.tableDelColTitle}
          />
          <button
            type="button"
            onClick={() =>
              withChain((ed) => ed.chain().focus().deleteTable().run())
            }
            className="inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-red-600 dark:text-red-400 hover:bg-red-500/10 transition"
            title={t.toolbar.tableDeleteTitle}
          >
            <Trash2 className="h-3 w-3" />
            <span>{t.toolbar.tableDelete}</span>
          </button>
          <span className="hidden md:inline text-[10.5px] text-zinc-400 ml-2">
            {t.toolbar.tableNavHint}
          </span>
        </div>
      )}

      {/* TipTap WYSIWYG Document Surface */}
      <div
        onClick={() => {
          if (tablePopoverOpen) setTablePopoverOpen(false);
          if (linkPopoverOpen) setLinkPopoverOpen(false);
        }}
        className="tiptap-editor flex-1 overflow-y-auto px-9 py-6 cursor-text"
      >
        <EditorContent editor={editor} className="h-full" />
      </div>

      {/* Drag & Drop / Encrypting Overlay */}
      {(isDragging || uploadingImage) && (
        <div className="pointer-events-none absolute inset-3 top-12 rounded-2xl border-2 border-dashed border-bear-accent bg-bear-accent/5 dark:bg-bear-accent/10 backdrop-blur-[1px] flex items-center justify-center">
          <div className="rounded-xl bg-white dark:bg-bear-darkSurface px-5 py-3 shadow-lg border border-bear-lightBorder dark:border-bear-darkBorder text-xs font-medium text-zinc-700 dark:text-zinc-200">
            {uploadingImage
              ? t.toolbar.dropOverlayEncrypting
              : t.toolbar.dropOverlayDrop}
          </div>
        </div>
      )}
    </div>
  );
};

const RichBtn: React.FC<{
  title: string;
  active: boolean;
  icon: React.ReactNode;
  onClick: () => void;
}> = ({ title, active, icon, onClick }) => (
  <button
    type="button"
    title={title}
    onMouseDown={(e) => e.preventDefault()}
    onClick={onClick}
    className={`p-1.5 rounded-md transition ${
      active
        ? "bg-bear-accent/15 text-bear-accent"
        : "text-zinc-500 dark:text-zinc-400 hover:text-bear-accent dark:hover:text-bear-accent hover:bg-zinc-200/60 dark:hover:bg-zinc-800"
    }`}
  >
    {icon}
  </button>
);

const TableActionBtn: React.FC<{
  title: string;
  label: string;
  icon: React.ReactNode;
  onClick: () => void;
}> = ({ title, label, icon, onClick }) => (
  <button
    type="button"
    title={title}
    onMouseDown={(e) => e.preventDefault()}
    onClick={onClick}
    className="inline-flex items-center gap-1 rounded-md border border-bear-lightBorder dark:border-bear-darkBorder bg-white dark:bg-bear-darkSurface px-2 py-0.5 text-zinc-700 dark:text-zinc-200 hover:border-bear-accent/50 hover:text-bear-accent transition"
  >
    {icon}
    <span>{label}</span>
  </button>
);
