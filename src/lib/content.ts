// Page content: text, images, buttons and SEO fields in English and Spanish, one JSON file per page in
// src/content/pages/. The site editor changes those files; pages read them through pageContent().
import about from "../content/pages/about.json";
import contact from "../content/pages/contact.json";
import faqs from "../content/pages/faqs.json";
import home from "../content/pages/home.json";
import layout from "../content/layout.json";
import pricing from "../content/pages/pricing.json";
import services from "../content/pages/services.json";
import type { Lang, PageKey } from "./site";
import { opensNewTab, resolveLink } from "./links";
import { brandHtml, textToHtml } from "./text";
import { tokenToSite } from "../../api/_lib/custom-schema.js";
import { LAYOUT_PREFIX } from "./layout-key";

export { brandHtml, textToHtml };

export type Localized = Record<Lang, string>;

export interface ContentImage {
  src: string;
  width: number;
  height: number;
  /** CSS object-position, for photos cropped by their frame. */
  position?: string;
  alt: Localized;
}

/** A button: its text, and where it goes (see src/lib/links.ts). */
export interface ContentButton {
  text: Localized;
  link: string;
}

/** A page's search and sharing settings. Empty share fields fall back to the title and description. */
export interface PageSeo {
  title: Localized;
  description: Localized;
  share_title: Localized;
  share_description: Localized;
  /** 1200 x 630 image for link previews, or "" for the site's default. */
  share_image: string;
  /** Optional phrase the page should rank for; only the editor's checks use it. */
  focus: Localized;
  /** Keep the page out of search results and the sitemap. */
  noindex: boolean;
  /** One extra JSON-LD block (checked by api/_lib/custom-schema.js), or "". */
  custom_schema?: string;
  /** The page's structured data edited by hand, per language, used instead of the generated
   *  one; "" = built automatically. The site's address is stored as {{site}}. */
  schema_override?: Localized;
}

export interface PageContentFile {
  seo: PageSeo;
  text: Record<string, Localized>;
  images: Record<string, ContentImage>;
  buttons: Record<string, ContentButton>;
}

const CONTENT: Record<PageKey, PageContentFile> = { home, about, services, pricing, faqs, contact };

/** The header and footer on every page (src/content/layout.json): text and logos, no SEO. */
export type LayoutContentFile = Omit<PageContentFile, "seo">;
const LAYOUT: LayoutContentFile = layout;

/** Text and photos of a content file in one language. Missing entries fail the build instead of rendering blank. */
function pieces(data: LayoutContentFile, name: string, lang: Lang, prefix: string) {
  const pick = (value: Localized | undefined, where: string) => {
    const s = value?.[lang];
    if (s === undefined) throw new Error(`Missing ${lang} content for ${name}: ${where}`);
    return s;
  };
  const text = (key: string) => pick(data.text[key], `text "${key}"`);
  return {
    lang,
    /** Put before a key in data-edit, so the editor knows which file it belongs to. */
    prefix,
    pick,
    text,
    html: (key: string) => textToHtml(text(key)),
    image(key: string) {
      const img = data.images[key];
      if (!img) throw new Error(`Missing image for ${name}: "${key}"`);
      return { ...img, alt: pick(img.alt, `image "${key}" alt`) };
    },
  };
}

/** A page's content in one language. */
export function pageContent(page: PageKey, lang: Lang) {
  const data = CONTENT[page];
  const p = pieces(data, page, lang, "");
  return {
    ...p,
    page,
    title: p.pick(data.seo.title, "seo.title"),
    description: p.pick(data.seo.description, "seo.description"),
    button(key: string) {
      const b = data.buttons[key];
      if (!b) throw new Error(`Missing button for ${page}: "${key}"`);
      return { text: p.pick(b.text, `button "${key}"`), href: resolveLink(b.link, lang, page), newTab: opensNewTab(b.link) };
    },
  };
}

export type Content = ReturnType<typeof pageContent>;

/** The header and footer's text and logos in one language. */
export const layoutContent = (lang: Lang) => pieces(LAYOUT, "the header and footer", lang, LAYOUT_PREFIX);

/** What Text.astro and Img.astro need: a page's content or the header and footer's. */
export type Pieces = ReturnType<typeof layoutContent>;

/** What link previews show for a page, and whether search engines may list it. */
export function pageSharing(page: PageKey, lang: Lang) {
  const { seo } = CONTENT[page];
  return {
    title: seo.share_title?.[lang] || seo.title[lang],
    description: seo.share_description?.[lang] || seo.description[lang],
    image: seo.share_image || null,
    noindex: seo.noindex === true,
  };
}

/** The page's custom structured data block, parsed, or null when there is none. */
export function customSchema(page: PageKey): unknown {
  const text = CONTENT[page].seo.custom_schema?.trim();
  return text ? JSON.parse(text) : null;
}

/** The page's hand-edited structured data for one language, parsed, or null when it's built automatically. */
export function schemaOverride(page: PageKey, lang: Lang, site: URL | string): unknown {
  const text = CONTENT[page].seo.schema_override?.[lang]?.trim();
  return text ? JSON.parse(tokenToSite(text, new URL(site).origin)) : null;
}

/** Every page's content (published version), for the structured data. */
export const allContent = (): Record<PageKey, PageContentFile> => CONTENT;

/** Pages search engines may list (not switched to "hide from Google"). */
export const indexablePages = (): PageKey[] => (Object.keys(CONTENT) as PageKey[]).filter((p) => CONTENT[p].seo.noindex !== true);
