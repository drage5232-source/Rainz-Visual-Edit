// Business settings (src/content/site.json): name, contact details, social profiles, founder and
// service area. Used by the footer, the contact card and the structured data for search engines.
// Same rule as page content: editors change values, never add or remove keys.
import { HttpError } from "./http.js";

export const SETTINGS_PATH = "src/content/site.json";
export const SETTINGS_NAME = "Business settings";
const LANGS = ["en", "es"];

/** Each social profile must be on its own site, so a link can't be pasted in the wrong box. */
const SOCIAL_HOSTS = {
  facebook: ["facebook.com", "fb.com"],
  linkedin: ["linkedin.com"],
  tiktok: ["tiktok.com"],
  instagram: ["instagram.com"],
  youtube: ["youtube.com", "youtu.be"],
  google_business: ["google.com", "g.page", "goo.gl", "maps.app.goo.gl", "business.site"],
};
export const SOCIAL_NAMES = {
  facebook: "Facebook",
  linkedin: "LinkedIn",
  tiktok: "TikTok",
  instagram: "Instagram",
  youtube: "YouTube",
  google_business: "Google Business Profile",
};

function cleanText(value, max, label, { required = true } = {}) {
  if (typeof value !== "string") throw new HttpError(400, `${label} must be text.`);
  // No markup: tags are dropped, then any stray < or >.
  const s = value.replace(/<[^>]*>/g, "").replace(/[\r\n\t]+/g, " ").replace(/[\u0000-\u001f\u007f<>]/g, "").replace(/ {2,}/g, " ").trim();
  if (required && !s) throw new HttpError(400, `${label} can't be empty.`);
  if (s.length > max) throw new HttpError(400, `${label} is too long (${s.length} characters, limit ${max}).`);
  return s;
}

function cleanLocalized(current, change, max, label) {
  if (!change || typeof change !== "object") throw new HttpError(400, `${label}: expected English and/or Spanish text.`);
  const out = { ...current };
  for (const [lang, value] of Object.entries(change)) {
    if (!LANGS.includes(lang)) throw new HttpError(400, `${label}: unknown language "${lang}".`);
    out[lang] = cleanText(value, max, `${label} (${lang.toUpperCase()})`);
  }
  return out;
}

function cleanList(value, { max, each, label, min = 0 }) {
  if (!Array.isArray(value)) throw new HttpError(400, `${label} must be a list.`);
  const items = [...new Set(value.map((v, i) => cleanText(v, each, `${label} line ${i + 1}`, { required: false })).filter(Boolean))];
  if (items.length < min) throw new HttpError(400, `${label} needs at least ${min} line${min > 1 ? "s" : ""}.`);
  if (items.length > max) throw new HttpError(400, `${label} can have at most ${max} lines.`);
  return items;
}

function cleanPhone(value) {
  const s = cleanText(value, 30, "Phone");
  const digits = s.replace(/[^0-9]/g, "");
  if (!/^\+?[0-9 ().-]+$/.test(s) || digits.length < 7 || digits.length > 15)
    throw new HttpError(400, `Phone: "${s}" doesn't look like a phone number (for example 920-784-5709).`);
  return s;
}

function cleanEmail(value) {
  const s = cleanText(value, 200, "Email");
  if (!/^[^\s@<>"(),;:]+@[^\s@<>"(),;:]+\.[a-z]{2,}$/i.test(s)) throw new HttpError(400, `Email: "${s}" isn't a valid email address.`);
  return s;
}

