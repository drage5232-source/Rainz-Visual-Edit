// Click a button (or a "Learn more" link) to change its text in both languages and where it goes:
// a page of the site, a section of one, or another website.
import type { Editor } from "./editor";
import { isValidLink } from "../lib/links";
import { SERVICE_MENU, STRINGS } from "../lib/site";
import { LANG_NAMES, PAGE_NAMES } from "./model";
import { field, h, isEditorUi, placeNear, root, toast } from "./ui";

const OTHER = "other";

const decode = (s: string) => s.replace(/&amp;/g, "&");

/** Places a button can go, in the "Goes to" list. */
const TARGETS: { group: string; items: [link: string, label: string][] }[] = [
  { group: "Pages", items: Object.entries(PAGE_NAMES).map(([page, name]) => [page, name]) },
  {
    group: "Sections",
    items: [
      ...SERVICE_MENU.map((s, i): [string, string] => [`services#${s.anchor}`, `Services: ${decode(STRINGS.en.services_menu[i])}`]),
      ["home#services", "Home: services"],
      ["contact#contact-form", "Contact: the contact form"],
      ["contact#consult", "Contact: book a call"],
    ],
  },
];
const KNOWN = new Set(TARGETS.flatMap((t) => t.items.map(([link]) => link)));

interface Session {
  el: HTMLElement;
  key: string;
  card: HTMLElement;
  group: string;
  before: { text: { en: string; es: string }; link: string };
  urlInput: HTMLInputElement;
  isOther: () => boolean;
  showError: (message: string) => void;
}

let ed: Editor;
let session: Session | null = null;

export function startButtons(editor: Editor) {
  ed = editor;
  // Capture phase: the click is ours, so the button doesn't take you to another page.
  document.addEventListener("click", (e) => {
    if (isEditorUi(e.target)) return;
    const el = (e.target as Element | null)?.closest?.<HTMLElement>("[data-edit-button]");
    if (!el) return;
    e.preventDefault();
    e.stopPropagation();
    if (session?.el === el) return;
    finishButtonEditing();
    begin(el);
  }, true);
  document.addEventListener("mousedown", (e) => {
    if (!session) return;
    if (session.el.contains(e.target as Node) || isEditorUi(e.target)) return;
    finishButtonEditing();
  }, true);
  window.addEventListener("resize", () => session && placeNear(session.card, session.el));
}

