# Raíz & Reach Marketing website

Astro site, English + Spanish, deployed on Vercel.

## Run it

```bash
npm install
npm run dev      # http://localhost:4321
npm run build    # static output in dist/
```

## URLs

| English      | Spanish         |
|--------------|-----------------|
| `/`          | `/es/`          |
| `/about/`    | `/es/about/`    |
| `/services/` | `/es/services/` |
| `/pricing/`  | `/es/pricing/`  |
| `/faqs/`     | `/es/faqs/`     |
| `/contact/`  | `/es/contact/`  |

These are exactly the old WordPress site's addresses, slash at the end included, so search results and links keep working after the switch (`trailingSlash: "always"` in `astro.config.mjs`, `trailingSlash: true` in `vercel.json`). Addresses without the slash redirect to them, as on the old site. Other old addresses (`/consulting/`, `/feed/`, `/home/`, the WordPress sitemaps...) redirect too: the full list is `scripts/old-urls.json`, checked by the tests and, against a live site, by `node scripts/check-redirects.mjs <address>`. Redirect sources in `vercel.json` end with `/`, because Vercel adds the slash before it looks at the redirects.

## Where things live

- `src/content/pages/*.json` all page text, page photos (file, size, alt text), page buttons (text and link) and SEO title and description, English and Spanish side by side, one file per page. Text is plain; `**bold**` is the only markup. Change wording here, not in the templates.
- `src/content/layout.json` the header and footer on every page, in the same format without SEO: logos (header, footer, HoneyBook), the business name beside the header logo, menu and Services dropdown labels, the HoneyBook call-to-action, the footer's tagline and headings, and the "Get in touch" card above the footer (heading, logo, form labels, Send button and the note under the form). The editor saves it as "Header & footer". Menu targets stay in the code; phone, email, social links and the HoneyBook link come from Business settings (`src/content/site.json`).
- `src/views/*.astro` one template per page, shared by both languages. `src/pages/*.astro` and `src/pages/es/*.astro` only pick the template and the language.
- `src/components/Text.astro`, `Img.astro` and `Button.astro` render one text, photo or button from the content file and mark it (`data-edit`, `data-edit-image`, `data-edit-button`) for the site editor. A button's `link` is a page key (`"contact"`), a page and section (`"services#website"`), or a full `https://` address; `src/lib/links.ts` turns it into the address for each language.
- `src/layouts/BaseLayout.astro` page shell: `<head>`, navbar, contact section, footer.
- `src/components/` navbar, language dropdown, contact form and section, footer, icon, decorative arc.
- `src/lib/site.ts` phone, email, social links, shared images (logos, icons, share image), page URLs, and the shared English/Spanish interface text (`STRINGS`). `src/lib/content.ts` reads the page content files.
- `src/lib/icons.ts` all SVG icons (`DUO` is the custom two-tone set).
- `src/styles/styles.css` all styles. `src/scripts/main.js` menu, dropdowns, FAQ accordion, scroll animations.
- `public/assets/img/` all images. The build adds smaller WebP copies of the page photos (`photos/` and `uploads/`) in `assets/img/_w/`, which `Img.astro` lists in `srcset`; give each `<Img>` a `sizes` that matches how wide it shows (`src/lib/responsive-images.mjs`).
- `src/components/Fonts.astro` the fonts, served from the site (Fontsource packages), not Google Fonts.

When adding a page, add its template in `src/views/`, its content file in `src/content/pages/` (and in `CONTENT` in `src/lib/content.ts`), the two small files in `src/pages/` and `src/pages/es/`, and register its slug in `PAGES` in `src/lib/site.ts`.

## Settings

Set in Vercel (Project → Settings → Environment Variables, Production). A change takes effect on the next deploy.

- `SITE_URL` sets the domain used for canonical and hreflang links, the sitemap and robots.txt. Default: `https://raizandreachmarketing.com` (no www, as on the old site).
- `GOOGLE_TAG_ID` overrides the Google tag (Analytics). Default: `GT-W62LN2WT`, the old WordPress site's tag; `off` leaves it out. It only runs on the live domain (with or without www), loads after the page has finished loading and skips logged-in editors (`src/components/GoogleTag.astro`).
- `GOOGLE_SITE_VERIFICATION` adds Search Console's HTML-tag verification (only the `content` code). Not needed when the domain is verified by DNS.

## Moving raizandreachmarketing.com to this site

The domain and its email are at IONOS. Only the website records change; leave the MX and SPF (TXT) records alone, or email stops.

