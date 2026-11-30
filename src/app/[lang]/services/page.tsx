import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowRightIcon } from "@heroicons/react/24/outline";

import { PageHeader } from "@/components/ui/PageHeader";
import { ServiceCard } from "@/components/ui/ServiceCard";
import { ProcessSteps } from "@/components/sections/ProcessSteps";
import { WhyUs } from "@/components/sections/WhyUs";
import { FaqAccordion } from "@/components/sections/FaqAccordion";
import { SeoContent } from "@/components/sections/SeoContent";
import { JsonLd } from "@/components/seo/JsonLd";
import { getDictionary } from "@/lib/dictionaries";
import { fetchServices, serviceLinks } from "@/lib/api";
import { localePath, isLocale } from "@/i18n-config";
import { pageMetadata } from "@/lib/seo";
import { getPageSeo } from "@/lib/content";
import { localeUrl } from "@/lib/site-config";
import {
  breadcrumbJsonLd,
  collectionPageJsonLd,
  faqJsonLd,
  itemListJsonLd,
  mergeAdminNodes,
} from "@/lib/jsonld";
import { DiscussLink } from "@/components/ui/DiscussLink";

export async function generateMetadata({
  params,
}: PageProps<"/[lang]/services">): Promise<Metadata> {
  const { lang } = await params;
  if (!isLocale(lang)) return {};
  const dict = await getDictionary(lang);

  return pageMetadata("services", {
    lang,
    path: "/services",
    title: dict.services.title,
    description: dict.services.intro,
  });
}

export default async function ServicesHubPage({
  params,
}: PageProps<"/[lang]/services">) {
  const { lang } = await params;
  if (!isLocale(lang)) notFound();
  const [dict, services, pageSeo] = await Promise.all([
    getDictionary(lang),
    fetchServices(lang),
    getPageSeo(lang, "services"),
  ]);

  const url = localeUrl(lang, "/services");
  const breadcrumb = breadcrumbJsonLd([
    { name: dict.nav.home, url: localeUrl(lang) },
    { name: dict.services.title, url },
  ]);
  const collection = collectionPageJsonLd({
    title: dict.services.title,
    description: dict.services.intro,
    url,
    lang,
  });
  const itemList = itemListJsonLd(
    dict.services.title,
    services.map((s) => ({
      name: s.title,
      url: localeUrl(lang, `/services/${s.slug}`),
    })),
  );

  return (
    <div className="tech-canvas">
      <PageHeader
        breadcrumbs={{
          label: dict.nav.menu,
          items: [
            { label: dict.nav.home, href: localePath(lang) },
            { label: dict.services.title },
          ],
        }}
        eyebrow={dict.meta.siteName}
        /* The descriptive H1; the short title stays the breadcrumb, list and meta name. */
        title={dict.services.heading || dict.services.title}
        subtitle={dict.services.intro}
        actions={
          <>
            <DiscussLink lang={lang} dict={dict} className="btn-primary">
              {dict.hero.ctaPrimary}
              <ArrowRightIcon aria-hidden className="h-4 w-4" />
            </DiscussLink>
            <Link href={localePath(lang, "/portfolio")} className="btn-secondary">
              {dict.hero.ctaSecondary}
            </Link>
          </>
        }
      />

      <section aria-label={dict.services.title}>
        <div className="container-h2 section">
          {services.length === 0 ? (
            <p className="panel p-10 text-center text-sm text-[color:var(--color-foreground-soft)]">
              {dict.services.empty}
            </p>
          ) : (
            <ul className="grid gap-5 md:grid-cols-2 xl:grid-cols-3">
              {services.map((service, index) => (
                <li key={service.slug} className="flex">
                  <ServiceCard
                    service={service}
                    lang={lang}
                    ctaLabel={dict.common.learnMore}
                    index={index}
                    subLinks={serviceLinks(service.children, lang).map((child) => ({
                      href: localePath(lang, `/services/${service.slug}/${child.slug}`),
                      title: child.title,
                    }))}
                    subLinksLabel={`${service.title} — ${dict.services.subServices}`}
                  />
                </li>
              ))}
            </ul>
          )}
        </div>
      </section>

      <WhyUs dict={dict} />
      <ProcessSteps dict={dict} />
      <FaqAccordion content={dict.services.faq} />
      <SeoContent content={dict.services.seoText} />

      <JsonLd
        id="ld-services"
        data={mergeAdminNodes(
          services.length > 0
            ? [collection, itemList, breadcrumb]
            : [collection, breadcrumb],
          pageSeo?.structured_data,
          lang,
        )}
      />
      <JsonLd id="ld-services-faq" data={faqJsonLd(dict.services.faq.items)} />
    </div>
  );
}
