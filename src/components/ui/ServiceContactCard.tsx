import { EnvelopeIcon, PhoneIcon } from "@heroicons/react/24/outline";

import { DiscussLink } from "@/components/ui/DiscussLink";
import { MARKS } from "@/components/ui/ShareLinks";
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

/**
 * «Layihəyə başlayaq» beside a service: the number (call, or WhatsApp with the
 * service's ready message) and the email. No CTA button — the page header
 * already carries «Layihənizi müzakirə edək» (owner, 2026-11-30).
 */
export function ServiceContactCard({ lang, dict, className = "", subject }: Props) {
  const { phone } = contactNumbers(dict.contact);

  return (
    <div className={`panel p-6 ${className}`}>
      <p className="section-label">{dict.services.title}</p>
      <h2 className="mt-3 text-lg font-semibold">{dict.services.startTitle}</h2>
      <p className="mt-2.5 copy-sm">{dict.services.startText}</p>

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
            <DiscussLink
              lang={lang}
              dict={dict}
              subject={subject}
              className="ml-auto inline-flex h-8 w-8 flex-none items-center justify-center rounded-full border border-[color:var(--color-border-strong)] text-[#25D366] transition hover:border-[#25D366]"
            >
              <span className="sr-only">WhatsApp</span>
              <svg aria-hidden viewBox="0 0 24 24" fill="currentColor" className="h-4 w-4">
                <path d={MARKS.whatsapp} />
              </svg>
            </DiscussLink>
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
