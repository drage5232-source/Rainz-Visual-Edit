// Custom structured data (advanced): one extra JSON-LD block per page for things the site doesn't
// describe on its own, such as an Event or a VideoObject. The API refuses anything that isn't a
// schema.org block; the editor runs the same check as you type, so it shows the same messages.
// Plain JavaScript with no Node imports, so both the API and the editor's browser code can use it.

export const CUSTOM_SCHEMA_MAX = 10_000; // bytes
/** A page's hand-edited structured data replaces the generated one, which runs to about 12 KB. */
export const SCHEMA_OVERRIDE_MAX = 40_000; // bytes
/**
 * Hand-edited structured data is stored with the site's address replaced by this placeholder, so
 * it follows the site when it moves to another domain. The editor shows the real address.
 */
export const SITE_TOKEN = "{{site}}";
const CONTEXT = /^https?:\/\/schema\.org\/?$/;
// A tag or comment: "<script", "</", "<!--", "<?". A lone "<" in text ("under < $100") is fine.
const HTML = /<\s*[a-z!/?]/i;

const isObject = (v) => Boolean(v) && typeof v === "object" && !Array.isArray(v);
const hasType = (t) =>
  (typeof t === "string" && t.trim() !== "") || (Array.isArray(t) && t.length > 0 && t.every((x) => typeof x === "string" && x.trim() !== ""));

/**
 * Check a custom block. Accepts "" (none), one object, a list of objects, or an object with a
 * "@graph" list. Each object needs "@context": "https://schema.org" and every item an "@type".
 * @param {unknown} value
 * @param {{ max?: number }} [options] size limit in bytes (default 10 KB)
 * @returns {{ text: string, types: string[] }} the block as stored (trimmed) and its types
 * @throws {Error} with a message for the editor
 */
export function checkCustomSchema(value, { max = CUSTOM_SCHEMA_MAX } = {}) {
  if (typeof value !== "string") throw new Error("Structured data must be text.");
  const text = value.trim();
  if (!text) return { text: "", types: [] };
  const size = new TextEncoder().encode(text).length;
  if (size > max) throw new Error(`It's too long (${Math.ceil(size / 1000)} KB; the limit is ${max / 1000} KB).`);
  if (HTML.test(text)) throw new Error("It contains HTML (such as a <script> tag). Paste only the JSON that goes inside the tag.");
  let data;
  try {
    data = JSON.parse(text);
  } catch (err) {
    throw new Error(`This isn't valid JSON: ${err instanceof Error ? err.message : String(err)}`);
  }
  const blocks = Array.isArray(data) ? data : [data];
  if (!blocks.length) throw new Error("The list is empty.");
  const types = [];
  blocks.forEach((block, i) => {
    const where = blocks.length > 1 ? ` (block ${i + 1})` : "";
    if (!isObject(block)) throw new Error(`Each block must be a JSON object: { ... }${where}.`);
    if (typeof block["@context"] !== "string" || !CONTEXT.test(block["@context"]))
      throw new Error(`Add "@context": "https://schema.org"${where}.`);
    const graph = block["@graph"];
    if (graph !== undefined && (!Array.isArray(graph) || !graph.length)) throw new Error(`"@graph" must be a list of items${where}.`);
    (graph ?? [block]).forEach((item, j) => {
      const at = graph ? ` (item ${j + 1} of "@graph"${where ? `, ${where.slice(2, -1)}` : ""})` : where;
      if (!isObject(item)) throw new Error(`Each item must be a JSON object: { ... }${at}.`);
      if (!hasType(item["@type"])) throw new Error(`Add an "@type", for example "Event"${at}.`);
      types.push(...[item["@type"]].flat());
    });
  });
  return { text, types };
}

/** The site's address (e.g. https://raizandreachmarketing.com) becomes the placeholder, for storing. */
export const siteToToken = (text, origin) => (origin ? text.split(origin.replace(/\/$/, "")).join(SITE_TOKEN) : text);
/** The placeholder becomes the site's address again, for the editor and the built page. */
export const tokenToSite = (text, origin) => text.split(SITE_TOKEN).join(origin.replace(/\/$/, ""));
