import type { ReactNode } from "react";
import Link from "next/link";

import { localePath, type Locale } from "@/i18n-config";
import {
  isFigure,
  parseDescription,
  parseInline,
  plainInline,
  type DescriptionGroup,
  type InlineNode,
} from "@/lib/service-text";

type Props = {
  /** The service description as typed in the admin — see lib/service-text.ts. */
  text: string;
  lang: Locale;
};

function inline(nodes: InlineNode[], lang: Locale): ReactNode {
  // A lone run of text stays a bare string: copy without markup renders as it always did.
  if (nodes.length === 1 && nodes[0].type === "text") return nodes[0].text;

  return nodes.map((node, index) => {
    if (node.type === "text") return node.text;
    if (node.type === "strong") {
      return (
        <strong key={index} className="font-semibold text-[color:var(--color-foreground)]">
          {inline(node.children, lang)}
        </strong>
      );
    }
    return (
      <Link key={index} href={localePath(lang, node.path)} className="copy-link">
        {inline(node.children, lang)}
      </Link>
    );
  });
}

function Group({
  group,
  lang,
  spacing,
}: {
  group: DescriptionGroup;
  lang: Locale;
  spacing: string;
}) {
  const rich = (text: string) => inline(parseInline(text), lang);

  if (group.type === "paragraph") {
    return (
      // The class string, trailing space included, is the one this paragraph has always had.
      <p className={`text-base leading-[1.85] text-[color:var(--color-foreground-soft)] ${spacing}`}>
        {rich(group.text)}
      </p>
    );
  }

  if (group.type === "subheading") {
    return (
      <h3 className={`text-base font-semibold text-[color:var(--color-foreground)] ${spacing ? "mt-6" : ""}`}>
        {rich(group.text)}
      </h3>
    );
  }

  if (group.type === "list") {
    return (
      // `role`: Safari drops list semantics from a list with no markers of its own.
      <ul role="list" className={spacing ? `copy-list ${spacing}` : "copy-list"}>
        {group.items.map((item, index) => (
          <li key={index}>{rich(item)}</li>
        ))}
      </ul>
    );
  }

  /* The roles are spelled out because the narrow layout turns rows into cards
     with `display`, and some browsers stop exposing a table once that changes.
     `data-label` is the column name a card shows beside each value, and
     `data-cols` tells the stylesheet how much room a wide table needs. */
  const columns = group.header.length;
  return (
    <div
      className={spacing ? `copy-table ${spacing}` : "copy-table"}
      data-cols={columns > 4 ? Math.min(columns, 8) : undefined}
    >
      <table role="table">
        <thead role="rowgroup">
          <tr role="row">
            {group.header.map((cell, index) => (
              <th key={index} role="columnheader" scope="col">
                {rich(cell)}
              </th>
            ))}
          </tr>
        </thead>
        {group.rows.length > 0 && (
          <tbody role="rowgroup">
            {group.rows.map((row, rowIndex) => (
              <tr key={rowIndex} role="row">
                {row.map((cell, index) => (
                  <td
                    key={index}
                    role="cell"
                    data-label={plainInline(group.header[index])}
                    className={isFigure(cell) ? "copy-figure" : undefined}
                  >
                    {cell && <span>{rich(cell)}</span>}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        )}
      </table>
    </div>
  );
}

/**
 * The body of a service page: one section per block of the description, each
 * with its optional H2, then its paragraphs, lists and tables in the order
 * they were written.
 */
export function ServiceDescription({ text, lang }: Props) {
  return parseDescription(text).map((block, index) => (
    /* A block without a heading continues the section above it, so it sits
       at paragraph distance rather than section distance. */
    <section key={index} className={index === 0 ? "mt-5" : block.heading ? "mt-9" : "mt-4"}>
      {block.heading && <h2 className="text-xl font-semibold md:text-2xl">{block.heading}</h2>}
      {block.groups.map((group, groupIndex) => (
        <Group
          key={groupIndex}
          group={group}
          lang={lang}
          spacing={groupIndex > 0 ? "mt-4" : block.heading ? "mt-3" : ""}
        />
      ))}
    </section>
  ));
}
