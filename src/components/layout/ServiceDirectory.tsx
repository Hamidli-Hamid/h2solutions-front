import Link from "next/link";

import { localePath, type Locale } from "@/i18n-config";
import { serviceLinks, type ApiService } from "@/lib/api";
import { shortTitle } from "@/lib/format";

type Props = {
  lang: Locale;
  services: ApiService[];
  title: string;
};

/**
 * Every sub-service under its service, on every page: the sub-pages answer the
 * specific searches ("onlayn mağaza hazırlanması"), and only their own section
 * linked to them. Nothing is rendered in a language that has no sub-services.
 */
export function ServiceDirectory({ lang, services, title }: Props) {
  const groups = services
    .map((service) => ({
      slug: service.slug,
      title: shortTitle(service.title),
      items: serviceLinks(service.children, lang),
    }))
    .filter((group) => group.items.length > 0);

  if (groups.length === 0) return null;

  /* `prefetch={false}`: these are close to forty links that scroll into view
     together, and each would fetch its whole page the moment they do. */
  return (
    <nav aria-label={title} className="container-h2 relative pb-14">
      <div className="border-t border-[color:var(--color-border)] pt-10">
        <p className="section-label font-[family-name:var(--font-display)]">{title}</p>
        <ul className="mt-6 grid grid-cols-1 gap-x-5 gap-y-8 min-[360px]:grid-cols-2 md:gap-x-10 lg:grid-cols-4 lg:gap-x-8">
          {groups.map((group) => (
            <li key={group.slug} className="min-w-0">
              <Link
                href={localePath(lang, `/services/${group.slug}`)}
                prefetch={false}
                className="link-underline inline-block py-1 text-sm font-semibold text-[color:var(--color-foreground)] transition hover:text-[color:var(--color-accent)]"
              >
                {group.title}
              </Link>
              <ul className="mt-1 space-y-0.5 text-sm">
                {group.items.map((item) => (
                  <li key={item.slug}>
                    <Link
                      href={localePath(lang, `/services/${group.slug}/${item.slug}`)}
                      prefetch={false}
                      className="link-underline inline-block py-1 text-[color:var(--color-foreground-soft)] transition hover:text-[color:var(--color-accent)]"
                    >
                      {shortTitle(item.title)}
                    </Link>
                  </li>
                ))}
              </ul>
            </li>
          ))}
        </ul>
      </div>
    </nav>
  );
}
