import React, { useEffect, useState } from "react";
import ReactMarkdown, { defaultUrlTransform } from "react-markdown";
import { marked } from "marked";
import remarkGfm from "remark-gfm";
import rehypeRaw from "rehype-raw";
import rehypeSanitize, { defaultSchema } from "rehype-sanitize";
import rehypeHighlight from "rehype-highlight";
import { ImageOff, Lock, X, ZoomIn } from "lucide-react";
import { useI18n } from "../i18n/I18nContext";
import { api } from "../lib/tauri";

const sanitizeSchema = {
  ...defaultSchema,
  tagNames: Array.from(
    new Set([...(defaultSchema.tagNames ?? []), "u", "input"])
  ),
  attributes: {
    ...defaultSchema.attributes,
    code: [...(defaultSchema.attributes?.code ?? []), "className"],
    span: [...(defaultSchema.attributes?.span ?? []), "className"],
    input: ["type", "checked", "disabled"],
    p: [...(defaultSchema.attributes?.p ?? []), "align"],
    h1: [...(defaultSchema.attributes?.h1 ?? []), "align"],
    h2: [...(defaultSchema.attributes?.h2 ?? []), "align"],
    h3: [...(defaultSchema.attributes?.h3 ?? []), "align"],
    h4: [...(defaultSchema.attributes?.h4 ?? []), "align"],
    h5: [...(defaultSchema.attributes?.h5 ?? []), "align"],
    h6: [...(defaultSchema.attributes?.h6 ?? []), "align"],
  },
  protocols: {
    ...defaultSchema.protocols,
    src: Array.from(
      new Set([...(defaultSchema.protocols?.src ?? []), "attachment"])
    ),
  },
};

function preprocessAlignedHtmlBlocks(markdown: string): string {
  return markdown.replace(
    /<(p|h[1-6])\b([^>]*\balign=["']?(?:left|center|right)["']?[^>]*)>([\s\S]*?)<\/\1>/gi,
    (_full, tag, attrs, inner) => {
      const renderedInner = marked.parseInline(inner, {
        gfm: true,
        breaks: true,
        async: false,
      }) as string;
      return `<${tag}${attrs}>${renderedInner}</${tag}>`;
    }
  );
}

function getTextAlignStyle(
  node?: { properties?: Record<string, unknown> }
): React.CSSProperties | undefined {
  const raw = node?.properties?.align;
  if (typeof raw !== "string") return undefined;
  const normalized = raw.trim().toLowerCase();
  if (
    normalized === "left" ||
    normalized === "center" ||
    normalized === "right"
  ) {
    return { textAlign: normalized };
  }
  return undefined;
}

interface MarkdownPreviewProps {
  content: string;
  allowSecret: boolean;
  onToggleCheckbox: (checkboxIndex: number, nextChecked: boolean) => void;
  onSelectTag?: (tag: string) => void;
}

interface LightboxState {
  src: string;
  title: string;
}

const EncryptedAttachmentImage: React.FC<{
  attachmentId: string;
  alt?: string;
  allowSecret: boolean;
  onOpenLightbox: (src: string, title: string) => void;
}> = ({ attachmentId, alt, allowSecret, onOpenLightbox }) => {
  const { t } = useI18n();
  const [objectUrl, setObjectUrl] = useState<string | null>(null);
  const [filename, setFilename] = useState<string>(alt || "Image");
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    let createdUrl: string | null = null;

    setError(null);
    setObjectUrl(null);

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
        setFilename(alt || res.filename);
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
  }, [attachmentId, allowSecret, alt]);

  if (error) {
    return (
      <span className="my-3 flex items-center gap-2 rounded-xl border border-amber-500/25 bg-amber-500/10 px-3.5 py-2.5 text-xs text-amber-600 dark:text-amber-400">
        <ImageOff className="h-4 w-4 shrink-0" />
        <span>{error}</span>
      </span>
    );
  }

  if (!objectUrl) {
    return (
      <span className="my-3 flex h-36 w-full items-center justify-center gap-2 rounded-xl border border-bear-lightBorder dark:border-bear-darkBorder bg-zinc-100/70 dark:bg-bear-darkSurface text-xs text-zinc-400 animate-pulse">
        <Lock className="h-3.5 w-3.5" />
        <span>{t.common.decryptingImage}</span>
      </span>
    );
  }

  return (
    <figure className="my-4 group relative inline-block max-w-full">
      <button
        type="button"
        onClick={() => onOpenLightbox(objectUrl, filename)}
        className="relative block max-w-full overflow-hidden rounded-xl border border-bear-lightBorder dark:border-bear-darkBorder bg-zinc-50 dark:bg-bear-darkSurface shadow-sm hover:border-bear-accent/50 transition cursor-zoom-in"
        title={t.toolbar.previewZoomTitle}
      >
        <img
          src={objectUrl}
          alt={filename}
          className="max-w-full max-h-[540px] w-auto h-auto object-contain block"
        />
        <span className="opacity-0 group-hover:opacity-100 transition absolute bottom-2 right-2 rounded-lg bg-black/65 text-white px-2 py-1 text-[11px] flex items-center gap-1 backdrop-blur-sm">
          <ZoomIn className="h-3 w-3" />
          {t.toolbar.previewZoomBadge}
        </span>
      </button>
      {alt && (
        <figcaption className="mt-1.5 text-xs text-zinc-400 dark:text-zinc-500">
          {alt}
        </figcaption>
      )}
    </figure>
  );
};

