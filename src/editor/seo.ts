// The page's SEO panel, English and Spanish side by side:
// - Google title and description, with length counters and a preview of the search result
// - link previews (Facebook, LinkedIn, WhatsApp...): optional own title, description and image
// - an optional focus phrase, checked against the title, description, main heading and page text
// - "Hide this page from Google", and the page's addresses (read only)
// - the page's structured data code (JSON-LD), editable; unchanged it stays automatic
// - one custom structured data (JSON-LD) block for the page, such as an event
import { api } from "./api";
import type { Editor } from "./editor";
import { loadAll, type AllContent } from "./drafts";
import { pageOnly } from "./layout";
import { LANG_NAMES, type Lang } from "./model";
import { closePanel, confirmDialog, field, h, panel, toast } from "./ui";
import { IMG } from "../lib/site";
import { openSchema } from "./schema-view";
import { checkCustomSchema, SCHEMA_OVERRIDE_MAX, siteToToken, tokenToSite } from "../../api/_lib/custom-schema.js";
import { buildPageSchema } from "../lib/schema-core";
import type { PageKey } from "../lib/site";

const TITLE_GOOD: [number, number] = [30, 60];
const DESCRIPTION_GOOD: [number, number] = [70, 155];
const SHARE_W = 1200;
const SHARE_H = 630;
const PATHS: Record<string, string> = { home: "", about: "about", services: "services", pricing: "pricing", faqs: "faqs", contact: "contact" };
const LANGS: Lang[] = ["en", "es"];

const pageAddress = (l: Lang, page: string) => {
  const slug = PATHS[page];
  return `${location.origin}${l === "es" ? (slug ? `/es/${slug}` : "/es") : slug ? `/${slug}` : "/"}`;
};

