/**
 * The service description mini-format.
 *
 * The description is plain text from a textarea, not HTML, and stays that way:
 * this module turns it into data and the page builds React elements from it.
 *
 *   - A blank line starts a new block; a block opening with "## " carries its
 *     own H2.
 *   - Inside a block, consecutive lines are grouped by how they start:
 *     "- " is a list item, "|" is a table row, "### " is a sub-heading (H3,
 *     one line), anything else is paragraph text.
 *   - Inline: `**bold**` and `[label](/path)`. Only a path on this site is a
 *     link; any other target leaves the label as text, because the site never
 *     links out to a client's site.
 *
 * Text that uses none of this comes back as one paragraph per block, exactly
 * as it was written.
 *
 * No imports, so the parser can be exercised with plain `node`.
 */

export type InlineNode =
  | { type: "text"; text: string }
  | { type: "strong"; children: InlineNode[] }
  | { type: "link"; path: string; children: InlineNode[] };

export type DescriptionGroup =
  | { type: "paragraph"; text: string }
  | { type: "list"; items: string[] }
  | { type: "subheading"; text: string }
  | { type: "table"; header: string[]; rows: string[][] };

export type DescriptionBlock = {
  heading: string | null;
  groups: DescriptionGroup[];
};

const LIST_MARKER = /^\s*- +/;
const HEADING_MARKER = /^\s*#{2,3}\s+/;
const SUBHEADING_MARKER = /^\s*###\s+/;
/* `[label](target)`. The target may hold one level of brackets of its own, so
   that `[x](javascript:alert(1))` is read whole and reduced to its label. */
const LINK_SOURCE = String.raw`\[([^[\]\n]+)\]\(((?:[^()\n]|\([^()\n]*\))*)\)`;
const LINK = new RegExp(LINK_SOURCE, "g");
/* `**bold**` or a link. Both stay on one line: a stray pair of asterisks two
   paragraphs apart must not bold everything between them. */
const INLINE = new RegExp(String.raw`\*\*(.+?)\*\*|${LINK_SOURCE}`, "g");

function lineKind(line: string): "list" | "table" | "subheading" | "text" {
  if (SUBHEADING_MARKER.test(line)) return "subheading";
  if (LIST_MARKER.test(line)) return "list";
  if (line.trimStart().startsWith("|")) return "table";
  return "text";
}

/** The markdown rule under a header row: only dashes, colons, pipes, spaces. */
function isSeparatorRow(line: string): boolean {
  return /^[\s|:-]+$/.test(line) && line.includes("-");
}

/** Cells of one row: outer pipes dropped, cells trimmed, `\|` is a literal pipe. */
function tableCells(line: string): string[] {
  const row = line.trim().replace(/^\|/, "");
  const cells: string[] = [];
  let cell = "";
  for (let i = 0; i < row.length; i++) {
    if (row[i] === "\\" && row[i + 1] === "|") {
      cell += "|";
      i++;
    } else if (row[i] === "|") {
      cells.push(cell.trim());
      cell = "";
    } else {
      cell += row[i];
    }
  }
  // Text after the last pipe is a cell of a row left unclosed.
  if (cell.trim() !== "") cells.push(cell.trim());
  return cells;
}

/**
 * Header first, then the body rows squared to the header's width: a short row
 * is padded with empty cells, and the surplus of a long one stays in its last
 * cell so nothing an editor typed is dropped.
 */
function tableOf(lines: string[]): DescriptionGroup | null {
  const [header, ...rest] = lines.filter((line) => !isSeparatorRow(line)).map(tableCells);
  if (!header || header.length === 0) return null;

  const width = header.length;
  const rows = rest.map((cells) =>
    cells.length > width
      ? [...cells.slice(0, width - 1), cells.slice(width - 1).join(" | ")]
      : [...cells, ...Array<string>(width - cells.length).fill("")],
  );
  return { type: "table", header, rows };
}

function groupsOf(body: string): DescriptionGroup[] {
  const groups: DescriptionGroup[] = [];
  let kind: ReturnType<typeof lineKind> | null = null;
  let run: string[] = [];

  const flush = () => {
    if (kind === "text") {
      groups.push({ type: "paragraph", text: run.join("\n") });
    } else if (kind === "list") {
      const items = run.map((line) => line.replace(LIST_MARKER, "").trim()).filter(Boolean);
      if (items.length > 0) groups.push({ type: "list", items });
    } else if (kind === "table") {
      const table = tableOf(run);
      if (table) groups.push(table);
    } else if (kind === "subheading") {
      const text = run.join(" ").replace(SUBHEADING_MARKER, "").trim();
      if (text) groups.push({ type: "subheading", text });
    }
    run = [];
  };

  for (const line of body.split("\n")) {
    const next = lineKind(line);
    // Every sub-heading is a group of its own, even right after another.
    if (next !== kind || next === "subheading") {
      flush();
      kind = next;
    }
    run.push(line);
  }
  flush();
  return groups;
}

