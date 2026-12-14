// @ts-check
import { defineConfig } from "astro/config";
import { responsiveImages } from "./src/lib/responsive-images.mjs";

export default defineConfig({
  // Used for canonical and hreflang URLs, the sitemap and robots.txt: the live domain, without www,
  // as on the old WordPress site. SITE_URL in Vercel overrides it.
  site: process.env.SITE_URL || "https://raizandreachmarketing.com",
  // Same addresses as the old WordPress site, with the slash at the end: /about/, /es/about/.
  // Pages build to about/index.html, es/about/index.html, ...
  build: { format: "directory" },
  trailingSlash: "always",
  // Smaller WebP copies of the page photos for srcset (src/lib/responsive-images.mjs).
  integrations: [responsiveImages()],
});
