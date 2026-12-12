// The header and footer (src/content/layout.json, saved as the "layout" draft) are shown on every
// page, so the editor holds them together with the page being edited: their text and photos sit in
// the same content, under keys starting with "layout:". That way clicking a menu label or the
// footer logo works like any page text or photo, and one Save draft saves both files.
import type { PageContent, Patch } from "./model";
import { LAYOUT_PREFIX } from "../lib/layout-key";

export { LAYOUT_PREFIX };
export const LAYOUT = "layout";

/** The header and footer's content file: a page's, without SEO. */
export type LayoutContent = Omit<PageContent, "seo">;

const isLayout = (key: string) => key.startsWith(LAYOUT_PREFIX);
const prefixed = <T>(o: Record<string, T> = {}) => Object.fromEntries(Object.entries(o).map(([k, v]) => [LAYOUT_PREFIX + k, structuredClone(v)]));
const pick = <T>(o: Record<string, T> = {}, layout: boolean) =>
  Object.fromEntries(
    Object.entries(o)
      .filter(([k]) => isLayout(k) === layout)
      .map(([k, v]) => [layout ? k.slice(LAYOUT_PREFIX.length) : k, structuredClone(v)]),
  );

/** One content with the page's and the header and footer's text, photos and buttons. */
export function mergeLayout(page: PageContent, layout: LayoutContent): PageContent {
  return {
    ...structuredClone(page),
    text: { ...structuredClone(page.text), ...prefixed(layout.text) },
    images: { ...structuredClone(page.images), ...prefixed(layout.images) },
    buttons: { ...structuredClone(page.buttons ?? {}), ...prefixed(layout.buttons) },
  };
}

/** The two files again. */
export function splitContent(c: PageContent): { page: PageContent; layout: LayoutContent } {
  return {
    page: { ...structuredClone(c), text: pick(c.text, false), images: pick(c.images, false), buttons: pick(c.buttons, false) },
    layout: { text: pick(c.text, true), images: pick(c.images, true), buttons: pick(c.buttons, true) },
  };
}

/** Just the page's own content (for the structured data and SEO checks). */
export const pageOnly = (c: PageContent) => splitContent(c).page;

/** A change split into what goes to the page's file and what goes to the header and footer's. */
export function splitPatch(patch: Patch): { page: Patch; layout: Patch } {
  const page: Patch = {};
  const layout: Patch = {};
  if (patch.seo) page.seo = patch.seo;
  for (const part of ["text", "images", "buttons"] as const) {
    const own = pick(patch[part] as Record<string, never>, false);
    const shared = pick(patch[part] as Record<string, never>, true);
    if (Object.keys(own).length) page[part] = own;
    if (Object.keys(shared).length) layout[part] = shared;
  }
  return { page, layout };
}

export const isEmptyPatch = (p: Patch) => Object.keys(p).length === 0;