export function parseDescription(text: string): DescriptionBlock[] {
  return text
    .replace(/\r\n?/g, "\n")
    .split(/\n\s*\n/)
    .map((block) => block.trim())
    .filter(Boolean)
    .map((block) => {
      const match = block.match(/^##\s+([^\n]+)\n?([\s\S]*)$/);
      const body = match ? match[2].trim() : block;
      return {
        heading: match ? match[1].trim() : null,
        groups: body ? groupsOf(body) : [],
      };
    });
}

/**
 * The path of a link that stays on this site, or `null`.
 *
 * One leading slash and nothing a browser could read as another origin:
 * `//host` and `/\host` are protocol-relative, and a scheme (`https:`,
 * `mailto:`, `javascript:`) never starts with a slash at all.
 */
export function internalPath(target: string): string | null {
  const path = target.trim();
  return /^\/(?![/\\])[^\s\\]*$/.test(path) ? path : null;
}

export function parseInline(text: string, allowLinks = true): InlineNode[] {
  const nodes: InlineNode[] = [];
  let last = 0;
  const push = (value: string) => {
    if (value) nodes.push({ type: "text", text: value });
  };

  for (const match of text.matchAll(INLINE)) {
    const [whole, strong, label, target] = match;
    push(text.slice(last, match.index));
    last = match.index + whole.length;

    if (strong !== undefined) {
      nodes.push({ type: "strong", children: parseInline(strong, allowLinks) });
      continue;
    }
    const path = allowLinks ? internalPath(target) : null;
    const children = parseInline(label, false);
    if (path) nodes.push({ type: "link", path, children });
    else nodes.push(...children);
  }
  push(text.slice(last));
  return nodes;
}

/** One line of text without its inline markup: bold unwrapped, a link as its label. */
export function plainInline(text: string): string {
  return text.replace(LINK, "$1").replace(/\*\*(.+?)\*\*/g, "$1");
}

/**
 * The description as plain text, for anything that shows it outside the page
 * body (a meta description, a card, structured data): no "## ", "- ", "|" or
 * "**", and a link reduced to its label. Line breaks are kept.
 */
export function plainText(text: string): string {
  return text
    .replace(/\r\n?/g, "\n")
    .split("\n")
    .flatMap((line) => {
      const kind = lineKind(line);
      if (kind === "table") {
        return isSeparatorRow(line) ? [] : [tableCells(line).filter(Boolean).join(" · ")];
      }
      const bare = kind === "list" ? line.replace(LIST_MARKER, "") : line.replace(HEADING_MARKER, "");
      return [bare];
    })
    .map((line) => plainInline(line).trimEnd())
    .join("\n")
    .trim();
}

/**
 * The description as markdown for a markdown reader (`/llms.txt`): the syntax
 * is kept, a link into this site gets its full URL from `toUrl`, and any other
 * link is reduced to its label — the same rule the page applies.
 */
export function absoluteLinks(text: string, toUrl: (path: string) => string): string {
  return text.replace(LINK, (_, label: string, target: string) => {
    const path = internalPath(target);
    return path ? `[${label}](${toUrl(path)})` : label;
  });
}

/**
 * A table cell that is a figure ("+300 %", "1 200 → 4 800", "3 ay") rather
 * than a sentence: short and carrying a digit. Such a cell must not wrap in
 * the middle of the number.
 */
export function isFigure(text: string): boolean {
  const plain = plainInline(text).trim();
  return plain.length <= 24 && /\d/.test(plain);
}

/**
 * The description as standard markdown, for readers off the site (llms.txt):
 * each block's heading at `headingLevel`, lists as lists, and every table with
 * the delimiter row GitHub-flavoured markdown needs to read it as a table —
 * the mini-format lets an editor leave it out. Blocks are separated by a
 * blank line, so nothing is run together (H-027).
 */
export function descriptionMarkdown(text: string, headingLevel = 3): string {
  const hashes = "#".repeat(Math.min(Math.max(headingLevel, 1), 6));
  const cell = (value: string) => value.replace(/\|/g, "\\|").replace(/\s*\n\s*/g, " ");
  const row = (cells: string[]) => `| ${cells.map(cell).join(" | ")} |`;

  return parseDescription(text)
    .map(({ heading, groups }) =>
      [
        ...(heading ? [`${hashes} ${heading}`] : []),
        ...groups.map((group) => {
          if (group.type === "paragraph") return group.text;
          if (group.type === "list") return group.items.map((item) => `- ${item}`).join("\n");
          if (group.type === "subheading") return `${hashes}# ${group.text}`;
          return [
            row(group.header),
            row(group.header.map(() => "---")),
            ...group.rows.map(row),
          ].join("\n");
        }),
      ].join("\n\n"),
    )
    .join("\n\n");
}
