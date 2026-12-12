// "Go there" from the SEO check: open the place an issue is about. On this page that's immediate; on
// another page (or language) the editor goes there with #rr-open=... and opens it once the page loads.
import { toAdmin } from "./address";
import { openBusiness } from "./business";
import type { Editor } from "./editor";
import { openPhoto } from "./images";
import { openSchema } from "./schema-view";
import { openSeo } from "./seo";
import { closePanel, toast } from "./ui";
import { url, type Lang, type PageKey } from "../lib/site";

/** "seo", "schema", "business", "image:<key>" or "text:<key>". */
export type Spot = string;

export interface Target {
  page: PageKey;
  lang: Lang;
  open: Spot;
}

const HASH = "#rr-open=";

export function goTo(ed: Editor, target: Target) {
  if (target.open === "business") return openBusiness(ed);
  if (target.page === ed.page && target.lang === ed.lang) return openHere(ed, target.open);
  if (ed.isDirty()) return toast("Please Save draft (or Undo) your changes on this page first.", "info");
  location.href = toAdmin(url(target.lang, target.page)) + HASH + encodeURIComponent(target.open);
}

/** After the editor starts: open what the address asks for, then tidy the address. */
export function openFromAddress(ed: Editor) {
  if (!location.hash.startsWith(HASH)) return;
  const spot = decodeURIComponent(location.hash.slice(HASH.length));
  history.replaceState(history.state, "", location.pathname + location.search);
  openHere(ed, spot);
}

function openHere(ed: Editor, spot: Spot) {
  if (spot === "seo") return openSeo(ed);
  if (spot === "schema") return openSchema(ed);
  if (spot === "business") return openBusiness(ed);
  const [kind, key] = [spot.slice(0, spot.indexOf(":")), spot.slice(spot.indexOf(":") + 1)];
  const selector = kind === "image" ? `img[data-edit-image="${CSS.escape(key)}"]` : `[data-edit="${CSS.escape(key)}"]`;
  const el = document.querySelector<HTMLElement>(selector);
  if (!el) return toast("That part isn't shown on this page right now.", "info");
  closePanel();
  el.scrollIntoView({ block: "center", behavior: "smooth" });
  el.classList.add("rr-flash");
  setTimeout(() => el.classList.remove("rr-flash"), 2400);
  if (kind === "image") openPhoto(key);
  else if (kind === "text") {
    // Start editing it, as if it had been clicked.
    setTimeout(() => {
      const r = el.getBoundingClientRect();
      el.dispatchEvent(new MouseEvent("click", { bubbles: true, cancelable: true, clientX: r.left + 4, clientY: r.top + 4 }));
    }, 500);
  }
}
