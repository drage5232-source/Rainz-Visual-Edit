// Click any marked text to type over it on the page. A card under it shows the same text in the
// other language, so both stay in step. Plain text only: pasting drops formatting, Enter finishes.
// Menu labels are links too: their card has a button to go to that page.
import type { Editor } from "./editor";
import { openBusiness } from "./business";
import { LAYOUT_PREFIX } from "./layout";
import { domToText, LANG_NAMES, tidy } from "./model";
import { field, h, isEditorUi, placeNear, root, toast } from "./ui";

interface Session {
  el: HTMLElement;
  key: string;
  inline: boolean;
  card: HTMLElement;
  group: string;
  before: { en: string; es: string };
  cleanup: () => void;
}

let ed: Editor;
let session: Session | null = null;

export function startText(editor: Editor) {
  ed = editor;
  // Capture phase: the click is ours before links, buttons or the FAQ accordion see it.
  document.addEventListener("click", onClick, true);
  document.addEventListener("mousedown", (e) => {
    if (!session) return;
    if (session.el.contains(e.target as Node) || isEditorUi(e.target)) return;
    finishTextEditing();
  }, true);
  window.addEventListener("resize", () => session && place(session));
}

function onClick(e: MouseEvent) {
  if (isEditorUi(e.target)) return;
  const el = (e.target as Element | null)?.closest?.<HTMLElement>("[data-edit]");
  if (!el) return;
  e.preventDefault();
  e.stopPropagation();
  if (session?.el === el) return;
  finishTextEditing();
  begin(el, e);
}

function begin(el: HTMLElement, click: MouseEvent) {
  const key = el.dataset.edit!;
  const value = ed.current.text[key];
  if (!value) return;
  // Text inside a button (FAQ questions) is edited in the card: typing in a button isn't reliable.
  const inline = !el.closest("button, a");
  const group = `text:${key}:${Date.now()}`;
  const { lang, other } = ed;
  // A link to a page of the site (menu, footer, logo): the card offers to go there.
  const goTo = el.closest("a")?.getAttribute("href");
  const goBtn = goTo?.startsWith("/admin")
    ? h("button", { class: "rr-btn", type: "button", onclick: () => { finishTextEditing(); location.href = goTo; } }, "Go to this page →")
    : null;
  // A button whose link is kept in Business settings (the HoneyBook button).
  const linkSetting = el.closest<HTMLElement>("[data-link-setting]")?.dataset.linkSetting;
  const linkBtn = linkSetting
    ? h("button", { class: "rr-btn", type: "button", onclick: () => { finishTextEditing(); openBusiness(ed); } }, "Change the link…")
    : null;

  const fields: HTMLElement[] = [];
  if (!inline) {
    fields.push(field({
      label: LANG_NAMES[lang],
      value: value[lang],
      multiline: true,
      oninput: (v) => {
        ed.change((c) => { c.text[key][lang] = v; }, group);
        ed.render();
      },
    }).el);
  }
  const otherField = field({
    label: `${LANG_NAMES[other]} (${other === "es" ? "Spanish" : "English"} page)`,
    value: value[other],
    multiline: true,
    rows: Math.min(8, Math.max(2, Math.ceil(value[other].length / 48))),
    oninput: (v) => ed.change((c) => { c.text[key][other] = v; }, group),
  });
  fields.push(otherField.el);

  const card = h(
    "div",
    { class: "rr-card", role: "dialog", "aria-label": "Edit text" },
    h("p", { class: "rr-card__hint" }, inline ? `Type on the page to change the ${LANG_NAMES[lang]} text.` : "Change the text here."),
    ...fields,
    value[lang].includes("**") || value[other].includes("**")
      ? h("p", { class: "rr-card__hint" }, "Text between ** and ** shows in bold.")
      : null,
    key.startsWith(LAYOUT_PREFIX) ? h("p", { class: "rr-card__hint" }, "Part of the header or footer: it changes on every page.") : null,
    linkSetting === "honeybook" ? h("p", { class: "rr-card__hint" }, "The button opens your HoneyBook page. Its address is in Business settings (HoneyBook link).") : null,
    h(
      "div",
      { class: "rr-card__actions" },
      goBtn,
      linkBtn,
      h("button", { class: "rr-btn", type: "button", onclick: () => cancel() }, "Cancel"),
      h("button", { class: "rr-btn rr-btn--primary", type: "button", onclick: () => finishTextEditing() }, "Done"),
    ),
  );
  root.append(card);

  const listeners: [EventTarget, string, EventListener][] = [];
  const on = (t: EventTarget, type: string, fn: EventListener) => {
    t.addEventListener(type, fn);
    listeners.push([t, type, fn]);
  };

  if (inline) {
    try {
      el.contentEditable = "plaintext-only";
    } catch {
      el.contentEditable = "true";
    }
    el.spellcheck = true;
    on(el, "input", () => ed.change((c) => { c.text[key][lang] = domToText(el); }, group));
    on(el, "keydown", ((e: KeyboardEvent) => {
      const mod = e.ctrlKey || e.metaKey;
      if (e.key === "Enter") {
        e.preventDefault();
        finishTextEditing();
      } else if (e.key === "Escape") {
        e.preventDefault();
        cancel();
      } else if (mod && ["b", "i", "u"].includes(e.key.toLowerCase())) {
        e.preventDefault(); // no formatting
      }
    }) as EventListener);
    on(el, "paste", ((e: ClipboardEvent) => {
      e.preventDefault();
      const text = (e.clipboardData?.getData("text/plain") ?? "").replace(/\s+/g, " ");
      document.execCommand("insertText", false, text);
    }) as EventListener);
    on(el, "drop", (e) => e.preventDefault());
    el.focus();
    placeCaret(click);
  }
  on(card, "keydown", ((e: KeyboardEvent) => {
    if (e.key === "Escape") cancel();
  }) as EventListener);

  el.classList.add("rr-is-editing");
  session = {
    el, key, inline, card, group,
    before: { ...value },
    cleanup: () => listeners.forEach(([t, type, fn]) => t.removeEventListener(type, fn)),
  };
  place(session);
  // Only once the card sits next to the text: focusing earlier scrolls to where it was first added.
  if (!inline) (card.querySelector("textarea") as HTMLTextAreaElement).focus({ preventScroll: true });
}

