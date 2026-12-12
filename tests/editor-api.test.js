// The editor backend (api/) end to end against a fake GitHub: log in, save drafts, upload
// photos, publish, discard, history and restore.
import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import { beforeEach, describe, test } from "node:test";
import { FakeGitHub } from "./fake-github.js";
import { createSession, hashPassword, readSession } from "../api/_lib/auth.js";
import { applyPatch, parseContent, restoreValues, serialize } from "../api/_lib/content.js";
import { checkCustomSchema, siteToToken, tokenToSite } from "../api/_lib/custom-schema.js";
import { imageType, slug } from "../api/_lib/upload.js";
import contactApi from "../api/contact.js";
import contentApi from "../api/content.js";
import draftApi from "../api/draft.js";
import historyApi from "../api/history.js";
import imageApi from "../api/image.js";
import sessionApi from "../api/session.js";
import settingsApi from "../api/settings.js";
import { applySettingsPatch } from "../api/_lib/settings.js";
import uploadApi from "../api/upload.js";

const PAGES_DIR = new URL("../src/content/pages/", import.meta.url);
const pageFiles = Object.fromEntries(
  readdirSync(PAGES_DIR).map((f) => [`src/content/pages/${f}`, readFileSync(new URL(f, PAGES_DIR), "utf8").replace(/\r\n/g, "\n")]),
);
const SETTINGS_FILE = "src/content/site.json";
const settingsText = readFileSync(new URL("../src/content/site.json", import.meta.url), "utf8").replace(/\r\n/g, "\n");
const LAYOUT_FILE = "src/content/layout.json";
const layoutText = readFileSync(new URL("../src/content/layout.json", import.meta.url), "utf8").replace(/\r\n/g, "\n");
const repoFiles = { ...pageFiles, [SETTINGS_FILE]: settingsText, [LAYOUT_FILE]: layoutText };

const ERIKA = { name: "Erika", email: "erika@example.com", password: "correct horse battery" };
const AGENCY = { name: "Agency", email: "web@example.com", password: "another long password" };

process.env.GITHUB_TOKEN = "test-token";
process.env.GITHUB_REPO = "owner/site";
process.env.SESSION_SECRET = "x".repeat(40);
process.env.EDITORS = JSON.stringify([
  { name: ERIKA.name, email: ERIKA.email, hash: await hashPassword(ERIKA.password) },
  { name: AGENCY.name, email: AGENCY.email, hash: await hashPassword(AGENCY.password) },
]);

let gh;
beforeEach(() => {
  gh = new FakeGitHub("owner/site", repoFiles);
  globalThis.fetch = gh.fetch;
});

const SITE = "https://site.test";
function call(api, method, path, { body, user, headers = {}, origin = SITE, ip = "1.1.1.1" } = {}) {
  const h = { host: "site.test", "x-forwarded-for": ip, ...headers };
  if (origin) h.origin = origin;
  if (user) h.cookie = `rr_session=${createSession(user)}`;
  let payload = body;
  if (body && !(body instanceof Uint8Array)) {
    payload = JSON.stringify(body);
    h["content-type"] = "application/json";
  }
  return api.fetch(new Request(SITE + path, { method, headers: h, body: payload }));
}
const read = async (res) => ({ status: res.status, body: await res.json() });
const home = (ref = "main") => JSON.parse(gh.file(ref, "src/content/pages/home.json"));
const JPEG = new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 0, 0x10, 0x4a, 0x46, 0x49, 0x46, 0, 1, 2, 3]);

describe("content files", () => {
  test("saving rewrites them byte for byte (no reformatting noise in history)", () => {
    for (const [path, text] of Object.entries(pageFiles)) {
      const { content, changed } = applyPatch(JSON.parse(text), {});
      assert.equal(changed, false, path);
      assert.equal(serialize(content), text, path);
    }
    const { content, changed } = applySettingsPatch(JSON.parse(settingsText), {});
    assert.equal(changed, false);
    assert.equal(serialize(content), settingsText);
  });
});