const HASHTAG_TOKEN_RE =
  /(^|[\s(\[])(#[\p{L}][\p{L}\p{N}_\-]*(?:\/[\p{L}\p{N}_\-]+)*)/gu;

function renderChildrenWithClickableTags(
  children: React.ReactNode,
  filterTooltip: (tag: string) => string,
  onSelectTag?: (tag: string) => void
): React.ReactNode {
  if (!onSelectTag) return children;
  return React.Children.map(children, (child) => {
    if (typeof child !== "string") return child;
    const parts: React.ReactNode[] = [];
    let lastIndex = 0;
    HASHTAG_TOKEN_RE.lastIndex = 0;
    let match: RegExpExecArray | null;
    while ((match = HASHTAG_TOKEN_RE.exec(child)) !== null) {
      const lead = match[1];
      const tag = match[2];
      const matchStart = match.index + lead.length;
      if (matchStart > lastIndex) {
        parts.push(child.slice(lastIndex, matchStart));
      }
      const isSec = /^#sec(\/|$)/i.test(tag);
      parts.push(
        <button
          key={`${matchStart}-${tag}`}
          type="button"
          onClick={() => onSelectTag(tag)}
          title={filterTooltip(tag)}
          className={`inline-flex items-center rounded px-1.5 py-0.5 text-[0.88em] font-medium transition hover:underline ${
            isSec
              ? "bg-amber-500/15 text-amber-600 dark:text-amber-400"
              : "bg-bear-accent/10 text-bear-accent"
          }`}
        >
          {tag}
        </button>
      );
      lastIndex = matchStart + tag.length;
    }
    if (lastIndex === 0) return child;
    if (lastIndex < child.length) {
      parts.push(child.slice(lastIndex));
    }
    return <>{parts}</>;
  });
}

export const MarkdownPreview: React.FC<MarkdownPreviewProps> = ({
  content,
  allowSecret,
  onToggleCheckbox,
  onSelectTag,
}) => {
  const { t } = useI18n();
  const [lightbox, setLightbox] = useState<LightboxState | null>(null);
  let checkboxCounter = 0;

  useEffect(() => {
    if (!lightbox) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setLightbox(null);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [lightbox]);

  return (
    <div className="h-full overflow-y-auto px-9 py-6">
      <article className="bear-prose max-w-[780px] mx-auto pb-20">
        <ReactMarkdown
          remarkPlugins={[remarkGfm]}
          rehypePlugins={[
            rehypeRaw,
            [rehypeSanitize, sanitizeSchema],
            rehypeHighlight,
          ]}
          urlTransform={(url) =>
            url.startsWith("attachment://") ? url : defaultUrlTransform(url)
          }
          components={{
            u({ children }) {
              return (
                <u className="underline decoration-zinc-700 dark:decoration-zinc-300 underline-offset-2">
                  {children}
                </u>
              );
            },
            p({ children, node }) {
              return (
                <p style={getTextAlignStyle(node)}>
                  {renderChildrenWithClickableTags(
                    children,
                    t.noteList.filterByTagTitle,
                    onSelectTag
                  )}
                </p>
              );
            },
            h1({ children, node }) {
              return (
                <h1 style={getTextAlignStyle(node)}>
                  {renderChildrenWithClickableTags(
                    children,
                    t.noteList.filterByTagTitle,
                    onSelectTag
                  )}
                </h1>
              );
            },
            h2({ children, node }) {
              return (
                <h2 style={getTextAlignStyle(node)}>
                  {renderChildrenWithClickableTags(
                    children,
                    t.noteList.filterByTagTitle,
                    onSelectTag
                  )}
                </h2>
              );
            },
            h3({ children, node }) {
              return (
                <h3 style={getTextAlignStyle(node)}>
                  {renderChildrenWithClickableTags(
                    children,
                    t.noteList.filterByTagTitle,
                    onSelectTag
                  )}
                </h3>
              );
            },
            h4({ children, node }) {
              return (
                <h4 style={getTextAlignStyle(node)}>
                  {renderChildrenWithClickableTags(
                    children,
                    t.noteList.filterByTagTitle,
                    onSelectTag
                  )}
                </h4>
              );
            },
            h5({ children, node }) {
              return (
                <h5 style={getTextAlignStyle(node)}>
                  {renderChildrenWithClickableTags(
                    children,
                    t.noteList.filterByTagTitle,
                    onSelectTag
                  )}
                </h5>
              );
            },
            h6({ children, node }) {
              return (
                <h6 style={getTextAlignStyle(node)}>
                  {renderChildrenWithClickableTags(
                    children,
                    t.noteList.filterByTagTitle,
                    onSelectTag
                  )}
                </h6>
              );
            },
            li({ children, className }) {
              return (
                <li className={className}>
                  {renderChildrenWithClickableTags(
                    children,
                    t.noteList.filterByTagTitle,
                    onSelectTag
                  )}
                </li>
              );
            },
            input(props) {
              if (props.type === "checkbox") {
                const currentIndex = checkboxCounter++;
                const isChecked = Boolean(props.checked);
                return (
                  <input
                    type="checkbox"
                    checked={isChecked}
                    onChange={() => onToggleCheckbox(currentIndex, !isChecked)}
                    className="mt-1.5 h-4 w-4 rounded border-zinc-300 dark:border-zinc-600 text-bear-accent accent-bear-accent cursor-pointer shrink-0"
                  />
                );
              }
              return <input {...props} />;
            },
            img({ src, alt }) {
              if (src && src.startsWith("attachment://")) {
                const attachmentId = src.slice("attachment://".length).trim();
                return (
                  <EncryptedAttachmentImage
                    attachmentId={attachmentId}
                    alt={alt}
                    allowSecret={allowSecret}
                    onOpenLightbox={(imgSrc, title) =>
                      setLightbox({ src: imgSrc, title })
                    }
                  />
                );
              }
              return (
                <img
                  src={src}
                  alt={alt ?? ""}
                  className="max-w-full h-auto rounded-xl border border-bear-lightBorder dark:border-bear-darkBorder my-4"
                />
              );
            },
          }}
        >
          {preprocessAlignedHtmlBlocks(content || t.toolbar.previewEmpty)}
        </ReactMarkdown>
      </article>

      {/* Image Lightbox Modal */}
      {lightbox && (
        <div
          onClick={() => setLightbox(null)}
          className="fixed inset-0 z-50 flex flex-col items-center justify-center bg-black/85 backdrop-blur-sm p-6"
        >
          <div className="w-full max-w-5xl flex items-center justify-between mb-3 text-white/90">
            <span className="text-xs font-medium truncate pr-4">
              {lightbox.title}
            </span>
            <button
              type="button"
              onClick={() => setLightbox(null)}
              className="p-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-white transition"
              title={t.common.closeEsc}
            >
              <X className="h-4 w-4" />
            </button>
          </div>
          <img
            src={lightbox.src}
            alt={lightbox.title}
            onClick={(e) => e.stopPropagation()}
            className="max-w-full max-h-[82vh] rounded-xl shadow-2xl object-contain"
          />
        </div>
      )}
    </div>
  );
};
