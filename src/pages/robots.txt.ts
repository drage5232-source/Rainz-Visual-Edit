// robots.txt: everything public may be crawled; the editor and its API may not. Points to the sitemap
// on whatever domain the site is built for (SITE_URL), so it stays right after a domain move.
import type { APIRoute } from "astro";

export const GET: APIRoute = ({ site }) => {
  const sitemap = new URL("/sitemap.xml", site).href;
  const body = ["User-agent: *", "Allow: /", "Disallow: /admin", "Disallow: /editor-login", "Disallow: /api/", "", `Sitemap: ${sitemap}`, ""].join("\n");
  return new Response(body, { headers: { "Content-Type": "text/plain; charset=utf-8" } });
};