/** Put the caret where the editor clicked. */
function placeCaret(e: MouseEvent) {
  const sel = window.getSelection();
  const doc = document as Document & { caretPositionFromPoint?: (x: number, y: number) => { offsetNode: Node; offset: number } | null };
  let range: Range | null = null;
  if (doc.caretPositionFromPoint) {
    const pos = doc.caretPositionFromPoint(e.clientX, e.clientY);
    if (pos) {
      range = document.createRange();
      range.setStart(pos.offsetNode, pos.offset);
    }
  } else if (document.caretRangeFromPoint) {
    range = document.caretRangeFromPoint(e.clientX, e.clientY);
  }
  if (range && sel) {
    range.collapse(true);
    sel.removeAllRanges();
    sel.addRange(range);
  }
}

const place = (s: Session) => placeNear(s.card, s.el);

/** Close the text being edited, keeping the changes. Empty text goes back to what it was. */
export function finishTextEditing() {
  const s = session;
  if (!s) return;
  end(s);
  const value = ed.current.text[s.key];
  const tidied = { en: tidy(value.en), es: tidy(value.es) };
  const emptied = (["en", "es"] as const).filter((l) => !tidied[l]);
  for (const l of emptied) tidied[l] = s.before[l];
  if (tidied.en !== value.en || tidied.es !== value.es) ed.change((c) => { c.text[s.key] = tidied; }, s.group);
  if (emptied.length) toast(`Text can't be empty, so the earlier ${emptied.map((l) => LANG_NAMES[l]).join(" and ")} text was kept.`, "info");
  ed.render();
}

/** Close the text being edited and undo what was typed in it. */
function cancel() {
  const s = session;
  if (!s) return;
  end(s);
  const value = ed.current.text[s.key];
  if (value.en !== s.before.en || value.es !== s.before.es) ed.change((c) => { c.text[s.key] = { ...s.before }; }, s.group);
  ed.render();
}

function end(s: Session) {
  session = null;
  s.cleanup();
  s.card.remove();
  s.el.classList.remove("rr-is-editing");
  s.el.removeAttribute("contenteditable");
  window.getSelection()?.removeAllRanges();
}