export function openSeo(ed: Editor) {
  const group = `seo:${Date.now()}`;
  const seo = () => ed.current.seo;
  const updaters: (() => void)[] = [];
  const refresh = () => updaters.forEach((u) => u());

  /** Text field bound to seo[field][l]. */
  const bind = (fieldName: "title" | "description" | "share_title" | "share_description" | "focus", l: Lang) => (v: string) => {
    ed.change((c) => { c.seo[fieldName][l] = v.replace(/\s+/g, " ").trim(); }, `${group}:${fieldName}:${l}`);
    if (fieldName === "title") ed.render();
    refresh();
  };

  const sections = LANGS.map((l) => {
    const path = [l === "es" ? "es" : "", PATHS[ed.page]].filter(Boolean).join(" › ");
    const gTitle = h("div", { class: "rr-google__title" });
    const gDesc = h("div", { class: "rr-google__desc" });
    const checks = h("ul", { class: "rr-checks" });
    updaters.push(() => {
      gTitle.textContent = cut(seo().title[l], 60);
      gDesc.textContent = cut(seo().description[l], 155);
      renderChecks(checks, ed, l);
    });
    return h(
      "section",
      { class: "rr-seo" },
      h("h3", {}, LANG_NAMES[l]),
      field({ label: "SEO title", value: seo().title[l], counter: { good: TITLE_GOOD }, oninput: bind("title", l) }).el,
      field({ label: "Meta description", value: seo().description[l], multiline: true, rows: 4, counter: { good: DESCRIPTION_GOOD }, oninput: bind("description", l) }).el,
      h(
        "div",
        { class: "rr-google", "aria-label": "Google preview" },
        h("div", { class: "rr-google__label" }, "Google preview"),
        h("div", { class: "rr-google__url" }, `${location.host}${path ? ` › ${path}` : ""}`),
        gTitle,
        gDesc,
      ),
      h("h4", {}, "Link previews"),
      field({
        label: "Share title",
        value: seo().share_title[l],
        placeholder: seo().title[l],
        counter: { good: [20, 70], empty: "Uses the SEO title" },
        oninput: bind("share_title", l),
      }).el,
      field({
        label: "Share description",
        value: seo().share_description[l],
        placeholder: seo().description[l],
        multiline: true,
        rows: 3,
        counter: { good: [50, 200], empty: "Uses the meta description" },
        oninput: bind("share_description", l),
      }).el,
      h("h4", {}, "Focus phrase"),
      field({
        label: "Words people search for",
        value: seo().focus[l],
        hint: l === "en" ? "Optional, for example \"social media marketing Appleton\". Only used for the checks below; it isn't shown on the site." : undefined,
        oninput: bind("focus", l),
      }).el,
      checks,
    );
  });

  // --- Share image (both languages) -----------------------------------------------------------
  const cardImg = h("img", { class: "rr-share__img", alt: "" });
  const cardTitle = h("div", { class: "rr-share__title" });
  const cardDesc = h("div", { class: "rr-share__desc" });
  const status = h("p", { class: "rr-photo__status", role: "status" });
  const fileInput = h("input", { type: "file", accept: "image/jpeg,image/png,image/webp,image/avif", hidden: true });
  const uploadBtn = h("button", { class: "rr-btn rr-btn--primary", type: "button", onclick: () => fileInput.click() }, "Upload image…");
  const defaultBtn = h("button", {
    class: "rr-btn",
    type: "button",
    onclick: () => {
      ed.change((c) => { c.seo.share_image = ""; });
      refresh();
    },
  }, "Use the default image");
  updaters.push(() => {
    const l = ed.lang;
    cardImg.src = seo().share_image ? ed.imageUrl(seo().share_image) : IMG.ogCard;
    cardTitle.textContent = seo().share_title[l] || seo().title[l];
    cardDesc.textContent = seo().share_description[l] || seo().description[l];
    defaultBtn.hidden = !seo().share_image;
  });
  fileInput.addEventListener("change", async () => {
    const file = fileInput.files?.[0];
    fileInput.value = "";
    if (!file) return;
    uploadBtn.disabled = true;
    try {
      status.textContent = "Preparing the image…";
      const blob = await cropForSharing(file);
      status.textContent = "Uploading…";
      const src = await api.upload(blob, `share-${ed.page}.jpg`);
      ed.previews.set(src, URL.createObjectURL(blob));
      ed.change((c) => { c.seo.share_image = src; });
      refresh();
      toast("Share image added. Save draft to keep it, then Publish.");
    } catch (err) {
      ed.handleError(err);
    } finally {
      status.textContent = "";
      uploadBtn.disabled = false;
    }
  });

  // --- Hide from Google -----------------------------------------------------------------------
  const hide = h("input", { type: "checkbox" });
  hide.checked = seo().noindex;
  hide.addEventListener("change", async () => {
    if (hide.checked) {
      const ok = await confirmDialog({
        title: "Hide this page from Google?",
        body: [
          "Google and other search engines will drop this page (English and Spanish) from their results, and it leaves the sitemap. People can still open it from links on your site.",
          "Use this only for pages that shouldn't be found in search. You can turn it back off any time.",
        ],
        confirm: "Hide from Google",
        danger: true,
      });
      if (!ok) {
        hide.checked = false;
        return;
      }
    }
    ed.change((c) => { c.seo.noindex = hide.checked; });
    refresh();
  });
  const hiddenNote = h("p", { class: "rr-seo__warning" }, "This page is hidden from Google.");
  updaters.push(() => { hiddenNote.hidden = !seo().noindex; });

  const pageCode = pageSchemaSection(ed, (u) => updaters.push(u));
  const custom = customSchemaSection(ed);

  panel("SEO for this page", [
    h("p", { class: "rr-field__hint" }, `What Google and link previews show for this page. Aim for a title of ${TITLE_GOOD[0]}–${TITLE_GOOD[1]} characters and a description of ${DESCRIPTION_GOOD[0]}–${DESCRIPTION_GOOD[1]}; longer text gets cut off in results.`),
    ...sections,
    h(
      "section",
      { class: "rr-seo" },
      h("h3", {}, "Share image"),
      h("p", { class: "rr-field__hint" }, "The picture shown when someone shares this page on Facebook, LinkedIn, WhatsApp or in a text message. Any photo works: it's cropped to 1200 × 630 from the middle."),
      h("div", { class: "rr-share", "aria-label": "Link preview" }, cardImg, h("div", { class: "rr-share__text" }, h("div", { class: "rr-share__site" }, location.host.toUpperCase()), cardTitle, cardDesc)),
      h("div", { class: "rr-photo__actions" }, uploadBtn, defaultBtn, fileInput),
      status,
    ),
    h(
      "section",
      { class: "rr-seo" },
      h("h3", {}, "Search engines"),
      h("label", { class: "rr-check" }, hide, h("span", {}, "Hide this page from Google")),
      hiddenNote,
      h(
        "div",
        { class: "rr-field" },
        h("span", { class: "rr-field__label" }, "Page addresses"),
        ...LANGS.map((l) => h("code", { class: "rr-seo__url" }, `${LANG_NAMES[l]}: ${pageAddress(l, ed.page)}`)),
        h("span", { class: "rr-field__hint" }, "Each language version points Google to the other, so both are listed and nothing counts as a duplicate."),
      ),
    ),
    pageCode,
    custom,
    h("div", { class: "rr-card__actions" }, h("button", { class: "rr-btn rr-btn--primary", type: "button", onclick: () => closePanel() }, "Done")),
  ]);
  refresh();
}

