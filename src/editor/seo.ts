// The page's SEO panel, English and Spanish side by side:
// - Google title and description, with length counters and a preview of the search result
// - link previews (Facebook, LinkedIn, WhatsApp...): optional own title, description and image
// - an optional focus phrase, checked against the title, description, main heading and page text
// - "Hide this page from Google", and the page's addresses (read only)
// - advanced editors only: one custom structured data (JSON-LD) block for the page
import { api } from "./api";
import type { Editor } from "./editor";
import { LANG_NAMES, type Lang } from "./model";
import { closePanel, confirmDialog, field, h, panel, toast } from "./ui";
import { IMG } from "../lib/site";
import { openSchema } from "./schema-view";
import { checkCustomSchema } from "../../api/_lib/custom-schema.js";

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
      h("div", {}, h("button", { class: "rr-btn", type: "button", onclick: () => openSchema(ed) }, "View structured data")),
      h("span", { class: "rr-field__hint" }, "What Google and AI assistants read about this page: your business, the page, and its services, prices or questions."),
      h(
        "div",
        { class: "rr-field" },
        h("span", { class: "rr-field__label" }, "Page addresses"),
        ...LANGS.map((l) => h("code", { class: "rr-seo__url" }, `${LANG_NAMES[l]}: ${pageAddress(l, ed.page)}`)),
        h("span", { class: "rr-field__hint" }, "Each language version points Google to the other, so both are listed and nothing counts as a duplicate."),
      ),
    ),
    ...(custom ? [custom] : []),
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

/** Custom structured data (advanced editors). Others see a note when the page has a block. */
function customSchemaSection(ed: Editor): HTMLElement | null {
  const value = () => ed.current.seo.custom_schema ?? "";
  if (!ed.user.advanced) {
    if (!value().trim()) return null;
    return h(
      "section",
      { class: "rr-seo" },
      h("h3", {}, "Custom structured data"),
      h("p", { class: "rr-field__hint" }, "This page has extra structured data added by your web developer. It's kept as it is when you save or restore."),
    );
  }
  const input = h("textarea", { class: "rr-input rr-code-input", rows: 12, spellcheck: "false", placeholder: '{ "@context": "https://schema.org", "@type": "Event", ... }' });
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
    h("h3", {}, "Custom structured data (advanced)"),
    h("p", { class: "rr-field__hint" }, "Extra JSON-LD for things the site doesn't describe on its own, such as an event or a video. Paste only the JSON, without the <script> tag. It needs \"@context\": \"https://schema.org\" and an \"@type\", and must match what the page shows. Only editors with advanced access see this box."),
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
