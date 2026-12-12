// @ts-check
import { defineConfig } from "astro/config";
import { responsiveImages } from "./src/lib/responsive-images.mjs";

export default defineConfig({
  // Used for canonical and hreflang URLs. Set SITE_URL in Vercel if the site lives elsewhere.
  site: process.env.SITE_URL ?? "https://raiz-and-reach-marketing.vercel.app",
  // Pages build to about.html, es/about.html, ...; Vercel's cleanUrls serves them as /about, /es/about.
  build: { format: "file" },
  trailingSlash: "never",
  // Smaller WebP copies of the page photos for srcset (src/lib/responsive-images.mjs).
  integrations: [responsiveImages()],
});
