// Structured data (JSON-LD) for a page: one @graph whose nodes point at each other by @id.
// Built from the same content the page shows (every page's content plus Business settings), so the
// schema never describes anything that isn't on the page. The build uses it through schema.ts; the
// editor's Structured data panel runs the same code on the draft, so it shows what will be published.
//
// Shared nodes keep the same @id in both languages (the business, Erika, the website); each page adds its
// own page node, breadcrumbs, and what the page is about (services, plans, questions).
import type { PageContentFile } from "./content";
import { IMG, SERVICE_MENU, STRINGS, url, type Lang, type PageKey, type SiteSettings } from "./site";

export type Node = Record<string, unknown>;

/** Everything the schema is built from: every page's content and the Business settings. */
export interface SchemaSource {
  pages: Record<PageKey, PageContentFile>;
  settings: SiteSettings;
}

const LANGUAGES = ["en", "es"];
/** Phone as schema.org likes it: +1-920-784-5709 for a 10-digit US number, otherwise as typed. */
const telephone = (phone: string) => {
  const digits = phone.replace(/[^0-9]/g, "");
  return phone.trim().startsWith("+") ? phone.trim() : digits.length === 10 ? `+1-${digits.slice(0, 3)}-${digits.slice(3, 6)}-${digits.slice(6)}` : phone.trim();
};

/** Page type in schema.org terms. */
const PAGE_TYPE: Record<PageKey, string> = {
  home: "WebPage",
  about: "AboutPage",
  services: "WebPage",
  pricing: "WebPage",
  faqs: "FAQPage",
  contact: "ContactPage",
};

/** The page's main photo, when it has one (otherwise the share image is used). */
const MAIN_IMAGE: Partial<Record<PageKey, string>> = {
  home: "hero.photo_1",
  about: "hero.portrait",
  services: "hero.banner",
  contact: "consult.photo",
};

/** Page text to plain text: drops the **bold** markers. */
const plain = (s: string) => s.replace(/\*\*(.+?)\*\*/g, "$1").replace(/\s+/g, " ").trim();
/** "**Who it's for:** Solo operators..." -> "Solo operators..." */
const afterLabel = (s: string) => plain(s.replace(/^\*\*[^*]+\*\*\s*/, ""));

/** One page's content in one language, the way the schema reads it. Missing entries throw. */
function reader(src: SchemaSource, page: PageKey, lang: Lang) {
  const data = src.pages[page];
  const pick = (value: Partial<Record<Lang, string>> | undefined, where: string) => {
    const s = value?.[lang];
    if (s === undefined) throw new Error(`Missing ${lang} content for ${page}: ${where}`);
    return s;
  };
  return {
    title: pick(data.seo.title, "seo.title"),
    description: pick(data.seo.description, "seo.description"),
    text: (key: string) => pick(data.text[key], `text "${key}"`),
    image(key: string) {
      const img = data.images[key];
      if (!img) throw new Error(`Missing image for ${page}: "${key}"`);
      return { ...img, alt: pick(img.alt, `image "${key}" alt`) };
    },
  };
}

