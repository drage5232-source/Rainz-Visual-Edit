// Editor accounts, password checks and the signed session cookie.
//
// Accounts come from the EDITORS environment variable: a JSON list of
//   { "name": "Erika", "email": "erika@example.com", "hash": "scrypt$..." }
// made with `node scripts/add-editor.mjs`. Passwords themselves are never stored.
// Add "advanced": true to an account to let it edit custom structured data (JSON-LD).
import { createHmac, randomBytes, scrypt as scryptCb, timingSafeEqual } from "node:crypto";
import { promisify } from "node:util";
import { env, HttpError } from "./http.js";

const scrypt = promisify(scryptCb);

export const SESSION_COOKIE = "rr_session";
/** Readable by the page script: only says "an editor is logged in here", so the editor loads. */
export const EDITOR_FLAG_COOKIE = "rr_editor";
export const SESSION_DAYS = 30;

// --- Passwords ---------------------------------------------------------------------------

const N = 16384, R = 8, P = 1, KEYLEN = 64;

/** "scrypt$N$r$p$salt$hash", salt and hash in base64url. */
export async function hashPassword(password) {
  const salt = randomBytes(16);
  const key = await scrypt(password, salt, KEYLEN, { N, r: R, p: P });
  return ["scrypt", N, R, P, salt.toString("base64url"), key.toString("base64url")].join("$");
}

export async function verifyPassword(password, stored) {
  const [kind, n, r, p, salt, hash] = String(stored).split("$");
  if (kind !== "scrypt" || !salt || !hash) return false;
  const expected = Buffer.from(hash, "base64url");
  const key = await scrypt(password, Buffer.from(salt, "base64url"), expected.length, { N: +n, r: +r, p: +p });
  return timingSafeEqual(key, expected);
}

// A real hash to check against when the email is unknown, so both cases take the same time.
const DUMMY_HASH = hashPassword(randomBytes(12).toString("hex"));

/** @returns {{ name: string, email: string, hash: string, advanced: boolean }[]} */
export function editors() {
  let list;
  try {
    list = JSON.parse(env("EDITORS"));
  } catch (err) {
    throw new Error(`EDITORS is not valid JSON: ${err.message}`);
  }
  if (!Array.isArray(list)) throw new Error("EDITORS must be a JSON list");
  return list.map((e) => ({ name: String(e.name), email: String(e.email).trim().toLowerCase(), hash: String(e.hash), advanced: e.advanced === true }));
}

/** The editor for these credentials, or null. */
export async function checkLogin(email, password) {
  const account = editors().find((e) => e.email === String(email ?? "").trim().toLowerCase());
  const ok = await verifyPassword(String(password ?? ""), account?.hash ?? (await DUMMY_HASH));
  return account && ok ? { name: account.name, email: account.email, advanced: account.advanced } : null;
}

// --- Failed-login limit --------------------------------------------------------------------
// Kept in the function's memory: it slows down guessing within one running instance, but a new
// instance starts with a clean slate. Strong passwords (add-editor.mjs makes them) do the rest.

const FAIL_LIMIT = 5;
const FAIL_WINDOW_MS = 15 * 60_000;
const failures = new Map();

export function loginBlocked(key, now = Date.now()) {
  const f = failures.get(key);
  return Boolean(f && now - f.first < FAIL_WINDOW_MS && f.count >= FAIL_LIMIT);
}

export function recordFailure(key, now = Date.now()) {
  const f = failures.get(key);
  if (!f || now - f.first >= FAIL_WINDOW_MS) failures.set(key, { first: now, count: 1 });
  else f.count++;
}

export function clearFailures(key) {
  failures.delete(key);
}

// --- Session cookie ------------------------------------------------------------------------

function secret() {
  const s = env("SESSION_SECRET");
  if (s.length < 32) throw new Error("SESSION_SECRET must be at least 32 characters");
  return s;
}

const sign = (data) => createHmac("sha256", secret()).update(data).digest("base64url");

/** Signed token: base64url(JSON payload) + "." + HMAC. */
export function createSession(user, now = Date.now()) {
  const payload = Buffer.from(
    JSON.stringify({ name: user.name, email: user.email, exp: now + SESSION_DAYS * 86_400_000 }),
  ).toString("base64url");
  return `${payload}.${sign(payload)}`;
}

/** The session's user, or null if missing, tampered with, expired or no longer an editor. */
export function readSession(token, now = Date.now()) {
  if (!token || !token.includes(".")) return null;
  const [payload, mac] = token.split(".");
  const expected = sign(payload);
  if (mac.length !== expected.length || !timingSafeEqual(Buffer.from(mac), Buffer.from(expected))) return null;
  let data;
  try {
    data = JSON.parse(Buffer.from(payload, "base64url").toString());
  } catch {
    return null;
  }
  if (typeof data.exp !== "number" || data.exp < now) return null;
  // Removing someone from EDITORS logs them out; "advanced" is read from EDITORS each time.
  const account = editors().find((e) => e.email === data.email);
  if (!account) return null;
  return { name: data.name, email: data.email, advanced: account.advanced };
}

export function getCookie(request, name) {
  const header = request.headers.get("cookie") ?? "";
  for (const part of header.split(";")) {
    const [k, ...v] = part.trim().split("=");
    if (k !== name) continue;
    try {
      return decodeURIComponent(v.join("="));
    } catch {
      return null;
    }
  }
  return null;
}

/** The logged-in editor, or a 401. */
export function requireEditor(request) {
  const user = readSession(getCookie(request, SESSION_COOKIE));
  if (!user) throw new HttpError(401, "Please log in again.");
  return user;
}

/** Set-Cookie headers for a new session (token) or for logging out (null). */
export function sessionCookies(token) {
  const maxAge = token ? SESSION_DAYS * 86_400 : 0;
  return [
    `${SESSION_COOKIE}=${token ?? ""}; Path=/api; HttpOnly; Secure; SameSite=Strict; Max-Age=${maxAge}`,
    `${EDITOR_FLAG_COOKIE}=${token ? "1" : ""}; Path=/; Secure; SameSite=Strict; Max-Age=${maxAge}`,
  ];
}
