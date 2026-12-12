// Page content as the editor holds it, and the difference between two versions (what to save).
import { textToHtml } from "../lib/text";
import type { ContentButton, ContentImage, Localized, PageContentFile } from "../lib/content";
import type { Lang } from "../lib/site";

export type { ContentButton, ContentImage, Localized, Lang };
export type PageContent = PageContentFile;

export const LANG_NAMES: Record<Lang, string> = { en: "English", es: "Español" };
export const PAGE_NAMES: Record<string, string> = {
  home: "Home", about: "About", services: "Services", pricing: "Pricing", faqs: "FAQs", contact: "Contact",
};
/** Names of what a draft can change: the pages, Business settings ("site"), and the header and footer ("layout"). */
export const DRAFT_NAMES: Record<string, string> = { ...PAGE_NAMES, site: "Business settings", layout: "Header & footer" };

export { textToHtml };

export const clone = <T>(v: T): T => structuredClone(v);

export interface ImageChange {
  src?: string;
  width?: number;
  height?: number;
  position?: string | null;
  alt?: Partial<Localized>;
}

/** The page's SEO fields that are text in both languages. */
export const SEO_TEXT_FIELDS = ["title", "description", "share_title", "share_description", "focus"] as const;
export type SeoTextField = (typeof SEO_TEXT_FIELDS)[number];

export interface Patch {
  seo?: Partial<Record<SeoTextField, Partial<Localized>>> & { share_image?: string; noindex?: boolean; custom_schema?: string; schema_override?: Partial<Localized> };
  text?: Record<string, Partial<Localized>>;
  images?: Record<string, ImageChange>;
  buttons?: Record<string, { text?: Partial<Localized>; link?: string }>;
}

const LANGS: Lang[] = ["en", "es"];

function localizedDiff(a: Localized, b: Localized): Partial<Localized> | null {
  const out: Partial<Localized> = {};
  for (const l of LANGS) if (a[l] !== b[l]) out[l] = b[l];
  return Object.keys(out).length ? out : null;
}

/** What changed from `saved` to `current`, and how many separate edits that is. */
export function diff(saved: PageContent, current: PageContent): { patch: Patch; count: number } {
  const patch: Patch = {};
  let count = 0;
  for (const field of SEO_TEXT_FIELDS) {
    const d = localizedDiff(saved.seo[field], current.seo[field]);
    if (d) {
      (patch.seo ??= {})[field] = d;
      count += Object.keys(d).length;
    }
  }
  if (saved.seo.share_image !== current.seo.share_image) {
    (patch.seo ??= {}).share_image = current.seo.share_image;
    count++;
  }
  if ((saved.seo.custom_schema ?? "") !== (current.seo.custom_schema ?? "")) {
    (patch.seo ??= {}).custom_schema = current.seo.custom_schema ?? "";
    count++;
  }
  const override = localizedDiff(saved.seo.schema_override ?? { en: "", es: "" }, current.seo.schema_override ?? { en: "", es: "" });
  if (override) {
    (patch.seo ??= {}).schema_override = override;
    count += Object.keys(override).length;
  }
  if (saved.seo.noindex !== current.seo.noindex) {
    (patch.seo ??= {}).noindex = current.seo.noindex;
    count++;
  }
  for (const key of Object.keys(current.text)) {
    const d = localizedDiff(saved.text[key], current.text[key]);
    if (d) {
      (patch.text ??= {})[key] = d;
      count += Object.keys(d).length;
    }
  }
  for (const key of Object.keys(current.images)) {
    const a = saved.images[key];
    const b = current.images[key];
    const change: ImageChange = {};
    if (a.src !== b.src || a.width !== b.width || a.height !== b.height) {
      Object.assign(change, { src: b.src, width: b.width, height: b.height, position: b.position ?? null });
      count++;
    } else if ((a.position ?? null) !== (b.position ?? null)) {
      change.position = b.position ?? null;
      count++;
    }
    const alt = localizedDiff(a.alt, b.alt);
    if (alt) {
      change.alt = alt;
      count += Object.keys(alt).length;
    }
    if (Object.keys(change).length) (patch.images ??= {})[key] = change;
  }
  for (const key of Object.keys(current.buttons ?? {})) {
    const a = saved.buttons?.[key];
    const b = current.buttons[key];
    if (!a) continue;
    const change: { text?: Partial<Localized>; link?: string } = {};
    const text = localizedDiff(a.text, b.text);
    if (text) {
      change.text = text;
      count += Object.keys(text).length;
    }
    if (a.link !== b.link) {
      change.link = b.link;
      count++;
    }
    if (Object.keys(change).length) (patch.buttons ??= {})[key] = change;
  }
  return { patch, count };
}

/** Read edited text back from the page: plain text, with **bold** for bold parts. */
export function domToText(el: Node): string {
  let out = "";
  for (const node of el.childNodes) {
    if (node.nodeType === Node.TEXT_NODE) out += node.textContent ?? "";
    else if (node instanceof HTMLBRElement) out += " ";
    else if (node instanceof HTMLElement && (node.tagName === "STRONG" || node.tagName === "B")) {
      const inner = domToText(node);
      out += inner.trim() ? `**${inner}**` : inner;
    } else out += domToText(node);
  }
  return out.replace(/ /g, " ");
}

/** Tidy text the way the server stores it: one paragraph, single spaces, no empty bold markers. */
export function tidy(text: string): string {
  return text.replace(/\*\*\s*\*\*/g, "").replace(/\s+/g, " ").trim();
}
