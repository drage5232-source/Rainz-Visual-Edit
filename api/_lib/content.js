// Page content files (src/content/pages/*.json) and the rules for changing them.
// Editors can only change values that already exist: no new or removed keys, so a saved file
// always matches what the page templates expect and the site keeps building.
import { checkCustomSchema, SCHEMA_OVERRIDE_MAX } from "./custom-schema.js";
import { HttpError } from "./http.js";

export const PAGES = {
  home: "Home",
  about: "About",
  services: "Services",
  pricing: "Pricing",
  faqs: "FAQs",
  contact: "Contact",
};
const LANGS = ["en", "es"];
const LANG_NAMES = { en: "English", es: "Spanish" };

/** The header and footer shown on every page: same rules as a page's text and photos, no SEO. */
export const LAYOUT = "layout";
export const LAYOUT_PATH = "src/content/layout.json";

export const contentPath = (page) => (page === LAYOUT ? LAYOUT_PATH : `src/content/pages/${page}.json`);

/** "Home page", or "Header & footer". */
export const contentName = (page) => (page === LAYOUT ? "Header & footer" : `${PAGES[page]} page`);

/** Page key for a repository path ("site" for Business settings, "layout" for the header and footer), or null. */
export function pageOfPath(path) {
  if (path === "src/content/site.json") return "site";
  if (path === LAYOUT_PATH) return LAYOUT;
  const m = /^src\/content\/pages\/(\w+)\.json$/.exec(path);
  return m && m[1] in PAGES ? m[1] : null;
}

/** A page key, or "layout" for the header and footer. */
export function checkPage(page) {
  if (typeof page !== "string" || !(page in PAGES || page === LAYOUT)) throw new HttpError(400, "Unknown page.");
  return page;
}

/** Same layout as the generated files: two-space indent and a final newline. */
export const serialize = (content) => JSON.stringify(content, null, 2) + "\n";

// Limits are generous; the editor shows the SEO guidance (about 60 / 155 characters).
const LIMITS = { text: 5000, title: 200, description: 500, alt: 300, button: 100, link: 500, focus: 100 };

/** Page SEO fields: Google title and description (required), social share wording and the focus
 * phrase (optional: empty means "use the default"), share image, and "hide from Google". */
const SEO_TEXT = {
  title: { max: LIMITS.title, label: "SEO title" },
  description: { max: LIMITS.description, label: "Meta description" },
  share_title: { max: LIMITS.title, label: "Share title", optional: true },
  share_description: { max: LIMITS.description, label: "Share description", optional: true },
  focus: { max: LIMITS.focus, label: "Focus phrase", optional: true },
};
/** Empty SEO values for page files saved before these fields existed. */
const SEO_DEFAULTS = {
  share_title: { en: "", es: "" },
  share_description: { en: "", es: "" },
  share_image: "",
  focus: { en: "", es: "" },
  noindex: false,
  custom_schema: "",
  schema_override: { en: "", es: "" },
};

/** Plain text: one paragraph, no control characters, no surrounding spaces. */
function cleanText(value, max, label) {
  if (typeof value !== "string") throw new HttpError(400, `${label} must be text.`);
  const s = value.replace(/[\r\n\t]+/g, " ").replace(/[\u0000-\u001f\u007f]/g, "").replace(/ {2,}/g, " ").trim();
  if (s.length > max) throw new HttpError(400, `${label} is too long (${s.length} characters, limit ${max}).`);
  return s;
}

function applyLocalized(target, change, max, label, { optional = false } = {}) {
  if (!change || typeof change !== "object") throw new HttpError(400, `${label}: expected English and/or Spanish text.`);
  for (const [lang, value] of Object.entries(change)) {
    if (!LANGS.includes(lang)) throw new HttpError(400, `${label}: unknown language "${lang}".`);
    const s = cleanText(value, max, `${label} (${lang.toUpperCase()})`);
    if (!s && !optional) throw new HttpError(400, `${label} (${lang.toUpperCase()}) can't be empty.`);
    target[lang] = s;
  }
}

const IMAGE_SRC = /^\/assets\/img\/[\w\-./]+\.(jpe?g|png|webp|gif|avif)$/i;
const POSITION = /^[a-z0-9 .%-]{1,40}$/i;

