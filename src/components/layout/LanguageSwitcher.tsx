"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useRef } from "react";
import { CheckIcon, ChevronDownIcon, GlobeAltIcon } from "@heroicons/react/24/outline";

import {
  i18n,
  isLocale,
  localeNames,
  localePath,
  localeShortLabels,
  type Locale,
} from "@/i18n-config";

type Props = {
  current: Locale;
  /** Accessible name for the control, e.g. dict.nav.language. */
  label: string;
  /** Slug → languages, for the posts not available in all of them. */
  postLocales: Record<string, Locale[]>;
  /** `slug` or `parent/sub` → languages, for the service pages not in all of them. */
  serviceLocales?: Record<string, Locale[]>;
};

function persistLocaleCookie(locale: Locale) {
  document.cookie = `NEXT_LOCALE=${locale}; path=/; max-age=${60 * 60 * 24 * 365}; samesite=lax`;
}

/**
 * A `<details>` disclosure holding one real `<a href>` per language.
 *
 * The previous version was a `<select>` that called `router.push`, which meant
 * the six language trees were connected by nothing a crawler could follow:
 * hreflang annotations tell Google the translations *exist*, but only links
 * pass authority between them, and Google's own multilingual guidance asks for
 * links rather than script-driven switching. Rendered this way the alternates
 * are in the served HTML of every page, and the control still works with
 * JavaScript off.
 */
export function LanguageSwitcher({ current, label, postLocales, serviceLocales = {} }: Props) {
  const details = useRef<HTMLDetailsElement>(null);
  const pathname = usePathname() ?? localePath(current);

  /** The current route in another language. */
  function pathFor(locale: Locale) {
    const segments = pathname.split("/").filter(Boolean);
    /* The default language carries no prefix, so the first segment is a
       language code on five of the six trees and the route itself on the
       sixth. Strip it only when it really is one. */
    if (segments.length > 0 && isLocale(segments[0])) {
      segments.shift();
    }
    /* A post that does not exist in this language would be a 404 there, so
       the link goes to that language's blog instead. */
    const [section, slug] = segments;
    if (
      section === "blog" &&
      slug &&
      /* The slug comes from the URL: `/blog/constructor` must not match a built-in. */
      Object.hasOwn(postLocales, slug) &&
      !postLocales[slug].includes(locale)
    ) {
      return localePath(locale, "/blog");
    }
    /* Likewise a service or sub-service written in fewer languages: the
       nearest page that does exist there — the parent service, else that
       language's services hub — instead of a 404. A key missing from the map
       exists in every language. */
    if (section === "services" && segments.length > 1) {
      const existsIn = (key: string) =>
        !Object.hasOwn(serviceLocales, key) || serviceLocales[key].includes(locale);
      const keys = segments.slice(1).map((_, i) => segments.slice(1, i + 2).join("/"));
      const nearest = keys.reverse().find(existsIn);
      return localePath(locale, nearest ? `/services/${nearest}` : "/services");
    }
    return localePath(locale, segments.length > 0 ? `/${segments.join("/")}` : "");
  }

  return (
    <details
      ref={details}
      className="group relative inline-block text-xs"
      /* A disclosure stays open until something closes it: leaving it entirely
         (click elsewhere, Tab past the last language) should. */
      onBlur={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget as Node | null)) {
          event.currentTarget.open = false;
        }
      }}
    >
      <summary
        aria-label={label}
        className="flex cursor-pointer list-none items-center gap-1.5 rounded-md border border-[color:var(--color-border-strong)] bg-[color:var(--color-background-elevated)] px-2.5 py-2 font-semibold max-[479px]:px-2 tracking-wider text-[color:var(--color-foreground)] transition hover:border-[color:var(--color-accent)]/60 focus-visible:border-[color:var(--color-accent)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[color:var(--color-accent)]/40 [&::-webkit-details-marker]:hidden"
      >
        <GlobeAltIcon aria-hidden className="h-4 w-4 text-[color:var(--color-accent)] max-[479px]:hidden" />
        {localeShortLabels[current]}
        <ChevronDownIcon
          aria-hidden
          className="h-3.5 w-3.5 text-[color:var(--color-foreground-muted)] transition group-open:rotate-180 max-[409px]:hidden"
        />
      </summary>

      <ul
        className="absolute right-0 z-40 mt-2 min-w-[11rem] overflow-hidden rounded-md border border-[color:var(--color-border-strong)] bg-[color:var(--color-background-elevated)] py-1 shadow-lg"
      >
        {i18n.locales.map((locale) => {
          const isCurrent = locale === current;

          return (
            <li key={locale}>
              <Link
                href={pathFor(locale)}
                hrefLang={locale}
                lang={locale}
                aria-current={isCurrent ? "true" : undefined}
                onClick={() => {
                  persistLocaleCookie(locale);
                  if (details.current) details.current.open = false;
                }}
                className={`flex items-center justify-between gap-3 px-3 py-2 text-sm transition hover:bg-[color:var(--color-background)] ${
                  isCurrent
                    ? "font-semibold text-[color:var(--color-accent)]"
                    : "text-[color:var(--color-foreground-soft)]"
                }`}
              >
                <span>{localeNames[locale]}</span>
                {isCurrent ? (
                  <CheckIcon aria-hidden className="h-3.5 w-3.5" />
                ) : (
                  <span aria-hidden className="font-semibold tracking-wider opacity-60">
                    {localeShortLabels[locale]}
                  </span>
                )}
              </Link>
            </li>
          );
        })}
      </ul>
    </details>
  );
}
