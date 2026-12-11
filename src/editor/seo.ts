// The page's Google title and description, English and Spanish side by side, with length
// counters and a preview of the search result.
import type { Editor } from "./editor";
import { LANG_NAMES } from "./model";
import { closePanel, field, h, panel } from "./ui";

const TITLE_GOOD: [number, number] = [30, 60];
const DESCRIPTION_GOOD: [number, number] = [70, 155];
const PATHS: Record<string, string> = { home: "", about: "about", services: "services", pricing: "pricing", faqs: "faqs", contact: "contact" };

export function openSeo(ed: Editor) {
  const group = `seo:${Date.now()}`;
  const sections = (["en", "es"] as const).map((l) => {
    const path = [l === "es" ? "es" : "", PATHS[ed.page]].filter(Boolean).join(" › ");
    const gTitle = h("div", { class: "rr-google__title" });
    const gDesc = h("div", { class: "rr-google__desc" });
    const update = () => {
      gTitle.textContent = cut(ed.current.seo.title[l], 60);
      gDesc.textContent = cut(ed.current.seo.description[l], 155);
    };
    update();
    const set = (fieldName: "title" | "description") => (v: string) => {
      ed.change((c) => { c.seo[fieldName][l] = v.replace(/\s+/g, " ").trim(); }, `${group}:${fieldName}:${l}`);
      ed.render();
      update();
    };
    return h(
      "section",
      { class: "rr-seo" },
      h("h3", {}, LANG_NAMES[l]),
      field({ label: "SEO title", value: ed.current.seo.title[l], counter: { good: TITLE_GOOD }, oninput: set("title") }).el,
      field({ label: "Meta description", value: ed.current.seo.description[l], multiline: true, rows: 4, counter: { good: DESCRIPTION_GOOD }, oninput: set("description") }).el,
      h(
        "div",
        { class: "rr-google", "aria-label": "Google preview" },
        h("div", { class: "rr-google__label" }, "Google preview"),
        h("div", { class: "rr-google__url" }, `${location.host}${path ? ` › ${path}` : ""}`),
        gTitle,
        gDesc,
      ),
    );
  });
  panel("SEO for this page", [
    h("p", { class: "rr-field__hint" }, `What Google shows for this page. Aim for a title of ${TITLE_GOOD[0]}–${TITLE_GOOD[1]} characters and a description of ${DESCRIPTION_GOOD[0]}–${DESCRIPTION_GOOD[1]}; longer text gets cut off in results.`),
    ...sections,
    h("div", { class: "rr-card__actions" }, h("button", { class: "rr-btn rr-btn--primary", type: "button", onclick: () => closePanel() }, "Done")),
  ]);
}

const cut = (s: string, n: number) => (s.length > n ? `${s.slice(0, n - 1).trimEnd()}…` : s);
