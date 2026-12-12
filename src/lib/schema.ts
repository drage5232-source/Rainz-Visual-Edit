// Structured data (JSON-LD) for the built site, from the published content. The builder itself is in
// schema-core.ts, shared with the editor's Structured data panel.
import { allContent } from "./content";
import { buildPageSchema, type Node } from "./schema-core";
import { SETTINGS, type Lang, type PageKey } from "./site";

export { jsonLd } from "./schema-core";

export const pageSchema = (page: PageKey, lang: Lang, site: URL | string): Node =>
  buildPageSchema({ pages: allContent(), settings: SETTINGS }, page, lang, site);