const EXAMPLE = `{
  "@context": "https://schema.org",
  "@type": "Event",
  "name": "Social Media Workshop for Local Businesses",
  "startDate": "2027-03-04T18:00-06:00",
  "endDate": "2027-03-04T20:00-06:00",
  "eventAttendanceMode": "https://schema.org/OfflineEventAttendanceMode",
  "location": {
    "@type": "Place",
    "name": "Venue name",
    "address": "Street, City, WI"
  },
  "organizer": { "@id": "${location.origin}/#organization" },
  "description": "What the event is about."
}`;

/**
 * The page's structured data code, one language at a time. It starts as what the page has now: the
 * automatic version (from the business details and page text) or the hand-edited one. Changing it
 * saves a hand-edited version for that language; code that matches the automatic version stays
 * automatic, so it keeps following later changes.
 */
function pageSchemaSection(ed: Editor, onRefresh: (update: () => void) => void): HTMLElement {
  const page = ed.page as PageKey;
  let lang: Lang = ed.lang;
  let all: AllContent | null = null;
  const stored = () => (ed.current.seo.schema_override?.[lang] ?? "").trim();
  const generated = () => buildPageSchema({ pages: { ...all!.pages, [page]: pageOnly(ed.current) }, settings: all!.settings }, page, lang, location.origin);
  const current = () => (stored() ? tokenToSite(stored(), location.origin) : JSON.stringify(generated(), null, 2));

  const input = h("textarea", { class: "rr-input rr-code-input", rows: 18, spellcheck: "false", "aria-label": "Structured data code", disabled: true });
  input.value = "Loading…";
  const status = h("p", { class: "rr-custom__status", role: "status" });
  const mode = h("p", { class: "rr-field__hint" });
  const back = h("button", { class: "rr-btn rr-btn--sm", type: "button", onclick: () => setStored("", true) }, "Back to automatic");
  const tidy = h("button", { class: "rr-btn rr-btn--sm", type: "button", onclick: () => {
    try {
      input.value = JSON.stringify(JSON.parse(input.value), null, 2);
      onInput();
    } catch { /* the status line already says what's wrong */ }
  } }, "Tidy");
  const tabs = h("div", { class: "rr-tabs", role: "tablist" });
  const group = `page-schema:${Date.now()}`;

  const setStored = (value: string, reload = false) => {
    ed.change((c) => {
      c.seo.schema_override ??= { en: "", es: "" };
      c.seo.schema_override[lang] = value;
    }, `${group}:${lang}`);
    if (reload) show();
    else showMode();
  };
  const showMode = () => {
    const edited = Boolean(stored());
    mode.textContent = edited
      ? `Edited by hand (${LANG_NAMES[lang]}): this code is used as it is. Changes to the business details or this page's text don't update it until you click "Back to automatic".`
      : `Automatic (${LANG_NAMES[lang]}): built from the business details and this page's text, and kept up to date. If you change the code, your version is used instead.`;
    back.hidden = !edited;
  };
  /** Checks the code; valid code is kept as a hand-edited version unless it matches the automatic one. */
  const onInput = () => {
    try {
      const { text, types } = checkCustomSchema(siteToToken(input.value, location.origin), { max: SCHEMA_OVERRIDE_MAX });
      if (!text) throw new Error("The code is empty. Click \"Back to automatic\" to use the automatic version.");
      status.className = "rr-custom__status is-good";
      status.textContent = `Valid: ${[...new Set(types)].join(", ")}.`;
      const same = JSON.stringify(JSON.parse(tokenToSite(text, location.origin))) === JSON.stringify(generated());
      setStored(same ? "" : text);
    } catch (err) {
      status.className = "rr-custom__status is-bad";
      status.textContent = err instanceof Error ? err.message : String(err);
      // Kept as typed, so Save draft says what to fix instead of losing the change.
      setStored(siteToToken(input.value, location.origin));
    }
  };
  const show = () => {
    tabs.replaceChildren(
      ...LANGS.map((l) =>
        h("button", { class: `rr-tab${l === lang ? " is-on" : ""}`, type: "button", role: "tab", "aria-selected": String(l === lang), onclick: () => { lang = l; show(); } }, LANG_NAMES[l]),
      ),
    );
    if (!all) return;
    if (ed.current.seo.noindex) {
      input.value = "";
      input.disabled = true;
      mode.textContent = "This page is hidden from Google, so it has no structured data.";
      status.textContent = "";
      back.hidden = true;
      return;
    }
    input.disabled = false;
    input.value = current();
    input.scrollTop = 0;
    status.className = "rr-custom__status";
    status.textContent = "";
    showMode();
  };
  input.addEventListener("input", onInput);
  // Keep the automatic code in step with edits made in this panel (title, description...).
  onRefresh(() => {
    if (all && !stored() && document.activeElement !== input && !ed.current.seo.noindex) input.value = current();
  });
  loadAll(ed)
    .then((loaded) => {
      all = loaded;
      show();
    })
    .catch((err) => {
      input.value = "";
      mode.textContent = "The structured data couldn't be loaded.";
      ed.handleError(err);
    });
  show();

  return h(
    "section",
    { class: "rr-seo" },
    h("h3", {}, "Structured data"),
    h("p", { class: "rr-field__hint" }, "The code Google, Bing and AI assistants read about this page (JSON-LD). Edit it here; it goes live when you Publish."),
    tabs,
    mode,
    input,
    status,
    h("div", { class: "rr-photo__actions" }, tidy, back, h("button", { class: "rr-btn rr-btn--sm", type: "button", onclick: () => openSchema(ed) }, "Summary and test links")),
  );
}