describe("log in", () => {
  test("right password: session cookie (HttpOnly, 30 days) and editor flag", async () => {
    const res = await call(sessionApi, "POST", "/api/session", { body: { email: " Erika@Example.com ", password: ERIKA.password } });
    assert.equal(res.status, 200);
    assert.deepEqual((await res.json()).user, { name: "Erika", email: "erika@example.com" });
    const cookies = res.headers.getSetCookie();
    assert.match(cookies[0], /^rr_session=[^;]+; Path=\/api; HttpOnly; Secure; SameSite=Strict; Max-Age=2592000$/);
    assert.match(cookies[1], /^rr_editor=1; Path=\/; Secure; SameSite=Strict; Max-Age=2592000$/);
    const token = cookies[0].split(";")[0].split("=")[1];
    const me = await read(await sessionApi.fetch(new Request(SITE + "/api/session", { headers: { cookie: `rr_session=${token}` } })));
    assert.equal(me.body.user.email, "erika@example.com");
  });

  test("wrong password or unknown email: 401, then blocked after 5 tries", async () => {
    const ip = "9.9.9.9";
    const bad = { email: ERIKA.email, password: "nope" };
    assert.equal((await call(sessionApi, "POST", "/api/session", { body: { email: "who@x.com", password: "x" }, ip })).status, 401);
    for (let i = 0; i < 5; i++) assert.equal((await call(sessionApi, "POST", "/api/session", { body: bad, ip })).status, 401);
    const blocked = await call(sessionApi, "POST", "/api/session", { body: { ...bad, password: ERIKA.password }, ip });
    assert.equal(blocked.status, 429);
    // Another address isn't affected.
    assert.equal((await call(sessionApi, "POST", "/api/session", { body: { email: ERIKA.email, password: ERIKA.password }, ip: "8.8.8.8" })).status, 200);
  });

  test("log in from another site is refused", async () => {
    const res = await call(sessionApi, "POST", "/api/session", { body: { email: ERIKA.email, password: ERIKA.password }, origin: "https://evil.test" });
    assert.equal(res.status, 403);
    assert.equal((await call(sessionApi, "POST", "/api/session", { body: {}, origin: null })).status, 403);
    assert.equal((await call(sessionApi, "POST", "/api/session", { body: {}, origin: "null" })).status, 403);
  });

  test("log out clears both cookies", async () => {
    const res = await call(sessionApi, "DELETE", "/api/session", { user: ERIKA });
    assert.deepEqual(res.headers.getSetCookie().map((c) => c.split(";")[0]), ["rr_session=", "rr_editor="]);
  });

  test("tampered, expired or removed sessions don't count", () => {
    const token = createSession(ERIKA);
    assert.equal(readSession(token).email, ERIKA.email);
    const [payload, mac] = token.split(".");
    const forged = Buffer.from(JSON.stringify({ name: "X", email: ERIKA.email, exp: Date.now() + 1e10 })).toString("base64url");
    assert.equal(readSession(`${forged}.${mac}`), null);
    assert.equal(readSession(`${payload}.${mac}x`), null);
    assert.equal(readSession(createSession(ERIKA, Date.now() - 31 * 86_400_000)), null);
    assert.equal(readSession(createSession({ name: "Gone", email: "gone@example.com" })), null);
  });

  test("every editor route needs a session", async () => {
    for (const [api, method, path] of [
      [contentApi, "GET", "/api/content?page=home"], [contentApi, "PUT", "/api/content"], [draftApi, "GET", "/api/draft"],
      [draftApi, "POST", "/api/draft"], [draftApi, "DELETE", "/api/draft"], [historyApi, "GET", "/api/history?page=home"],
      [historyApi, "POST", "/api/history"], [uploadApi, "POST", "/api/upload"], [imageApi, "GET", "/api/image?src=x"],
      [settingsApi, "GET", "/api/settings"], [settingsApi, "PUT", "/api/settings"],
    ]) {
      const res = await call(api, method, path, { body: method === "GET" ? undefined : { page: "home" } });
      assert.equal(res.status, 401, `${method} ${path}`);
    }
    assert.equal(gh.calls.length, 0);
  });
});

