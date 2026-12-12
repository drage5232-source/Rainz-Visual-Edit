// sitemap.xml: every page in both languages (except hidden ones), each listing its English, Spanish and default versions
// (the same alternates as the hreflang links in the page head). Built for the SITE_URL domain.
import type { APIRoute } from "astro";
import { execFileSync } from "node:child_process";
import { indexablePages } from "../lib/content";
import { LANGS, url, type PageKey } from "../lib/site";

/** Date of the last commit that changed a page's content, or nothing when git history isn't available. */
function lastModified(page: PageKey): string | null {
  try {
    const out = execFileSync("git", ["log", "-1", "--format=%cs", "--", `src/content/pages/${page}.json`], { encoding: "utf8", stdio: ["ignore", "pipe", "ignore"] }).trim();
    return /^\d{4}-\d{2}-\d{2}$/.test(out) ? out : null;
  } catch {
    return null;
  }
}

const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

export const GET: APIRoute = ({ site }) => {
  const abs = (path: string) => esc(new URL(path, site).href);
  // Pages switched to "hide from Google" in the editor are left out.
  const entries = indexablePages().flatMap((page) => {
    const mod = lastModified(page);
    const alternates = [
      ...LANGS.map((l) => `    <xhtml:link rel="alternate" hreflang="${l}" href="${abs(url(l, page))}"/>`),
      `    <xhtml:link rel="alternate" hreflang="x-default" href="${abs(url("en", page))}"/>`,
    ].join("\n");
    return LANGS.map((lang) =>
      ["  <url>", `    <loc>${abs(url(lang, page))}</loc>`, ...(mod ? [`    <lastmod>${mod}</lastmod>`] : []), alternates, "  </url>"].join("\n"),
    );
  });
  const body = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">
${entries.join("\n")}
</urlset>
`;
  return new Response(body, { headers: { "Content-Type": "application/xml; charset=utf-8" } });
};
