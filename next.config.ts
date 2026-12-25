import type { NextConfig } from "next";

import { i18n } from "./src/i18n-config";

/**
 * The one hostname every canonical URL, hreflang annotation and sitemap entry
 * names. `www.` resolves and serves the whole site as well, which makes every
 * page reachable under two hostnames — a duplicate site as far as Google is
 * concerned, and twice the crawling for the same content.
 */
const canonicalOrigin = (() => {
  try {
    return new URL(process.env.NEXT_PUBLIC_SITE_URL ?? "https://h2solutions.az");
  } catch {
    return new URL("https://h2solutions.az");
  }
})();

/**
 * A moved URL answers 301 (owner rule for every project, 2026-12-22), not the
 * 308 that `permanent: true` means in Next.
 */
const moved = { statusCode: 301 } as const;

/**
 * Fold `www` into the apex, permanently.
 *
 * This belongs in the config rather than in `src/proxy.ts`: Next re-normalises
 * a `Location` set from middleware against the incoming request, which stamps
 * the origin's internal port onto it — behind the cPanel proxy Googlebot would
 * have been handed `https://h2solutions.az:3000/`. A config redirect is emitted
 * verbatim.
 *
 * Left out entirely when the site is served from localhost or a port, so a
 * development server never redirects itself into production.
 */
function canonicalHostRedirects() {
  const { host, hostname, origin } = canonicalOrigin;
  if (host !== hostname || hostname === "localhost" || hostname.startsWith("www.")) {
    return [];
  }

  return [
    {
      source: "/:path*",
      has: [{ type: "host" as const, value: `www.${hostname}` }],
      destination: `${origin}/:path*`,
      ...moved,
    },
  ];
}

/**
 * `/az/...` → `/...`, permanently.
 *
 * Azerbaijani is the default language and is served from the bare path, so the
 * prefixed form is a second URL for every az page. It was the only form the
 * site ever published, which is what Google has indexed — the redirect is what
 * moves that history onto the new URLs, and it stays for good.
 *
 * Here rather than in `src/proxy.ts` for the same reason as the www rule: a
 * middleware `Location` is re-normalised against the incoming request, which
 * behind the cPanel proxy would hand Googlebot `https://h2solutions.az:3000/`.
 */
function defaultLocaleRedirects() {
  const { defaultLocale } = i18n;

  return [
    { source: `/${defaultLocale}`, destination: "/", ...moved },
    { source: `/${defaultLocale}/:path*`, destination: "/:path*", ...moved },
  ];
}

/**
 * German, Kazakh and Uzbek were dropped on 2026-12-08 (owner: az, en and ru are
 * enough). Their URLs were indexed and some were linked, so each moves
 * permanently to the closest language still served: German to English, Kazakh
 * and Uzbek to Russian. Kept for good, like the `/az` rule.
 */
function retiredLocaleRedirects() {
  const moves = { de: "en", kk: "ru", uz: "ru" } as const;

  return Object.entries(moves).flatMap(([from, to]) => [
    { source: `/${from}`, destination: `/${to}`, ...moved },
    { source: `/${from}/:path*`, destination: `/${to}/:path*`, ...moved },
  ]);
}

/**
 * Services that became sub-services (2026-12-08) keep their old top-level URL
 * as a permanent redirect. `/services/geo-ai-seo` matters most: every client
 * site's llms.txt credits it (H-026). The `[slug]` route would redirect a
 * nested service on its own too; this answers before any render, and also
 * while the service is still unpublished.
 */
function movedServiceRedirects() {
  const moves = { "geo-ai-seo": "seo-optimization/geo-ai-seo" } as const;
  /* A language the nested page is not written in yet goes to the parent,
     which is (F1-2: `/en/services/seo-optimization/geo-ai-seo` is a 404 —
     sub-services exist in az and ru only). Delete the `en` entry the day the
     GEO sub-service is published in English in the admin. */
  const notYetIn: Partial<Record<(typeof i18n.locales)[number], Record<string, string>>> = {
    en: { "geo-ai-seo": "seo-optimization" },
  };

  return Object.entries(moves).flatMap(([from, to]) =>
    i18n.locales.map((locale) => {
      const prefix = locale === i18n.defaultLocale ? "" : `/${locale}`;
      return {
        source: `${prefix}/services/${from}`,
        destination: `${prefix}/services/${notYetIn[locale]?.[from] ?? to}`,
        ...moved,
      };
    }),
  );
}

