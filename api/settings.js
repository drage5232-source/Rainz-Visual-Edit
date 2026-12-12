// /api/settings (editors only): Business settings, src/content/site.json
//   GET                  the settings, from the draft if there is one -> { settings, source }
//   PUT { ...changes }   save changes to the draft                      -> { settings, saved }
import { requireEditor } from "./_lib/auth.js";
import { serialize } from "./_lib/content.js";
import { draftBranch, ensureDraftBranch, getFile, putFile, readBranch } from "./_lib/github.js";
import { HttpError, json, readJson, route } from "./_lib/http.js";
import { applySettingsPatch, parseSettings, SETTINGS_NAME, SETTINGS_PATH } from "./_lib/settings.js";

async function load(branch) {
  const file = await getFile(SETTINGS_PATH, branch);
  if (!file) throw new HttpError(404, "The business settings file is missing.");
  return { ...file, settings: parseSettings(file.text, `settings@${branch}`) };
}

export default route({
  async GET(request) {
    requireEditor(request);
    const branch = await readBranch();
    const { settings } = await load(branch);
    return json({ settings, source: branch === draftBranch() ? "draft" : "live" });
  },

  async PUT(request) {
    const user = requireEditor(request);
    const patch = await readJson(request, 50_000);
    await ensureDraftBranch();
    // Apply to the latest draft, so changes from another editor aren't undone.
    const current = await load(draftBranch());
    const { content, summary, changed } = applySettingsPatch(current.settings, patch);
    if (!changed) return json({ settings: content, saved: false });
    await putFile(SETTINGS_PATH, serialize(content), {
      message: `Edit ${SETTINGS_NAME}: ${summary}`,
      sha: current.sha,
      author: user,
    });
    return json({ settings: content, saved: true });
  },
});
