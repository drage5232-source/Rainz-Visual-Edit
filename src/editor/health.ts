// SEO check: one list of issues across every page and both languages, from the draft (with this page's
// unsaved edits), each with a "Go there" button. Three levels:
//   fix      something search engines or screen readers will miss (empty title, photo without a description)
//   improve  worth changing (length, the same title on two pages, a hidden page, focus phrase not in the title)
//   check    may be fine (text that's the same in English and Spanish): "It's fine" hides it on this computer
import type { Editor } from "./editor";
import { loadAll, PAGE_KEYS, type AllContent } from "./drafts";
import { goTo, type Target } from "./goto";
import { LANG_NAMES, PAGE_NAMES, type Lang } from "./model";
import { closePanel, h, panel } from "./ui";
import type { PageKey } from "../lib/site";

type Level = "fix" | "improve" | "check";
export interface Issue {
  id: string;
  level: Level;
  page: PageKey | "site";
  lang?: Lang;
  message: string;
  target: Target;
}

const LANGS: Lang[] = ["en", "es"];
const TITLE: [number, number] = [30, 60];
const DESCRIPTION: [number, number] = [70, 155];
const OK_KEY = "rr-seo-ok";
const LEVELS: Record<Level, string> = { fix: "To fix", improve: "To improve", check: "To check" };

const norm = (s: string) => s.normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/\*\*/g, "").toLowerCase().replace(/\s+/g, " ").trim();
/** Text with at least two real words: numbers, prices and single names don't count as "untranslated". */
const wordy = (s: string) => (s.match(/\p{L}{3,}/gu) ?? []).length >= 2;

/** Every issue in the content. Exported for the tests. */
export function findIssues(all: AllContent): Issue[] {
  const issues: Issue[] = [];
  const add = (level: Level, page: PageKey, lang: Lang, open: string, id: string, message: string) =>
    issues.push({ id: `${page}:${lang}:${id}`, level, page, lang, message, target: { page, lang, open } });

  for (const page of PAGE_KEYS) {
    const c = all.pages[page];
    if (c.seo.noindex) add("improve", page, "en", "seo", "noindex", "Hidden from Google: this page isn't in search results.");
    for (const l of LANGS) {
      const length = (v: string, [min, max]: [number, number], what: string, id: string) => {
        const n = v.trim().length;
        if (!n) add("fix", page, l, "seo", id, `${what} is empty.`);
        else if (n > max) add("improve", page, l, "seo", id, `${what} is ${n} characters; Google shows about ${max}.`);
        else if (n < min) add("improve", page, l, "seo", id, `${what} is short (${n} characters); aim for ${min}–${max}.`);
      };
      length(c.seo.title[l], TITLE, "SEO title", "title");
      length(c.seo.description[l], DESCRIPTION, "Meta description", "description");

      const focus = norm(c.seo.focus[l]);
      if (focus && !norm(c.seo.title[l]).includes(focus)) add("improve", page, l, "seo", "focus-title", `Focus phrase "${c.seo.focus[l]}" isn't in the SEO title.`);
      if (focus && !norm(c.seo.description[l]).includes(focus)) add("check", page, l, "seo", "focus-description", `Focus phrase "${c.seo.focus[l]}" isn't in the meta description.`);

      if (c.seo.schema_override?.[l]?.trim())
        add("check", page, l, "schema", "schema-override", "Structured data is edited by hand, so changes to the business details or this page's text don't reach it.");

      for (const [key, img] of Object.entries(c.images)) {
        if (!img.alt[l].trim()) add("fix", page, l, `image:${key}`, `alt:${key}`, "A photo has no description (alt text).");
      }
      for (const [key, text] of Object.entries(c.text)) {
        if (l === "es" && text.en === text.es && wordy(text.en)) add("check", page, l, `text:${key}`, `same:${key}`, `Same in English and Spanish: "${cut(text.es)}"`);
      }
    }
    for (const [key, img] of Object.entries(c.images)) {
      if (img.alt.en.trim() && img.alt.en === img.alt.es && wordy(img.alt.en)) add("check", page, "es", `image:${key}`, `same-alt:${key}`, `Photo description is the same in English and Spanish: "${cut(img.alt.es)}"`);
    }
  }

  // The same title or description on two pages: Google may treat them as the same page.
  for (const l of LANGS) {
    for (const field of ["title", "description"] as const) {
      const seen = new Map<string, PageKey>();
      for (const page of PAGE_KEYS) {
        const v = norm(all.pages[page].seo[field][l]);
        if (!v) continue;
        const first = seen.get(v);
        if (first) add("improve", page, l, "seo", `dup-${field}`, `Same ${field === "title" ? "SEO title" : "meta description"} as the ${PAGE_NAMES[first]} page.`);
        else seen.set(v, page);
      }
    }
  }

  // Business settings.
  const s = all.settings;
  const site = (level: Level, id: string, message: string) =>
    issues.push({ id: `site:${id}`, level, page: "site", message, target: { page: "home", lang: "en", open: "business" } });
  const profiles = Object.values(s.social).filter(Boolean).length;
  if (profiles < 2) site("improve", "social", "Add your social profiles in Business settings: they help Google connect them to your business.");
  if (!s.social.google_business) site("check", "gbp", "No Google Business Profile link in Business settings. Add it if you have one.");
  if (!s.founder.linkedin) site("check", "founder-linkedin", "No personal LinkedIn for the founder in Business settings.");
  return issues;
}

