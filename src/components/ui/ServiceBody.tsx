import { CheckIcon } from "@heroicons/react/24/outline";

import { Icon } from "@/components/ui/Icon";
import { ServiceDescription } from "@/components/ui/ServiceDescription";
import { parseDescription, plainInline } from "@/lib/service-text";
import { FaqAccordion } from "@/components/sections/FaqAccordion";
import type { Locale } from "@/i18n-config";
import type { ApiService } from "@/lib/api";
import type { Dictionary } from "@/lib/dictionaries";

type Props = {
  service: ApiService;
  lang: Locale;
  dict: Dictionary;
  /** The visible «Son yenilənmə» line; absent when the API has no date. */
  modified?: { iso: string; label: string } | null;
};

/**
 * The copy column of a service page — description, «Nə daxildir», questions —
 * shared by a top-level service and a sub-service so the two read alike.
 */
export function ServiceBody({ service, lang, dict, modified }: Props) {
  // Written per service in the admin panel; the block is skipped when empty.
  const faq = service.faq ?? [];

  /* When the description already lists every feature (a «what we build»
     section written into the copy), the «Nə daxildir» grid would repeat it
     word for word, so it is left out. The features still feed the service
     cards and the structured data. */
  const listed = new Set(
    parseDescription(service.description ?? "").flatMap((block) =>
      block.groups.flatMap((group) =>
        group.type === "list" ? group.items.map((item) => plainInline(item).trim()) : [],
      ),
    ),
  );
  const showFeatures =
    service.features.length > 0 && !service.features.every((feature) => listed.has(feature.trim()));

  return (
    <>
      <div className="panel p-6 md:p-8">
        {service.icon && (
          <span aria-hidden className="icon-tile h-11 w-11">
            <Icon name={service.icon} className="h-5 w-5" />
          </span>
        )}
        <ServiceDescription text={service.description} lang={lang} />
        {modified && (
          <p className="mt-5 border-t border-[color:var(--color-border)] pt-4 text-sm text-[color:var(--color-foreground-soft)]">
            {`${dict.services.lastUpdated}: `}
            <time dateTime={modified.iso}>{modified.label}</time>
          </p>
        )}
      </div>

      {showFeatures && (
        <section aria-labelledby="included-heading" className="mt-8">
          <h2 id="included-heading" className="type-h3">
            {dict.services.included}
          </h2>
          <ul className="mt-5 grid gap-4 sm:grid-cols-2">
            {service.features.map((feature) => (
              <li key={feature} className="panel flex items-start gap-3 p-4 copy-sm">
                <span
                  aria-hidden
                  className="mt-0.5 flex h-5 w-5 flex-none items-center justify-center rounded-full border border-[color:var(--color-border-strong)] text-[color:var(--color-accent)]"
                >
                  <CheckIcon className="h-3 w-3" strokeWidth={2.5} />
                </span>
                {feature}
              </li>
            ))}
          </ul>
        </section>
      )}

      {faq.length > 0 && (
        <div className="mt-8">
          <FaqAccordion
            lang={lang}
            variant="inline"
            content={{
              label: dict.services.faq.label,
              title: dict.services.faqTitle,
              items: faq,
            }}
          />
        </div>
      )}
    </>
  );
}
