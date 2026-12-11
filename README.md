# Raíz & Reach Marketing website

Astro site, English + Spanish, deployed on Vercel.

## Run it

```bash
npm install
npm run dev      # http://localhost:4321
npm run build    # static output in dist/
```

## URLs

| English     | Spanish        |
|-------------|----------------|
| `/`         | `/es`          |
| `/about`    | `/es/about`    |
| `/services` | `/es/services` |
| `/pricing`  | `/es/pricing`  |
| `/faqs`     | `/es/faqs`     |
| `/contact`  | `/es/contact`  |

Old addresses like `/about.html` and `/index.html` redirect to the clean ones (Vercel `cleanUrls`, see `vercel.json`); `/home` redirects to `/`.

## Where things live

- `src/content/pages/*.json` all page text, page photos (file, size, alt text) and SEO title and description, English and Spanish side by side, one file per page. Text is plain; `**bold**` is the only markup. Change wording here, not in the templates.
- `src/views/*.astro` one template per page, shared by both languages. `src/pages/*.astro` and `src/pages/es/*.astro` only pick the template and the language.
- `src/components/Text.astro` and `Img.astro` render one text or photo from the content file and mark it (`data-edit`, `data-edit-image`) for the site editor.
- `src/layouts/BaseLayout.astro` page shell: `<head>`, navbar, contact section, footer.
- `src/components/` navbar, language dropdown, contact form and section, footer, icon, decorative arc.
- `src/lib/site.ts` phone, email, social links, shared images (logos, icons, share image), page URLs, and the shared English/Spanish interface text (`STRINGS`). `src/lib/content.ts` reads the page content files.
- `src/lib/icons.ts` all SVG icons (`DUO` is the custom two-tone set).
- `src/styles/styles.css` all styles. `src/scripts/main.js` menu, dropdowns, FAQ accordion, scroll animations.
- `public/assets/img/` all images.

When adding a page, add its template in `src/views/`, its content file in `src/content/pages/` (and in `CONTENT` in `src/lib/content.ts`), the two small files in `src/pages/` and `src/pages/es/`, and register its slug in `PAGES` in `src/lib/site.ts`.

## Settings

`SITE_URL` (optional, in Vercel) sets the domain used for canonical and hreflang links. Default: `https://raizandreachmarketing.com`.
