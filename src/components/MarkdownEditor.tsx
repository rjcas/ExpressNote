import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { EditorState, Prec } from "@codemirror/state";
import {
  Decoration,
  type DecorationSet,
  EditorView,
  MatchDecorator,
  ViewPlugin,
  type ViewUpdate,
  keymap,
  placeholder as cmPlaceholder,
} from "@codemirror/view";
import {
  defaultKeymap,
  history,
  historyKeymap,
  indentWithTab,
} from "@codemirror/commands";
import { markdown, markdownLanguage } from "@codemirror/lang-markdown";
import { languages } from "@codemirror/language-data";
import { HighlightStyle, syntaxHighlighting } from "@codemirror/language";
import { tags as t } from "@lezer/highlight";
import { getCurrentWebview } from "@tauri-apps/api/webview";
import {
  AlignCenter,
  AlignLeft,
  AlignRight,
  Bold,
  CheckSquare,
  Code,
  Hash,
  Heading1,
  Heading2,
  Heading3,
  ImagePlus,
  Italic,
  Link2,
  List,
  ListOrdered,
  Minus,
  Quote,
  Strikethrough,
  Table,
  Underline as UnderlineIcon,
} from "lucide-react";
import { useI18n } from "../i18n/I18nContext";
import { api, pickImageFile } from "../lib/tauri";
import type { EditorPreference } from "../types/vault";

interface MarkdownEditorProps {
  value: string;
  noteId: string;
  editorPreference: EditorPreference;
  onChange: (nextValue: string) => void;
  onNotify?: (message: string) => void;
}

interface SlashCommandItem {
  id: string;
  label: string;
  hint: string;
  keywords: string;
  snippet: string;
  cursorOffset?: number;
  icon: React.ReactNode;
}

interface SlashMenuState {
  open: boolean;
  from: number;
  to: number;
  query: string;
  top: number;
  left: number;
}

const IMAGE_EXT_REGEX = /\.(png|jpe?g|webp|gif)$/i;

