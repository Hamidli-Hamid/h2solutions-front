import Link from "next/link";
import type { ReactNode } from "react";

import { localePath, type Locale } from "@/i18n-config";
import { parseInline, type InlineNode } from "@/lib/service-text";

export function inline(nodes: InlineNode[], lang: Locale): ReactNode {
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

/** One line of admin copy with its bold and internal links rendered: a service text, an FAQ answer. */
export function InlineText({ text, lang }: { text: string; lang: Locale }) {
  return inline(parseInline(text), lang);
}
