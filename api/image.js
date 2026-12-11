// /api/image (editors only)
//   GET ?src=/assets/img/uploads/...   an uploaded photo that isn't live yet, for previewing drafts.
import { requireEditor } from "./_lib/auth.js";
import { getRaw, readBranch } from "./_lib/github.js";
import { HttpError, route } from "./_lib/http.js";

const TYPES = { jpg: "image/jpeg", png: "image/png", webp: "image/webp", gif: "image/gif", avif: "image/avif" };
const UPLOAD = /^\/assets\/img\/uploads\/\d{4}-\d{2}\/[a-z0-9-]+\.(jpg|png|webp|gif|avif)$/;

export default route({
  async GET(request) {
    requireEditor(request);
    const src = new URL(request.url).searchParams.get("src") ?? "";
    const m = UPLOAD.exec(src);
    if (!m) throw new HttpError(400, "Not an uploaded photo.");
    const bytes = await getRaw(`public${src}`, await readBranch());
    if (!bytes) throw new HttpError(404, "Photo not found.");
    // Uploaded file names are unique, so the browser may keep them.
    return new Response(bytes, { headers: { "Content-Type": TYPES[m[1]], "Cache-Control": "private, max-age=86400" } });
  },
});
