import Link from "next/link";
import type { ReactNode } from "react";

import { WhatsAppLink } from "./WhatsAppLink";
import { localePath, type Locale } from "@/i18n-config";
import type { Dictionary } from "@/lib/dictionaries";
import { projectChat } from "@/lib/format";

type Props = {
  lang: Locale;
  dict: Dictionary;
  className?: string;
  magnetic?: boolean;
  /** A service page's title: the first message then names that service. */
  subject?: string;
  children: ReactNode;
};

/**
 * Every «discuss a project» button: a WhatsApp chat with the page language's
 * first message (see `WhatsAppLink`). Falls back to the contact page while the
 * admin has no real WhatsApp line.
 */
export function DiscussLink({ lang, dict, className, magnetic, subject, children }: Props) {
  const chat = projectChat(dict.contact);
  // Admin-merged copy: read defensively, the general message is the fallback.
  const template: unknown = dict.services.whatsappMessage;
  const message =
    subject && typeof template === "string" && template.includes("{name}")
      ? template.replace("{name}", () => subject)
      : chat?.message;
  const extra = magnetic ? { "data-magnetic": true } : {};

  if (!chat) {
    return (
      <Link href={localePath(lang, "/contact")} className={className} {...extra}>
        {children}
      </Link>
    );
  }

  return (
    <WhatsAppLink number={chat.number} message={message} className={className} {...extra}>
      {children}
    </WhatsAppLink>
  );
}