export function buildPageSchema(src: SchemaSource, page: PageKey, lang: Lang, site: URL | string): Node {
  // Business details come from Business settings (src/content/site.json).
  const SETTINGS = src.settings;
  const NAME = SETTINGS.name;
  const ALT_NAMES = SETTINGS.alternate_names;
  const SAME_AS = Object.values(SETTINGS.social).filter(Boolean);
  const pageContent = (p: PageKey, l: Lang) => reader(src, p, l);
  const base = new URL(site);
  const abs = (path: string) => new URL(path, base).href;
  const root = abs("/");
  const ids = {
    org: `${root}#organization`,
    erika: `${root}#erika`,
    website: `${root}#website`,
    logo: `${root}#logo`,
  };
  const c = pageContent(page, lang);
  const pageUrl = abs(url(lang, page));
  const pageId = `${pageUrl}#webpage`;
  const t = STRINGS[lang];

  const organization: Node = {
    "@type": "Organization",
    "@id": ids.org,
    name: NAME,
    alternateName: ALT_NAMES,
    url: root,
    logo: { "@type": "ImageObject", "@id": ids.logo, url: abs(IMG.logoSquare), contentUrl: abs(IMG.logoSquare), width: 512, height: 512, caption: NAME },
    image: { "@id": ids.logo },
    description: SETTINGS.description[lang],
    email: SETTINGS.email,
    telephone: telephone(SETTINGS.phone),
    contactPoint: {
      "@type": "ContactPoint",
      contactType: "customer service",
      telephone: telephone(SETTINGS.phone),
      email: SETTINGS.email,
      availableLanguage: ["English", "Spanish"],
    },
    areaServed: SETTINGS.area_served.map((name) => ({ "@type": "Place", name })),
    knowsLanguage: LANGUAGES,
    founder: { "@id": ids.erika },
    sameAs: SAME_AS,
  };

  const about = pageContent("about", lang);
  const portrait = about.image("hero.portrait");
  const erika: Node = {
    "@type": "Person",
    "@id": ids.erika,
    name: SETTINGS.founder.name,
    jobTitle: SETTINGS.founder.title[lang],
    image: abs(portrait.src),
    url: abs(url(lang, "about")),
    worksFor: { "@id": ids.org },
    knowsLanguage: LANGUAGES,
    ...(SETTINGS.founder.linkedin ? { sameAs: [SETTINGS.founder.linkedin] } : {}),
  };

  const website: Node = {
    "@type": "WebSite",
    "@id": ids.website,
    name: NAME,
    alternateName: ALT_NAMES,
    url: root,
    inLanguage: LANGUAGES,
    publisher: { "@id": ids.org },
  };

  const imageKey = MAIN_IMAGE[page];
  const img = imageKey ? c.image(imageKey) : null;
  const webpage: Node = {
    "@type": PAGE_TYPE[page],
    "@id": pageId,
    url: pageUrl,
    name: c.title,
    description: c.description,
    inLanguage: lang,
    isPartOf: { "@id": ids.website },
    about: { "@id": ids.org },
    publisher: { "@id": ids.org },
    primaryImageOfPage: img
      ? { "@type": "ImageObject", url: abs(img.src), width: img.width, height: img.height, caption: img.alt }
      : { "@type": "ImageObject", url: abs(IMG.ogCard), width: 1200, height: 630 },
  };

  const graph: Node[] = [organization, erika, website, webpage];

  // Breadcrumbs: Home > this page (none on the home page itself).
  if (page !== "home") {
    const crumbs: Node = {
      "@type": "BreadcrumbList",
      "@id": `${pageUrl}#breadcrumb`,
      itemListElement: [
        { "@type": "ListItem", position: 1, name: t.nav.home, item: abs(url(lang, "home")) },
        { "@type": "ListItem", position: 2, name: t.nav[page] },
      ],
    };
    webpage.breadcrumb = { "@id": crumbs["@id"] };
    graph.push(crumbs);
  }

  const services = pageContent("services", lang);
  const serviceNodes = SERVICE_MENU.map((s, i) => {
    const n = i + 1;
    return {
      "@type": "Service",
      "@id": `${abs(url("en", "services"))}#${s.anchor}`,
      name: plain(services.text(`service${n}.title`)),
      description: plain(services.text(`service${n}.text`)),
      audience: { "@type": "Audience", audienceType: afterLabel(services.text(`service${n}.who`)) },
      url: abs(url(lang, "services", s.anchor)),
      provider: { "@id": ids.org },
      areaServed: organization.areaServed,
    } as Node;
  });

  if (page === "home") {
    // The six service cards, as the business's catalog of services.
    const cards = [1, 2, 3, 4, 5, 6].map((n) => {
      let name = c.text(`card${n}.title`);
      try { name += ` ${c.text(`card${n}.title_accent`)}`; } catch { /* one-part title */ }
      return { "@type": "Offer", itemOffered: { "@type": "Service", name: plain(name), description: plain(c.text(`card${n}.text`)), provider: { "@id": ids.org } } };
    });
    organization.hasOfferCatalog = {
      "@type": "OfferCatalog",
      name: `${plain(c.text("services.title"))} ${plain(c.text("services.title_accent"))}`,
      itemListElement: cards,
    };
    webpage.mainEntity = { "@id": ids.org };
  }

  if (page === "about") {
    webpage.mainEntity = { "@id": ids.erika };
    erika.description = plain(c.text("hero.text"));
  }

  if (page === "services") {
    graph.push(...serviceNodes);
    webpage.mainEntity = serviceNodes.map((s) => ({ "@id": s["@id"] }));
  }

  if (page === "pricing") {
    const offers = [1, 2, 3].flatMap((n) => {
      const price = Number(c.text(`plan${n}.price`).replace(/[^0-9.]/g, ""));
      if (!Number.isFinite(price) || price <= 0) return [];
      return [{
        "@type": "Offer",
        name: plain(c.text(`plan${n}.name`)),
        description: plain(c.text(`plan${n}.text`)),
        url: pageUrl,
        priceCurrency: "USD",
        priceSpecification: { "@type": "PriceSpecification", minPrice: price, priceCurrency: "USD" },
        offeredBy: { "@id": ids.org },
      }];
    });
    webpage.mainEntity = { "@type": "OfferCatalog", name: plain(c.text("hero.eyebrow")), itemListElement: offers };
  }

  if (page === "faqs") {
    // FAQ 3's answer is three paragraphs (one per tier); the rest are one.
    webpage.mainEntity = [1, 2, 3, 4, 5, 6, 7].map((n) => {
      const answer = n === 3 ? [1, 2, 3].map((i) => plain(c.text(`faq3.answer_${i}`))).join(" ") : plain(c.text(`faq${n}.answer`));
      return { "@type": "Question", name: plain(c.text(`faq${n}.question`)), acceptedAnswer: { "@type": "Answer", text: answer } };
    });
  }

  if (page === "contact") {
    webpage.mainEntity = { "@id": ids.org };
  }

  return { "@context": "https://schema.org", "@graph": graph };
}

/**
 * JSON for a <script type="application/ld+json"> tag. Escapes <, >, & and the two JavaScript line
 * separators, so no text typed in the editor (such as "</script>") can end the tag early.
 */
export function jsonLd(data: unknown): string {
  const escapes: Record<string, string> = { "<": "\\u003c", ">": "\\u003e", "&": "\\u0026", "\u2028": "\\u2028", "\u2029": "\\u2029" };
  return JSON.stringify(data).replace(/[<>&\u2028\u2029]/g, (ch) => escapes[ch]);
}
