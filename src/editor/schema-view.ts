// Structured data panel: what search engines and AI assistants read about this page (JSON-LD), built
// with the same code as the live site (src/lib/schema-core.ts) from the draft, so it shows what Publish
// will put live. It follows the page content and Business settings. Editors with advanced access can
// also edit the code by hand ("Edit the code"); that version is used instead, per language, until
// "Back to automatic".
import { toPublic } from "./address";
import type { Editor } from "./editor";
import { loadAll } from "./drafts";
import { clone, LANG_NAMES, type Lang } from "./model";
import { closePanel, h, panel, toast } from "./ui";
import { buildPageSchema, type Node } from "../lib/schema-core";
import { checkCustomSchema, SCHEMA_OVERRIDE_MAX, siteToToken, tokenToSite } from "../../api/_lib/custom-schema.js";
import { url, type PageKey } from "../lib/site";

/** Plain-English names for the schema.org types the site uses. */
const TYPE_NAMES: Record<string, string> = {
  Organization: "Your business",
  Person: "Founder",
  WebSite: "Website",
  WebPage: "This page",
  AboutPage: "This page (About)",
  ContactPage: "This page (Contact)",
  FAQPage: "This page (questions and answers)",
  BreadcrumbList: "Breadcrumbs",
  Service: "Service",
};

