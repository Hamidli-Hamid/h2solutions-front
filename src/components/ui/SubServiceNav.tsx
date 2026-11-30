import Link from "next/link";
import { ArrowLeftIcon, ChevronRightIcon } from "@heroicons/react/24/outline";

import { localePath, type Locale } from "@/i18n-config";
import type { ApiServiceLink } from "@/lib/api";

type Props = {
  lang: Locale;
  parent: { slug: string; title: string };
  items: ApiServiceLink[];
  /** «<Parent> — alt xidmətlər». */
  heading: string;
  /** The sub-service being read, marked with `aria-current`; none on the parent page. */
  currentSlug?: string;
  /** On a sub-service page: the link back to the parent, with this label. */
  parentLabel?: string;
  className?: string;
};

/**
 * The sub-services beside a service page: one real `<a href>` each, in the
 * server HTML — no disclosure, no `hidden`, nothing a crawler or an AI reader
 * has to run script to see.
 */
export function SubServiceNav({
  lang,
  parent,
  items,
  heading,
  currentSlug,
  parentLabel,
  className = "",
}: Props) {
  const headingId = `subservices-${parent.slug}`;

  return (
    <nav aria-labelledby={headingId} className={`panel p-5 md:p-6 ${className}`}>
      <h2 id={headingId} className="text-base font-semibold leading-snug md:text-lg">
        {heading}
      </h2>
      <ul className="mt-3">
        {items.map((item) => {
          const isCurrent = item.slug === currentSlug;

          return (
            <li
              key={item.slug}
              className="border-t border-[color:var(--color-border)] first:border-t-0"
            >
              <Link
                href={localePath(lang, `/services/${parent.slug}/${item.slug}`)}
                aria-current={isCurrent ? "page" : undefined}
                className={`group -mx-2 flex items-start gap-3 rounded-md px-2 py-3 transition ${
                  isCurrent
                    ? "bg-[color:var(--color-background-elevated)]"
                    : "hover:bg-[color:var(--color-background-elevated)]"
                }`}
              >
                <span className="flex min-w-0 flex-1 flex-col gap-1">
                  <span
                    className={`text-sm font-medium leading-snug transition ${
                      isCurrent
                        ? "text-[color:var(--color-accent)]"
                        : "group-hover:text-[color:var(--color-accent)]"
                    }`}
                  >
                    {item.title}
                  </span>
                  {item.summary && (
                    <span className="line-clamp-2 text-xs leading-relaxed text-[color:var(--color-foreground-soft)]">
                      {item.summary}
                    </span>
                  )}
                </span>
                <ChevronRightIcon
                  aria-hidden
                  className={`mt-0.5 h-4 w-4 flex-none transition ${
                    isCurrent
                      ? "text-[color:var(--color-accent)]"
                      : "text-[color:var(--color-foreground-muted)] group-hover:translate-x-0.5 group-hover:text-[color:var(--color-accent)]"
                  }`}
                />
              </Link>
            </li>
          );
        })}
      </ul>

      {parentLabel && (
        <Link
          href={localePath(lang, `/services/${parent.slug}`)}
          className="mt-4 flex items-center gap-2 border-t border-[color:var(--color-border)] pt-4 text-sm font-medium transition hover:text-[color:var(--color-accent)]"
        >
          <ArrowLeftIcon aria-hidden className="h-4 w-4 flex-none text-[color:var(--color-accent)]" />
          <span>
            <span className="text-[color:var(--color-foreground-soft)]">{parentLabel}: </span>
            {parent.title}
          </span>
        </Link>
      )}
    </nav>
  );
}