describe("drafts", () => {
  test("first save starts the draft; the live site is untouched until publish", async () => {
    const before = await read(await call(contentApi, "GET", "/api/content?page=home", { user: ERIKA }));
    assert.equal(before.body.source, "live");

    const save = await read(await call(contentApi, "PUT", "/api/content", {
      user: ERIKA,
      body: { page: "home", text: { "hero.title": { en: "  Big brands.\nLocal heart. " } }, seo: { title: { es: "Nuevo título" } } },
    }));
    assert.equal(save.status, 200);
    assert.equal(save.body.saved, true);
    assert.equal(home("content-draft").text["hero.title"].en, "Big brands. Local heart.");
    assert.equal(home("content-draft").text["hero.title"].es, home().text["hero.title"].es);
    assert.equal(home("content-draft").seo.title.es, "Nuevo título");
    assert.equal(home().text["hero.title"].en, "Fortune 500 Marketing.");

    const after = await read(await call(contentApi, "GET", "/api/content?page=home", { user: ERIKA }));
    assert.equal(after.body.source, "draft");
    assert.equal(after.body.content.text["hero.title"].en, "Big brands. Local heart.");

    const status = await read(await call(draftApi, "GET", "/api/draft", { user: ERIKA }));
    assert.deepEqual(status.body.pages, ["home"]);
    assert.equal(status.body.saves[0].author, "Erika");
    assert.equal(status.body.saves[0].message, "Edit Home page: 1 text, SEO");
  });

  test("text is kept as plain text (markup is stored as typed, the site escapes it)", async () => {
    await call(contentApi, "PUT", "/api/content", { user: ERIKA, body: { page: "faqs", text: { "faq1.question": { en: "<b>Hi</b> & bye" } } } });
    assert.equal(JSON.parse(gh.file("content-draft", "src/content/pages/faqs.json")).text["faq1.question"].en, "<b>Hi</b> & bye");
  });

  test("two editors changing different texts both keep their change", async () => {
    await call(contentApi, "PUT", "/api/content", { user: ERIKA, body: { page: "home", text: { "hero.eyebrow": { en: "One" } } } });
    await call(contentApi, "PUT", "/api/content", { user: AGENCY, body: { page: "home", text: { "consult.kicker": { en: "Two" } } } });
    assert.equal(home("content-draft").text["hero.eyebrow"].en, "One");
    assert.equal(home("content-draft").text["consult.kicker"].en, "Two");
  });

  test("bad changes are refused and nothing is written", async () => {
    const cases = [
      [{ page: "nope", text: {} }, /Unknown page/],
      [{ page: "home", text: { "made.up": { en: "x" } } }, /Unknown text/],
      [{ page: "home", text: { "hero.title": { fr: "x" } } }, /unknown language/],
      [{ page: "home", text: { "hero.title": { en: "   " } } }, /can't be empty/],
      [{ page: "home", text: { "hero.title": { en: 5 } } }, /must be text/],
      [{ page: "home", text: { "hero.title": { en: "x".repeat(5001) } } }, /too long/],
      [{ page: "home", seo: { keywords: { en: "x" } } }, /Unknown SEO field/],
      [{ page: "home", images: { "hero.photo_1": { src: "https://evil.test/x.jpg", width: 1, height: 1 } } }, /invalid file/],
      [{ page: "home", images: { "hero.photo_1": { src: "/assets/img/../../x.jpg", width: 1, height: 1 } } }, /invalid file/],
      [{ page: "home", images: { "hero.photo_1": { src: "/assets/img/uploads/a.jpg" } } }, /missing width/],
      [{ page: "home", images: { "hero.photo_1": { position: "url(x)" } } }, /invalid position/],
      [{ page: "home", buttons: { "made.up": { link: "about" } } }, /Unknown button/],
      [{ page: "home", buttons: { "hero.button_1": { text: { en: " " } } } }, /can't be empty/],
      [{ page: "home", buttons: { "hero.button_1": { text: { en: "x".repeat(101) } } } }, /too long/],
      [{ page: "home", buttons: { "hero.button_1": { link: "" } } }, /choose where/],
      [{ page: "home", buttons: { "hero.button_1": { link: "blog" } } }, /unknown page/],
      [{ page: "home", buttons: { "hero.button_1": { link: "javascript:alert(1)" } } }, /valid web address/],
      [{ page: "home", buttons: { "hero.button_1": { link: "www.example.com" } } }, /valid web address/],
      [{ page: "home", buttons: { "hero.button_1": { link: "https://localhost" } } }, /valid web address/],
      [{ page: "home", buttons: { "hero.button_1": { link: 'https://x.com/"><script>' } } }, /valid web address/],
    ];
    for (const [body, message] of cases) {
      const res = await read(await call(contentApi, "PUT", "/api/content", { user: ERIKA, body }));
      assert.equal(res.status, 400, JSON.stringify(body));
      assert.match(res.body.error, message);
    }
    assert.equal(gh.calls.filter((c) => c.startsWith("PUT")).length, 0);
  });

  test("buttons: text in both languages and where they go", async () => {
    const save = await read(await call(contentApi, "PUT", "/api/content", {
      user: ERIKA,
      body: {
        page: "home",
        buttons: {
          "hero.button_1": { text: { en: " Book a call ", es: "Reserva" }, link: "pricing" },
          "hero.button_2": { link: "services#website" },
          "card1.button": { link: " https://www.honeybook.com/x?y=1 " },
          "card2.button": { link: "mailto:hello@example.com" },
          "card3.button": { link: "tel:+1 920-784-5709" },
        },
      },
    }));
    assert.equal(save.status, 200);
    const b = home("content-draft").buttons;
    assert.deepEqual(b["hero.button_1"], { text: { en: "Book a call", es: "Reserva" }, link: "pricing" });
    assert.equal(b["hero.button_2"].link, "services#website");
    assert.equal(b["hero.button_2"].text.en, "Learn More");
    assert.equal(b["card1.button"].link, "https://www.honeybook.com/x?y=1");
    assert.equal(b["card2.button"].link, "mailto:hello@example.com");
    assert.equal(b["card3.button"].link, "tel:+1 920-784-5709");
    const status = await read(await call(draftApi, "GET", "/api/draft", { user: ERIKA }));
    assert.equal(status.body.saves[0].message, "Edit Home page: 5 buttons");
  });

  test("saving the same text again makes no commit", async () => {
    const res = await read(await call(contentApi, "PUT", "/api/content", { user: ERIKA, body: { page: "home", text: { "hero.title": { en: "Fortune 500 Marketing." } } } }));
    assert.equal(res.body.saved, false);
    assert.equal(gh.calls.filter((c) => c.startsWith("PUT")).length, 0);
  });

  test("publish merges into main, credits the editors, and ends the draft", async () => {
    await call(contentApi, "PUT", "/api/content", { user: ERIKA, body: { page: "home", text: { "hero.eyebrow": { en: "Hello" } } } });
    await call(contentApi, "PUT", "/api/content", { user: AGENCY, body: { page: "about", seo: { description: { en: "New about" } } } });
    const res = await read(await call(draftApi, "POST", "/api/draft", { user: ERIKA }));
    assert.equal(res.status, 200);
    assert.deepEqual(res.body.published.pages.sort(), ["about", "home"]);
    assert.equal(home().text["hero.eyebrow"].en, "Hello");
    assert.equal(JSON.parse(gh.file("main", "src/content/pages/about.json")).seo.description.en, "New about");
    assert.equal(gh.branches.has("content-draft"), false);
    const merge = gh.commits.get(gh.branches.get("main"));
    assert.match(merge.message, /Published by Erika\. Edits by (Erika, Agency|Agency, Erika)\./);
    const again = await read(await call(draftApi, "POST", "/api/draft", { user: ERIKA }));
    assert.equal(again.status, 400);
  });

  test("publish still works when the developer changed other files meanwhile", async () => {
    await call(contentApi, "PUT", "/api/content", { user: ERIKA, body: { page: "home", text: { "hero.eyebrow": { en: "Hello" } } } });
    gh.push("main", { "src/styles/styles.css": "body{}" });
    assert.equal((await call(draftApi, "POST", "/api/draft", { user: ERIKA })).status, 200);
    assert.equal(home().text["hero.eyebrow"].en, "Hello");
    assert.equal(gh.file("main", "src/styles/styles.css"), "body{}");
  });

  test("publish reports a clash with a developer change to the same page", async () => {
    await call(contentApi, "PUT", "/api/content", { user: ERIKA, body: { page: "home", text: { "hero.eyebrow": { en: "Hello" } } } });
    gh.push("main", { "src/content/pages/home.json": "{}" });
    const res = await read(await call(draftApi, "POST", "/api/draft", { user: ERIKA }));
    assert.equal(res.status, 409);
    assert.match(res.body.error, /web developer/);
    assert.equal(gh.branches.has("content-draft"), true);
  });

  test("discard throws the draft away", async () => {
    await call(contentApi, "PUT", "/api/content", { user: ERIKA, body: { page: "home", text: { "hero.eyebrow": { en: "Oops" } } } });
    assert.equal((await call(draftApi, "DELETE", "/api/draft", { user: ERIKA })).status, 200);
    assert.equal(gh.branches.has("content-draft"), false);
    const status = await read(await call(draftApi, "GET", "/api/draft", { user: ERIKA }));
    assert.equal(status.body.hasDraft, false);
    assert.equal(home().text["hero.eyebrow"].en, "Social Media Marketing");
  });
});

describe("photos", () => {
  test("upload, use it on the page, preview it, publish it", async () => {
    const up = await read(await call(uploadApi, "POST", "/api/upload", { user: ERIKA, body: JPEG, headers: { "x-file-name": encodeURIComponent("Café Photo (1).JPG") } }));
    assert.equal(up.status, 201);
    assert.match(up.body.src, /^\/assets\/img\/uploads\/\d{4}-\d{2}\/cafe-photo-1-[0-9a-f]{6}\.jpg$/);
    assert.ok(gh.file("content-draft", `public${up.body.src}`));

    const before = home().images["hero.photo_1"];
    assert.equal(before.position, "center 75%");
    await call(contentApi, "PUT", "/api/content", {
      user: ERIKA,
      body: { page: "home", images: { "hero.photo_1": { src: up.body.src, width: 800, height: 1000, alt: { en: "New photo" } } } },
    });
    const img = home("content-draft").images["hero.photo_1"];
    assert.deepEqual(img, { src: up.body.src, width: 800, height: 1000, alt: { en: "New photo", es: before.alt.es } });

    const preview = await call(imageApi, "GET", `/api/image?src=${encodeURIComponent(up.body.src)}`, { user: ERIKA });
    assert.equal(preview.status, 200);
    assert.equal(preview.headers.get("content-type"), "image/jpeg");
    assert.deepEqual(new Uint8Array(await preview.arrayBuffer()), JPEG);
    assert.equal((await call(imageApi, "GET", "/api/image?src=/etc/passwd", { user: ERIKA })).status, 400);

    const status = await read(await call(draftApi, "GET", "/api/draft", { user: ERIKA }));
    assert.equal(status.body.photos, 1);
    await call(draftApi, "POST", "/api/draft", { user: ERIKA });
    assert.ok(gh.file("main", `public${up.body.src}`));
  });

  test("non-images and oversized files are refused", async () => {
    const text = new TextEncoder().encode("<svg onload=alert(1)>");
    assert.equal((await call(uploadApi, "POST", "/api/upload", { user: ERIKA, body: text })).status, 415);
    const big = new Uint8Array(4_000_001);
    big.set(JPEG);
    assert.equal((await call(uploadApi, "POST", "/api/upload", { user: ERIKA, body: big })).status, 413);
    assert.equal(gh.branches.has("content-draft"), false);
  });

  test("file type and name helpers", () => {
    assert.equal(imageType(JPEG), "jpg");
    assert.equal(imageType(new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d])), "png");
    assert.equal(imageType(new TextEncoder().encode("RIFF1234WEBPVP8 ")), "webp");
    assert.equal(imageType(new TextEncoder().encode("GIF89a")), "gif");
    assert.equal(imageType(new TextEncoder().encode("\0\0\0\x1cftypavif")), "avif");
    assert.equal(slug("../../Señora López.png"), "senora-lopez");
    assert.equal(slug(""), "photo");
  });
});

