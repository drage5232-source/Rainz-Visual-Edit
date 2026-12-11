// Earlier versions of this page on the live website. Restore brings one back as a draft of this
// page only; Publish puts it live.
import { api } from "./api";
import type { Editor } from "./editor";
import { PAGE_NAMES } from "./model";
import { confirmDialog, formatDate, h, panel, toast } from "./ui";

export async function openHistory(ed: Editor) {
  const list = h("ol", { class: "rr-history" }, h("li", { class: "rr-history__loading" }, "Loading…"));
  panel(`History: ${PAGE_NAMES[ed.page]}`, [
    h("p", { class: "rr-field__hint" }, "Versions of this page that were live, newest first. Restoring one changes only this page, as a draft: check it, then Publish."),
    list,
  ]);
  let versions;
  try {
    versions = await api.history(ed.page);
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
          : h("button", { class: "rr-btn", type: "button", onclick: () => restore(ed, v.sha, v.date) }, "Restore this version"),
      ),
    ),
  );
}

async function restore(ed: Editor, sha: string, date: string) {
  if (ed.isDirty()) return toast("Please Save draft (or Undo) your current changes first.", "info");
  const ok = await confirmDialog({
    title: "Restore this version?",
    body: [
      `The ${PAGE_NAMES[ed.page]} page goes back to how it was on ${formatDate(date)}, as a draft.`,
      "Other pages aren't affected. Nothing changes on the live website until you Publish.",
    ],
    confirm: "Restore",
  });
  if (!ok) return;
  try {
    const res = await api.restore(ed.page, sha);
    ed.replaceContent(res.content);
    await ed.refreshStatus();
    toast("Restored as a draft. Check the page, then click Publish to make it live.");
  } catch (err) {
    ed.handleError(err);
  }
}
