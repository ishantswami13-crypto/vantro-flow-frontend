import type { Metadata } from "next";

// The public site's identity and the one helper every marketing page uses for
// its metadata, so titles, canonicals and social cards stay consistent.
// NEXT_PUBLIC_SITE_URL sets the canonical origin when a custom domain is live.

export const SITE_URL = (process.env.NEXT_PUBLIC_SITE_URL || "https://vantro-flow-frontend.vercel.app").replace(/\/+$/, "");

/** True in the public website build (scripts/build-site.mjs), which leaves the signed-in app and its links out. */
export const SITE_ONLY = process.env.NEXT_PUBLIC_SITE_ONLY === "1";

export const SITE = {
  name: "Halvor",
  /** Placeholder until the registered name is confirmed: the brand name only. */
  legalName: "Fortheon",
  tagline: "Model risk for NBFCs",
  description:
    "Halvor helps Non-Banking Financial Companies (NBFCs) manage model risk: one list of every model, a risk tier a person decides, a tracker for the RBI guidance of 3 December 2026, and a report for the Board.",
  twitter: "@ishantswami13",
  locale: "en_US",
};

// This site is Halvor's. Halvor is the first product of Fortheon, the company
// (like Claude and Anthropic); Fortheon gets its own site. Legal text, the
// copyright line and certification claims name the company.
export const PRODUCT = {
  name: "Halvor",
  byline: "Halvor by Fortheon",
};

// Legal identity used by /terms and /privacy. Edit these in one place.
// The registered name, address, governing law and courts are not confirmed yet,
// so they are null and the pages say so (or leave the line out) rather than
// state a guess. Set them here once the owner confirms them. dataLocation is left null so
// the privacy policy does not state a server region nobody has confirmed;
// set it (e.g. "the United States") once the hosting region is known.
export const LEGAL = {
  entityName: "Fortheon",
  address: null as string | null,
  governingLaw: null as string | null,
  venue: null as string | null,
  email: process.env.NEXT_PUBLIC_CONTACT_EMAIL || "ishantswami13@gmail.com",
  dataLocation: null as string | null,
  lastUpdated: "27 December 2026",
};

export function pageMetadata({ path, title, description, absoluteTitle }: {
  /** Route path, e.g. "/pricing". */
  path: string;
  /** Page title; the layout template appends " · Halvor". */
  title: string;
  description: string;
  /** Use the title as written, without the template (the homepage). */
  absoluteTitle?: boolean;
}): Metadata {
  const url = path === "/" ? SITE_URL : `${SITE_URL}${path}`;
  const social = absoluteTitle ? title : `${title} · ${SITE.name}`;
  return {
    title: absoluteTitle ? { absolute: title } : title,
    description,
    alternates: { canonical: url },
    // Images come from each route's opengraph-image file.
    openGraph: { type: "website", url, siteName: SITE.name, locale: SITE.locale, title: social, description },
    twitter: { card: "summary_large_image", title: social, description, creator: SITE.twitter, site: SITE.twitter },
  };
}

/** JSON-LD breadcrumb for an inner page. */
export function breadcrumb(path: string, name: string) {
  return {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: [
      { "@type": "ListItem", position: 1, name: SITE.name, item: SITE_URL },
      { "@type": "ListItem", position: 2, name, item: `${SITE_URL}${path}` },
    ],
  };
}