describe("history and restore", () => {
  test("lists a page's published versions and restores one as a draft of that page only", async () => {
    await call(contentApi, "PUT", "/api/content", { user: ERIKA, body: { page: "home", text: { "hero.eyebrow": { en: "Version A" } } } });
    await call(draftApi, "POST", "/api/draft", { user: ERIKA });
    await call(contentApi, "PUT", "/api/content", { user: ERIKA, body: { page: "home", text: { "hero.eyebrow": { en: "Version B" }, "hero.title": { en: "Title B" } } } });
    await call(contentApi, "PUT", "/api/content", { user: ERIKA, body: { page: "about", text: { "hero.eyebrow": { en: "About B" } } } });
    await call(draftApi, "POST", "/api/draft", { user: ERIKA });

    const history = await read(await call(historyApi, "GET", "/api/history?page=home", { user: ERIKA }));
    assert.deepEqual(history.body.versions.map((v) => v.message), ["Edit Home page: 2 texts", "Edit Home page: 1 text", "Initial"]);

    const versionA = history.body.versions[1];
    const res = await read(await call(historyApi, "POST", "/api/history", { user: ERIKA, body: { page: "home", sha: versionA.sha } }));
    assert.equal(res.status, 200);
    assert.equal(home("content-draft").text["hero.eyebrow"].en, "Version A");
    assert.equal(home("content-draft").text["hero.title"].en, "Fortune 500 Marketing.");
    assert.equal(home().text["hero.eyebrow"].en, "Version B"); // live until published
    assert.equal(JSON.parse(gh.file("content-draft", "src/content/pages/about.json")).text["hero.eyebrow"].en, "About B");
    const status = await read(await call(draftApi, "GET", "/api/draft", { user: ERIKA }));
    assert.deepEqual(status.body.pages, ["home"]);
    assert.match(status.body.saves[0].message, /^Restore Home page to the version of \d{4}-\d{2}-\d{2}$/);
  });

  test("restoring an old version keeps texts added since then", async () => {
    const initial = (await read(await call(historyApi, "GET", "/api/history?page=home", { user: ERIKA }))).body.versions[0];
    const withNewKey = home();
    withNewKey.text["new.key"] = { en: "Added later", es: "Añadido" };
    withNewKey.text["hero.eyebrow"].en = "Changed";
    gh.push("main", { "src/content/pages/home.json": serialize(withNewKey) });
    await call(historyApi, "POST", "/api/history", { user: ERIKA, body: { page: "home", sha: initial.sha } });
    assert.equal(home("content-draft").text["new.key"].en, "Added later");
    assert.equal(home("content-draft").text["hero.eyebrow"].en, "Social Media Marketing");
  });

  test("restoring a version from before buttons were editable keeps today's buttons", async () => {
    const initial = (await read(await call(historyApi, "GET", "/api/history?page=home", { user: ERIKA }))).body.versions[0];
    const old = home();
    delete old.buttons;
    old.text["hero.eyebrow"].en = "Old eyebrow";
    gh.push("main", { "src/content/pages/home.json": serialize(old) });
    const versions = (await read(await call(historyApi, "GET", "/api/history?page=home", { user: ERIKA }))).body.versions;
    const withoutButtons = versions.find((v) => v.sha !== initial.sha);
    gh.push("main", { "src/content/pages/home.json": pageFiles["src/content/pages/home.json"] });
    const res = await call(historyApi, "POST", "/api/history", { user: ERIKA, body: { page: "home", sha: withoutButtons.sha } });
    assert.equal(res.status, 200);
    assert.equal(home("content-draft").text["hero.eyebrow"].en, "Old eyebrow");
    assert.equal(home("content-draft").buttons["hero.button_1"].link, "contact");
  });

  test("versions from other files or made-up ids are refused", async () => {
    const res = await call(historyApi, "POST", "/api/history", { user: ERIKA, body: { page: "home", sha: "abcdef1" } });
    assert.equal(res.status, 404);
    assert.equal((await call(historyApi, "POST", "/api/history", { user: ERIKA, body: { page: "home", sha: "main" } })).status, 400);
  });
});

