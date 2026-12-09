import { marked } from "marked";
import TurndownService from "turndown";
import { gfm } from "turndown-plugin-gfm";

/**
 * Converts standard Markdown into TipTap-compatible WYSIWYG HTML
 * (handling GFM tables, task lists, headings, inline styles, and attachment:// images).
 */
export function markdownToRichHtml(markdown: string): string {
  if (!markdown || !markdown.trim()) {
    return "<p></p>";
  }

  const rawHtml = marked.parse(markdown, {
    gfm: true,
    breaks: true,
    async: false,
  }) as string;

  const doc = new DOMParser().parseFromString(rawHtml, "text/html");

  // Normalize <p align="..."> and <h1..h6 align="..."> blocks so inline Markdown inside them
  // is parsed and TipTap's TextAlign (style="text-align: ...") picks up the alignment.
  const alignables = Array.from(
    doc.body.querySelectorAll("p, h1, h2, h3, h4, h5, h6")
  );
  for (const el of alignables) {
    const htmlEl = el as HTMLElement;
    const rawAlign = (
      htmlEl.getAttribute("align") ||
      htmlEl.style.textAlign ||
      ""
    )
      .trim()
      .toLowerCase();

    if (htmlEl.hasAttribute("align")) {
      htmlEl.innerHTML = marked.parseInline(htmlEl.innerHTML, {
        gfm: true,
        breaks: true,
        async: false,
      }) as string;
      htmlEl.removeAttribute("align");
    }

    if (rawAlign === "center" || rawAlign === "right") {
      htmlEl.style.textAlign = rawAlign;
    } else if (rawAlign === "left") {
      htmlEl.style.textAlign = "";
    }
  }

  // Convert marked's <ul><li><input type="checkbox">...</li></ul> into TipTap taskList/taskItem
  const lists = Array.from(doc.body.querySelectorAll("ul"));
  for (const ul of lists) {
    const items = Array.from(ul.children).filter(
      (el): el is HTMLLIElement => el.tagName === "LI"
    );
    const hasTask = items.some((li) =>
      Boolean(li.querySelector(':scope > input[type="checkbox"], :scope > p > input[type="checkbox"]'))
    );
    if (!hasTask) continue;

    ul.setAttribute("data-type", "taskList");
    for (const li of items) {
      const cb = li.querySelector(
        ':scope > input[type="checkbox"], :scope > p > input[type="checkbox"]'
      ) as HTMLInputElement | null;
      if (!cb) continue;

      const checked = cb.hasAttribute("checked") || cb.checked;
      cb.remove();

      li.setAttribute("data-type", "taskItem");
      li.setAttribute("data-checked", checked ? "true" : "false");

      // Wrap remaining inline/block content inside <div><p>...</p></div> as TipTap TaskItem expects
      const contentNodes = Array.from(li.childNodes);
      const wrapperDiv = doc.createElement("div");
      if (
        contentNodes.length === 1 &&
        contentNodes[0].nodeType === Node.ELEMENT_NODE &&
        (contentNodes[0] as HTMLElement).tagName === "P"
      ) {
        const p = contentNodes[0] as HTMLParagraphElement;
        if (p.firstChild?.nodeType === Node.TEXT_NODE) {
          p.firstChild.textContent = p.firstChild.textContent?.replace(/^\s+/, "") ?? "";
        }
        wrapperDiv.appendChild(p);
      } else {
        const p = doc.createElement("p");
        for (const node of contentNodes) {
          if (
            node.nodeType === Node.ELEMENT_NODE &&
            (node as HTMLElement).tagName === "UL"
          ) {
            wrapperDiv.appendChild(node);
          } else {
            p.appendChild(node);
          }
        }
        if (p.firstChild?.nodeType === Node.TEXT_NODE) {
          p.firstChild.textContent = p.firstChild.textContent?.replace(/^\s+/, "") ?? "";
        }
        wrapperDiv.insertBefore(p, wrapperDiv.firstChild);
      }

      li.innerHTML = "";
      li.appendChild(wrapperDiv);
    }
  }

  return doc.body.innerHTML || "<p></p>";
}

