// The built site's SEO output: structured data on every page, sitemap, robots.txt, the 404 page and
// the redirects. Reads dist/, so run `npm run build` first; skipped when there is no build.
import assert from "node:assert/strict";
import { existsSync, readFileSync, readdirSync, statSync } from "node:fs";
import { join } from "node:path";
import { describe, test } from "node:test";
import { tokenToSite } from "../api/_lib/custom-schema.js";

const DIST = new URL("../dist/", import.meta.url);
const built = existsSync(new URL("index.html", DIST));
const read = (path) => readFileSync(new URL(path, DIST), "utf8");

function htmlFiles(dir = DIST.pathname.replace(/^\/([A-Za-z]:)/, "$1"), base = "") {
  return readdirSync(dir).flatMap((name) => {
    const full = join(dir, name);
    if (statSync(full).isDirectory()) return name.startsWith("_") || name === "assets" ? [] : htmlFiles(full, `${base}${name}/`);
    return name.endsWith(".html") ? [`${base}${name}`] : [];
  });
}

const PAGES = ["index.html", "about/index.html", "services/index.html", "pricing/index.html", "faqs/index.html", "contact/index.html"];
const ALL_PAGES = [...PAGES, ...PAGES.map((p) => `es/${p}`)];
const SCRIPT = /<script type="application\/ld\+json">([\s\S]*?)<\/script>/g;

