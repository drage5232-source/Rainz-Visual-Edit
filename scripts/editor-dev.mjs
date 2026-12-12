// Try the site editor locally, without Vercel or GitHub:
//
//   npm run build && npm run editor:dev       then open http://localhost:4400/admin
//
// Serves the built site (dist/, or the folder given as the first argument) and runs the real
// api/ functions against an in-memory fake GitHub that starts with src/content/pages/*.json and src/content/site.json.
// Log in with dev@example.com / dev-password (advanced SEO access) or basic@example.com / dev-password. Nothing is saved: restarting starts over, and
// Publish doesn't rebuild the pages (the editor still shows the published content).
import { randomBytes } from "node:crypto";
import { readdirSync, readFileSync, statSync } from "node:fs";
import { createServer } from "node:http";
import { extname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { hashPassword } from "../api/_lib/auth.js";
import { FakeGitHub } from "../tests/fake-github.js";

const ROOT = fileURLToPath(new URL("..", import.meta.url));
const DIST = resolve(process.argv[2] ?? join(ROOT, "dist"));
const PORT = Number(process.env.PORT ?? 4400);
const ACCOUNT = { name: "Dev", email: "dev@example.com", password: "dev-password" };
// A second account without advanced SEO access, to see the editor as most editors do.
const BASIC = { name: "Basic", email: "basic@example.com", password: "dev-password" };

const pagesDir = join(ROOT, "src/content/pages");
const files = Object.fromEntries(
  readdirSync(pagesDir).map((f) => [`src/content/pages/${f}`, readFileSync(join(pagesDir, f), "utf8").replace(/\r\n/g, "\n")]),
);
files["src/content/site.json"] = readFileSync(join(ROOT, "src/content/site.json"), "utf8").replace(/\r\n/g, "\n");
const github = new FakeGitHub("dev/site", files);
globalThis.fetch = github.fetch;
Object.assign(process.env, {
  GITHUB_TOKEN: "test-token",
  GITHUB_REPO: "dev/site",
  SESSION_SECRET: randomBytes(32).toString("hex"),
  EDITORS: JSON.stringify([
    { name: ACCOUNT.name, email: ACCOUNT.email, hash: await hashPassword(ACCOUNT.password), advanced: true },
    { name: BASIC.name, email: BASIC.email, hash: await hashPassword(BASIC.password) },
  ]),
});

const TYPES = {
  ".html": "text/html; charset=utf-8", ".css": "text/css", ".js": "text/javascript", ".json": "application/json",
  ".png": "image/png", ".jpg": "image/jpeg", ".jpeg": "image/jpeg", ".webp": "image/webp", ".svg": "image/svg+xml",
  ".ico": "image/x-icon", ".woff2": "font/woff2",
};

/** Like Vercel's cleanUrls: /about -> about.html, / -> index.html, /es -> es.html. */
function staticFile(pathname) {
  const clean = decodeURIComponent(pathname).replace(/\/+$/, "") || "/index";
  for (const candidate of [clean, `${clean}.html`, join(clean, "index.html")]) {
    const p = join(DIST, candidate);
    if (p.startsWith(DIST) && statSync(p, { throwIfNoEntry: false })?.isFile()) return p;
  }
  return null;
}

createServer(async (req, res) => {
  const url = new URL(req.url, `http://${req.headers.host}`);
  try {
    const api = /^\/api\/(\w+)$/.exec(url.pathname);
    if (api) {
      const mod = await import(`../api/${api[1]}.js`).catch(() => null);
      if (!mod) return res.writeHead(404).end();
      const chunks = [];
      for await (const c of req) chunks.push(c);
      const body = chunks.length ? Buffer.concat(chunks) : undefined;
      const request = new Request(url, { method: req.method, headers: req.headers, body: ["GET", "HEAD"].includes(req.method) ? undefined : body });
      const response = await mod.default.fetch(request);
      const headers = {};
      response.headers.forEach((v, k) => { if (k !== "set-cookie") headers[k] = v; });
      const cookies = response.headers.getSetCookie();
      if (cookies.length) headers["set-cookie"] = cookies;
      res.writeHead(response.status, headers);
      return res.end(Buffer.from(await response.arrayBuffer()));
    }
    // Edit-mode addresses, as in vercel.json: /admin is the home page for editors and the login
    // page for everyone else; /admin/about is /about for editors and redirects for everyone else.
    let path = url.pathname;
    const editor = /(?:^|;\s*)rr_editor=1(?:;|$)/.test(req.headers.cookie ?? "");
    const redirect = (to) => res.writeHead(307, { location: to + url.search }).end();
    if (path === "/editor-login") return redirect("/admin");
    if (path === "/admin") path = editor ? "/" : "/editor-login";
    else if (path.startsWith("/admin/")) {
      if (!editor) return redirect(path.slice("/admin".length));
      path = path.slice("/admin".length);
    }
    const file = staticFile(path);
    if (!file) return res.writeHead(404, { "content-type": "text/plain" }).end("Not found");
    res.writeHead(200, { "content-type": TYPES[extname(file)] ?? "application/octet-stream" });
    res.end(readFileSync(file));
  } catch (err) {
    console.error(err);
    res.writeHead(500).end(String(err));
  }
}).listen(PORT, () => {
  console.log(`Site editor (fake GitHub): http://localhost:${PORT}/admin  ->  ${ACCOUNT.email} / ${ACCOUNT.password}`);
  console.log(`Serving ${DIST}`);
});