function applyImage(img, change, key) {
  const label = `Photo "${key}"`;
  if (!change || typeof change !== "object") throw new HttpError(400, `${label}: invalid change.`);
  if (change.src !== undefined && change.src !== img.src) {
    if (typeof change.src !== "string" || !IMAGE_SRC.test(change.src) || change.src.includes(".."))
      throw new HttpError(400, `${label}: invalid file.`);
    for (const dim of ["width", "height"]) {
      const v = change[dim];
      if (!Number.isInteger(v) || v < 1 || v > 20000) throw new HttpError(400, `${label}: missing ${dim}.`);
      img[dim] = v;
    }
    img.src = change.src;
    // The old crop position was chosen for the old photo.
    if (change.position === undefined) delete img.position;
  }
  if (change.position !== undefined) {
    if (change.position === null || change.position === "") delete img.position;
    else if (typeof change.position === "string" && POSITION.test(change.position)) img.position = change.position;
    else throw new HttpError(400, `${label}: invalid position.`);
  }
  if (change.alt !== undefined) applyLocalized(img.alt, change.alt, LIMITS.alt, `${label} description`, { optional: true });
}

// Button links: a page of this site, optionally with a section ("services#website"), or a
// web address / email / phone link. Same rules as src/lib/links.ts, which turns them into hrefs.
const SITE_LINK = /^([a-z]+)(?:#([a-z0-9-]{1,60}))?$/;

function cleanLink(value, label) {
  if (typeof value !== "string") throw new HttpError(400, `${label}: the link must be text.`);
  const link = value.trim();
  if (!link) throw new HttpError(400, `${label}: choose where the button goes.`);
  if (link.length > LIMITS.link) throw new HttpError(400, `${label}: the link is too long.`);
  const site = SITE_LINK.exec(link);
  if (site) {
    if (site[1] in PAGES) return link;
    throw new HttpError(400, `${label}: unknown page "${site[1]}".`);
  }
  if (/^mailto:[^\s@<>"]+@[^\s@<>"]+$/i.test(link) || /^tel:\+?[0-9 ().-]{3,30}$/i.test(link)) return link;
  let url;
  try {
    url = new URL(link);
  } catch {
    throw new HttpError(400, `${label}: "${link}" isn't a valid web address (it should start with https://).`);
  }
  if ((url.protocol !== "https:" && url.protocol !== "http:") || !url.hostname.includes(".") || /[\s<>"]/.test(link))
    throw new HttpError(400, `${label}: "${link}" isn't a valid web address (it should start with https://).`);
  return link;
}

function applyButton(button, change, key) {
  const label = `Button "${key}"`;
  if (!change || typeof change !== "object") throw new HttpError(400, `${label}: invalid change.`);
  if (change.text !== undefined) applyLocalized(button.text, change.text, LIMITS.button, `${label} text`);
  if (change.link !== undefined) button.link = cleanLink(change.link, label);
}

/**
 * Apply an editor's changes to a page's content and describe them.
 * patch: { seo?: { title?, description?, share_title?, share_description?, focus?, share_image?, noindex?, custom_schema?, schema_override?: { en?, es? } }, text?: { key: { en?, es? } }, images?: { key: {...} },
 *          buttons?: { key: { text?: { en?, es? }, link? } } }
 * @returns {{ content: object, summary: string, changed: boolean }}
 */
export function applyPatch(current, patch) {
  const content = structuredClone(current);
  const counts = { text: 0, images: 0, buttons: 0, seo: 0 };
  if (!patch || typeof patch !== "object") throw new HttpError(400, "Nothing to save.");
  if (patch.seo && !content.seo) throw new HttpError(400, "The header and footer have no SEO fields.");

  for (const [field, change] of Object.entries(patch.seo ?? {})) {
    if (!(field in content.seo)) throw new HttpError(400, `Unknown SEO field "${field}".`);
    if (field in SEO_TEXT) {
      const { max, label, optional } = SEO_TEXT[field];
      applyLocalized(content.seo[field], change, max, label, { optional });
    } else if (field === "share_image") {
      // A 1200 x 630 image made by the editor, or "" for the site's default share image.
      if (change !== "" && (typeof change !== "string" || !IMAGE_SRC.test(change) || change.includes("..")))
        throw new HttpError(400, "Share image: invalid file.");
      content.seo.share_image = change;
    } else if (field === "noindex") {
      if (typeof change !== "boolean") throw new HttpError(400, "Hide from Google: expected yes or no.");
      content.seo.noindex = change;
    } else if (field === "custom_schema") {
      // One extra JSON-LD block for the page, such as an Event.
      try {
        content.seo.custom_schema = checkCustomSchema(change).text;
      } catch (err) {
        throw new HttpError(400, `Custom structured data: ${err.message}`);
      }
    } else if (field === "schema_override") {
      // The page's structured data edited by hand, per language ("" = built automatically).
      if (!change || typeof change !== "object" || Array.isArray(change)) throw new HttpError(400, "Edited structured data: expected English and/or Spanish.");
      for (const [l, value] of Object.entries(change)) {
        if (!LANGS.includes(l)) throw new HttpError(400, `Edited structured data: unknown language "${l}".`);
        try {
          content.seo.schema_override[l] = checkCustomSchema(value, { max: SCHEMA_OVERRIDE_MAX }).text;
        } catch (err) {
          throw new HttpError(400, `Edited structured data (${LANG_NAMES[l]}): ${err.message}`);
        }
      }
    } else throw new HttpError(400, `Unknown SEO field "${field}".`);
    counts.seo++;
  }
  for (const [key, change] of Object.entries(patch.text ?? {})) {
    if (!(key in content.text)) throw new HttpError(400, `Unknown text "${key}".`);
    applyLocalized(content.text[key], change, LIMITS.text, `Text "${key}"`);
    counts.text++;
  }
  for (const [key, change] of Object.entries(patch.images ?? {})) {
    if (!(key in content.images)) throw new HttpError(400, `Unknown photo "${key}".`);
    applyImage(content.images[key], change, key);
    counts.images++;
  }
  for (const [key, change] of Object.entries(patch.buttons ?? {})) {
    if (!(key in (content.buttons ?? {}))) throw new HttpError(400, `Unknown button "${key}".`);
    applyButton(content.buttons[key], change, key);
    counts.buttons++;
  }

  const parts = [];
  if (counts.text) parts.push(`${counts.text} text${counts.text > 1 ? "s" : ""}`);
  if (counts.images) parts.push(`${counts.images} photo${counts.images > 1 ? "s" : ""}`);
  if (counts.buttons) parts.push(`${counts.buttons} button${counts.buttons > 1 ? "s" : ""}`);
  if (counts.seo) parts.push("SEO");
  return { content, summary: parts.join(", "), changed: serialize(content) !== serialize(current) };
}

/**
 * Bring back an older version's values, keeping today's structure: keys the old version
 * doesn't have keep their current value, keys it has that no longer exist are ignored.
 */
export function restoreValues(current, old) {
  const content = structuredClone(current);
  for (const field of Object.keys(content.seo ?? {})) if (old.seo?.[field] !== undefined) content.seo[field] = structuredClone(old.seo[field]);
  for (const key of Object.keys(content.text)) if (old.text?.[key]) content.text[key] = structuredClone(old.text[key]);
  for (const key of Object.keys(content.images)) if (old.images?.[key]) content.images[key] = structuredClone(old.images[key]);
  for (const key of Object.keys(content.buttons ?? {})) if (old.buttons?.[key]) content.buttons[key] = structuredClone(old.buttons[key]);
  return content;
}

/** A page's content file; `{ seo: false }` for the header and footer, which have none. */
export function parseContent(text, where, { seo = true } = {}) {
  try {
    const c = JSON.parse(text);
    if ((seo && !c.seo) || !c.text || !c.images) throw new Error(`missing ${seo ? "seo, " : ""}text or images`);
    // Versions from before buttons (or the extra SEO fields) were editable don't have them.
    c.buttons ??= {};
    if (seo) for (const [field, value] of Object.entries(SEO_DEFAULTS)) c.seo[field] ??= structuredClone(value);
    return c;
  } catch (err) {
    throw new Error(`Bad content file ${where}: ${err.message}`);
  }
}