describe("site SEO output", { skip: !built && "no build in dist/" }, () => {
  test("every page has exactly one valid JSON-LD graph whose links resolve", () => {
    for (const page of ALL_PAGES) {
      const scripts = [...read(page).matchAll(SCRIPT)].map((m) => m[1]);
      // The generated graph, plus the page's custom block when the editor added one.
      const key = page.replace(/^es\//, "").replace(/\/?index\.html$/, "") || "home";
      const seo = JSON.parse(readFileSync(new URL(`../src/content/pages/${key}.json`, import.meta.url), "utf8")).seo;
      const custom = seo.custom_schema ?? "";
      const override = seo.schema_override?.[page.startsWith("es") ? "es" : "en"]?.trim() ?? "";
      assert.equal(scripts.length, custom.trim() ? 2 : 1, `${page}: ld+json scripts`);
      for (const s of scripts) assert.ok(!/[<>]/.test(s), `${page}: < and > are escaped inside the script`);
      if (custom.trim()) assert.deepEqual(JSON.parse(scripts[1]), JSON.parse(custom), `${page}: custom block as saved`);
      const data = JSON.parse(scripts[0]);
      // Edited by hand in the editor: used as saved, with the site's address filled in.
      if (override) {
        const site = new URL(read(page).match(/rel="canonical" href="([^"]+)"/)[1]).origin;
        assert.deepEqual(data, JSON.parse(tokenToSite(override, site)), `${page}: hand-edited structured data as saved`);
        continue;
      }
      assert.equal(data["@context"], "https://schema.org");
      const graph = data["@graph"];
      // Every node that defines an @id (has more than just the @id), at any depth.
      const ids = new Set();
      JSON.stringify(graph, (key, value) => {
        if (value && typeof value === "object" && value["@id"] && Object.keys(value).length > 1) ids.add(value["@id"]);
        return value;
      });
      const refs = JSON.stringify(graph).match(/\{"@id":"[^"]+"\}/g) ?? [];
      for (const ref of refs) {
        const id = JSON.parse(ref)["@id"];
        // Service ids are defined on the Services page; everything else must be in this graph.
        if (!id.includes("/services#")) assert.ok(ids.has(id), `${page}: ${id} is defined`);
      }
      const types = graph.map((n) => n["@type"]);
      for (const t of ["Organization", "Person", "WebSite"]) assert.ok(types.includes(t), `${page}: has ${t}`);
      const org = graph.find((n) => n["@type"] === "Organization");
      assert.equal(org.name, "Raíz & Reach Marketing");
      assert.ok(org.logo.width >= 112 && org.logo.width === org.logo.height, "square logo of at least 112px");
      assert.ok(org.sameAs.length >= 3);
      const isHome = page === "index.html" || page === "es/index.html";
      assert.equal(types.includes("BreadcrumbList"), !isHome, `${page}: breadcrumbs on inner pages only`);
    }
  });

  test("page-specific nodes are filled from the content", () => {
    const graph = (page) => JSON.parse([...read(page).matchAll(SCRIPT)][0][1])["@graph"];
    const faq = graph("faqs/index.html").find((n) => n["@type"] === "FAQPage");
    assert.equal(faq.mainEntity.length, 7);
    for (const q of faq.mainEntity) assert.ok(q.name && q.acceptedAnswer.text && !q.acceptedAnswer.text.includes("**"));
    assert.equal(graph("services/index.html").filter((n) => n["@type"] === "Service").length, 6);
    const prices = graph("pricing/index.html").find((n) => n["@id"]?.endsWith("#webpage")).mainEntity.itemListElement;
    assert.deepEqual(prices.map((o) => o.priceSpecification.minPrice), [125, 250, 450]);
    assert.equal(graph("es/about/index.html").find((n) => n["@type"] === "AboutPage").inLanguage, "es");
  });

  test("sitemap lists all 12 pages with their language alternates", () => {
    const xml = read("sitemap.xml");
    assert.equal((xml.match(/<url>/g) ?? []).length, 12);
    assert.equal((xml.match(/hreflang="x-default"/g) ?? []).length, 12);
    assert.ok(!/admin|editor-login|404/.test(xml));
  });

  test("robots.txt allows the site, blocks the editor, and points to the sitemap", () => {
    const robots = read("robots.txt");
    assert.match(robots, /^Disallow: \/admin$/m);
    assert.match(robots, /^Disallow: \/api\/$/m);
    assert.match(robots, /^Sitemap: https:\/\/.+\/sitemap\.xml$/m);
  });

  test("link preview tags match on every page, and no listed page is hidden from Google", () => {
    const sitemap = read("sitemap.xml");
    for (const page of ALL_PAGES) {
      const html = read(page);
      const meta = (attr, name) => html.match(new RegExp(`<meta ${attr}="${name}" content="([^"]*)"`))?.[1];
      assert.ok(meta("property", "og:title"), `${page}: og:title`);
      assert.equal(meta("name", "twitter:title"), meta("property", "og:title"), `${page}: twitter:title`);
      assert.equal(meta("name", "twitter:image"), meta("property", "og:image"), `${page}: twitter:image`);
      const listed = sitemap.includes(`<loc>${html.match(/rel="canonical" href="([^"]+)"/)?.[1]}</loc>`);
      assert.equal(listed, !html.includes('content="noindex"'), `${page}: in the sitemap exactly when not hidden`);
    }
  });

  test("photos list smaller copies that exist; fonts are served from this site", () => {
    let copies = 0;
    for (const page of ALL_PAGES) {
      const html = read(page);
      assert.ok(!html.includes("fonts.googleapis.com") && !html.includes("fonts.gstatic.com"), `${page}: no Google Fonts`);
      for (const m of html.matchAll(/<link rel="preload" href="([^"]+)" as="font"/g)) assert.ok(existsSync(new URL(m[1].slice(1), DIST)), `${page}: ${m[1]}`);
      for (const img of html.match(/<img\b[^>]*data-edit-image[^>]*>/g) ?? []) {
        // Logos (header, footer) stay as they are; photos and uploads get smaller copies.
        if (!/\bsrc="\/assets\/img\/(photos|uploads)\//.test(img)) continue;
        const srcset = /srcset="([^"]+)"/.exec(img)?.[1];
        assert.ok(srcset, `${page}: photo without srcset: ${img.slice(0, 90)}`);
        assert.match(img, /\bsizes="[^"]+"/, `${page}: srcset needs sizes`);
        for (const entry of srcset.split(", ")) {
          const [file, w] = entry.split(" ");
          assert.match(w, /^\d+w$/);
          assert.ok(existsSync(new URL(file.slice(1), DIST)), `${page}: missing ${file}`);
          copies++;
        }
      }
    }
    assert.ok(copies > 0);
  });

  test("every page has exactly one main heading (h1) and every photo has a description", () => {
    for (const page of ALL_PAGES) {
      const html = read(page).replace(/<script[\s\S]*?<\/script>/g, "");
      assert.equal((html.match(/<h1[\s>]/g) ?? []).length, 1, `${page}: one h1`);
      for (const img of html.match(/<img\b[^>]*>/g) ?? []) assert.match(img, /\balt(="|[\s>])/, `${page}: ${img.slice(0, 80)}`);
    }
  });

  test("contact forms go to the business email, not to an address the site can't receive", () => {
    const email = JSON.parse(readFileSync(new URL("../src/content/site.json", import.meta.url), "utf8")).email;
    let forms = 0;
    for (const page of ALL_PAGES) {
      for (const form of read(page).match(/<form\b[^>]*>/g) ?? []) {
        assert.match(form, new RegExp(`action="mailto:${email.replace(/[.]/g, "\\.")}"`), `${page}: ${form}`);
        assert.match(form, /data-mailto-form/, `${page}: handled by main.js`);
        forms++;
      }
    }
    assert.ok(forms > 0);
  });

  test("404 page is kept out of search results", () => {
    const html = read("404.html");
    assert.match(html, /<meta name="robots" content="noindex">/);
    assert.ok(!html.includes('rel="canonical"') && !html.includes("ld+json"));
  });

  test("every built page has one canonical, except the 404 and login pages", () => {
    for (const page of htmlFiles()) {
      const n = (read(page).match(/rel="canonical"/g) ?? []).length;
      assert.equal(n, ["404.html", "editor-login/index.html"].includes(page) ? 0 : 1, page);
    }
  });
});

test("every page has the old site's Google tag, only for the live domain", { skip: (!built || process.env.GOOGLE_TAG_ID) && "built with another tag ID" }, () => {
  for (const page of ALL_PAGES) {
    const html = read(page);
    assert.match(html, /(?:const|let) id = "GT-W62LN2WT"/, page);
    assert.match(html, /(?:const|let) hosts = \["raizandreachmarketing\.com","www\.raizandreachmarketing\.com"\]/, page);
    assert.match(html, /hosts\.includes\(location\.hostname\)/, page);
    if (!process.env.SITE_URL) assert.match(html, /rel="canonical" href="https:\/\/raizandreachmarketing\.com\//, page);
  }
  assert.doesNotMatch(read("404.html"), /vercel\.app/);
});

test("every old WordPress address redirects permanently to a page that exists", { skip: !built && "no build in dist/" }, () => {
  // Follows vercel.json the way Vercel does: the slash added first (trailingSlash: true, not for
  // files), then redirects in order.
  const config = JSON.parse(readFileSync(new URL("../vercel.json", import.meta.url), "utf8"));
  const { redirects, rewrites } = config;
  assert.equal(config.trailingSlash, true);
  const { urls } = JSON.parse(readFileSync(new URL("../scripts/old-urls.json", import.meta.url), "utf8"));
  const pattern = (source) =>
    new RegExp(`^${source.replace(/\/:path\*/g, "(?:/[^/]+)*").replace(/\/:path\+/g, "(?:/[^/]+)+")}$`);
  const plain = (r) => !r.has && !r.missing;
  const served = (path) => {
    const target = rewrites.find((r) => plain(r) && r.source === path)?.destination ?? path;
    const file = /\.\w+$/.test(target) ? target.slice(1) : `${target.slice(1)}index.html`;
    return existsSync(new URL(file, DIST));
  };
  for (const [old, want] of Object.entries(urls)) {
    let path = old.endsWith("/") || /\.\w+$/.test(old) ? old : `${old}/`;
    let hash = "";
    for (let hops = 0; hops < 5; hops++) {
      const r = redirects.find((x) => plain(x) && pattern(x.source).test(path));
      if (!r) break;
      assert.equal(r.permanent, true, `${r.source} is a permanent redirect`);
      [path, hash = ""] = r.destination.split("#");
      hash &&= `#${hash}`;
    }
    assert.equal(path + hash, want, `${old} lands on ${want}`);
    assert.ok(served(path), `${want} exists in the build`);
  }
});

test("the pages and editor call the API at its slash address (no redirect hop)", { skip: !built && "no build in dist/" }, () => {
  // vercel.json has trailingSlash: true, so /api/session would first redirect to /api/session/.
  const files = [...htmlFiles(), ...readdirSync(new URL("_astro/", DIST)).filter((f) => f.endsWith(".js")).map((f) => `_astro/${f}`)];
  const found = files.flatMap((f) => [...read(f).matchAll(/["'`]\/api\/([a-z]+)(?=["'`?])/g)].map((m) => `${f}: /api/${m[1]}`));
  assert.deepEqual(found, []);
  assert.ok(files.some((f) => read(f).includes("/api/session/")), "the login page calls /api/session/");
});