1. In Vercel, add `raizandreachmarketing.com` and `www.raizandreachmarketing.com` to the project (Settings → Domains), with `www` redirecting to the bare domain. Vercel shows the records to use.
2. Nothing to set: the site is built for `https://raizandreachmarketing.com` with the old Google tag by default (see the settings above).
3. At IONOS (Domains & SSL → DNS): point the `@` A record at Vercel, **delete the `@` AAAA record** (it points at the old WordPress host, so IPv6 visitors would still get the old site), and make `www` a CNAME to Vercel's value.
4. When Vercel shows both domains as valid, run `node scripts/check-redirects.mjs https://raizandreachmarketing.com`: every old WordPress address must land on its page. The list is `scripts/old-urls.json`.
5. In Search Console, use a Domain property (verified by a DNS TXT record at IONOS) and submit `https://raizandreachmarketing.com/sitemap.xml`; inspect Home and About.
6. Editors log in again at `https://raizandreachmarketing.com/admin` (logins don't carry over between addresses).
7. Keep the WordPress hosting until Search Console shows the new pages indexed (usually 2–4 weeks), then cancel it.

## Site editor

Editors log in, change text, photos and SEO fields, and publish. The backend is in `api/` (Vercel Functions, no extra packages); it stores everything in this GitHub repository:

- **Save draft** commits to the `content-draft` branch (Vercel doesn't build it, see `vercel.json`). Each save is a commit by the editor who made it.
- **Publish** merges `content-draft` into `main` and deletes it; Vercel deploys `main` as usual (about 1-2 minutes).
- **Discard** deletes `content-draft`.
- **History / Restore** lists past versions of one page on `main` and brings one back as a draft of that page only.
- **Photos** are uploaded into `public/assets/img/uploads/` on the draft branch.

Editors can only change values that already exist in `src/content/pages/*.json` and `src/content/layout.json` (no new or removed keys), so a saved page always builds.

The editor itself is in `src/editor/`. Editors log in at `/admin` (the page is `src/pages/editor-login.astro`); logging in sets a small `rr_editor` cookie, and only pages opened with that cookie load the editor (visitors download none of it). While editing, addresses start with `/admin` (`/admin/` is the home page, then `/admin/about/`, `/admin/es/faqs/`...), so the browser shows you're in edit mode: rewrites in `vercel.json` serve them when the cookie is there, and without it `/admin/...` redirects to the normal page. On a computer screen it adds a toolbar at the bottom: click any text to type over it (the other language opens in a card beside it), click a photo to replace it or change its description, click a button on a page to change its text and where it goes, and use **SEO** and **History** for the rest. The header and footer work the same way on every page (keys starting with `layout:` in the editor, see `src/editor/layout.ts`; one Save draft saves the page and `layout.json`); a menu label's card has "Go to this page", and the phone, email and social icons open Business settings. Where the menu items link to is in the code. The contact form posts to `/api/contact` (`api/contact.js`), which checks the message, drops bots (a hidden "website" field) and limits each visitor to 5 messages in 10 minutes, then forwards it to the n8n workflow at `CONTACT_WEBHOOK_URL` with `X-Contact-Secret`. The workflow (kept outside this public repo, as it holds the secret) checks the header and emails the business email from Business settings, with the visitor as Reply-To. Without those settings, or if n8n fails, the page opens the visitor's email app with the message instead, so nothing is lost. The "thank you" and fallback messages are editable at /admin (shown there labelled "Shown after sending").

| Route | Methods |
|---|---|
| `/api/session` | `GET` who is logged in, `POST` log in, `DELETE` log out |
| `/api/content?page=` | `GET` page content (draft if any), `PUT` save changes to the draft |
| `/api/draft` | `GET` unpublished changes, `POST` publish, `DELETE` discard |
| `/api/history?page=` | `GET` past versions, `POST` restore one as a draft |
| `/api/upload` | `POST` a photo |
| `/api/image?src=` | `GET` an uploaded photo that isn't live yet |

### Setup (once)

1. **GitHub token.** GitHub, Settings, Developer settings, Fine-grained tokens, Generate new token. Repository access: only this repository. Permissions: Contents, Read and write. Copy the token.
2. **Accounts.** For each editor, run `node scripts/add-editor.mjs`. It prints a password (give it to that person privately) and one account entry.
3. **Session secret.** Run `node scripts/add-editor.mjs --secret`.
4. **Vercel**, Project, Settings, Environment Variables, for Production (and Preview, to try it on a preview link):

| Name | Value |
|---|---|
| `GITHUB_TOKEN` | the token from step 1 |
| `GITHUB_REPO` | `owner/repository`, e.g. `drage5232-source/Rainz-Visual-Edit` |
| `EDITORS` | the entries from step 2 in a list: `[{...}, {...}]` |
| `SESSION_SECRET` | the value from step 3 |
| `GITHUB_BRANCH` | optional, default `main` |
| `DRAFT_BRANCH` | optional, default `content-draft` (also change it in `vercel.json`) |
| `CONTACT_WEBHOOK_URL` | the n8n webhook (production URL) that emails contact form messages |
| `CONTACT_WEBHOOK_SECRET` | shared with that workflow: sent as the `X-Contact-Secret` header, which the workflow checks |

**Structured data in the editor.** Every editor can use everything; there are no access levels. Besides the automatic structured data, the SEO panel has two extras:

- **Custom structured data**: one extra JSON-LD block per page (`seo.custom_schema`), for example an Event.
- **Structured data** box in the SEO panel (and Edit the code in its summary panel): shows the page's code per language, editable. Code that matches the automatic version stays automatic; anything else is the page's structured data edited by hand, per language (`seo.schema_override`, up to 40 KB). It's used instead of the generated graph until "Back to automatic", so business, text and FAQ changes no longer reach that page; the SEO check lists such pages. The site's address is stored as `{{site}}`, so it follows a domain move.

To change a password or remove someone, edit `EDITORS` and redeploy. Removing an account logs that person out. Changing `SESSION_SECRET` logs everyone out.

### Tests

`npm test` runs the backend against a fake GitHub (`tests/`).

### Guide for editors

`docs/editor-guide/guide.html` is the guide for editors, with screenshots in `img/` taken from the local editor below. Open it in a browser to read it; to make a PDF, print it from Chrome (Letter, "Background graphics" on).

### Try it locally

To make all the Vercel settings at once, run `node scripts/make-env.mjs`: it asks for each editor's name and email and writes `rainz-vercel.env` on your Desktop, with the GitHub token left for you to paste in. Delete the file once the values are in Vercel.

To try the editor locally without GitHub or Vercel: `npm run build`, then `npm run editor:dev`, open http://localhost:4400/admin and log in as `dev@example.com` / `dev-password`. Changes live in memory until you stop it, and Publish doesn't rebuild the pages.
