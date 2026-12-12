// Every page's content and the Business settings, as they will be published: the saved draft (or the
// live version), with this page's unsaved edits on top. Used by the Structured data and SEO check panels.
import { api, type SiteSettings } from "./api";
import type { Editor } from "./editor";
import { pageOnly } from "./layout";
import { PAGE_NAMES, type PageContent } from "./model";
import type { PageKey } from "../lib/site";

export interface AllContent {
  pages: Record<PageKey, PageContent>;
  settings: SiteSettings;
}

export const PAGE_KEYS = Object.keys(PAGE_NAMES) as PageKey[];

export async function loadAll(ed: Editor): Promise<AllContent> {
  const [settings, ...pages] = await Promise.all([
    api.settings().then((r) => r.settings),
    ...PAGE_KEYS.map((p) => (p === ed.page ? Promise.resolve(null) : api.content(p).then((r) => r.content))),
  ]);
  const byKey = Object.fromEntries(PAGE_KEYS.map((p, i) => [p, p === ed.page ? pageOnly(ed.current) : pages[i]!])) as Record<PageKey, PageContent>;
  for (const c of Object.values(byKey)) c.buttons ??= {};
  return { pages: byKey, settings };
}
