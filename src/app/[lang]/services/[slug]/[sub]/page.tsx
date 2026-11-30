import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { ArrowRightIcon } from "@heroicons/react/24/outline";

import { PageHeader } from "@/components/ui/PageHeader";
import { CtaBanner } from "@/components/sections/CtaBanner";
import { JsonLd } from "@/components/seo/JsonLd";
import { DiscussLink } from "@/components/ui/DiscussLink";
import { ServiceBody } from "@/components/ui/ServiceBody";
import { ServiceContactCard } from "@/components/ui/ServiceContactCard";
import { SubServiceNav } from "@/components/ui/SubServiceNav";
import { getDictionary } from "@/lib/dictionaries";
import {
  fetchService,
  fetchServices,
  serviceLinks,
  type ApiService,
} from "@/lib/api";
import { availableLocales, i18n, isLocale, localePath, type Locale } from "@/i18n-config";
import { buildMetadata, twitterHandleFor } from "@/lib/seo";
import { getPageSeo } from "@/lib/content";
import { localeUrl } from "@/lib/site-config";
import { formatDate } from "@/lib/format";
import {
  breadcrumbJsonLd,
  faqJsonLd,
  mergeAdminNodes,
  serviceJsonLd,
  servicePageJsonLd,
} from "@/lib/jsonld";

/**
 * Every sub-service in every language it exists in. The `[slug]` params come
 * from a page, not a layout, so they are not handed down here — only `lang`
 * from the `[lang]` layout is — and the parents are listed here instead.
 */
export async function generateStaticParams({
  params,
}: {
  params: { lang?: string; slug?: string };
}) {
  const langs = params.lang ? [params.lang] : [...i18n.locales];
  const all = await Promise.all(
    langs.filter(isLocale).map(async (lang) => {
      const parents = (await fetchServices(lang)).filter(
        (s) => !params.slug || s.slug === params.slug,
      );
      return parents.flatMap((parent) =>
        serviceLinks(parent.children, lang).map((child) => ({
          ...(params.lang ? {} : { lang }),
          ...(params.slug ? {} : { slug: parent.slug }),
          sub: child.slug,
        })),
      );
    }),
  );
  return all.flat();
}

/**
 * The sub-service, only when it really sits under the parent in the URL and
 * exists in this language (the API 404s the latter). Anything else is a 404:
 * `/services/mobile-apps/geo-ai-seo` must not render GEO under the wrong parent.
 */
async function loadSubService(
  slug: string,
  sub: string,
  lang: Locale,
): Promise<ApiService & { parent: { slug: string; title: string } }> {
  const service = await fetchService(sub, lang);
  if (!service || !service.parent || service.parent.slug !== slug) notFound();
  return service as ApiService & { parent: { slug: string; title: string } };
}

export async function generateMetadata({
  params,
}: PageProps<"/[lang]/services/[slug]/[sub]">): Promise<Metadata> {
  const { lang, slug, sub } = await params;
  if (!isLocale(lang)) notFound();
  const service = await loadSubService(slug, sub, lang);

  // The `service-detail` page row holds the defaults every service page shares.
  const [template, twitterHandle] = await Promise.all([
    getPageSeo(lang, "service-detail"),
    twitterHandleFor(lang),
  ]);

  return buildMetadata({
    lang,
    path: `/services/${slug}/${sub}`,
    // Canonical and hreflang only for the languages the sub-service has.
    locales: availableLocales(service.locales),
    title: service.title,
    description: service.summary,
    seo: { ...template, ...(service.seo ?? {}) },
    twitterHandle,
  });
}

export default async function SubServicePage({
  params,
}: PageProps<"/[lang]/services/[slug]/[sub]">) {
  const { lang, slug, sub } = await params;
  if (!isLocale(lang)) notFound();

  const [dict, service] = await Promise.all([
    getDictionary(lang),
    loadSubService(slug, sub, lang),
  ]);

  const parent = service.parent;
  const siblings = serviceLinks(service.siblings, lang);
  const faq = service.faq ?? [];

  const modifiedAt = service.lastmod || service.updated_at || "";
  const modifiedLabel = formatDate(modifiedAt, lang);

  const breadcrumb = breadcrumbJsonLd([
    { name: dict.nav.home, url: localeUrl(lang) },
    { name: dict.services.title, url: localeUrl(lang, "/services") },
    { name: parent.title, url: localeUrl(lang, `/services/${parent.slug}`) },
    { name: service.title, url: localeUrl(lang, `/services/${parent.slug}/${service.slug}`) },
  ]);
  const structuredData = mergeAdminNodes(
    [
      serviceJsonLd(service, dict, lang),
      ...(modifiedLabel ? [servicePageJsonLd(service, lang, modifiedAt)] : []),
      breadcrumb,
      ...(faq.length > 0 ? [faqJsonLd(faq)] : []),
    ],
    service.seo?.structured_data,
    lang,
  );

  return (
    <div className="tech-canvas">
      <PageHeader
        breadcrumbs={{
          label: dict.nav.menu,
          items: [
            { label: dict.nav.home, href: localePath(lang) },
            { label: dict.services.title, href: localePath(lang, "/services") },
            { label: parent.title, href: localePath(lang, `/services/${parent.slug}`) },
            { label: service.title },
          ],
        }}
        eyebrow={parent.title}
        title={service.title}
        subtitle={service.summary}
        actions={
          <DiscussLink lang={lang} dict={dict} subject={service.title} className="btn-primary">
            {dict.hero.ctaPrimary}
            <ArrowRightIcon aria-hidden className="h-4 w-4" />
          </DiscussLink>
        }
      />

      <article>
        {/* Same frame as the parent page: the list of sub-services first in
            source order (above the copy on phones), beside it on wide screens. */}
        <div className="container-h2 grid items-start gap-8 section lg:grid-cols-[1.6fr_1fr] lg:gap-x-10">
          <SubServiceNav
            lang={lang}
            parent={parent}
            items={siblings}
            heading={`${parent.title} — ${dict.services.subServices}`}
            currentSlug={service.slug}
            parentLabel={dict.services.parentLink}
            className="lg:sticky lg:top-24 lg:col-start-2 lg:row-start-1"
          />
          <div className="min-w-0 lg:col-start-1 lg:row-start-1">
            <ServiceBody
              service={service}
              lang={lang}
              dict={dict}
              modified={modifiedLabel ? { iso: modifiedAt, label: modifiedLabel } : null}
            />
            <ServiceContactCard lang={lang} dict={dict} subject={service.title} className="mt-8" />
          </div>
        </div>
      </article>

      <CtaBanner lang={lang} dict={dict} subject={service.title} className="reveal" />
      <JsonLd id="ld-service" data={structuredData} />
    </div>
  );
}
