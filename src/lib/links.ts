// Button links as stored in the content files, shared by the pages and the site editor:
//   "contact"               a page of this site (the Spanish page links to the Spanish version)
//   "services#website"      a section of a page
//   "https://…", "mailto:…", "tel:…"   anywhere else (opens in a new tab, except mailto/tel)
import { PAGES, url, type Lang, type PageKey } from "./site";

const EXTERNAL = /^(https?:\/\/|mailto:|tel:)/i;
const INTERNAL = /^([a-z]+)(?:#([a-z0-9-]+))?$/;

export const isExternal = (link: string) => EXTERNAL.test(link);
export const opensNewTab = (link: string) => /^https?:\/\//i.test(link);

/** A link the site accepts (the server checks the same rules in api/_lib/content.js). */
export function isValidLink(link: string): boolean {
  if (siteTarget(link)) return true;
  if (/^mailto:[^\s@<>"]+@[^\s@<>"]+$/i.test(link) || /^tel:\+?[0-9 ().-]{3,30}$/i.test(link)) return true;
  try {
    const url = new URL(link);
    return (url.protocol === "https:" || url.protocol === "http:") && url.hostname.includes(".") && !/[\s<>"]/.test(link);
  } catch {
    return false;
  }
}

/** The page and section of a site link, or null for a web address (or a link that isn't valid). */
export function siteTarget(link: string): { page: PageKey; anchor: string } | null {
  const m = INTERNAL.exec(link);
  return m && m[1] in PAGES ? { page: m[1] as PageKey, anchor: m[2] ?? "" } : null;
}

/** The href for a link on `page` in `lang`. A section of the same page is just "#section". */
export function resolveLink(link: string, lang: Lang, page: string): string {
  if (isExternal(link)) return link;
  const target = siteTarget(link);
  if (!target) throw new Error(`Invalid button link "${link}"`);
  if (target.page === page && target.anchor) return `#${target.anchor}`;
  return url(lang, target.page, target.anchor);
}
