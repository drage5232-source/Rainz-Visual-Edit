// Checks that every old WordPress address (scripts/old-urls.json) lands on the right page of a live site.
// Each step must be a permanent redirect (301 or 308) and the last answer must be 200.
//   node scripts/check-redirects.mjs https://raizandreachmarketing.com
import { readFileSync } from "node:fs";

const base = (process.argv[2] ?? "").replace(/\/$/, "");
if (!/^https?:\/\//.test(base)) {
  console.error("Usage: node scripts/check-redirects.mjs https://raizandreachmarketing.com");
  process.exit(2);
}
const { urls } = JSON.parse(readFileSync(new URL("./old-urls.json", import.meta.url), "utf8"));

async function follow(path) {
  let url = new URL(path, base);
  const steps = [];
  for (let i = 0; i < 6; i++) {
    const res = await fetch(url, { redirect: "manual" });
    steps.push(res.status);
    const next = res.headers.get("location");
    if (!next || res.status < 300 || res.status >= 400) return { url, steps, status: res.status };
    url = new URL(next, url);
  }
  return { url, steps, status: 0 };
}

let failed = 0;
for (const [old, want] of Object.entries(urls)) {
  const { url, steps, status } = await follow(old);
  // /admin is the editor login; it answers through a rewrite, so it only has to load.
  const got = url.pathname + url.hash;
  const hops = steps.slice(0, -1);
  const ok = url.origin === new URL(base).origin && got === want && status === 200 && hops.every((s) => s === 301 || s === 308);
  if (!ok) failed++;
  console.log(`${ok ? "ok  " : "FAIL"} ${old} -> ${got} (${steps.join(" > ")})${ok ? "" : `  expected ${want}`}`);
}
console.log(failed ? `\n${failed} of ${Object.keys(urls).length} failed` : `\nAll ${Object.keys(urls).length} old addresses land on the right page.`);
process.exit(failed ? 1 : 0);
