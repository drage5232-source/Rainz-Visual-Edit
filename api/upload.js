// /api/upload (editors only)
//   POST  the photo's bytes as the body, X-File-Name: original file name (optional)
//         -> { src } to use in a photo change saved through /api/content.
// The photo is added to the draft (public/assets/img/uploads/...) and goes live with Publish.
// The editor page shrinks photos over 2 MB before sending; Vercel accepts at most about 4.5 MB.
import { randomBytes } from "node:crypto";
import { requireEditor } from "./_lib/auth.js";
import { ensureDraftBranch, putFile } from "./_lib/github.js";
import { HttpError, json, readBytes, route } from "./_lib/http.js";
import { imageType, MAX_UPLOAD, slug } from "./_lib/upload.js";

export default route({
  async POST(request) {
    const user = requireEditor(request);
    const bytes = await readBytes(request, MAX_UPLOAD);
    const type = imageType(bytes);
    if (!type) throw new HttpError(415, "Please upload a JPG, PNG, WebP, GIF or AVIF photo.");
    const month = new Date().toISOString().slice(0, 7);
    let name = request.headers.get("x-file-name") ?? "";
    try {
      name = decodeURIComponent(name);
    } catch {}
    const file = `${month}/${slug(name)}-${randomBytes(3).toString("hex")}.${type}`;
    await ensureDraftBranch();
    await putFile(`public/assets/img/uploads/${file}`, bytes, { message: `Upload photo ${file}`, sha: null, author: user });
    return json({ src: `/assets/img/uploads/${file}` }, 201);
  },
});
