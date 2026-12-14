// @ts-check
import { defineConfig } from "astro/config";
import { responsiveImages } from "./src/lib/responsive-images.mjs";

export default defineConfig({
  // Used for canonical and hreflang URLs. Set SITE_URL in Vercel if the site lives elsewhere.
  site: process.env.SITE_URL ?? "https://raiz-and-reach-marketing.vercel.app",
  // Same addresses as the old WordPress site, with the slash at the end: /about/, /es/about/.
  // Pages build to about/index.html, es/about/index.html, ...
  build: { format: "directory" },
  trailingSlash: "always",
  // Smaller WebP copies of the page photos for srcset (src/lib/responsive-images.mjs).
  integrations: [responsiveImages()],
});