/**
 * Pages the owner closed. /pricing closed 2026-12-05 (owner: «qiymetler sehifesin bagla. reqiblerin coxunda
 * qiymet yazilmayib»): its indexed and linked URLs move permanently to the contact page in the same language.
 */
function closedPageRedirects() {
  const moves = { "/pricing": "/contact" } as const;

  return Object.entries(moves).flatMap(([from, to]) =>
    i18n.locales.map((locale) => {
      const prefix = locale === i18n.defaultLocale ? "" : `/${locale}`;
      return { source: `${prefix}${from}`, destination: `${prefix}${to}`, ...moved };
    }),
  );
}

const nextConfig: NextConfig = {
  async redirects() {
    return [
      ...defaultLocaleRedirects(),
      ...retiredLocaleRedirects(),
      ...movedServiceRedirects(),
      ...closedPageRedirects(),
      ...canonicalHostRedirects(),
    ];
  },
  reactStrictMode: true,
  poweredByHeader: false,
  experimental: {
    // The root layout sits under `[lang]`, so a 404 for an unmatched URL has no
    // layout to render into — app/global-not-found.tsx supplies the document.
    globalNotFound: true,
    // `experimental.viewTransition` was removed in Next 16.3: the App Router
    // now runs route changes inside the View Transitions API by default, so
    // the `<ViewTransition>` boundary in the `[lang]` layout keeps working
    // without a flag.
  },
  images: {
    formats: ["image/avif", "image/webp"],
    // Next 16 blocks optimizing images that resolve to a private IP. In dev the
    // Laravel API is on localhost, so allow it there only — never in production.
    dangerouslyAllowLocalIP: process.env.NODE_ENV !== "production",
    remotePatterns: [
      {
        protocol: "https",
        hostname: "h2solutions.az",
      },
      {
        protocol: "https",
        hostname: "api.h2solutions.az",
      },
      // Uploads are served from the admin host (the backend's APP_URL), which
      // is where every `cover_image`/`gallery` URL in the API points.
      {
        protocol: "https",
        hostname: "admin.h2solutions.az",
      },
      // Production serves the backend's public disk from its own origin.
      {
        protocol: "https",
        hostname: "storage.h2solutions.az",
      },
      // Plain-http local backends are for development only (SEC-0105): a
      // production optimizer must never be pointed at a loopback or
      // container-network origin.
      ...(process.env.NODE_ENV !== "production"
        ? [
            { protocol: "http" as const, hostname: "localhost", port: "8888" },
            { protocol: "http" as const, hostname: "127.0.0.1", port: "8888" },
            { protocol: "http" as const, hostname: "nginx" },
          ]
        : []),
    ],
  },
  async headers() {
    return [
      {
        source: "/(.*)",
        headers: [
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "X-Frame-Options", value: "SAMEORIGIN" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
          /* The site answers on http:// as well as https://, which is a second
             crawlable copy of every page. Browsers that have seen this header
             once stop issuing the http request at all; the redirect itself has
             to be configured at the edge (Cloudflare → SSL/TLS → Edge
             Certificates → Always Use HTTPS), since an origin behind a TLS
             terminator cannot tell the two apart reliably enough to redirect
             without risking a loop. `includeSubDomains` is left off: it would
             also bind every current and future subdomain. */
          {
            key: "Strict-Transport-Security",
            value: "max-age=31536000",
          },
          {
            key: "Permissions-Policy",
            value: "camera=(), microphone=(), geolocation=()",
          },
        ],
      },
    ];
  },
};

export default nextConfig;
