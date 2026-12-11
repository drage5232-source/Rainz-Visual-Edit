// Page content: text, images and SEO fields in English and Spanish, one JSON file per page in
// src/content/pages/. The site editor changes those files; pages read them through pageContent().
import about from "../content/pages/about.json";
import contact from "../content/pages/contact.json";
import faqs from "../content/pages/faqs.json";
import home from "../content/pages/home.json";
import pricing from "../content/pages/pricing.json";
import services from "../content/pages/services.json";
import type { Lang, PageKey } from "./site";

export type Localized = Record<Lang, string>;

export interface ContentImage {
  src: string;
  width: number;
  height: number;
  /** CSS object-position, for photos cropped by their frame. */
  position?: string;
  alt: Localized;
}

export interface PageContentFile {
  seo: { title: Localized; description: Localized };
  text: Record<string, Localized>;
  images: Record<string, ContentImage>;
}

const CONTENT: Record<PageKey, PageContentFile> = { home, about, services, pricing, faqs, contact };

const escapeHtml = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

/** Plain text to HTML. The only markup is **bold**, used for lead-in labels such as "Who it's for:". */
export function textToHtml(text: string): string {
  return escapeHtml(text).replace(/\*\*(.+?)\*\*/g, "<strong>$1</strong>");
}

/** A page's content in one language. Missing entries fail the build instead of rendering blank. */
export function pageContent(page: PageKey, lang: Lang) {
  const data = CONTENT[page];
  const pick = (value: Localized | undefined, where: string) => {
    const s = value?.[lang];
    if (s === undefined) throw new Error(`Missing ${lang} content for ${page}: ${where}`);
    return s;
  };
  const text = (key: string) => pick(data.text[key], `text "${key}"`);
  return {
    page,
    lang,
    title: pick(data.seo.title, "seo.title"),
    description: pick(data.seo.description, "seo.description"),
    text,
    html: (key: string) => textToHtml(text(key)),
    image(key: string) {
      const img = data.images[key];
      if (!img) throw new Error(`Missing image for ${page}: "${key}"`);
      return { ...img, alt: pick(img.alt, `image "${key}" alt`) };
    },
  };
}

export type Content = ReturnType<typeof pageContent>;
