import TurndownService from "turndown";
import { gfm } from "turndown-plugin-gfm";
import type { ConvertedImportNote, EnexParsedNote } from "../types/vault";

function createEnmlTurndown(): TurndownService {
  const td = new TurndownService({
    headingStyle: "atx",
    codeBlockStyle: "fenced",
    bulletListMarker: "-",
    emDelimiter: "*",
    strongDelimiter: "**",
  });

  td.use(gfm);

  // Convert normalized <input type="checkbox"> from ENML <en-todo>
  td.addRule("evernoteCheckbox", {
    filter: (node) =>
      node.nodeName === "INPUT" &&
      (node as HTMLInputElement).getAttribute("type") === "checkbox",
    replacement: (_content, node) => {
      const checked = (node as HTMLInputElement).hasAttribute("checked");
      return checked ? "- [x] " : "- [ ] ";
    },
  });

  return td;
}

export function convertEnexNotesToMarkdown(
  parsed: EnexParsedNote[]
): ConvertedImportNote[] {
  const td = createEnmlTurndown();

  return parsed.map((note) => {
    let md = "";
    try {
      md = td.turndown(note.enml_html || "");
    } catch {
      md = note.enml_html || "";
    }

    // Ensure a clean H1 title header if the body doesn't already start with one
    const trimmed = md.trim();
    const withTitle = trimmed.startsWith("# ")
      ? trimmed
      : `# ${note.title}\n\n${trimmed}`;

    return {
      title: note.title,
      markdown: withTitle.trim(),
      tags: note.tags,
      created_at: note.created_at,
      updated_at: note.updated_at,
    };
  });
}
