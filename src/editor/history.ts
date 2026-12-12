// Earlier versions of this page (or of Business settings) on the live website. Restore brings one
// back as a draft of that page only; Publish puts it live.
import { api } from "./api";
import type { Editor } from "./editor";
import { DRAFT_NAMES } from "./model";
import { confirmDialog, formatDate, h, panel, toast } from "./ui";
import { previewSettings } from "./business";
import type { SiteSettings } from "./api";

/** target: this page, or "site" for Business settings. */
export async function openHistory(ed: Editor, target: string = ed.page) {
  const list = h("ol", { class: "rr-history" }, h("li", { class: "rr-history__loading" }, "Loading…"));
  const what = target === "site" ? "the business settings" : "this page";
  panel(`History: ${DRAFT_NAMES[target]}`, [
    h("p", { class: "rr-field__hint" }, `Versions of ${what} that were live, newest first. Restoring one changes only ${what}, as a draft: check it, then Publish.`),
    list,
  ]);
  let versions;
  try {
    versions = await api.history(target);
  } catch (err) {
    list.replaceChildren(h("li", {}, "The history couldn't be loaded."));
    return ed.handleError(err);
  }
  list.replaceChildren(
    ...versions.map((v, i) =>
      h(
        "li",
        { class: "rr-history__item" },
        h("div", { class: "rr-history__when" }, formatDate(v.date), " · ", v.author),
        h("div", { class: "rr-history__what" }, v.message),
        i === 0
          ? h("span", { class: "rr-history__live" }, "Live now")
          : h("button", { class: "rr-btn", type: "button", onclick: () => restore(ed, target, v.sha, v.date) }, "Restore this version"),
      ),
    ),
  );
}

async function restore(ed: Editor, target: string, sha: string, date: string) {
  const isPage = target === ed.page;
  if (isPage && ed.isDirty()) return toast("Please Save draft (or Undo) your current changes first.", "info");
  const ok = await confirmDialog({
    title: "Restore this version?",
    body: [
      `${isPage ? `The ${DRAFT_NAMES[target]} page goes` : "The business settings go"} back to how ${isPage ? "it was" : "they were"} on ${formatDate(date)}, as a draft.`,
      "Nothing else is affected. Nothing changes on the live website until you Publish.",
    ],
    confirm: "Restore",
  });
  if (!ok) return;
  try {
    const res = await api.restore(target, sha);
    if (isPage) ed.replaceContent(res.content);
    else previewSettings(res.content as unknown as SiteSettings);
    await ed.refreshStatus();
    toast("Restored as a draft. Check the page, then click Publish to make it live.");
  } catch (err) {
    ed.handleError(err);
  }
}
