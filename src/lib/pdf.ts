import { jsPDF } from "jspdf";
import { marked, type Token, type Tokens } from "marked";
import type { Locale } from "../i18n/translations";
import type { NoteDto } from "../types/vault";
import { api } from "./tauri";

interface LoadedPdfImage {
  dataUrl: string;
  format: "PNG" | "JPEG";
  widthPx: number;
  heightPx: number;
}

async function loadImageForPdf(
  src: string,
  allowSecret: boolean
): Promise<LoadedPdfImage | null> {
  try {
    let sourceUrl = src;
    if (src.startsWith("attachment://")) {
      const id = src.slice("attachment://".length).trim();
      const att = await api.getAttachmentData(id, allowSecret);
      sourceUrl = `data:${att.mime_type};base64,${att.data_base64}`;
    }

    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.crossOrigin = "anonymous";
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error("No se pudo cargar imagen"));
      el.src = sourceUrl;
    });

    const widthPx = img.naturalWidth || img.width || 600;
    const heightPx = img.naturalHeight || img.height || 400;

    // Normalize PNG/JPEG/WEBP/GIF through canvas to clean PNG for jsPDF
    const canvas = document.createElement("canvas");
    canvas.width = widthPx;
    canvas.height = heightPx;
    const ctx = canvas.getContext("2d");
    if (!ctx) return null;
    ctx.drawImage(img, 0, 0);

    return {
      dataUrl: canvas.toDataURL("image/png"),
      format: "PNG",
      widthPx,
      heightPx,
    };
  } catch {
    return null;
  }
}

interface StyledRun {
  text: string;
  underline: boolean;
}

function appendUnderlineHtmlFragment(
  rawHtml: string,
  state: { underline: boolean },
  out: StyledRun[]
) {
  const parts = rawHtml.split(/(<\/?u\b[^>]*>)/gi);
  for (const part of parts) {
    if (!part) continue;
    if (/^<u\b[^>]*>$/i.test(part)) {
      state.underline = true;
    } else if (/^<\/u>$/i.test(part)) {
      state.underline = false;
    } else if (!/^<[^>]+>$/.test(part)) {
      out.push({ text: part, underline: state.underline });
    }
  }
}

function extractStyledRuns(
  tokens?: Token[],
  state: { underline: boolean } = { underline: false }
): StyledRun[] {
  if (!tokens) return [];
  const runs: StyledRun[] = [];

  for (const tok of tokens) {
    if (tok.type === "html") {
      appendUnderlineHtmlFragment((tok as Tokens.HTML).text, state, runs);
      continue;
    }
    if (tok.type === "text") {
      const t = tok as Tokens.Text;
      if (t.tokens) {
        runs.push(...extractStyledRuns(t.tokens, state));
      } else {
        runs.push({ text: t.text, underline: state.underline });
      }
      continue;
    }
    if (tok.type === "strong" || tok.type === "em" || tok.type === "del") {
      const container = tok as Tokens.Strong;
      runs.push(...extractStyledRuns(container.tokens, state));
      continue;
    }
    if (tok.type === "codespan") {
      runs.push({ text: (tok as Tokens.Codespan).text, underline: state.underline });
      continue;
    }
    if (tok.type === "link") {
      const link = tok as Tokens.Link;
      const label = extractPlainTextFromTokens(link.tokens);
      runs.push({ text: `${label} (${link.href})`, underline: state.underline });
      continue;
    }
    if (tok.type === "image") {
      continue;
    }
    if (tok.type === "br") {
      runs.push({ text: "\n", underline: false });
      continue;
    }
    if ("text" in tok && typeof tok.text === "string") {
      runs.push({ text: tok.text, underline: state.underline });
    }
  }

  return runs;
}

function extractPlainTextFromTokens(tokens?: Token[]): string {
  return extractStyledRuns(tokens)
    .map((r) => r.text)
    .join("");
}

function collectImageTokens(tokens?: Token[]): Tokens.Image[] {
  if (!tokens) return [];
  const found: Tokens.Image[] = [];
  for (const tok of tokens) {
    if (tok.type === "image") {
      found.push(tok as Tokens.Image);
    } else if ("tokens" in tok && Array.isArray(tok.tokens)) {
      found.push(...collectImageTokens(tok.tokens));
    }
  }
  return found;
}