export async function openSchema(ed: Editor) {
  const body = h("div", { class: "rr-schema" }, h("p", { class: "rr-field__hint" }, "Loading…"));
  const shell = panel("Structured data", [body]);
  let all;
  try {
    all = await loadAll(ed);
  } catch (err) {
    body.replaceChildren(h("p", { class: "rr-field__hint" }, "The structured data couldn't be loaded."));
    return ed.handleError(err);
  }
  if (!shell.isConnected) return;
  const page = ed.page as PageKey;
  let lang: Lang = ed.lang;

  const show = () => {
    const publicUrl = `${location.origin}${toPublic(url(lang, page))}`;
    const actions = h(
      "div",
      { class: "rr-photo__actions" },
      h("a", { class: "rr-btn", href: `https://search.google.com/test/rich-results?url=${encodeURIComponent(publicUrl)}`, target: "_blank", rel: "noopener" }, "Test in Google ↗"),
      h("a", { class: "rr-btn", href: `https://validator.schema.org/#url=${encodeURIComponent(publicUrl)}`, target: "_blank", rel: "noopener" }, "Schema.org validator ↗"),
    );
    const tabs = h(
      "div",
      { class: "rr-tabs", role: "tablist" },
      ...(["en", "es"] as const).map((l) =>
        h("button", { class: `rr-tab${l === lang ? " is-on" : ""}`, type: "button", role: "tab", "aria-selected": String(l === lang), onclick: () => { lang = l; show(); } }, LANG_NAMES[l]),
      ),
    );
    const intro = h("p", { class: "rr-field__hint" }, "What Google, Bing and AI assistants read about this page, built from your draft. It goes live when you Publish. The test buttons check the live page.");
    if (all.pages[page].seo.noindex) {
      body.replaceChildren(intro, h("p", { class: "rr-seo__warning" }, "This page is hidden from Google, so it has no structured data. Turn it back on in SEO."));
      return;
    }
    const advanced = ed.user.advanced === true;
    const stored = (all.pages[page].seo.schema_override?.[lang] ?? "").trim();
    const setOverride = (value: string) => {
      ed.change((c) => {
        c.seo.schema_override ??= { en: "", es: "" };
        c.seo.schema_override[lang] = value;
      }, `schema-override:${lang}:${Date.now()}`);
      all.pages[page] = clone(ed.current);
    };
    let generated: Node;
    try {
      generated = buildPageSchema({ pages: all.pages, settings: all.settings }, page, lang, location.origin);
    } catch (err) {
      body.replaceChildren(intro, tabs, h("p", { class: "rr-seo__warning" }, `Something is missing: ${err instanceof Error ? err.message : String(err)}`));
      return;
    }
    // The hand-edited version (advanced), when this language has one; otherwise the generated one.
    let data: Node | Node[] = generated;
    let note: HTMLElement | null = null;
    if (stored) {
      const back = advanced
        ? h("button", { class: "rr-btn rr-btn--sm", type: "button", onclick: () => {
            setOverride("");
            toast("Back to automatic. Save draft, then Publish to put it live.", "info");
            show();
          } }, "Back to automatic")
        : null;
      try {
        data = JSON.parse(tokenToSite(stored, location.origin));
        note = h(
          "div",
          { class: "rr-schema__note" },
          h("strong", {}, `Edited by hand (${LANG_NAMES[lang]})`),
          h("p", {}, "This code is used instead of the automatic version. Changes to the business details or to this page's text, services or questions don't update it. \"Back to automatic\" brings them back."),
          back,
        );
      } catch (err) {
        note = h("div", { class: "rr-schema__note is-bad" }, h("strong", {}, "The edited code can't be read"), h("p", {}, err instanceof Error ? err.message : String(err)), back);
      }
    }
    const graph = (Array.isArray(data) ? data : ((data["@graph"] as Node[] | undefined) ?? [data])) as Node[];
    const pretty = JSON.stringify(data, null, 2);
    const code = h("pre", { class: "rr-code" }, pretty);
    // The page's custom block (advanced), shown after the page's structured data.
    let customItem: HTMLElement | null = null;
    const customText = all.pages[page].seo.custom_schema ?? "";
    if (customText.trim()) {
      try {
        const { types } = checkCustomSchema(customText);
        customItem = h("li", { class: "rr-schema__item" }, h("div", { class: "rr-schema__head" }, h("span", { class: "rr-schema__type" }, "Custom (advanced)"), h("strong", {}, [...new Set(types)].join(", "))));
        code.textContent += `\n\n${JSON.stringify(JSON.parse(customText), null, 2)}`;
      } catch (err) {
        customItem = h("li", { class: "rr-schema__item" }, h("div", { class: "rr-seo__warning" }, `Custom structured data isn't valid yet: ${err instanceof Error ? err.message : String(err)}`));
      }
    }

    const codeBox = h("details", { class: "rr-schema__code" }, h("summary", {}, "Show the code"), code);
    const editRow = advanced
      ? h("div", { class: "rr-photo__actions" }, h("button", { class: "rr-btn rr-btn--sm", type: "button", onclick: () => editCode() }, "Edit the code"))
      : h("p", { class: "rr-field__hint" }, "Editing this code needs advanced SEO access. Your web developer can turn it on for your account.");
    // Edit the code by hand: the box starts from what's shown, with the site's real address.
    const editCode = () => {
      const input = h("textarea", { class: "rr-input rr-code-input", rows: 20, spellcheck: "false", "aria-label": `Structured data code (${LANG_NAMES[lang]})` });
      input.value = pretty;
      const status = h("p", { class: "rr-custom__status", role: "status" });
      const check = () => {
        try {
          const { text, types } = checkCustomSchema(siteToToken(input.value, location.origin), { max: SCHEMA_OVERRIDE_MAX });
          if (!text) throw new Error("The code is empty. To use the automatic version, click Cancel, then Back to automatic.");
          status.className = "rr-custom__status is-good";
          status.textContent = `Valid: ${[...new Set(types)].join(", ")}.`;
          return text;
        } catch (err) {
          status.className = "rr-custom__status is-bad";
          status.textContent = err instanceof Error ? err.message : String(err);
          return null;
        }
      };
      input.addEventListener("input", check);
      const use = h("button", { class: "rr-btn rr-btn--primary rr-btn--sm", type: "button", onclick: () => {
        const text = check();
        if (!text) return input.focus();
        const same = JSON.stringify(JSON.parse(tokenToSite(text, location.origin))) === JSON.stringify(generated);
        setOverride(same ? "" : text);
        toast(same ? "That's the same as the automatic version, so the automatic one stays." : "Code changed. Save draft, then Publish to put it live.", same ? "info" : "success");
        show();
      } }, `Use this code (${LANG_NAMES[lang]})`);
      const cancel = h("button", { class: "rr-btn rr-btn--sm", type: "button", onclick: () => show() }, "Cancel");
      const tidy = h("button", { class: "rr-btn rr-btn--sm", type: "button", onclick: () => {
        if (check()) input.value = JSON.stringify(JSON.parse(input.value), null, 2);
      } }, "Tidy");
      codeBox.replaceChildren(
        h("summary", {}, "Edit the code"),
        h("p", { class: "rr-field__hint" }, `JSON-LD for the ${LANG_NAMES[lang]} page, without the <script> tag. It replaces the automatic version on this page until you click "Back to automatic". Your business details also appear on every other page, so change them in Business when you can, so every page agrees.`),
        input,
        status,
        h("div", { class: "rr-photo__actions" }, use, tidy, cancel),
      );
      codeBox.open = true;
      editRow?.remove();
      check();
      // Start at the top of the code, not at the end where the cursor lands.
      input.setSelectionRange(0, 0);
      input.focus({ preventScroll: true });
      input.scrollTop = 0;
    };

    // replaceChildren would show a missing part as the text "null", so leave those out.
    const parts: (HTMLElement | null)[] = [
      intro,
      tabs,
      note,
      h("ul", { class: "rr-schema__list" }, ...graph.map(safeItem), customItem),
      codeBox,
      editRow,
      actions,
      h("div", { class: "rr-card__actions" }, h("button", { class: "rr-btn rr-btn--primary", type: "button", onclick: () => closePanel() }, "Done")),
    ];
    body.replaceChildren(...parts.filter((p): p is HTMLElement => p !== null));
  };
  show();
}