const hashtagDecorator = new MatchDecorator({
  regexp: /(?<=^|[\s(\[])#[\p{L}][\p{L}\p{N}_\-]*(?:\/[\p{L}\p{N}_\-]+)*/gu,
  decoration: (match) => {
    const isSec = /^#sec(\/|$)/i.test(match[0]);
    return Decoration.mark({
      class: isSec ? "cm-hashtag-sec" : "cm-hashtag",
    });
  },
});

const hashtagPlugin = ViewPlugin.fromClass(
  class {
    decorations: DecorationSet;
    constructor(view: EditorView) {
      this.decorations = hashtagDecorator.createDeco(view);
    }
    update(update: ViewUpdate) {
      this.decorations = hashtagDecorator.updateDeco(update, this.decorations);
    }
  },
  {
    decorations: (v) => v.decorations,
  }
);

const bearHighlightStyle = HighlightStyle.define([
  { tag: t.heading1, fontSize: "1.65em", fontWeight: "700" },
  { tag: t.heading2, fontSize: "1.35em", fontWeight: "650" },
  { tag: t.heading3, fontSize: "1.15em", fontWeight: "600" },
  { tag: t.strong, fontWeight: "700" },
  { tag: t.emphasis, fontStyle: "italic" },
  { tag: t.strikethrough, textDecoration: "line-through" },
  { tag: t.link, color: "#D9383A", textDecoration: "underline" },
  { tag: t.url, color: "#D9383A" },
  { tag: t.monospace, fontFamily: "'JetBrains Mono', 'Fira Code', monospace" },
  { tag: t.quote, fontStyle: "italic", color: "#71717A" },
  { tag: t.processingInstruction, color: "#A1A1AA" },
]);

const bearTheme = EditorView.theme({
  "&": {
    backgroundColor: "transparent",
    color: "inherit",
    height: "100%",
  },
  ".cm-content": {
    caretColor: "#D9383A",
    maxWidth: "780px",
    margin: "0 auto",
  },
  ".cm-cursor, .cm-dropCursor": {
    borderLeftColor: "#D9383A",
    borderLeftWidth: "2px",
  },
  "&.cm-focused .cm-selectionBackground, .cm-selectionBackground, ::selection": {
    backgroundColor: "rgba(217, 56, 58, 0.18)",
  },
  ".cm-activeLine": {
    backgroundColor: "transparent",
  },
});

export const MarkdownEditor: React.FC<MarkdownEditorProps> = ({
  value,
  noteId,
  editorPreference,
  onChange,
  onNotify,
}) => {
  const { locale, t: tr } = useI18n();
  const isMarkdownMode = editorPreference === "markdown";

  const hostRef = useRef<HTMLDivElement>(null);
  const viewRef = useRef<EditorView | null>(null);
  const onChangeRef = useRef(onChange);
  const onNotifyRef = useRef(onNotify);
  const isMarkdownRef = useRef(isMarkdownMode);
  const trRef = useRef(tr);
  onChangeRef.current = onChange;
  onNotifyRef.current = onNotify;
  isMarkdownRef.current = isMarkdownMode;
  trRef.current = tr;

  const [isDragging, setIsDragging] = useState(false);
  const [uploadingImage, setUploadingImage] = useState(false);

  const [slashMenu, setSlashMenu] = useState<SlashMenuState>({
    open: false,
    from: 0,
    to: 0,
    query: "",
    top: 0,
    left: 0,
  });
  const [slashIndex, setSlashIndex] = useState(0);

  const slashCommands = useMemo<SlashCommandItem[]>(
    () => [
      {
        id: "h1",
        label: tr.toolbar.slashItems.h1Label,
        hint: tr.toolbar.slashItems.h1Hint,
        keywords: "h1 titulo heading title encabezado 1",
        snippet: "# ",
        icon: <Heading1 className="h-4 w-4" />,
      },
      {
        id: "h2",
        label: tr.toolbar.slashItems.h2Label,
        hint: tr.toolbar.slashItems.h2Hint,
        keywords: "h2 subtitulo heading subtitle encabezado 2",
        snippet: "## ",
        icon: <Heading2 className="h-4 w-4" />,
      },
      {
        id: "h3",
        label: tr.toolbar.slashItems.h3Label,
        hint: tr.toolbar.slashItems.h3Hint,
        keywords: "h3 heading subtitle encabezado 3",
        snippet: "### ",
        icon: <Heading3 className="h-4 w-4" />,
      },
      {
        id: "hr",
        label: tr.toolbar.slashItems.hrLabel,
        hint: tr.toolbar.slashItems.hrHint,
        keywords: "separador barra linea hr divider rule ---",
        snippet: "---\n",
        icon: <Minus className="h-4 w-4" />,
      },
      {
        id: "table",
        label: tr.toolbar.slashItems.tableLabel,
        hint: tr.toolbar.slashItems.tableHint,
        keywords: "tabla table columnas columns cells",
        snippet: "| Columna 1 | Columna 2 |\n| --- | --- |\n|  |  |\n",
        cursorOffset: 2,
        icon: <Table className="h-4 w-4" />,
      },
      {
        id: "bullet",
        label: tr.toolbar.slashItems.bulletLabel,
        hint: tr.toolbar.slashItems.bulletHint,
        keywords: "lista vinetas bullet list ul",
        snippet: "- ",
        icon: <List className="h-4 w-4" />,
      },
      {
        id: "todo",
        label: tr.toolbar.slashItems.todoLabel,
        hint: tr.toolbar.slashItems.todoHint,
        keywords: "tarea todo checklist checkbox task casilla",
        snippet: "- [ ] ",
        icon: <CheckSquare className="h-4 w-4" />,
      },
      {
        id: "code",
        label: tr.toolbar.slashItems.codeLabel,
        hint: tr.toolbar.slashItems.codeHint,
        keywords: "codigo code block bloque pre",
        snippet: "```\n\n```\n",
        cursorOffset: 4,
        icon: <Code className="h-4 w-4" />,
      },
      {
        id: "quote",
        label: tr.toolbar.slashItems.quoteLabel,
        hint: tr.toolbar.slashItems.quoteHint,
        keywords: "cita quote blockquote",
        snippet: "> ",
        icon: <Quote className="h-4 w-4" />,
      },
    ],
    [tr]
  );

  const filteredSlashItems = useMemo(() => {
    const q = slashMenu.query.trim().toLowerCase();
    if (!q) return slashCommands;
    return slashCommands.filter(
      (item) =>
        item.label.toLowerCase().includes(q) ||
        item.keywords.toLowerCase().includes(q)
    );
  }, [slashMenu.query, slashCommands]);

  const slashMenuRef = useRef(slashMenu);
  const filteredItemsRef = useRef(filteredSlashItems);
  const slashIndexRef = useRef(slashIndex);
  slashMenuRef.current = slashMenu;
  filteredItemsRef.current = filteredSlashItems;
  slashIndexRef.current = slashIndex;

  useEffect(() => {
    setSlashIndex(0);
  }, [slashMenu.query, slashMenu.open]);

  const closeSlashMenu = useCallback(() => {
    setSlashMenu((prev) => (prev.open ? { ...prev, open: false } : prev));
  }, []);

  const applySlashCommand = useCallback((item: SlashCommandItem) => {
    const view = viewRef.current;
    const menu = slashMenuRef.current;
    if (!view || !menu.open) return;

    const cursorPos = menu.from + (item.cursorOffset ?? item.snippet.length);
    view.dispatch({
      changes: { from: menu.from, to: menu.to, insert: item.snippet },
      selection: { anchor: cursorPos },
    });
    setSlashMenu((prev) => ({ ...prev, open: false }));
    view.focus();
  }, []);
  const applySlashRef = useRef(applySlashCommand);
  applySlashRef.current = applySlashCommand;

  const insertAtCursor = useCallback((snippet: string) => {
    const view = viewRef.current;
    if (!view) return;
    const { from, to } = view.state.selection.main;
    view.dispatch({
      changes: { from, to, insert: snippet },
      selection: { anchor: from + snippet.length },
    });
    view.focus();
  }, []);

  const encryptAndInsertBlobFile = useCallback(
    async (file: File) => {
      setUploadingImage(true);
      try {
        const buffer = await file.arrayBuffer();
        const bytes = Array.from(new Uint8Array(buffer));
        const mime = file.type || "image/png";
        const filename = file.name || `capture-${Date.now()}.png`;
        const created = await api.saveImageAttachment(bytes, mime, filename);
        insertAtCursor(`\n${created.markdown_ref}\n`);
        onNotifyRef.current?.(
          trRef.current.toolbar.imageSavedToast(created.filename)
        );
      } catch (err) {
        onNotifyRef.current?.(typeof err === "string" ? err : String(err));
      } finally {
        setUploadingImage(false);
      }
    },
    [insertAtCursor]
  );

  const encryptAndInsertPaths = useCallback(
    async (paths: string[]) => {
      const imagePaths = paths.filter((p) => IMAGE_EXT_REGEX.test(p));
      if (imagePaths.length === 0) {
        onNotifyRef.current?.(trRef.current.toolbar.unsupportedImageMsg);
        return;
      }

      setUploadingImage(true);
      try {
        const refs: string[] = [];
        for (const p of imagePaths) {
          const created = await api.importImageAttachmentFromPath(p);
          refs.push(created.markdown_ref);
        }
        insertAtCursor(`\n${refs.join("\n")}\n`);
        onNotifyRef.current?.(
          refs.length === 1
            ? trRef.current.toolbar.imageInsertedOne
            : trRef.current.toolbar.imageInsertedMany(refs.length)
        );
      } catch (err) {
        onNotifyRef.current?.(typeof err === "string" ? err : String(err));
      } finally {
        setUploadingImage(false);
      }
    },
    [insertAtCursor]
  );

  const handleToolbarImagePick = async () => {
    const path = await pickImageFile();
    if (path) {
      await encryptAndInsertPaths([path]);
    }
  };

  const wrapSelection = (before: string, after = before) => {
    const view = viewRef.current;
    if (!view) return;
    const { from, to } = view.state.selection.main;
    const selected = view.state.sliceDoc(from, to);
    const replacement = `${before}${selected}${after}`;
    view.dispatch({
      changes: { from, to, insert: replacement },
      selection: {
        anchor: from + before.length,
        head: from + before.length + selected.length,
      },
    });
    view.focus();
  };

  const applyUnderline = () => {
    const view = viewRef.current;
    if (!view) return;
    const { from, to } = view.state.selection.main;
    const selected = view.state.sliceDoc(from, to);
    const inner = selected || (locale === "es" ? "subrayado" : "underlined");
    const replacement = `<u>${inner}</u>`;
    view.dispatch({
      changes: { from, to, insert: replacement },
      selection: {
        anchor: from + 3,
        head: from + 3 + inner.length,
      },
    });
    view.focus();
  };

  const prefixCurrentLine = (prefix: string) => {
    const view = viewRef.current;
    if (!view) return;
    const { from } = view.state.selection.main;
    const line = view.state.doc.lineAt(from);
    view.dispatch({
      changes: { from: line.from, to: line.from, insert: prefix },
      selection: { anchor: from + prefix.length },
    });
    view.focus();
  };

  const applyAlignment = (align: "left" | "center" | "right") => {
    const view = viewRef.current;
    if (!view) return;
    const { from, to } = view.state.selection.main;
    const line = view.state.doc.lineAt(from);
    const rangeFrom = from !== to ? from : line.from;
    const rangeTo = from !== to ? to : line.to;
    const raw = view.state.sliceDoc(rangeFrom, rangeTo);

    const existingTagMatch =
      /^<(p|h([1-6]))\b[^>]*\balign=["']?(?:left|center|right)["']?[^>]*>([\s\S]*)<\/\1>$/i.exec(
        raw.trim()
      );

    if (existingTagMatch) {
      const tag = existingTagMatch[1].toLowerCase();
      const headingLevel = existingTagMatch[2];
      const inner = existingTagMatch[3];
      const replacement =
        align === "left"
          ? headingLevel
            ? `${"#".repeat(Number(headingLevel))} ${inner}`
            : inner
          : `<${tag} align="${align}">${inner}</${tag}>`;

      view.dispatch({
        changes: { from: rangeFrom, to: rangeTo, insert: replacement },
        selection: { anchor: rangeFrom + replacement.length },
      });
      view.focus();
      return;
    }

    if (align === "left") {
      view.focus();
      return;
    }

    const headingMatch = /^(#{1,6})\s+(.*)$/.exec(raw);
    if (headingMatch) {
      const level = headingMatch[1].length;
      const inner = headingMatch[2];
      const replacement = `<h${level} align="${align}">${inner}</h${level}>`;
      view.dispatch({
        changes: { from: rangeFrom, to: rangeTo, insert: replacement },
        selection: { anchor: rangeFrom + replacement.length },
      });
      view.focus();
      return;
    }

    const inner = raw || (locale === "es" ? "Texto" : "Text");
    const openTag = `<p align="${align}">`;
    const replacement = `${openTag}${inner}</p>`;
    view.dispatch({
      changes: { from: rangeFrom, to: rangeTo, insert: replacement },
      selection: raw
        ? { anchor: rangeFrom + replacement.length }
        : {
            anchor: rangeFrom + openTag.length,
            head: rangeFrom + openTag.length + inner.length,
          },
    });
    view.focus();
  };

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
        // Fallback to HTML5 drag/drop
      }
    })();

    return () => {
      active = false;
      unlisten?.();
    };
  }, [encryptAndInsertPaths]);

  useEffect(() => {
    if (!hostRef.current) return;

    const slashKeymap = Prec.highest(
      keymap.of([
        {
          key: "ArrowDown",
          run: () => {
            if (!slashMenuRef.current.open) return false;
            const len = filteredItemsRef.current.length;
            if (len === 0) return false;
            setSlashIndex((i) => (i + 1) % len);
            return true;
          },
        },
        {
          key: "ArrowUp",
          run: () => {
            if (!slashMenuRef.current.open) return false;
            const len = filteredItemsRef.current.length;
            if (len === 0) return false;
            setSlashIndex((i) => (i - 1 + len) % len);
            return true;
          },
        },
        {
          key: "Enter",
          run: () => {
            if (!slashMenuRef.current.open) return false;
            const items = filteredItemsRef.current;
            const chosen = items[slashIndexRef.current] ?? items[0];
            if (chosen) {
              applySlashRef.current(chosen);
              return true;
            }
            return false;
          },
        },
        {
          key: "Tab",
          run: () => {
            if (!slashMenuRef.current.open) return false;
            const items = filteredItemsRef.current;
            const chosen = items[slashIndexRef.current] ?? items[0];
            if (chosen) {
              applySlashRef.current(chosen);
              return true;
            }
            return false;
          },
        },
        {
          key: "Escape",
          run: () => {
            if (!slashMenuRef.current.open) return false;
            closeSlashMenu();
            return true;
          },
        },
      ])
    );

    const customShortcuts = keymap.of([
      {
        key: "Mod-b",
        run: () => {
          if (!isMarkdownRef.current) return false;
          wrapSelection("**");
          return true;
        },
      },
      {
        key: "Mod-i",
        run: () => {
          if (!isMarkdownRef.current) return false;
          wrapSelection("*");
          return true;
        },
      },
      {
        key: "Mod-u",
        run: () => {
          if (!isMarkdownRef.current) return false;
          applyUnderline();
          return true;
        },
      },
    ]);

    const clipboardAndDropHandlers = EditorView.domEventHandlers({
      paste(event) {
        const items = event.clipboardData?.items;
        if (!items) return false;
        for (const item of Array.from(items)) {
          if (item.type.startsWith("image/")) {
            const file = item.getAsFile();
            if (file) {
              event.preventDefault();
              void encryptAndInsertBlobFile(file);
              return true;
            }
          }
        }
        return false;
      },
      dragover(event) {
        if (event.dataTransfer?.types.includes("Files")) {
          event.preventDefault();
          setIsDragging(true);
          return true;
        }
        return false;
      },
      dragleave() {
        setIsDragging(false);
        return false;
      },
      drop(event) {
        setIsDragging(false);
        const files = event.dataTransfer?.files;
        if (!files || files.length === 0) return false;
        const imageFiles = Array.from(files).filter(
          (f) => f.type.startsWith("image/") || IMAGE_EXT_REGEX.test(f.name)
        );
        if (imageFiles.length > 0) {
          event.preventDefault();
          void (async () => {
            for (const f of imageFiles) {
              await encryptAndInsertBlobFile(f);
            }
          })();
          return true;
        }
        return false;
      },
      blur() {
        window.setTimeout(() => {
          setSlashMenu((prev) => (prev.open ? { ...prev, open: false } : prev));
        }, 120);
        return false;
      },
    });

    const extensions = [
      history(),
      slashKeymap,
      customShortcuts,
      keymap.of([...defaultKeymap, ...historyKeymap, indentWithTab]),
      ...(isMarkdownMode
        ? [
            markdown({ base: markdownLanguage, codeLanguages: languages }),
            syntaxHighlighting(bearHighlightStyle),
          ]
        : []),
      hashtagPlugin,
      bearTheme,
      clipboardAndDropHandlers,
      EditorView.lineWrapping,
      cmPlaceholder(
        isMarkdownMode
          ? trRef.current.toolbar.placeholderMarkdown
          : trRef.current.toolbar.placeholderRich
      ),
      EditorView.updateListener.of((update) => {
        if (update.docChanged) {
          onChangeRef.current(update.state.doc.toString());
        }

        if (!isMarkdownRef.current) {
          closeSlashMenu();
          return;
        }

        if (update.docChanged || update.selectionSet) {
          const sel = update.state.selection.main;
          if (!sel.empty) {
            closeSlashMenu();
            return;
          }
          const line = update.state.doc.lineAt(sel.head);
          const beforeCursor = line.text.slice(0, sel.head - line.from);
          const match = /(?:^|\s)(\/[^\s/]*)$/.exec(beforeCursor);
          if (match) {
            const slashToken = match[1];
            const slashFrom = sel.head - slashToken.length;
            const coords = update.view.coordsAtPos(slashFrom);
            if (coords) {
              const menuHeightEstimate = 320;
              const flipUp =
                coords.bottom + menuHeightEstimate > window.innerHeight - 16;
              setSlashMenu({
                open: true,
                from: slashFrom,
                to: sel.head,
                query: slashToken.slice(1),
                top: flipUp
                  ? Math.max(12, coords.top - menuHeightEstimate)
                  : coords.bottom + 6,
                left: Math.min(
                  Math.max(16, coords.left),
                  window.innerWidth - 290
                ),
              });
              return;
            }
          }
          closeSlashMenu();
        }
      }),
    ];

    const state = EditorState.create({
      doc: value,
      extensions,
    });

    const view = new EditorView({
      state,
      parent: hostRef.current,
    });
    viewRef.current = view;

    return () => {
      view.destroy();
      viewRef.current = null;
    };
  }, [noteId, isMarkdownMode, locale, encryptAndInsertBlobFile, closeSlashMenu]);

  useEffect(() => {
    const view = viewRef.current;
    if (!view) return;
    const current = view.state.doc.toString();
    if (current !== value) {
      view.dispatch({
        changes: { from: 0, to: current.length, insert: value },
      });
    }
  }, [value]);

  return (
    <div className="relative flex flex-col h-full">
      {/* Bear Markdown Formatting Toolbar */}
      <div className="px-4 py-1.5 flex flex-wrap items-center justify-center gap-1 border-b border-bear-lightBorder/60 dark:border-bear-darkBorder/60 bg-bear-lightBg/70 dark:bg-bear-darkBg/70 backdrop-blur-sm">
        <ToolbarBtn
          title={tr.toolbar.h1}
          onClick={() => prefixCurrentLine("# ")}
          icon={<Heading1 className="h-3.5 w-3.5" />}
        />
        <ToolbarBtn
          title={tr.toolbar.h2}
          onClick={() => prefixCurrentLine("## ")}
          icon={<Heading2 className="h-3.5 w-3.5" />}
        />
        <div className="h-4 w-px bg-bear-lightBorder dark:bg-bear-darkBorder mx-1" />
        <ToolbarBtn
          title={tr.toolbar.bold}
          onClick={() => wrapSelection("**")}
          icon={<Bold className="h-3.5 w-3.5" />}
        />
        <ToolbarBtn
          title={tr.toolbar.italic}
          onClick={() => wrapSelection("*")}
          icon={<Italic className="h-3.5 w-3.5" />}
        />
        <ToolbarBtn
          title={tr.toolbar.underline}
          onClick={applyUnderline}
          icon={<UnderlineIcon className="h-3.5 w-3.5" />}
        />
        <ToolbarBtn
          title={tr.toolbar.strike}
          onClick={() => wrapSelection("~~")}
          icon={<Strikethrough className="h-3.5 w-3.5" />}
        />
        <ToolbarBtn
          title={tr.toolbar.quote}
          onClick={() => prefixCurrentLine("> ")}
          icon={<Quote className="h-3.5 w-3.5" />}
        />
        <div className="h-4 w-px bg-bear-lightBorder dark:bg-bear-darkBorder mx-1" />
        <ToolbarBtn
          title={tr.toolbar.bulletList}
          onClick={() => prefixCurrentLine("- ")}
          icon={<List className="h-3.5 w-3.5" />}
        />
        <ToolbarBtn
          title={tr.toolbar.orderedList}
          onClick={() => prefixCurrentLine("1. ")}
          icon={<ListOrdered className="h-3.5 w-3.5" />}
        />
        <ToolbarBtn
          title={tr.toolbar.checklist}
          onClick={() => prefixCurrentLine("- [ ] ")}
          icon={<CheckSquare className="h-3.5 w-3.5" />}
        />
        <div className="h-4 w-px bg-bear-lightBorder dark:bg-bear-darkBorder mx-1" />
        <ToolbarBtn
          title={tr.toolbar.alignLeft}
          onClick={() => applyAlignment("left")}
          icon={<AlignLeft className="h-3.5 w-3.5" />}
        />
        <ToolbarBtn
          title={tr.toolbar.alignCenter}
          onClick={() => applyAlignment("center")}
          icon={<AlignCenter className="h-3.5 w-3.5" />}
        />
        <ToolbarBtn
          title={tr.toolbar.alignRight}
          onClick={() => applyAlignment("right")}
          icon={<AlignRight className="h-3.5 w-3.5" />}
        />
        <div className="h-4 w-px bg-bear-lightBorder dark:bg-bear-darkBorder mx-1" />
        <ToolbarBtn
          title={tr.toolbar.codeBlock}
          onClick={() => wrapSelection("\n```\n", "\n```\n")}
          icon={<Code className="h-3.5 w-3.5" />}
        />
        <ToolbarBtn
          title={tr.toolbar.link}
          onClick={() => wrapSelection("[", "](https://)")}
          icon={<Link2 className="h-3.5 w-3.5" />}
        />
        <ToolbarBtn
          title={tr.toolbar.hr}
          onClick={() => insertAtCursor("\n---\n")}
          icon={<Minus className="h-3.5 w-3.5" />}
        />
        <ToolbarBtn
          title={tr.toolbar.insertImage}
          onClick={handleToolbarImagePick}
          icon={<ImagePlus className="h-3.5 w-3.5" />}
        />
        <ToolbarBtn
          title={tr.toolbar.insertHashtag}
          onClick={() => wrapSelection("#", "")}
          icon={<Hash className="h-3.5 w-3.5" />}
        />
      </div>

      {/* CodeMirror Surface */}
      <div ref={hostRef} className="flex-1 overflow-y-auto" />

      {/* Slash Command Floating Menu */}
      {isMarkdownMode && slashMenu.open && (
        <div
          style={{ top: `${slashMenu.top}px`, left: `${slashMenu.left}px` }}
          className="fixed z-40 w-72 rounded-xl border border-bear-lightBorder dark:border-bear-darkBorder bg-white dark:bg-bear-darkSurface shadow-2xl py-1.5 overflow-hidden"
        >
          <div className="px-3 py-1 text-[10px] font-semibold uppercase tracking-wider text-zinc-400 border-b border-bear-lightBorder/60 dark:border-bear-darkBorder/60">
            {tr.toolbar.slashHeader}
          </div>
          {filteredSlashItems.length === 0 ? (
            <div className="px-3 py-2.5 text-xs text-zinc-400">
              {tr.toolbar.slashEmpty(slashMenu.query)}
            </div>
          ) : (
            <div className="max-h-72 overflow-y-auto py-1">
              {filteredSlashItems.map((item, idx) => {
                const active = idx === slashIndex;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onMouseDown={(e) => {
                      e.preventDefault();
                      applySlashCommand(item);
                    }}
                    onMouseEnter={() => setSlashIndex(idx)}
                    className={`w-full px-3 py-1.5 flex items-center gap-2.5 text-left transition ${
                      active
                        ? "bg-bear-accent/12 text-bear-accent"
                        : "text-zinc-700 dark:text-zinc-200 hover:bg-zinc-100 dark:hover:bg-zinc-800/70"
                    }`}
                  >
                    <span
                      className={`p-1.5 rounded-lg border ${
                        active
                          ? "border-bear-accent/30 bg-bear-accent/10 text-bear-accent"
                          : "border-bear-lightBorder dark:border-bear-darkBorder bg-zinc-50 dark:bg-bear-darkBg text-zinc-500"
                      }`}
                    >
                      {item.icon}
                    </span>
                    <div className="min-w-0 flex-1">
                      <div className="text-xs font-medium truncate">
                        {item.label}
                      </div>
                      <div className="text-[10.5px] text-zinc-400 truncate">
                        {item.hint}
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* Drag & Drop / Encrypting Overlay */}
      {(isDragging || uploadingImage) && (
        <div className="pointer-events-none absolute inset-3 top-12 rounded-2xl border-2 border-dashed border-bear-accent bg-bear-accent/5 dark:bg-bear-accent/10 backdrop-blur-[1px] flex items-center justify-center">
          <div className="rounded-xl bg-white dark:bg-bear-darkSurface px-5 py-3 shadow-lg border border-bear-lightBorder dark:border-bear-darkBorder text-xs font-medium text-zinc-700 dark:text-zinc-200">
            {uploadingImage
              ? tr.toolbar.dropOverlayEncrypting
              : tr.toolbar.dropOverlayDrop}
          </div>
        </div>
      )}
    </div>
  );
};

const ToolbarBtn: React.FC<{
  title: string;
  icon: React.ReactNode;
  onClick: () => void;
}> = ({ title, icon, onClick }) => (
  <button
    type="button"
    title={title}
    onClick={onClick}
    className="p-1.5 rounded-md text-zinc-500 dark:text-zinc-400 hover:text-bear-accent dark:hover:text-bear-accent hover:bg-zinc-200/60 dark:hover:bg-zinc-800 transition"
  >
    {icon}
  </button>
);