function createRichTurndown(): TurndownService {
  const td = new TurndownService({
    headingStyle: "atx",
    hr: "---",
    bulletListMarker: "-",
    codeBlockStyle: "fenced",
    emDelimiter: "*",
    strongDelimiter: "**",
  });

  td.use(gfm);

  // Preserve #hashtags (like #trabajo or #sec) without backslash-escaping `#` at line start
  const origEscape = td.escape.bind(td);
  td.escape = (text: string) => {
    const escaped = origEscape(text);
    return escaped.replace(/(^|\s)\\(#[\p{L}\p{N}_\-/]+)/gu, "$1$2");
  };

  // Preserve underline tags <u>...</u>
  td.addRule("underline", {
    filter: ["u"],
    replacement: (content) => (content ? `<u>${content}</u>` : ""),
  });

  // Serialize center/right aligned paragraphs and headings cleanly; strip default left alignment
  td.addRule("alignedBlock", {
    filter: (node) => {
      const tag = node.nodeName;
      if (!["P", "H1", "H2", "H3", "H4", "H5", "H6"].includes(tag)) {
        return false;
      }
      const el = node as HTMLElement;
      if (el.parentElement?.closest("li, td, th")) {
        return false;
      }
      const align = (
        el.style.textAlign ||
        el.getAttribute("align") ||
        ""
      )
        .trim()
        .toLowerCase();
      return align === "center" || align === "right";
    },
    replacement: (content, node) => {
      const el = node as HTMLElement;
      const tag = node.nodeName.toLowerCase();
      const align = (
        el.style.textAlign ||
        el.getAttribute("align") ||
        ""
      )
        .trim()
        .toLowerCase();
      const clean = content.trim();
      if (!clean) return "";
      return `\n\n<${tag} align="${align}">${clean}</${tag}>\n\n`;
    },
  });

  // Task list items -> - [x] / - [ ]
  td.addRule("tiptapTaskList", {
    filter: (node) =>
      node.nodeName === "UL" &&
      (node as HTMLElement).getAttribute("data-type") === "taskList",
    replacement: (content) => `\n${content.trimEnd()}\n`,
  });

  td.addRule("tiptapTaskItem", {
    filter: (node) =>
      node.nodeName === "LI" &&
      (node as HTMLElement).getAttribute("data-type") === "taskItem",
    replacement: (content, node) => {
      const checked =
        (node as HTMLElement).getAttribute("data-checked") === "true";
      const clean = content
        .replace(/^\n+|\n+$/g, "")
        .replace(/\n+/g, " ")
        .trim();
      return `- [${checked ? "x" : " "}] ${clean}\n`;
    },
  });

  // Explicit TipTap Table -> standard GFM Markdown table (unwrapping <p> inside <th>/<td>)
  td.addRule("tiptapTable", {
    filter: "table",
    replacement: (_content, node) => {
      const tableEl = node as HTMLTableElement;
      const rows = Array.from(tableEl.querySelectorAll("tr"));
      if (rows.length === 0) return "";

      const parsedRows = rows.map((tr) => {
        const cells = Array.from(tr.children).filter(
          (c) => c.tagName === "TH" || c.tagName === "TD"
        );
        return cells.map((cell) => {
          const cellMd = td
            .turndown(cell.innerHTML)
            .replace(/\r?\n+/g, " ")
            .replace(/\|/g, "\\|")
            .trim();
          return cellMd;
        });
      });

      const colCount = Math.max(1, ...parsedRows.map((r) => r.length));
      const padRow = (r: string[]) => {
        const padded = [...r];
        while (padded.length < colCount) padded.push("");
        return `| ${padded.join(" | ")} |`;
      };

      const header = padRow(parsedRows[0]);
      const separator = `| ${Array(colCount).fill("---").join(" | ")} |`;
      const body = parsedRows.slice(1).map(padRow);

      return `\n\n${[header, separator, ...body].join("\n")}\n\n`;
    },
  });

  // Clean image serialization (especially attachment://{uuid})
  td.addRule("tiptapImage", {
    filter: "img",
    replacement: (_content, node) => {
      const img = node as HTMLImageElement;
      const src = img.getAttribute("src") || "";
      const alt = (img.getAttribute("alt") || "").replace(/[\[\]]/g, "");
      if (!src) return "";
      return `![${alt}](${src})`;
    },
  });

  return td;
}

/**
 * Converts TipTap WYSIWYG HTML back into clean, standard Markdown.
 */
export function richHtmlToMarkdown(html: string): string {
  const td = createRichTurndown();
  const md = td.turndown(html || "");
  return md.replace(/\n{3,}/g, "\n\n").trim();
}
