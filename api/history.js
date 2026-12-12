// /api/history (editors only)
//   GET ?page=home        past versions of the page on the live site -> { page, versions: [{ sha, message, author, date }] }
//   POST { page, sha }    bring that version back as a draft of this page only (publish to make it live)
// page "site" is Business settings (src/content/site.json), "layout" the header and footer.
import { requireEditor } from "./_lib/auth.js";
import { checkPage, contentName, contentPath, LAYOUT, parseContent, restoreValues, serialize } from "./_lib/content.js";
import { draftBranch, ensureDraftBranch, fileHistory, getFile, liveBranch, putFile } from "./_lib/github.js";
import { HttpError, json, readJson, route } from "./_lib/http.js";
import { parseSettings, restoreSettings, SETTINGS_NAME, SETTINGS_PATH } from "./_lib/settings.js";

/** Where a page's (or the settings') versions live, and how to read and restore them. */
function target(rawPage) {
  if (rawPage === "site") return { page: "site", path: SETTINGS_PATH, name: SETTINGS_NAME, parse: parseSettings, restore: restoreSettings };
  const page = checkPage(rawPage);
  const parse = (text, where) => parseContent(text, where, { seo: page !== LAYOUT });
  return { page, path: contentPath(page), name: contentName(page), parse, restore: restoreValues };
}

export default route({
  async GET(request) {
    requireEditor(request);
    const { page, path } = target(new URL(request.url).searchParams.get("page"));
    return json({ page, versions: await fileHistory(path) });
  },

  async POST(request) {
    const user = requireEditor(request);
    const { page: rawPage, sha } = await readJson(request, 10_000);
    const { page, path, name, parse, restore } = target(rawPage);
    if (typeof sha !== "string" || !/^[0-9a-f]{7,40}$/.test(sha)) throw new HttpError(400, "Unknown version.");
    const versions = await fileHistory(path, 100);
    const version = versions.find((v) => v.sha.startsWith(sha));
    if (!version) throw new HttpError(404, "That version isn't in this page's history.");
    const old = await getFile(path, version.sha);
    if (!old) throw new HttpError(404, "That version of the page can't be found.");

    await ensureDraftBranch();
    // A draft started before the file was added doesn't have it yet: start from the live one.
    const current = (await getFile(path, draftBranch())) ?? { ...(await getFile(path, liveBranch())), sha: undefined };
    const now = parse(current.text, `${page} draft`);
    const content = restore(now, parse(old.text, `${page}@${sha}`));
    if (serialize(content) !== current.text) {
      const date = version.date.slice(0, 10);
      await putFile(path, serialize(content), {
        message: `Restore ${name} to the version of ${date}`,
        sha: current.sha,
        author: user,
      });
    }
    return json({ page, content, restored: version });
  },
});