const cut = (s: string, n = 60) => (s.length > n ? `${s.slice(0, n - 1).trimEnd()}…` : s);

const okIds = (): Set<string> => {
  try {
    return new Set(JSON.parse(localStorage.getItem(OK_KEY) ?? "[]"));
  } catch {
    return new Set();
  }
};
const markOk = (id: string) => {
  const ids = okIds();
  ids.add(id);
  localStorage.setItem(OK_KEY, JSON.stringify([...ids]));
};

export async function openHealth(ed: Editor) {
  const body = h("div", { class: "rr-health" }, h("p", { class: "rr-field__hint" }, "Checking every page…"));
  const shell = panel("SEO check", [body]);
  let all: AllContent;
  try {
    all = await loadAll(ed);
  } catch (err) {
    body.replaceChildren(h("p", { class: "rr-field__hint" }, "The pages couldn't be checked."));
    return ed.handleError(err);
  }
  if (!shell.isConnected) return;

  const show = () => {
    const ok = okIds();
    const issues = findIssues(all).filter((i) => !ok.has(i.id));
    const counts = (level: Level) => issues.filter((i) => i.level === level).length;
    const summary = issues.length
      ? `${counts("fix")} to fix · ${counts("improve")} to improve · ${counts("check")} to check`
      : "Everything looks good.";
    const groups = (["fix", "improve", "check"] as Level[])
      .filter((level) => counts(level))
      .map((level) =>
        h(
          "section",
          { class: "rr-seo" },
          h("h3", {}, LEVELS[level]),
          h(
            "ul",
            { class: "rr-health__list" },
            ...issues
              .filter((i) => i.level === level)
              .map((i) =>
                h(
                  "li",
                  { class: `rr-health__item is-${i.level}` },
                  h("div", { class: "rr-health__where" }, i.page === "site" ? "Business settings" : `${PAGE_NAMES[i.page]} · ${LANG_NAMES[i.lang!]}`),
                  h("div", { class: "rr-health__msg" }, i.message),
                  h(
                    "div",
                    { class: "rr-health__actions" },
                    h("button", { class: "rr-btn rr-btn--sm", type: "button", onclick: () => goTo(ed, i.target) }, "Go there"),
                    i.level === "check"
                      ? h("button", { class: "rr-btn rr-btn--sm rr-btn--quiet", type: "button", title: "Hide this from the list on this computer", onclick: () => { markOk(i.id); show(); } }, "It's fine")
                      : null,
                  ),
                ),
              ),
          ),
        ),
      );
    body.replaceChildren(
      h("p", { class: "rr-field__hint" }, "Every page in both languages, as it will be after you Publish (including unsaved changes on this page)."),
      h("p", { class: `rr-health__summary${issues.length ? "" : " is-good"}` }, summary),
      ...groups,
      h("div", { class: "rr-card__actions" }, h("button", { class: "rr-btn rr-btn--primary", type: "button", onclick: () => closePanel() }, "Done")),
    );
  };
  show();
}