export async function exportNoteToPdfFile(
  note: NoteDto,
  targetPath: string,
  allowSecret: boolean,
  locale: Locale = "es"
): Promise<void> {
  const doc = new jsPDF({
    orientation: "portrait",
    unit: "mm",
    format: "a4",
  });

  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  const marginX = 18;
  const marginTop = 20;
  const marginBottom = 18;
  const contentWidth = pageWidth - marginX * 2;
  let y = marginTop;

  const ensureSpace = (neededMm: number) => {
    if (y + neededMm > pageHeight - marginBottom) {
      doc.addPage();
      y = marginTop;
    }
  };

  const writeWrappedText = (
    text: string,
    x: number,
    maxWidth: number,
    lineHeightMm: number,
    fontName: "helvetica" | "courier" = "helvetica",
    fontStyle: "normal" | "bold" | "italic" = "normal",
    fontSizePt = 11,
    color: [number, number, number] = [30, 30, 34],
    align: "left" | "center" | "right" = "left"
  ) => {
    doc.setFont(fontName, fontStyle);
    doc.setFontSize(fontSizePt);
    doc.setTextColor(color[0], color[1], color[2]);

    const anchorX =
      align === "center"
        ? x + maxWidth / 2
        : align === "right"
        ? x + maxWidth
        : x;

    const lines = doc.splitTextToSize(text, maxWidth) as string[];
    for (const line of lines) {
      ensureSpace(lineHeightMm);
      doc.text(line, anchorX, y, align === "left" ? undefined : { align });
      y += lineHeightMm;
    }
  };

  const writeStyledRuns = (
    runs: StyledRun[],
    x: number,
    maxWidth: number,
    lineHeightMm: number,
    fontName: "helvetica" | "courier" = "helvetica",
    fontStyle: "normal" | "bold" | "italic" = "normal",
    fontSizePt = 11,
    color: [number, number, number] = [30, 30, 34],
    align: "left" | "center" | "right" = "left"
  ) => {
    const hasUnderline = runs.some((r) => r.underline);
    if (!hasUnderline) {
      writeWrappedText(
        runs.map((r) => r.text).join(""),
        x,
        maxWidth,
        lineHeightMm,
        fontName,
        fontStyle,
        fontSizePt,
        color,
        align
      );
      return;
    }

    doc.setFont(fontName, fontStyle);
    doc.setFontSize(fontSizePt);
    doc.setTextColor(color[0], color[1], color[2]);

    // Split runs into lines of styled segments respecting maxWidth
    const lines: StyledRun[][] = [[]];
    let currentLineWidth = 0;

    for (const run of runs) {
      const subLines = run.text.split("\n");
      for (let sIdx = 0; sIdx < subLines.length; sIdx++) {
        if (sIdx > 0) {
          lines.push([]);
          currentLineWidth = 0;
        }
        const words = subLines[sIdx].split(/(\s+)/);
        for (const piece of words) {
          if (!piece) continue;
          const pieceW = doc.getTextWidth(piece);
          if (
            currentLineWidth > 0 &&
            !/^\s+$/.test(piece) &&
            currentLineWidth + pieceW > maxWidth
          ) {
            lines.push([]);
            currentLineWidth = 0;
          }
          if (currentLineWidth === 0 && /^\s+$/.test(piece)) continue;
          lines[lines.length - 1].push({ text: piece, underline: run.underline });
          currentLineWidth += pieceW;
        }
      }
    }

    for (const lineSegments of lines) {
      ensureSpace(lineHeightMm);
      const totalLineW = lineSegments.reduce(
        (acc, seg) => acc + doc.getTextWidth(seg.text),
        0
      );
      let cursorX =
        align === "center"
          ? x + Math.max(0, (maxWidth - totalLineW) / 2)
          : align === "right"
          ? x + Math.max(0, maxWidth - totalLineW)
          : x;
      for (const seg of lineSegments) {
        doc.text(seg.text, cursorX, y);
        const w = doc.getTextWidth(seg.text);
        if (seg.underline && seg.text.trim()) {
          doc.setDrawColor(color[0], color[1], color[2]);
          doc.setLineWidth(0.3);
          doc.line(cursorX, y + 0.85, cursorX + w, y + 0.85);
        }
        cursorX += w;
      }
      y += lineHeightMm;
    }
  };

  const renderImage = async (imgTok: Tokens.Image) => {
    const loaded = await loadImageForPdf(imgTok.href, allowSecret);
    if (!loaded) {
      writeWrappedText(
        locale === "en"
          ? `[Image unavailable: ${imgTok.text || imgTok.href}]`
          : `[Imagen no disponible: ${imgTok.text || imgTok.href}]`,
        marginX,
        contentWidth,
        5.5,
        "helvetica",
        "italic",
        9.5,
        [140, 140, 150]
      );
      y += 2;
      return;
    }

    const aspect = loaded.heightPx / loaded.widthPx;
    let drawW = Math.min(contentWidth, loaded.widthPx * 0.264583);
    let drawH = drawW * aspect;
    const maxDrawH = pageHeight - marginTop - marginBottom - 12;
    if (drawH > maxDrawH) {
      drawH = maxDrawH;
      drawW = drawH / aspect;
    }

    ensureSpace(drawH + 6);
    doc.addImage(loaded.dataUrl, loaded.format, marginX, y, drawW, drawH);
    y += drawH + 3;

    if (imgTok.text && imgTok.text.trim()) {
      writeWrappedText(
        imgTok.text.trim(),
        marginX,
        contentWidth,
        4.5,
        "helvetica",
        "italic",
        9,
        [113, 113, 122]
      );
    }
    y += 2.5;
  };

  // Document Header (Title + Date/Tags metadata)
  const cleanTitle =
    note.title.trim() || (locale === "en" ? "Untitled note" : "Nota sin título");
  writeWrappedText(
    cleanTitle,
    marginX,
    contentWidth,
    9,
    "helvetica",
    "bold",
    20,
    [24, 24, 27]
  );

  const metaParts: string[] = [];
  try {
    const formattedDate = new Date(note.updated_at).toLocaleString(
      locale === "en" ? "en-US" : "es-ES"
    );
    metaParts.push(
      locale === "en"
        ? `Updated: ${formattedDate}`
        : `Actualizado: ${formattedDate}`
    );
  } catch {
    // ignore invalid date
  }
  const visibleTags = note.tags.filter(
    (t) => note.is_secret || !/^#sec(\/|$)/i.test(t)
  );
  if (visibleTags.length > 0) {
    metaParts.push(visibleTags.join(" "));
  }
  if (metaParts.length > 0) {
    writeWrappedText(
      metaParts.join("  •  "),
      marginX,
      contentWidth,
      5,
      "helvetica",
      "normal",
      9,
      [113, 113, 122]
    );
  }

  doc.setDrawColor(228, 228, 231);
  doc.setLineWidth(0.35);
  doc.line(marginX, y + 1, pageWidth - marginX, y + 1);
  y += 7;

  const tokens = marked.lexer(note.content || "", { gfm: true, breaks: true });

  // Avoid repeating identical H1 right after document title
  let skippedDuplicateH1 = false;

  const renderList = async (listTok: Tokens.List, indentLevel: number) => {
    const indentMm = indentLevel * 6;
    for (let i = 0; i < listTok.items.length; i++) {
      const item = listTok.items[i];
      const prefix = item.task
        ? item.checked
          ? "[x] "
          : "[ ] "
        : listTok.ordered
        ? `${Number(listTok.start || 1) + i}. `
        : "• ";

      const itemRuns: StyledRun[] = [{ text: prefix, underline: false }];
      const nestedLists: Tokens.List[] = [];
      const itemImages: Tokens.Image[] = [];

      for (const sub of item.tokens) {
        if (sub.type === "list") {
          nestedLists.push(sub as Tokens.List);
        } else if (sub.type === "text" || sub.type === "paragraph") {
          const subTokens = (sub as Tokens.Paragraph).tokens;
          if (subTokens) {
            itemImages.push(...collectImageTokens(subTokens));
            itemRuns.push(...extractStyledRuns(subTokens));
          } else if ("text" in sub && typeof sub.text === "string") {
            itemRuns.push({ text: sub.text, underline: false });
          }
        } else if ("text" in sub && typeof sub.text === "string") {
          itemRuns.push({ text: sub.text, underline: false });
        }
      }

      writeStyledRuns(
        itemRuns,
        marginX + indentMm,
        contentWidth - indentMm,
        5.8,
        "helvetica",
        "normal",
        10.5,
        [39, 39, 42]
      );

      for (const imgTok of itemImages) {
        await renderImage(imgTok);
      }
      for (const nested of nestedLists) {
        await renderList(nested, indentLevel + 1);
      }
    }
    if (indentLevel === 0) {
      y += 2.5;
    }
  };

  for (const token of tokens) {
    switch (token.type) {
      case "space":
        y += 2;
        break;

      case "heading": {
        const h = token as Tokens.Heading;
        const headingRuns = h.tokens
          ? extractStyledRuns(h.tokens)
          : [{ text: h.text, underline: false }];
        const headingText = headingRuns.map((r) => r.text).join("");
        if (
          !skippedDuplicateH1 &&
          h.depth === 1 &&
          headingText.trim().toLowerCase() === cleanTitle.toLowerCase()
        ) {
          skippedDuplicateH1 = true;
          break;
        }
        skippedDuplicateH1 = true;
        y += 2;
        const sizeMap: Record<number, number> = {
          1: 16,
          2: 13.5,
          3: 12,
          4: 11,
          5: 10.5,
          6: 10,
        };
        const fontSize = sizeMap[h.depth] ?? 11;
        writeStyledRuns(
          headingRuns,
          marginX,
          contentWidth,
          fontSize * 0.45 + 1.5,
          "helvetica",
          "bold",
          fontSize,
          [24, 24, 27]
        );
        y += 1.5;
        break;
      }

      case "html": {
        const htmlRaw = (token as Tokens.HTML).text;
        const alignedRe =
          /<(p|h([1-6]))\b[^>]*\balign=["']?(left|center|right)["']?[^>]*>([\s\S]*?)<\/\1>/gi;
        let matched = false;
        let m: RegExpExecArray | null;
        while ((m = alignedRe.exec(htmlRaw)) !== null) {
          matched = true;
          const headingDepth = m[2] ? Number(m[2]) : null;
          const align = m[3].toLowerCase() as "left" | "center" | "right";
          const inner = m[4];
          const inlineTokens = marked.Lexer.lexInline(inner);
          const imgs = collectImageTokens(inlineTokens);
          const runs = extractStyledRuns(inlineTokens);
          const plain = runs.map((r) => r.text).join("").trim();

          if (headingDepth !== null) {
            if (
              !skippedDuplicateH1 &&
              headingDepth === 1 &&
              plain.toLowerCase() === cleanTitle.toLowerCase()
            ) {
              skippedDuplicateH1 = true;
              continue;
            }
            skippedDuplicateH1 = true;
            y += 2;
            const sizeMap: Record<number, number> = {
              1: 16,
              2: 13.5,
              3: 12,
              4: 11,
              5: 10.5,
              6: 10,
            };
            const fontSize = sizeMap[headingDepth] ?? 11;
            writeStyledRuns(
              runs,
              marginX,
              contentWidth,
              fontSize * 0.45 + 1.5,
              "helvetica",
              "bold",
              fontSize,
              [24, 24, 27],
              align
            );
            y += 1.5;
          } else if (plain) {
            writeStyledRuns(
              runs,
              marginX,
              contentWidth,
              5.8,
              "helvetica",
              "normal",
              10.8,
              [39, 39, 42],
              align
            );
            y += 2.5;
          }

          for (const imgTok of imgs) {
            await renderImage(imgTok);
          }
        }

        if (!matched) {
          const runs = extractStyledRuns([token]);
          const plain = runs.map((r) => r.text).join("").trim();
          if (plain) {
            writeStyledRuns(
              runs,
              marginX,
              contentWidth,
              5.8,
              "helvetica",
              "normal",
              10.8,
              [39, 39, 42]
            );
            y += 2.5;
          }
        }
        break;
      }

      case "paragraph": {
        const p = token as Tokens.Paragraph;
        const imgs = collectImageTokens(p.tokens);
        const runs = extractStyledRuns(p.tokens);
        const text = runs.map((r) => r.text).join("").trim();
        if (text) {
          writeStyledRuns(
            runs,
            marginX,
            contentWidth,
            5.8,
            "helvetica",
            "normal",
            10.8,
            [39, 39, 42]
          );
          y += 2.5;
        }
        for (const imgTok of imgs) {
          await renderImage(imgTok);
        }
        break;
      }

      case "list": {
        await renderList(token as Tokens.List, 0);
        break;
      }

      case "blockquote": {
        const bq = token as Tokens.Blockquote;
        const quoteText = extractPlainTextFromTokens(bq.tokens).trim();
        if (quoteText) {
          doc.setFont("helvetica", "italic");
          doc.setFontSize(10.5);
          const lines = doc.splitTextToSize(
            quoteText,
            contentWidth - 8
          ) as string[];
          const blockH = lines.length * 5.6 + 2;
          ensureSpace(blockH);
          doc.setDrawColor(217, 56, 58);
          doc.setLineWidth(0.9);
          doc.line(marginX + 1.5, y - 3, marginX + 1.5, y + blockH - 4);
          writeWrappedText(
            quoteText,
            marginX + 6,
            contentWidth - 8,
            5.6,
            "helvetica",
            "italic",
            10.5,
            [82, 82, 91]
          );
          y += 2.5;
        }
        break;
      }

      case "code": {
        const codeTok = token as Tokens.Code;
        doc.setFont("courier", "normal");
        doc.setFontSize(9);
        const rawLines = codeTok.text.split("\n");
        const wrapped: string[] = [];
        for (const l of rawLines) {
          const split = doc.splitTextToSize(l || " ", contentWidth - 8) as string[];
          wrapped.push(...split);
        }
        const lineH = 4.5;
        const boxPad = 3.5;

        // Render line-by-line so long code blocks cleanly paginate
        let idx = 0;
        while (idx < wrapped.length) {
          const availLines = Math.max(
            1,
            Math.floor((pageHeight - marginBottom - y - boxPad * 2) / lineH)
          );
          if (availLines <= 1 && y > marginTop + 10) {
            doc.addPage();
            y = marginTop;
            continue;
          }
          const chunk = wrapped.slice(idx, idx + availLines);
          const boxH = chunk.length * lineH + boxPad * 2;
          doc.setFillColor(244, 244, 245);
          doc.setDrawColor(228, 228, 231);
          doc.roundedRect(marginX, y - 2, contentWidth, boxH, 1.5, 1.5, "FD");
          doc.setTextColor(39, 39, 42);
          let cy = y + boxPad - 0.5;
          for (const cl of chunk) {
            doc.text(cl, marginX + 4, cy);
            cy += lineH;
          }
          y += boxH + 3;
          idx += chunk.length;
          if (idx < wrapped.length) {
            doc.addPage();
            y = marginTop;
          }
        }
        break;
      }

      case "hr": {
        ensureSpace(6);
        doc.setDrawColor(212, 212, 216);
        doc.setLineWidth(0.4);
        doc.line(marginX, y + 1, pageWidth - marginX, y + 1);
        y += 6;
        break;
      }

      case "table": {
        const tbl = token as Tokens.Table;
        const colCount = Math.max(1, tbl.header.length);
        const colWidth = contentWidth / colCount;
        const cellPad = 2.2;
        const lineH = 4.6;

        const drawRow = (cells: Tokens.TableCell[], isHeader: boolean) => {
          doc.setFont("helvetica", isHeader ? "bold" : "normal");
          doc.setFontSize(9.5);
          const cellLines = cells.map((c) => {
            const txt = extractPlainTextFromTokens(c.tokens) || c.text;
            return doc.splitTextToSize(txt, colWidth - cellPad * 2) as string[];
          });
          const maxLines = Math.max(1, ...cellLines.map((l) => l.length));
          const rowH = maxLines * lineH + cellPad * 2;
          ensureSpace(rowH);

          for (let cIdx = 0; cIdx < colCount; cIdx++) {
            const cx = marginX + cIdx * colWidth;
            if (isHeader) {
              doc.setFillColor(244, 244, 245);
              doc.setDrawColor(212, 212, 216);
              doc.rect(cx, y, colWidth, rowH, "FD");
            } else {
              doc.setDrawColor(228, 228, 231);
              doc.rect(cx, y, colWidth, rowH, "D");
            }
            doc.setTextColor(39, 39, 42);
            const lines = cellLines[cIdx] ?? [""];
            let ty = y + cellPad + 3.2;
            for (const ln of lines) {
              doc.text(ln, cx + cellPad, ty);
              ty += lineH;
            }
          }
          y += rowH;
        };

        drawRow(tbl.header, true);
        for (const row of tbl.rows) {
          drawRow(row, false);
        }
        y += 4;
        break;
      }

      default:
        break;
    }
  }

  // Subtle footer with page numbers & branding
  const totalPages = doc.getNumberOfPages();
  for (let p = 1; p <= totalPages; p++) {
    doc.setPage(p);
    doc.setFont("helvetica", "normal");
    doc.setFontSize(8.5);
    doc.setTextColor(161, 161, 170);
    doc.text(
      `ExpressNote • Sintetic Soft`,
      marginX,
      pageHeight - 9
    );
    doc.text(
      locale === "en"
        ? `Page ${p} of ${totalPages}`
        : `Página ${p} de ${totalPages}`,
      pageWidth - marginX,
      pageHeight - 9,
      { align: "right" }
    );
  }

  const pdfBuffer = doc.output("arraybuffer");
  const bytes = Array.from(new Uint8Array(pdfBuffer));
  await api.writePdfFile(targetPath, bytes);
}
