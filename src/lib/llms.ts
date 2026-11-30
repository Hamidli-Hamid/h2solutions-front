import "server-only";

import { getDictionary, type Dictionary } from "@/lib/dictionaries";
import {
  fetchBlogPosts,
  fetchContent,
  fetchAllServices,
  fetchProjects,
  servicePath,
  type ApiBlogPost,
  type ApiContent,
  type ApiService,
} from "@/lib/api";
import type { PageKey } from "@/lib/content";
import { i18n, localeNames, type Locale } from "@/i18n-config";
import { localeUrl, resolveSite, siteConfig } from "@/lib/site-config";
import { contactNumbers, countryName, firstSentence } from "@/lib/format";
import { entityDefinition, splitProfiles } from "@/lib/jsonld";
import { amountOf, flagOf, formatAmount } from "@/lib/pricing";
import { absoluteLinks, descriptionMarkdown } from "@/lib/service-text";

/**
 * `/llms.txt` and `/llms-full.txt` — the site in plain text for the language
 * models behind AI answers (llmstxt.org, a convention, not a standard).
 *
 * Two files since F1-5: `/llms.txt` had grown to 57 000 characters, well past
 * what a reader takes in one fetch, and listed no Russian URL. It is now a short
 * index — every service with its summary in all three languages, the prices,
 * the cases, the newest posts — and `/llms-full.txt` carries the full service
 * descriptions (lists and tables kept as markdown) in az, ru and en.
 *
 * Everything here is also in the HTML, the structured data and the sitemap, at
 * the URLs the canonical tags name, and every line is generated from the same
 * API the pages render from, so it cannot drift out of date.
 */
export type LlmsVariant = "index" | "full";

const lang = i18n.defaultLocale;

/** Same bound as the sitemap: a hung API answers 503 instead of holding the request. */
const READ_TIMEOUT_MS = 10_000;

/** How many posts the index names; the full file names them all. */
const INDEX_POSTS = 12;

/** The sitemap's rule: a page switched to "no indexing" in the admin is not advertised. */
function indexable(content: ApiContent | null, page: PageKey): boolean {
  return content?.seo?.[page]?.robots?.index !== false;
}

/** `[` and `]` would end a link label early. */
function label(text: string): string {
  return text.replace(/[[\]]/g, (char) => `\\${char}`);
}

function oneLine(text: string | null | undefined): string {
  return (text ?? "").replace(/\s+/g, " ").trim();
}

/** One list item per record, with the text an editor actually wrote. */
function list(items: Array<{ title: string; url: string; summary?: string | null }>): string {
  return items
    .map(({ title, url, summary }) => {
      const note = oneLine(summary);
      return `- [${label(title)}](${url})${note ? `: ${note}` : ""}`;
    })
    .join("\n");
}

/**
 * One language's services: each top-level service under its own heading, then
 * its sub-services as a list. The index gives a parent its summary; the full
 * file its whole description as real markdown — lists stay lists and tables
 * stay tables (H-027). A row without a title in this language is skipped
 * rather than filled in from another language, and a service the admin keeps
 * out of the index is left out here too, as in the sitemap.
 */
function servicesSection(
  variant: LlmsVariant,
  heading: string,
  subHeading: (parent: string) => string,
  services: ApiService[],
  locale: Locale,
  content: ApiContent | null,
): string[] {
  if (!indexable(content, "service-detail")) return [];
  const shown = services.filter(
    (service) => service.title.trim() !== "" && service.seo?.robots?.index !== false,
  );
  const url = (service: ApiService) => localeUrl(locale, servicePath(service));
  const parents = shown.filter((service) => !service.parent);
  if (parents.length === 0) return [];

  const out = [``, `## ${heading}`];
  for (const parent of parents) {
    /* The description's links into the site are spelled out in full for a
       reader off the site. */
    const text =
      variant === "full" && parent.description
        ? descriptionMarkdown(absoluteLinks(parent.description, (path) => localeUrl(locale, path)), 4)
        : oneLine(parent.summary);
    const children = shown.filter((service) => service.parent?.slug === parent.slug);
    /* The index gives a sub-service its first sentence: whole summaries put
       the file over the 30 000-character budget (F1-5); the full file has them. */
    const items = list(
      children.map((child) => ({
        title: child.title,
        url: url(child),
        summary: variant === "full" ? child.summary : firstSentence(child.summary) || child.summary,
      })),
    );

    out.push(``, `### [${label(parent.title)}](${url(parent)})`);
    if (text) out.push(``, text);
    if (children.length === 0) continue;
    out.push(``, ...(variant === "full" ? [`${subHeading(parent.title)}:`, ``] : []), items);
  }
  return out;
}