describe("business settings", () => {
  const settings = (ref = "main") => JSON.parse(gh.file(ref, SETTINGS_FILE));
  const put = (body, user = ERIKA) => call(settingsApi, "PUT", "/api/settings", { user, body });

  test("saves to the draft only, and the draft lists Business settings", async () => {
    const before = await read(await call(settingsApi, "GET", "/api/settings", { user: ERIKA }));
    assert.equal(before.body.source, "live");
    assert.equal(before.body.settings.phone, settings().phone);

    const res = await read(await put({
      phone: " (920) 555-0101 ",
      social: { instagram: "https://www.instagram.com/raizandreach/" },
      founder: { title: { es: "Fundadora y directora" } },
      area_served: ["Appleton, Wisconsin", "  ", "Appleton, Wisconsin", "Wisconsin"],
    }));
    assert.equal(res.status, 200);
    assert.equal(res.body.saved, true);
    const draft = settings("content-draft");
    assert.equal(draft.phone, "(920) 555-0101");
    assert.equal(draft.social.instagram, "https://www.instagram.com/raizandreach/");
    assert.equal(draft.social.facebook, settings().social.facebook);
    assert.deepEqual(draft.founder.title, { en: "Founder", es: "Fundadora y directora" });
    assert.deepEqual(draft.area_served, ["Appleton, Wisconsin", "Wisconsin"]);
    assert.equal(settings().phone, "920-784-5709"); // live until published

    const status = await read(await call(draftApi, "GET", "/api/draft", { user: ERIKA }));
    assert.deepEqual(status.body.pages, ["site"]);
    assert.equal(status.body.saves[0].message, "Edit Business settings: phone, social, founder, area_served");

    await call(draftApi, "POST", "/api/draft", { user: ERIKA });
    assert.equal(settings().phone, "(920) 555-0101");
  });

  test("an unchanged save makes no commit", async () => {
    const res = await read(await put({ phone: settings().phone }));
    assert.equal(res.body.saved, false);
    assert.equal(gh.branches.has("content-draft"), true);
    const status = await read(await call(draftApi, "GET", "/api/draft", { user: ERIKA }));
    assert.equal(status.body.saves.length, 0);
  });

  test("refuses invalid values with a clear message, and saves nothing", async () => {
    for (const [body, message] of [
      [{ email: "not an email" }, /isn't a valid email/],
      [{ phone: "call me" }, /doesn't look like a phone number/],
      [{ social: { instagram: "https://www.facebook.com/someone" } }, /isn't on instagram\.com/],
      [{ social: { tiktok: "http://tiktok.com/@x" } }, /should start with https/],
      [{ social: { twitter: "https://x.com/a" } }, /Unknown setting "social\.twitter"/],
      [{ logo: "x" }, /Unknown setting "logo"/],
      [{ area_served: [" "] }, /at least 1 line/],
      [{ name: "" }, /can't be empty/],
      [{ description: { en: "x".repeat(301) } }, /too long/],
      [{ honeybook: "javascript:alert(1)" }, /valid web address/],
      [{ founder: { linkedin: "https://evil.test/in/erika" } }, /isn't on linkedin\.com/],
    ]) {
      const res = await read(await put(body));
      assert.equal(res.status, 400, JSON.stringify(body));
      assert.match(res.body.error, message);
    }
    assert.equal(gh.file("content-draft", SETTINGS_FILE) ?? settingsText, settingsText);
  });

  test("strips markup from text, and allows clearing an optional profile", async () => {
    await put({ name: "Raíz & Reach <b>Marketing</b>", social: { linkedin: "" } });
    const draft = settings("content-draft");
    assert.equal(draft.name, "Raíz & Reach Marketing");
    assert.equal(draft.social.linkedin, "");
  });

  test("history lists and restores earlier versions of the settings", async () => {
    await put({ email: "new@example.com" });
    await call(draftApi, "POST", "/api/draft", { user: ERIKA });
    const history = await read(await call(historyApi, "GET", "/api/history?page=site", { user: ERIKA }));
    assert.deepEqual(history.body.versions.map((v) => v.message), ["Edit Business settings: email", "Initial"]);
    const res = await read(await call(historyApi, "POST", "/api/history", { user: ERIKA, body: { page: "site", sha: history.body.versions[1].sha } }));
    assert.equal(res.status, 200);
    assert.equal(settings("content-draft").email, JSON.parse(settingsText).email);
    const status = await read(await call(draftApi, "GET", "/api/draft", { user: ERIKA }));
    assert.match(status.body.saves[0].message, /^Restore Business settings to the version of /);
  });
});

describe("page SEO: link previews, focus phrase, hide from Google", () => {
  const put = (seo) => call(contentApi, "PUT", "/api/content", { user: ERIKA, body: { page: "home", seo } });

  test("saves share wording, focus phrase, share image and the hide switch", async () => {
    const res = await read(await put({
      share_title: { en: "  Big brands. Local heart.  " },
      share_description: { es: "Descripción para compartir" },
      focus: { en: "social media marketing", es: "marketing en redes sociales" },
      share_image: "/assets/img/uploads/2026-12/share-home-abc123.jpg",
      noindex: true,
    }));
    assert.equal(res.status, 200);
    const { seo } = home("content-draft");
    assert.equal(seo.share_title.en, "Big brands. Local heart.");
    assert.equal(seo.share_title.es, "");
    assert.equal(seo.share_description.es, "Descripción para compartir");
    assert.equal(seo.focus.es, "marketing en redes sociales");
    assert.equal(seo.share_image, "/assets/img/uploads/2026-12/share-home-abc123.jpg");
    assert.equal(seo.noindex, true);
    assert.equal(home().seo.noindex, false); // live until published

    // Back to the defaults: empty share text, default image, listed in Google again.
    await put({ share_title: { en: "" }, share_image: "", noindex: false });
    assert.equal(home("content-draft").seo.share_title.en, "");
    assert.equal(home("content-draft").seo.share_image, "");
    assert.equal(home("content-draft").seo.noindex, false);
  });

  test("refuses bad values; the Google title and description still can't be empty", async () => {
    for (const [seo, message] of [
      [{ title: { en: "" } }, /SEO title \(EN\) can't be empty/],
      [{ description: { es: " " } }, /Meta description \(ES\) can't be empty/],
      [{ noindex: "yes" }, /expected yes or no/],
      [{ share_image: "https://evil.test/x.jpg" }, /Share image: invalid file/],
      [{ share_image: "/assets/img/../../secret.jpg" }, /Share image: invalid file/],
      [{ focus: { en: "x".repeat(101) } }, /Focus phrase \(EN\) is too long/],
      [{ canonical: "x" }, /Unknown SEO field "canonical"/],
    ]) {
      const res = await read(await put(seo));
      assert.equal(res.status, 400, JSON.stringify(seo));
      assert.match(res.body.error, message);
    }
  });

  test("page files saved before these fields existed get empty defaults, and restore keeps a false switch", () => {
    const old = JSON.parse(pageFiles["src/content/pages/home.json"]);
    old.seo = { title: old.seo.title, description: old.seo.description };
    const parsed = parseContent(JSON.stringify(old), "old home");
    assert.deepEqual(parsed.seo.share_title, { en: "", es: "" });
    assert.equal(parsed.seo.share_image, "");
    assert.equal(parsed.seo.noindex, false);

    const current = JSON.parse(pageFiles["src/content/pages/home.json"]);
    current.seo.noindex = true;
    assert.equal(restoreValues(current, parsed).seo.noindex, false);
  });
});

describe("custom structured data", () => {
  const EVENT = JSON.stringify({
    "@context": "https://schema.org",
    "@type": "Event",
    name: "Workshop",
    startDate: "2027-03-04T18:00-06:00",
    location: { "@type": "Place", name: "Library", address: "Appleton, WI" },
  }, null, 2);
  const put = (user, custom_schema) => call(contentApi, "PUT", "/api/content", { user, body: { page: "home", seo: { custom_schema } } });

  test("Erika saves a valid Event block; clearing it works too", async () => {
    const res = await read(await put(ERIKA, `  ${EVENT}\n`));
    assert.equal(res.status, 200);
    assert.equal(home("content-draft").seo.custom_schema, EVENT); // stored trimmed, as typed
    assert.equal(home().seo.custom_schema, ""); // live until published
    await put(ERIKA, "");
    assert.equal(home("content-draft").seo.custom_schema, "");
  });

  test("other saves leave it alone; restoring an older version brings that version's block back", async () => {
    await put(ERIKA, EVENT);
    await call(draftApi, "POST", "/api/draft", { user: ERIKA });
    assert.equal((await call(contentApi, "PUT", "/api/content", { user: ERIKA, body: { page: "home", text: { "hero.eyebrow": { en: "Hi" } } } })).status, 200);
    assert.equal(home("content-draft").seo.custom_schema, EVENT);
    const versions = (await read(await call(historyApi, "GET", "/api/history?page=home", { user: ERIKA }))).body.versions;
    await call(historyApi, "POST", "/api/history", { user: ERIKA, body: { page: "home", sha: versions[1].sha } });
    assert.equal(home("content-draft").seo.custom_schema, ""); // the version before the block
  });

  test("refuses invalid JSON, HTML, a missing @type or @context, and big blocks", async () => {
    const big = JSON.stringify({ "@context": "https://schema.org", "@type": "Thing", description: "x".repeat(10_001) });
    for (const [value, message] of [
      ["{ \"@type\": \"Event\", }", /isn't valid JSON/],
      [`<script type="application/ld+json">${EVENT}</script>`, /contains HTML/],
      [JSON.stringify({ "@context": "https://schema.org", name: "No type" }), /Add an "@type"/],
      [JSON.stringify({ "@type": "Event" }), /"@context": "https:\/\/schema.org"/],
      [JSON.stringify({ "@context": "https://evil.test", "@type": "Event" }), /"@context"/],
      [JSON.stringify({ "@context": "https://schema.org", "@type": "Event", description: "<img src=x onerror=alert(1)>" }), /contains HTML/],
      ["[]", /list is empty/],
      ["42", /JSON object/],
      [big, /too long/],
      [{ "@type": "Event" }, /must be text/],
    ]) {
      const res = await read(await put(ERIKA, value));
      assert.equal(res.status, 400, String(value).slice(0, 60));
      assert.match(res.body.error, /^Custom structured data: /);
      assert.match(res.body.error, message);
    }
    assert.equal(home("content-draft").seo.custom_schema, ""); // nothing saved
  });

  test("lists and @graph blocks are accepted; a lone < in text is fine", () => {
    const list = JSON.stringify([
      { "@context": "https://schema.org", "@type": "VideoObject", name: "Intro", description: "Under < 2 minutes" },
      { "@context": "http://schema.org/", "@graph": [{ "@type": ["Event", "BusinessEvent"], name: "A" }] },
    ]);
    assert.deepEqual(checkCustomSchema(list).types, ["VideoObject", "Event", "BusinessEvent"]);
    assert.throws(() => checkCustomSchema(JSON.stringify({ "@context": "https://schema.org", "@graph": [{ name: "x" }] })), /item 1 of "@graph"/);
    assert.deepEqual(checkCustomSchema("   "), { text: "", types: [] });
  });
});

describe("hand-edited structured data", () => {
  const GRAPH = JSON.stringify({
    "@context": "https://schema.org",
    "@graph": [{ "@type": "Organization", "@id": "{{site}}/#organization", name: "Raíz & Reach Marketing", telephone: "+1-920-000-0000" }],
  }, null, 2);
  const put = (user, schema_override) => call(contentApi, "PUT", "/api/content", { user, body: { page: "home", seo: { schema_override } } });

  test("Erika saves one language; the other stays automatic; clearing goes back", async () => {
    assert.deepEqual(home().seo.schema_override, { en: "", es: "" });
    const res = await read(await put(ERIKA, { en: GRAPH }));
    assert.equal(res.status, 200);
    assert.equal(home("content-draft").seo.schema_override.en, GRAPH);
    assert.equal(home("content-draft").seo.schema_override.es, "");
    assert.equal(home().seo.schema_override.en, ""); // live until published
    await put(ERIKA, { en: "" });
    assert.equal(home("content-draft").seo.schema_override.en, "");
  });

  test("restoring an older version brings that version's code back", async () => {
    await put(ERIKA, { es: GRAPH });
    await call(draftApi, "POST", "/api/draft", { user: ERIKA });
    const versions = (await read(await call(historyApi, "GET", "/api/history?page=home", { user: ERIKA }))).body.versions;
    await call(historyApi, "POST", "/api/history", { user: ERIKA, body: { page: "home", sha: versions[1].sha } });
    assert.equal(home("content-draft").seo.schema_override.es, "");
  });

  test("refuses invalid code, unknown languages and more than 40 KB, naming the language", async () => {
    const big = JSON.stringify({ "@context": "https://schema.org", "@type": "Thing", description: "x".repeat(40_001) });
    for (const [value, message] of [
      [{ en: "{ \"@type\": " }, /^Edited structured data \(English\): This isn't valid JSON/],
      [{ es: JSON.stringify({ "@context": "https://schema.org", name: "x" }) }, /^Edited structured data \(Spanish\): Add an "@type"/],
      [{ en: `<script>${GRAPH}</script>` }, /contains HTML/],
      [{ en: big }, /too long \(41 KB; the limit is 40 KB\)/],
      [{ fr: GRAPH }, /unknown language "fr"/],
      [GRAPH, /expected English and\/or Spanish/],
    ]) {
      const res = await read(await put(ERIKA, value));
      assert.equal(res.status, 400, JSON.stringify(value).slice(0, 60));
      assert.match(res.body.error, message);
    }
    // 12 KB, the size of the largest generated graph, is fine here (the custom block's limit is 10 KB).
    const services = JSON.stringify({ "@context": "https://schema.org", "@type": "Thing", description: "x".repeat(12_000) });
    assert.equal((await put(ERIKA, { en: services })).status, 200);
    await put(ERIKA, { en: "" });
  });

  test("the site's address is stored as {{site}} and put back for any domain", () => {
    const origin = "https://raiz-and-reach-marketing.vercel.app";
    const shown = `{"@id":"${origin}/#organization","url":"${origin}/","logo":"${origin}/assets/img/logo.png","sameAs":["https://www.facebook.com/x"]}`;
    const stored = siteToToken(shown, origin + "/");
    assert.equal(stored, '{"@id":"{{site}}/#organization","url":"{{site}}/","logo":"{{site}}/assets/img/logo.png","sameAs":["https://www.facebook.com/x"]}');
    assert.equal(tokenToSite(stored, origin), shown);
    assert.match(tokenToSite(stored, "https://raizandreachmarketing.com/"), /"@id":"https:\/\/raizandreachmarketing\.com\/#organization"/);
  });
});

describe("header and footer", () => {
  const layout = (ref = "content-draft") => JSON.parse(gh.file(ref, LAYOUT_FILE));
  const put = (body) => call(contentApi, "PUT", "/api/content", { user: ERIKA, body: { page: "layout", ...body } });

  test("the editor loads them like a page, without SEO", async () => {
    const res = await read(await call(contentApi, "GET", "/api/content?page=layout", { user: ERIKA }));
    assert.equal(res.status, 200);
    assert.equal(res.body.content.text["nav.about"].en, "About");
    assert.equal(res.body.content.images["footer.logo"].width, 308);
    assert.equal(res.body.content.seo, undefined);
  });

  test("menu text and a logo are saved as a draft of the header and footer only", async () => {
    const res = await read(await put({
      text: { "nav.about": { en: "About Me" }, "label.follow_us": { es: "Sígueme" } },
      images: { "footer.logo": { src: "/assets/img/uploads/new-logo.png", width: 600, height: 600 } },
    }));
    assert.equal(res.status, 200);
    assert.equal(layout().text["nav.about"].en, "About Me");
    assert.equal(layout().text["nav.about"].es, "Sobre mí");
    assert.equal(layout().text["label.follow_us"].es, "Sígueme");
    assert.equal(layout().images["footer.logo"].src, "/assets/img/uploads/new-logo.png");
    assert.equal(gh.file("content-draft", "src/content/pages/home.json"), pageFiles["src/content/pages/home.json"]);
    const status = (await read(await call(draftApi, "GET", "/api/draft", { user: ERIKA }))).body;
    assert.equal(status.saves[0].message, "Edit Header & footer: 2 texts, 1 photo");
    assert.deepEqual(status.pages, ["layout"]);
  });

  test("SEO fields, unknown keys and empty text are refused", async () => {
    assert.equal((await put({ seo: { title: { en: "x" } } })).status, 400);
    assert.equal((await put({ text: { "nav.blog": { en: "Blog" } } })).status, 400);
    assert.equal((await put({ text: { "nav.home": { en: " " } } })).status, 400);
  });

  test("a draft started before the file existed still loads and saves it", async () => {
    // An old draft branch without layout.json (made before it was added).
    await call(contentApi, "PUT", "/api/content", { user: ERIKA, body: { page: "home", text: { "hero.eyebrow": { en: "Hi" } } } });
    gh.push("content-draft", { [LAYOUT_FILE]: null });
    assert.equal(gh.file("content-draft", LAYOUT_FILE), undefined);
    const res = await read(await call(contentApi, "GET", "/api/content?page=layout", { user: ERIKA }));
    assert.equal(res.status, 200);
    assert.equal(res.body.content.text["nav.home"].en, "Home");
    assert.equal((await put({ text: { "nav.home": { en: "Start" } } })).status, 200);
    assert.equal(layout().text["nav.home"].en, "Start");
  });

  test("history and restore work for them", async () => {
    await put({ text: { "footer.company": { en: "About us" } } });
    await call(draftApi, "POST", "/api/draft", { user: ERIKA });
    assert.equal(layout("main").text["footer.company"].en, "About us");
    const versions = (await read(await call(historyApi, "GET", "/api/history?page=layout", { user: ERIKA }))).body.versions;
    assert.ok(versions.length >= 2);
    const res = await read(await call(historyApi, "POST", "/api/history", { user: ERIKA, body: { page: "layout", sha: versions[1].sha } }));
    assert.equal(res.status, 200);
    assert.equal(layout().text["footer.company"].en, "Company");
  });
});

describe("contact form", () => {
  const HOOK = "https://n8n.example.com/webhook/raiz-reach-contact";
  const MESSAGE = { name: "Ana López", email: "ana@example.com", phone: "920-555-0100", message: "Hola!\n\nI need help with Instagram.", lang: "es", page: "/es/about", website: "" };
  let hooked;
  const send = (body, ip) => call(contactApi, "POST", "/api/contact", { body, ip });
  const withHook = (answer = () => new Response("{}", { status: 200 })) => {
    process.env.CONTACT_WEBHOOK_URL = HOOK;
    process.env.CONTACT_WEBHOOK_SECRET = "s3cret";
    hooked = [];
    const github = globalThis.fetch;
    globalThis.fetch = async (url, init) => {
      if (String(url) !== HOOK) return github(url, init);
      hooked.push({ headers: init.headers, body: JSON.parse(init.body) });
      return answer();
    };
  };
  beforeEach(() => {
    delete process.env.CONTACT_WEBHOOK_URL;
    delete process.env.CONTACT_WEBHOOK_SECRET;
  });

  test("a message goes to the n8n webhook with the secret, the business email and the visitor's details", async () => {
    withHook();
    const res = await read(await send(MESSAGE, "2.2.2.1"));
    assert.deepEqual(res, { status: 200, body: { sent: true } });
    assert.equal(hooked.length, 1);
    assert.equal(hooked[0].headers["X-Contact-Secret"], "s3cret");
    const b = hooked[0].body;
    assert.equal(b.to, JSON.parse(settingsText).email);
    assert.equal(b.name, "Ana López");
    assert.equal(b.email, "ana@example.com");
    assert.equal(b.message, "Hola!\n\nI need help with Instagram.");
    assert.equal(b.lang, "es");
    assert.equal(b.page, "/es/about");
    assert.equal(b.site, SITE);
    assert.equal(b.website, undefined);
  });

  test("GET says whether the form is connected, without the settings", async () => {
    assert.deepEqual((await read(await call(contactApi, "GET", "/api/contact"))).body, { configured: false });
    withHook();
    const res = await read(await call(contactApi, "GET", "/api/contact"));
    assert.deepEqual(res.body, { configured: true });
  });

  test("not set up, or n8n down: the page is told to open the email app instead", async () => {
    let res = await read(await send(MESSAGE, "2.2.2.2"));
    assert.equal(res.status, 503);
    assert.equal(res.body.fallback, true);
    withHook(() => new Response("no", { status: 500 }));
    res = await read(await send(MESSAGE, "2.2.2.2"));
    assert.equal(res.status, 502);
    assert.equal(res.body.fallback, true);
  });

  test("bots (hidden field filled in) are dropped quietly; bad messages and other sites are refused", async () => {
    withHook();
    assert.equal((await read(await send({ ...MESSAGE, website: "http://spam.example" }, "2.2.2.3"))).body.sent, true);
    assert.equal(hooked.length, 0);
    assert.equal((await send({ ...MESSAGE, email: "not-an-email" }, "2.2.2.3")).status, 400);
    assert.equal((await send({ ...MESSAGE, message: "  " }, "2.2.2.3")).status, 400);
    assert.equal((await send({ ...MESSAGE, message: "x".repeat(5001) }, "2.2.2.3")).status, 400);
    assert.equal((await call(contactApi, "POST", "/api/contact", { body: MESSAGE, origin: "https://evil.example", ip: "2.2.2.3" })).status, 403);
    assert.equal(hooked.length, 0);
  });

  test("one visitor can send 5 messages in 10 minutes", async () => {
    withHook();
    for (let i = 0; i < 5; i++) assert.equal((await send(MESSAGE, "2.2.2.4")).status, 200);
    assert.equal((await send(MESSAGE, "2.2.2.4")).status, 429);
    assert.equal((await send(MESSAGE, "2.2.2.5")).status, 200);
  });
});
