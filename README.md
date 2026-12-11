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

- `src/pages/*.astro` English pages, `src/pages/es/*.astro` Spanish pages. Each page sets its title, description, and whether it shows the contact section and footer call-to-action.
- `src/layouts/BaseLayout.astro` page shell: `<head>`, navbar, contact section, footer.
- `src/components/` navbar, language dropdown, contact form and section, footer, icon, decorative arc.
- `src/lib/site.ts` phone, email, social links, image URLs, page URLs, and the shared English/Spanish interface text (`STRINGS`).
- `src/lib/icons.ts` all SVG icons (`DUO` is the custom two-tone set).
- `src/styles/styles.css` all styles. `src/scripts/main.js` menu, dropdowns, FAQ accordion, scroll animations.
- `public/assets/img/` local logos. Other photos are still loaded from the old WordPress site.

When adding a page, add it in both `src/pages/` and `src/pages/es/` and register its slug in `PAGES` in `src/lib/site.ts`.

## Settings

`SITE_URL` (optional, in Vercel) sets the domain used for canonical and hreflang links. Default: `https://raizandreachmarketing.com`.