/** An https web address; optional ones may be empty. `hosts` limits which site it may be on. */
function cleanUrl(value, label, { required = false, hosts } = {}) {
  const s = cleanText(value, 500, label, { required });
  if (!s) return "";
  let url;
  try {
    url = new URL(s);
  } catch {
    throw new HttpError(400, `${label}: "${s}" isn't a valid web address (it should start with https://).`);
  }
  if (url.protocol !== "https:" || !url.hostname.includes(".") || /[\s"']/.test(s))
    throw new HttpError(400, `${label}: "${s}" isn't a valid web address (it should start with https://).`);
  const host = url.hostname.toLowerCase();
  if (hosts && !hosts.some((h) => host === h || host.endsWith(`.${h}`)))
    throw new HttpError(400, `${label}: that link isn't on ${hosts[0]}.`);
  return s;
}

/**
 * Apply an editor's changes to the business settings and describe them.
 * patch: any subset of the file's keys, e.g. { phone: "...", social: { instagram: "..." },
 *        founder: { title: { es: "..." } }, area_served: ["..."] }
 * @returns {{ content: object, summary: string, changed: boolean }}
 */
export function applySettingsPatch(current, patch) {
  if (!patch || typeof patch !== "object" || Array.isArray(patch)) throw new HttpError(400, "Nothing to save.");
  const s = structuredClone(current);
  const changed = [];
  const known = (obj, key, where) => {
    if (!(key in obj)) throw new HttpError(400, `Unknown setting "${where}${key}".`);
  };
  for (const [key, value] of Object.entries(patch)) {
    known(s, key, "");
    switch (key) {
      case "name":
        s.name = cleanText(value, 100, "Business name");
        break;
      case "alternate_names":
        s.alternate_names = cleanList(value, { max: 5, each: 100, label: "Other names" });
        break;
      case "description":
        s.description = cleanLocalized(s.description, value, 300, "Short description");
        break;
      case "phone":
        s.phone = cleanPhone(value);
        break;
      case "email":
        s.email = cleanEmail(value);
        break;
      case "honeybook":
        s.honeybook = cleanUrl(value, "HoneyBook link", { required: true });
        break;
      case "area_served":
        s.area_served = cleanList(value, { min: 1, max: 10, each: 100, label: "Service area" });
        break;
      case "social":
        if (!value || typeof value !== "object") throw new HttpError(400, "Social profiles: invalid change.");
        for (const [net, link] of Object.entries(value)) {
          known(s.social, net, "social.");
          s.social[net] = cleanUrl(link, SOCIAL_NAMES[net] ?? net, { hosts: SOCIAL_HOSTS[net] });
        }
        break;
      case "founder":
        if (!value || typeof value !== "object") throw new HttpError(400, "Founder: invalid change.");
        for (const [field, v] of Object.entries(value)) {
          known(s.founder, field, "founder.");
          if (field === "name") s.founder.name = cleanText(v, 100, "Founder name");
          else if (field === "title") s.founder.title = cleanLocalized(s.founder.title, v, 80, "Founder job title");
          else if (field === "linkedin") s.founder.linkedin = cleanUrl(v, "Founder LinkedIn", { hosts: SOCIAL_HOSTS.linkedin });
        }
        break;
    }
    if (JSON.stringify(s[key]) !== JSON.stringify(current[key])) changed.push(key);
  }
  return { content: s, summary: changed.join(", "), changed: changed.length > 0 };
}

/** An older version's values, kept to today's keys (same idea as restoreValues for pages). */
export function restoreSettings(current, old) {
  const s = structuredClone(current);
  for (const key of Object.keys(s)) {
    if (old[key] === undefined) continue;
    if (s[key] && typeof s[key] === "object" && !Array.isArray(s[key])) {
      for (const sub of Object.keys(s[key])) if (old[key]?.[sub] !== undefined) s[key][sub] = structuredClone(old[key][sub]);
    } else s[key] = structuredClone(old[key]);
  }
  return s;
}

export function parseSettings(text, where) {
  try {
    const s = JSON.parse(text);
    if (typeof s.name !== "string" || !s.social || !s.founder) throw new Error("missing name, social or founder");
    return s;
  } catch (err) {
    throw new Error(`Bad settings file ${where}: ${err.message}`);
  }
}
