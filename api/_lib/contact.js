// Contact form messages: checked here, then handed to an n8n workflow (CONTACT_WEBHOOK_URL) that
// emails them to the business. The shared CONTACT_WEBHOOK_SECRET travels in a header, so the
// workflow can ignore anything that didn't come through this site.
import { HttpError } from "./http.js";

const EMAIL = /^[^\s@<>"(),;:]+@[^\s@<>"(),;:]+\.[a-z]{2,}$/i;

function text(value, label, max, { required = true, multiline = false } = {}) {
  if (value === undefined || value === null) value = "";
  if (typeof value !== "string") throw new HttpError(400, `${label} must be text.`);
  let s = value.replace(/\r\n?/g, "\n").replace(/[\u0000-\u0009\u000b-\u001f\u007f]/g, "");
  s = multiline ? s.replace(/\n{3,}/g, "\n\n").trim() : s.replace(/\s+/g, " ").trim();
  if (required && !s) throw new HttpError(400, `Please fill in ${label.toLowerCase()}.`);
  if (s.length > max) throw new HttpError(400, `${label} is too long (limit ${max} characters).`);
  return s;
}

/**
 * The visitor's message, cleaned, or null for a bot (the hidden "website" field was filled in).
 * @returns {{ name: string, email: string, phone: string, message: string, lang: "en" | "es", page: string } | null}
 */
export function checkMessage(body) {
  if (!body || typeof body !== "object" || Array.isArray(body)) throw new HttpError(400, "Nothing to send.");
  if (typeof body.website === "string" && body.website.trim()) return null;
  const email = text(body.email, "Email", 200);
  if (!EMAIL.test(email)) throw new HttpError(400, "Please enter a valid email address.");
  const page = typeof body.page === "string" && /^\/[\w\-/]{0,100}$/.test(body.page) ? body.page : "/";
  return {
    name: text(body.name, "Name", 100),
    email,
    phone: text(body.phone, "Phone", 40, { required: false }),
    message: text(body.message, "Message", 5000, { multiline: true }),
    lang: body.lang === "es" ? "es" : "en",
    page,
  };
}

// --- Sending limit ----------------------------------------------------------------------------
// In the function's memory, like the login limit: it stops one visitor (or bot) sending dozens in a row.
const LIMIT = 5;
const WINDOW_MS = 10 * 60_000;
const sent = new Map();

export function tooMany(key, now = Date.now()) {
  const s = sent.get(key);
  if (!s || now - s.first >= WINDOW_MS) {
    sent.set(key, { first: now, count: 1 });
    return false;
  }
  s.count++;
  return s.count > LIMIT;
}
