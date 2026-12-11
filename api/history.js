// /api/history (editors only)
//   GET ?page=home        past versions of the page on the live site -> { page, versions: [{ sha, message, author, date }] }
//   POST { page, sha }    bring that version back as a draft of this page only (publish to make it live)
import { requireEditor } from "./_lib/auth.js";
import { checkPage, contentPath, PAGES, parseContent, restoreValues, serialize } from "./_lib/content.js";
import { draftBranch, ensureDraftBranch, fileHistory, getFile, putFile } from "./_lib/github.js";
import { HttpError, json, readJson, route } from "./_lib/http.js";

export default route({
  async GET(request) {
    requireEditor(request);
    const page = checkPage(new URL(request.url).searchParams.get("page"));
    return json({ page, versions: await fileHistory(contentPath(page)) });
  },

  async POST(request) {
    const user = requireEditor(request);
    const { page: rawPage, sha } = await readJson(request, 10_000);
    const page = checkPage(rawPage);
    if (typeof sha !== "string" || !/^[0-9a-f]{7,40}$/.test(sha)) throw new HttpError(400, "Unknown version.");
    const path = contentPath(page);
    const versions = await fileHistory(path, 100);
    const version = versions.find((v) => v.sha.startsWith(sha));
    if (!version) throw new HttpError(404, "That version isn't in this page's history.");
    const old = await getFile(path, version.sha);
    if (!old) throw new HttpError(404, "That version of the page can't be found.");

    await ensureDraftBranch();
    const current = await getFile(path, draftBranch());
    const content = restoreValues(parseContent(current.text, `${page} draft`), parseContent(old.text, `${page}@${sha}`));
    if (serialize(content) !== current.text) {
      const date = version.date.slice(0, 10);
      await putFile(path, serialize(content), {
        message: `Restore ${PAGES[page]} page to the version of ${date}`,
        sha: current.sha,
        author: user,
      });
    }
    return json({ page, content, restored: version });
  },
});