const str = (v: unknown) => (typeof v === "string" ? v : "");
const cut = (s: string, n = 120) => (s.length > n ? `${s.slice(0, n - 1).trimEnd()}…` : s);
const count = (v: unknown, one: string, many = `${one}s`) => {
  const n = Array.isArray(v) ? v.length : v ? 1 : 0;
  return `${n} ${n === 1 ? one : many}`;
};

/** A node as a summary; hand-edited code can have any shape, so fall back to its type and name. */
function safeItem(node: Node) {
  try {
    return nodeItem(node);
  } catch {
    const type = [node?.["@type"]].flat().filter((t) => typeof t === "string").join(", ") || "Item";
    return h("li", { class: "rr-schema__item" }, h("div", { class: "rr-schema__head" }, h("span", { class: "rr-schema__type" }, type), node?.name ? h("strong", {}, String(node.name)) : null));
  }
}

/** One node of the graph as a short, readable summary. */
function nodeItem(node: Node) {
  const type = str(node["@type"]);
  const facts: (string | null)[] = [];
  const name = str(node.name);
  switch (type) {
    case "Organization":
      facts.push(`Phone ${str(node.telephone)} · ${str(node.email)}`);
      facts.push(`${count(node.sameAs, "social profile")} · serves ${((node.areaServed as Node[]) ?? []).map((a) => str(a.name)).join(", ")}`);
      if (node.hasOfferCatalog) facts.push(`${count((node.hasOfferCatalog as Node).itemListElement, "service")} in the catalog`);
      break;
    case "Person":
      facts.push(str(node.jobTitle));
      break;
    case "BreadcrumbList":
      facts.push(((node.itemListElement as Node[]) ?? []).map((i) => str(i.name)).join(" › "));
      break;
    case "Service":
      facts.push(cut(str(node.description)));
      break;
    default:
      if (type.endsWith("Page")) {
        facts.push(cut(str(node.description)));
        const main = node.mainEntity as Node | Node[] | undefined;
        if (Array.isArray(main) && main[0]?.["@type"] === "Question") facts.push(`${count(main, "question")}: ${main.map((q) => str(q.name)).slice(0, 3).join(" · ")}${main.length > 3 ? " …" : ""}`);
        else if (main && !Array.isArray(main) && main["@type"] === "OfferCatalog")
          facts.push(((main.itemListElement as Node[]) ?? []).map((o) => `${str(o.name)}: from $${((o.priceSpecification as Node)?.minPrice as number) ?? "?"}`).join(" · "));
      }
  }
  return h(
    "li",
    { class: "rr-schema__item" },
    h("div", { class: "rr-schema__head" }, h("span", { class: "rr-schema__type", title: `schema.org/${type}` }, TYPE_NAMES[type] ?? type), name ? h("strong", {}, name) : null),
    ...facts.filter(Boolean).map((f) => h("div", { class: "rr-schema__fact" }, f!)),
  );
}
