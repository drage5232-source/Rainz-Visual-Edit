// /api/draft (editors only)
//   GET     unpublished changes -> { hasDraft, pages, photos, saves: [{ message, author, date }] }
//   POST    publish them (live in about 1-2 minutes, once Vercel has rebuilt the site)
//   DELETE  discard them
import { requireEditor } from "./_lib/auth.js";
import { pageOfPath } from "./_lib/content.js";
import { deleteDraft, draftStatus, publishDraft } from "./_lib/github.js";
import { json, route } from "./_lib/http.js";

function describe(status) {
  return {
    hasDraft: status.hasDraft,
    pages: [...new Set(status.files.map(pageOfPath).filter(Boolean))],
    photos: status.files.filter((f) => f.startsWith("public/assets/img/uploads/")).length,
    saves: status.commits.map(({ message, author, date }) => ({ message, author, date })).reverse(),
  };
}

export default route({
  async GET(request) {
    requireEditor(request);
    return json(describe(await draftStatus()));
  },

  async POST(request) {
    const user = requireEditor(request);
    const published = await publishDraft(user);
    return json({ published: describe(published) });
  },

  async DELETE(request) {
    requireEditor(request);
    await deleteDraft();
    return json({ hasDraft: false });
  },
});