/** Custom structured data: one extra JSON-LD block for the page. */
function customSchemaSection(ed: Editor): HTMLElement {
  const value = () => ed.current.seo.custom_schema ?? "";
  const input = h("textarea", { class: "rr-input rr-code-input", rows: 10, spellcheck: "false", placeholder: '{\n  "@context": "https://schema.org",\n  "@type": "Event",\n  "name": "...",\n  "startDate": "2027-03-04T18:00-06:00"\n}' });
  input.value = value();
  const status = h("p", { class: "rr-custom__status", role: "status" });
  const check = () => {
    try {
      const { text, types } = checkCustomSchema(input.value);
      status.className = `rr-custom__status ${text ? "is-good" : ""}`;
      status.textContent = text ? `Valid: ${[...new Set(types)].join(", ")}. It goes on both language versions when you Publish.` : "No custom structured data on this page.";
      return true;
    } catch (err) {
      status.className = "rr-custom__status is-bad";
      status.textContent = err instanceof Error ? err.message : String(err);
      return false;
    }
  };
  const group = `custom-schema:${Date.now()}`;
  input.addEventListener("input", () => {
    check();
    ed.change((c) => { c.seo.custom_schema = input.value; }, group);
  });
  const tidy = h("button", { class: "rr-btn rr-btn--sm", type: "button", onclick: () => {
    if (!check() || !input.value.trim()) return;
    input.value = JSON.stringify(JSON.parse(input.value), null, 2);
    ed.change((c) => { c.seo.custom_schema = input.value; }, group);
  } }, "Tidy");
  const example = h("button", { class: "rr-btn rr-btn--sm", type: "button", onclick: () => {
    if (input.value.trim()) return toast("Clear the box first to start from the example.", "info");
    input.value = EXAMPLE;
    ed.change((c) => { c.seo.custom_schema = input.value; }, group);
    check();
  } }, "Start from an event example");
  check();
  return h(
    "section",
    { class: "rr-seo" },
    h("h3", {}, "Extra structured data (optional)"),
    h("p", { class: "rr-field__hint" }, "An extra block for things the site doesn't describe on its own, such as an event or a video. It's added next to the code above. Paste only the JSON, without the <script> tag. It needs \"@context\": \"https://schema.org\" and an \"@type\", and must match what the page shows."),
    input,
    status,
    h("div", { class: "rr-photo__actions" }, tidy, example),
  );
}