/** One line per published price — «name — 600 AZN-dən / ayda» — packages first, as on /pricing. */
function pricesSection(dict: Dictionary, content: ApiContent | null): string[] {
  if (!indexable(content, "pricing")) return [];
  const t = dict.pricing;
  const format = t.priceFormat.includes("{price}") ? t.priceFormat : "{price} AZN";
  const rows = [...t.packages, ...t.services].flatMap((row) => {
    const price = amountOf(row.price);
    const name = oneLine(row.name);
    if (price === null || !name) return [];
    const monthly = "monthly" in row && flagOf(row.monthly);
    const amount = format.replace("{price}", formatAmount(price, lang));
    return [`- ${name} — ${amount}${monthly ? ` / ${t.perMonth}` : ""}`];
  });
  if (rows.length === 0) return [];
  return [``, `## ${t.label}`, ``, `${localeUrl(lang, "/pricing")}`, ``, ...rows];
}

/** Newest first; an undated post sorts last. */
function newest(posts: ApiBlogPost[]): ApiBlogPost[] {
  const time = (post: ApiBlogPost) => Date.parse(post.published_at ?? "") || 0;
  return [...posts].sort((a, b) => time(b) - time(a));
}

export async function llmsResponse(variant: LlmsVariant): Promise<Response> {
  let data;
  try {
    const options = { timeoutMs: READ_TIMEOUT_MS };
    data = await Promise.all([
      getDictionary(lang),
      getDictionary("en"),
      getDictionary("ru"),
      fetchContent(lang, options),
      fetchContent("en", options),
      fetchContent("ru", options),
      fetchAllServices(lang, options),
      fetchAllServices("en", options),
      fetchAllServices("ru", options),
      fetchProjects(lang, options),
      fetchBlogPosts(lang, options),
    ]);
  } catch (err) {
    console.error(`llms (${variant}): API read failed, answering 503:`, err);

    /* Never a 200 without the service lists: a reader would take the shorter
       file as the whole site. */
    return new Response("Temporarily unavailable.\n", {
      status: 503,
      headers: {
        "Content-Type": "text/plain; charset=utf-8",
        "Retry-After": "300",
        "Cache-Control": "no-store",
      },
    });
  }

  const [dict, en, ru, content, contentEn, contentRu, services, servicesEn, servicesRu, allProjects, allPosts] =
    data;
  const projects = indexable(content, "project-detail")
    ? allProjects.filter((project) => project.seo?.robots?.index !== false)
    : [];
  const indexablePosts = indexable(content, "blog-detail")
    ? allPosts.filter((post) => post.seo?.robots?.index !== false)
    : [];
  const posts = variant === "index" ? newest(indexablePosts).slice(0, INDEX_POSTS) : indexablePosts;
  const site = resolveSite(dict);
  const url = (path: string = "") => localeUrl(lang, path);

  const { company, personal } = splitProfiles(site.social);
  const country = countryName(site.addressCountry);
  const { phone } = contactNumbers(dict.contact);

  const facts = [
    `- Website: ${siteConfig.url}/`,
    `- Based in: ${[site.addressLocality, country].filter(Boolean).join(", ")}`,
    ...(site.founder
      ? [`- Founder: ${site.founder}${personal[0] ? ` (${personal[0]})` : ""}`]
      : []),
    ...(company.length > 0 ? [`- Profiles: ${company.join(" · ")}`] : []),
    `- Languages: ${i18n.locales
      .map((locale) => `[${localeNames[locale]}](${localeUrl(locale)})`)
      .join(" · ")}`,
  ];

  const sections = [
    `# ${dict.meta.siteName}`,
    ``,
    `> ${entityDefinition(en)}`,
    ``,
    entityDefinition(dict),
    ``,
    ...facts,
    ``,
    `## Səhifələr`,
    ``,
    list(
      [
        { page: "home" as const, title: dict.nav.home, url: url(), summary: dict.hero.subtitle },
        { page: "about" as const, title: dict.about.title, url: url("/about"), summary: dict.about.story },
        { page: "services" as const, title: dict.services.title, url: url("/services"), summary: dict.services.intro },
        { page: "pricing" as const, title: dict.pricing.title, url: url("/pricing"), summary: dict.pricing.metaDescription },
        /* A listing is named only once it lists something — the empty hubs are
           `noindex` and out of the sitemap for the same reason. */
        ...(allProjects.length > 0
          ? [{ page: "portfolio" as const, title: dict.portfolio.title, url: url("/portfolio"), summary: dict.portfolio.subtitle }]
          : []),
        ...(allPosts.length > 0
          ? [{ page: "blog" as const, title: dict.blog.title, url: url("/blog"), summary: dict.blog.subtitle }]
          : []),
        { page: "contact" as const, title: dict.contact.title, url: url("/contact"), summary: dict.contact.subtitle },
      ]
        .filter((item) => indexable(content, item.page))
        // Titles only in the index: the budget goes to the services.
        .map((item) => (variant === "full" ? item : { ...item, summary: null })),
    ),
  ];

  sections.push(
    ...servicesSection(
      variant,
      dict.services.title,
      (parent) => `${parent} — ${dict.services.subServices}`,
      services,
      lang,
      content,
    ),
    ...servicesSection(
      variant,
      ru.services.title,
      (parent) => `${parent} — ${ru.services.subServices}`,
      servicesRu,
      "ru",
      contentRu,
    ),
    ...servicesSection(
      variant,
      "Services (English)",
      (parent) => `${parent} — ${en.services.subServices}`,
      servicesEn,
      "en",
      contentEn,
    ),
  );

  if (variant === "index") sections.push(...pricesSection(dict, content));

  if (projects.length > 0) {
    sections.push(
      ``,
      `## ${dict.portfolio.title}`,
      ``,
      list(
        projects.map((project) => ({
          title: project.title,
          url: url(`/portfolio/${project.slug}`),
          summary: project.summary,
        })),
      ),
    );
  }

  if (posts.length > 0) {
    sections.push(
      ``,
      `## ${dict.blog.title}`,
      ``,
      list(
        posts.map((post) => ({
          title: post.title,
          url: url(`/blog/${post.slug}`),
          summary: variant === "full" ? post.excerpt : null,
        })),
      ),
    );
  }

  sections.push(
    ``,
    `## Contact`,
    ``,
    `- Email: ${dict.contact.email}`,
    // Left out entirely while the contact data still carries the placeholder.
    ...(phone ? [`- Phone: ${phone}`] : []),
    `- Full URL list: ${siteConfig.url}/sitemap.xml`,
    ...(variant === "index"
      ? [`- Full service descriptions (az, ru, en): ${siteConfig.url}/llms-full.txt`]
      : [`- Short index: ${siteConfig.url}/llms.txt`]),
    ``,
  );

  return new Response(sections.join("\n"), {
    headers: {
      "Content-Type": "text/plain; charset=utf-8",
      "Cache-Control": "public, max-age=0, s-maxage=300, stale-while-revalidate=86400",
    },
  });
}
