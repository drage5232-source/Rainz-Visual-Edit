// Smaller copies of the page photos, so phones don't download 1600px photos for a 400px space.
//
// At build time (astro.config.mjs) every photo in public/assets/img/photos and .../uploads that is
// wider than the smallest size gets WebP copies at the widths below that are narrower than it, plus
// one at its own width:   /assets/img/photos/x.jpg -> /assets/img/_w/photos/x-800.webp
// Img.astro lists the same copies in srcset, from the width in the content file; the original
// stays as src for anything that can't use them. Plain JavaScript: astro.config.mjs imports it too.

export const WIDTHS = [320, 480, 640, 800, 1200, 1600, 2400];
export const WEBP_QUALITY = 78;
/** Folders (under public/assets/img) whose photos get smaller copies. */
export const FOLDERS = ["photos", "uploads"];
const SOURCE = /^\/assets\/img\/((?:photos|uploads)\/[\w\-./]+)\.(jpe?g|png|webp)$/i;

/** The widths made for a photo this wide (always including its own width), or [] for none. */
export function widthsFor(width) {
  if (!Number.isInteger(width) || width <= WIDTHS[0]) return [];
  return [...WIDTHS.filter((w) => w < width), width];
}

/** Address of the copy of `src` at width `w`, or null when `src` isn't a photo that gets copies. */
export function variantPath(src, w) {
  const m = SOURCE.exec(src);
  if (!m || src.includes("..")) return null;
  return `/assets/img/_w/${m[1]}-${w}.webp`;
}

/** srcset for a photo, or undefined when it has no smaller copies. */
export function srcsetFor(src, width) {
  const widths = widthsFor(width);
  if (!widths.length || !variantPath(src, widths[0])) return undefined;
  return widths.map((w) => `${variantPath(src, w)} ${w}w`).join(", ");
}

/** Astro integration: write the copies into the built site (dist/) after the pages are built. */
export function responsiveImages() {
  return {
    name: "responsive-images",
    hooks: {
      "astro:build:done": async ({ dir, logger }) => {
        const { default: sharp } = await import("sharp");
        const fs = await import("node:fs/promises");
        const path = await import("node:path");
        const { fileURLToPath } = await import("node:url");
        const out = fileURLToPath(dir);
        let made = 0;
        let photos = 0;
        for (const folder of FOLDERS) {
          const root = path.join(out, "assets", "img", folder);
          const files = await fs.readdir(root, { recursive: true }).catch(() => []);
          for (const rel of files) {
            const src = `/assets/img/${folder}/${rel.split(path.sep).join("/")}`;
            if (!variantPath(src, 1)) continue;
            const file = path.join(root, rel);
            const { width } = await sharp(file).metadata();
            const widths = widthsFor(width ?? 0);
            if (!widths.length) continue;
            photos++;
            for (const w of widths) {
              const target = path.join(out, ...variantPath(src, w).split("/").filter(Boolean));
              await fs.mkdir(path.dirname(target), { recursive: true });
              await sharp(file).rotate().resize({ width: w, withoutEnlargement: true }).webp({ quality: WEBP_QUALITY }).toFile(target);
              made++;
            }
          }
        }
        logger.info(`${made} smaller WebP copies of ${photos} photos`);
      },
    },
  };
}