const cut = (s: string, n: number) => (s.length > n ? `${s.slice(0, n - 1).trimEnd()}…` : s);

/** Lowercase, no accents, single spaces: so "Raíz" matches "raiz". */
const norm = (s: string) => s.normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/\*\*/g, "").toLowerCase().replace(/\s+/g, " ").trim();

/** The focus phrase checks for one language, from the content being edited. */
function renderChecks(list: HTMLElement, ed: Editor, l: Lang) {
  const phrase = norm(ed.current.seo.focus[l]);
  if (!phrase) return list.replaceChildren();
  const textOf = (els: Iterable<HTMLElement>) => [...els].map((el) => ed.current.text[el.dataset.edit!]?.[l] ?? "").join(" ");
  const heading = textOf(document.querySelectorAll<HTMLElement>("main h1[data-edit], main h1 [data-edit]"));
  const body = textOf(document.querySelectorAll<HTMLElement>("main [data-edit]"));
  const times = norm(body).split(phrase).length - 1;
  const items: [boolean, string][] = [
    [norm(ed.current.seo.title[l]).includes(phrase), "in the SEO title"],
    [norm(ed.current.seo.description[l]).includes(phrase), "in the meta description"],
    [norm(heading).includes(phrase), "in the main heading"],
    [times > 0, times > 0 ? `in the page text (${times} time${times > 1 ? "s" : ""})` : "in the page text"],
  ];
  list.replaceChildren(...items.map(([ok, label]) => h("li", { class: ok ? "is-ok" : "is-missing" }, ok ? `✓ Found ${label}` : `✗ Not ${label}`)));
}

/** Any photo -> a 1200 x 630 JPEG, cropped from the middle. */
async function cropForSharing(file: File): Promise<Blob> {
  if (!/^image\/(jpeg|png|webp|avif|gif)$/.test(file.type))
    throw new Error("Please choose a JPG, PNG or WebP image. (iPhone HEIC photos: export or share them as JPG first.)");
  let bitmap: ImageBitmap;
  try {
    bitmap = await createImageBitmap(file);
  } catch {
    throw new Error("This image can't be opened. Please try a JPG or PNG.");
  }
  const scale = Math.max(SHARE_W / bitmap.width, SHARE_H / bitmap.height);
  const w = bitmap.width * scale;
  const hgt = bitmap.height * scale;
  const canvas = document.createElement("canvas");
  canvas.width = SHARE_W;
  canvas.height = SHARE_H;
  const ctx = canvas.getContext("2d")!;
  ctx.fillStyle = "#fff";
  ctx.fillRect(0, 0, SHARE_W, SHARE_H);
  ctx.drawImage(bitmap, (SHARE_W - w) / 2, (SHARE_H - hgt) / 2, w, hgt);
  bitmap.close();
  const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/jpeg", 0.86));
  if (!blob) throw new Error("This image couldn't be prepared. Please try another one.");
  return blob;
}