function begin(el: HTMLElement) {
  const key = el.dataset.editButton!;
  const button = ed.current.buttons?.[key];
  if (!button) return;
  const group = `button:${key}:${Date.now()}`;
  const { lang, other } = ed;

  const textField = (l: typeof lang) =>
    field({
      label: `${LANG_NAMES[l]}${l === lang ? "" : ` (${l === "es" ? "Spanish" : "English"} page)`}`,
      value: button.text[l],
      oninput: (v) => {
        ed.change((c) => { c.buttons[key].text[l] = v; }, group);
        ed.render();
      },
    });

  // "Goes to": the site's pages and sections, the current link if it's something else, or another website.
  const current = button.link;
  const custom = !KNOWN.has(current) && !/^(https?:|mailto:|tel:)/i.test(current);
  const select = h(
    "select",
    { class: "rr-input" },
    ...TARGETS.map((t) => h("optgroup", { label: t.group }, ...t.items.map(([link, label]) => h("option", { value: link }, label)))),
    custom ? h("option", { value: current }, `This page's link (${current})`) : null,
    h("option", { value: OTHER }, "Another website…"),
  );
  select.value = KNOWN.has(current) || custom ? current : OTHER;

  const error = h("span", { class: "rr-field__error", role: "alert" });
  const urlInput = h("input", { type: "url", class: "rr-input", placeholder: "https://…", spellcheck: "false" });
  urlInput.value = select.value === OTHER ? current : "";
  const urlField = h(
    "label",
    { class: "rr-field" },
    h("span", { class: "rr-field__label" }, "Web address"),
    urlInput,
    h("span", { class: "rr-field__hint" }, "Starts with https://. Other websites open in a new tab."),
    error,
  );
  const isOther = () => select.value === OTHER;
  const showUrl = () => { urlField.hidden = !isOther(); };
  showUrl();

  const setLink = (link: string) => {
    ed.change((c) => { c.buttons[key].link = link; }, group);
    ed.render();
  };
  select.addEventListener("change", () => {
    showUrl();
    error.textContent = "";
    if (isOther()) {
      urlInput.focus();
      if (isValidLink(urlInput.value.trim())) setLink(urlInput.value.trim());
    } else setLink(select.value);
    placeNear(card, el);
  });
  urlInput.addEventListener("input", () => {
    error.textContent = "";
    const link = urlInput.value.trim();
    if (isValidLink(link)) setLink(link);
  });

  const card = h(
    "div",
    { class: "rr-card", role: "dialog", "aria-label": "Edit button" },
    h("p", { class: "rr-card__hint" }, "Button text, and where the button goes."),
    textField(lang).el,
    textField(other).el,
    h("label", { class: "rr-field" }, h("span", { class: "rr-field__label" }, "Goes to"), select),
    urlField,
    h(
      "div",
      { class: "rr-card__actions" },
      h("button", { class: "rr-btn", type: "button", onclick: () => cancel() }, "Cancel"),
      h("button", { class: "rr-btn rr-btn--primary", type: "button", onclick: () => finishButtonEditing() }, "Done"),
    ),
  );
  card.addEventListener("keydown", (e) => {
    if (e.key === "Escape") cancel();
    else if (e.key === "Enter" && (e.target as HTMLElement).tagName === "INPUT") {
      e.preventDefault();
      finishButtonEditing();
    }
  });
  root.append(card);
  el.classList.add("rr-is-editing");
  session = {
    el, key, card, group, urlInput, isOther,
    before: { text: { ...button.text }, link: button.link },
    showError: (message) => { error.textContent = message; },
  };
  placeNear(card, el);
  (card.querySelector("input") as HTMLInputElement).focus();
}

/**
 * Close the button being edited, keeping the changes. Empty text goes back to what it was.
 * A web address that isn't valid keeps the card open, unless `force` (Save, Publish, Undo):
 * then the button keeps its earlier link.
 */
export function finishButtonEditing(force = false) {
  const s = session;
  if (!s) return;
  const button = ed.current.buttons[s.key];
  const link = s.urlInput.value.trim();
  if (s.isOther() && !isValidLink(link)) {
    if (!force) {
      s.showError(link ? "That doesn't look like a web address. Check it starts with https://" : "Type the web address, or choose a page.");
      s.urlInput.focus();
      return;
    }
    if (button.link !== s.before.link) ed.change((c) => { c.buttons[s.key].link = s.before.link; }, s.group);
    toast("That web address wasn't valid, so the button keeps its earlier link.", "info");
  }
  end(s);
  const tidied = { en: button.text.en.replace(/\s+/g, " ").trim(), es: button.text.es.replace(/\s+/g, " ").trim() };
  const emptied = (["en", "es"] as const).filter((l) => !tidied[l]);
  for (const l of emptied) tidied[l] = s.before.text[l];
  if (tidied.en !== button.text.en || tidied.es !== button.text.es) ed.change((c) => { c.buttons[s.key].text = tidied; }, s.group);
  if (emptied.length) toast(`A button needs text, so the earlier ${emptied.map((l) => LANG_NAMES[l]).join(" and ")} text was kept.`, "info");
  ed.render();
}

function cancel() {
  const s = session;
  if (!s) return;
  end(s);
  const button = ed.current.buttons[s.key];
  if (button.link !== s.before.link || button.text.en !== s.before.text.en || button.text.es !== s.before.text.es)
    ed.change((c) => { c.buttons[s.key] = { text: { ...s.before.text }, link: s.before.link }; }, s.group);
  ed.render();
}

function end(s: Session) {
  session = null;
  s.card.remove();
  s.el.classList.remove("rr-is-editing");
}
