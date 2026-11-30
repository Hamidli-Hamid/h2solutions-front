import {
  ArrowRightIcon,
  EnvelopeIcon,
  PhoneIcon,
} from "@heroicons/react/24/outline";

import { DiscussLink } from "@/components/ui/DiscussLink";
import type { Locale } from "@/i18n-config";
import type { Dictionary } from "@/lib/dictionaries";
import { contactNumbers, telHref } from "@/lib/format";

type Props = {
  lang: Locale;
  dict: Dictionary;
  className?: string;
  /** The service the page is about; see `DiscussLink`. */
  subject?: string;
};

/** «Layihəyə başlayaq»: the brief CTA, the phone and the email beside a service. */
export function ServiceContactCard({ lang, dict, className = "", subject }: Props) {
  const { phone } = contactNumbers(dict.contact);

  return (
    <div className={`panel p-6 ${className}`}>
      <p className="section-label">{dict.services.title}</p>
      <h2 className="mt-3 text-lg font-semibold">{dict.services.startTitle}</h2>
      <p className="mt-2.5 copy-sm">{dict.services.startText}</p>
      <DiscussLink lang={lang} dict={dict} subject={subject} className="btn-primary btn-sm mt-5 w-full">
        {dict.hero.ctaPrimary}
        <ArrowRightIcon aria-hidden className="h-4 w-4" />
      </DiscussLink>

      <address className="mt-5 space-y-2.5 border-t border-[color:var(--color-border)] pt-5 text-sm not-italic text-[color:var(--color-foreground-soft)]">
        {/* Only a real number; the shipped placeholder is a gap, not a line. */}
        {phone && (
          <div className="flex items-center gap-2.5">
            <PhoneIcon
              aria-hidden
              className="h-4 w-4 flex-none text-[color:var(--color-accent)]"
            />
            <a href={telHref(phone)} className="transition hover:text-[color:var(--color-accent)]">
              {phone}
            </a>
          </div>
        )}
        <div className="flex items-center gap-2.5">
          <EnvelopeIcon
            aria-hidden
            className="h-4 w-4 flex-none text-[color:var(--color-accent)]"
          />
          <a
            href={`mailto:${dict.contact.email}`}
            className="transition hover:text-[color:var(--color-accent)]"
          >
            {dict.contact.email}
          </a>
        </div>
      </address>
    </div>
  );
}
