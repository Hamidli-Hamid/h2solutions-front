import { localePath, type Locale } from "@/i18n-config";

/**
 * Deployment-level constants. Everything an editor can change (brand name,
 * founder, social profiles) is served from the admin under `site` — read it
 * with `resolveSite(dict)` rather than these defaults, which only stand in
 * when the API has not answered.
 */
/**
 * Every canonical URL, hreflang annotation and sitemap `<loc>` is built from
 * this value, so a trailing slash in the environment would turn all of them
 * into `https://h2solutions.az//az` — a second, non-canonical URL for the same
 * page. Normalised once, here.
 */
const siteUrl = (process.env.NEXT_PUBLIC_SITE_URL ?? "https://h2solutions.az")
  .trim()
  .replace(/\/+$/, "");

export const siteConfig = {
  domain: "h2solutions.az",
  url: siteUrl,
  brand: "H2 Solutions",
  founder: "Hamid Hamidli",
  /* No code default: a handle is an identity claim, and one nobody verified
     tags every share card with an account that may belong to someone else.
     Emitted only when set in the admin. */
  twitterHandle: "",
  /* The share card — a static PNG rendered by `npm run icons`: the logo stacked (H2 over
     "solutions") inside the centre 630x630, which is all older WhatsApp versions show as
     the thumbnail; the generated text card left only cut-off words there. Used as the
     fallback whenever a page has no artwork of its own. A new design gets a new file
     name — WhatsApp and Facebook cache previews by image URL (h2-card.png was the
     pre-2026-10-21 logo; it now holds the same new card for links shared before).
     `src/app/opengraph-image.tsx` stays so links shared before still resolve. */
  shareImage: {
    og: "/og/h2-solutions-card.png",
    twitter: "/og/h2-solutions-card.png",
    width: 1200,
    height: 630,
    type: "image/png",
  },
  /* Structured-data values: read by the schema.org markup, not shown on a page. */
  addressLocality: "Baku",
  addressCountry: "AZ",
  /* Owner, 2026-12-05: «tesis ili 2016. unvan Əhməd Rəcəbli, Çinar Park Business Center». */
  streetAddress: "Əhməd Rəcəbli küçəsi, Çinar Park Business Center",
  foundingDate: "2016",
  /* Same rule: a price band is a claim about the business, so it exists only
     when the admin sets one. */
  priceRange: "",
  social: {
    linkedin: "https://www.linkedin.com/in/hamidhamidli/",
    github: "https://github.com/",
    twitter: "https://x.com/",
    facebook: "https://www.facebook.com/",
    instagram: "https://www.instagram.com/",
  },
};

/**
 * The absolute URL of a route in one language — the form canonical tags,
 * hreflang annotations, the sitemap and every piece of structured data use.
 * The default language carries no prefix; see `localePath`.
 */
export function localeUrl(lang: Locale, path: string = ""): string {
  // `siteConfig.url` never ends in a slash, and `localePath` always starts with one.
  return `${siteConfig.url}${localePath(lang, path)}`;
}

export type SiteProfile = typeof siteConfig;

type SiteOverrides = {
  site?: {
    brand?: string;
    founder?: string;
    domain?: string;
    twitterHandle?: string;
    addressLocality?: string;
    addressCountry?: string;
    priceRange?: string;
    social?: Partial<SiteProfile["social"]>;
  };
};

/** The admin-managed brand block, with the build-time constants as fallback. */
export function resolveSite(dict: SiteOverrides): SiteProfile {
  const site = dict.site ?? {};

  return {
    ...siteConfig,
    brand: site.brand || siteConfig.brand,
    founder: site.founder || siteConfig.founder,
    domain: site.domain || siteConfig.domain,
    twitterHandle: site.twitterHandle || siteConfig.twitterHandle,
    addressLocality: site.addressLocality || siteConfig.addressLocality,
    addressCountry: site.addressCountry || siteConfig.addressCountry,
    priceRange: site.priceRange || siteConfig.priceRange,
    social: { ...siteConfig.social, ...(site.social ?? {}) },
  };
}

export type NavKey = "home" | "about" | "services" | "pricing" | "portfolio" | "blog" | "contact";

export type NavItem = { key: string; label?: string; href: string; external?: boolean };

/** Fallback menu, used only when the admin menu is empty or unreachable. */
export const navItems: Array<{ key: NavKey; href: (lang: Locale) => string }> = [
  { key: "home", href: (lang) => localePath(lang) },
  { key: "about", href: (lang) => localePath(lang, "/about") },
  { key: "services", href: (lang) => localePath(lang, "/services") },
  { key: "pricing", href: (lang) => localePath(lang, "/pricing") },
  { key: "portfolio", href: (lang) => localePath(lang, "/portfolio") },
  { key: "blog", href: (lang) => localePath(lang, "/blog") },
  { key: "contact", href: (lang) => localePath(lang, "/contact") },
];

type MenuSource = {
  navigation?: Array<{ label?: string; href?: string; external?: boolean }>;
  nav?: Record<string, string>;
};

/**
 * The menu as managed in the admin, normalised into absolute paths for the
 * current language. Falls back to the built-in routes when no menu is stored.
 */
export function resolveNav(dict: MenuSource, lang: Locale): NavItem[] {
  const managed = (dict.navigation ?? []).filter((item) => item?.href && item?.label);

  if (managed.length === 0) {
    return navItems.map((item) => ({
      key: item.key,
      label: dict.nav?.[item.key],
      href: item.href(lang),
    }));
  }

  return managed.map((item) => {
    const href = item.href as string;
    const external = Boolean(item.external) || /^https?:\/\//.test(href);

    return {
      key: href,
      label: item.label,
      external,
      // Stored as a language-independent path: "/" is the homepage.
      href: external ? href : localePath(lang, href),
    };
  });
}

export type Branding = {
  /** Header/footer logo; null keeps the built-in H2 wordmark. */
  logo: string | null;
  /** Vector favicon, when one was uploaded. */
  svg: string | null;
  /** Generated favicon sizes keyed by pixel size, plus `ico`. */
  icons: Record<string, string>;
  themeColor: string;
  backgroundColor: string;
  appName: string;
  appShortName: string;
};

type BrandingSource = {
  branding?: {
    logo?: string | null;
    faviconSvg?: string | null;
    icons?: Record<string, string>;
    themeColor?: string;
    backgroundColor?: string;
    appName?: string;
    appShortName?: string;
  };
};

/**
 * Logo and favicon set as managed in the admin. Everything is optional: with
 * nothing uploaded the site keeps its built-in mark and wordmark.
 */
export function resolveBranding(dict: BrandingSource): Branding {
  const branding = dict.branding ?? {};

  return {
    logo: branding.logo || null,
    svg: branding.faviconSvg || null,
    icons: branding.icons ?? {},
    /* The light theme's page colour — what the site ships as. An admin who
       sets these explicitly overrides them; the dark theme is a visitor
       preference and is applied client-side, so it cannot be answered here. */
    themeColor: branding.themeColor || "#070c15",
    backgroundColor: branding.backgroundColor || "#f6f8fc",
    appName: branding.appName || siteConfig.brand,
    appShortName: branding.appShortName || siteConfig.brand,
  };
}
