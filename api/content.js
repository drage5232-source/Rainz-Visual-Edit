// /api/content (editors only)
//   GET ?page=home   the page's content, from the draft if there is one -> { page, content, source }
//   PUT { page, seo?, text?, images? }   save changes to the draft      -> { page, content, saved }
//   (seo.custom_schema and seo.schema_override need an editor with "advanced": true in EDITORS)
import { requireEditor } from "./_lib/auth.js";
import { applyPatch, changesCustomSchema, checkPage, contentPath, PAGES, parseContent, serialize } from "./_lib/content.js";
import { draftBranch, ensureDraftBranch, getFile, putFile, readBranch } from "./_lib/github.js";
import { HttpError, json, readJson, route } from "./_lib/http.js";

async function load(page, branch) {
  const file = await getFile(contentPath(page), branch);
  if (!file) throw new HttpError(404, "This page's content file is missing.");
  return { ...file, content: parseContent(file.text, `${page}@${branch}`) };
}

export default route({
  async GET(request) {
    requireEditor(request);
    const page = checkPage(new URL(request.url).searchParams.get("page"));
    const branch = await readBranch();
    const { content } = await load(page, branch);
    return json({ page, content, source: branch === draftBranch() ? "draft" : "live" });
  },

  async PUT(request) {
    const user = requireEditor(request);
    const { page: rawPage, ...patch } = await readJson(request);
    const page = checkPage(rawPage);
    await ensureDraftBranch();
    // Apply to the latest draft, so two editors changing different texts don't undo each other.
    const current = await load(page, draftBranch());
    if (!user.advanced && changesCustomSchema(current.content, patch))
      throw new HttpError(403, "Custom or hand-edited structured data can only be changed by editors with advanced SEO access.");
    const { content, summary, changed } = applyPatch(current.content, patch);
    if (!changed) return json({ page, content, saved: false });
    await putFile(contentPath(page), serialize(content), {
      message: `Edit ${PAGES[page]} page: ${summary}`,
      sha: current.sha,
      author: user,
    });
    return json({ page, content, saved: true });
  },
});
