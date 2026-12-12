// /api/contact (anyone, from the site's own pages)
//   GET  -> { configured: true | false }
//   POST { name, email, phone?, message, lang, page, website? }  -> { sent: true }
// Hands the message to the n8n workflow at CONTACT_WEBHOOK_URL, which emails it to the business
// email (Business settings) with the visitor as Reply-To. Without the settings, or if n8n doesn't
// answer, it says { fallback: true } and the page opens the visitor's email app instead.
// "website" is a field visitors never see: bots fill it in, and those messages are dropped.
import settings from "../src/content/site.json" with { type: "json" };
import { checkMessage, tooMany } from "./_lib/contact.js";
import { HttpError, json, readJson, route } from "./_lib/http.js";

export default route({
  // GET: whether the form is connected (both settings present), without revealing them.
  async GET() {
    return json({ configured: Boolean(process.env.CONTACT_WEBHOOK_URL && process.env.CONTACT_WEBHOOK_SECRET) });
  },
  async POST(request) {
    const msg = checkMessage(await readJson(request, 20_000));
    if (!msg) return json({ sent: true }); // a bot: pretend it worked
    const ip = (request.headers.get("x-forwarded-for") ?? "").split(",")[0].trim() || "unknown";
    if (tooMany(ip)) throw new HttpError(429, "Too many messages. Please wait a few minutes, or email us directly.");

    const url = process.env.CONTACT_WEBHOOK_URL;
    const secret = process.env.CONTACT_WEBHOOK_SECRET;
    if (!url || !secret) return json({ error: "The contact form isn't set up yet.", fallback: true }, 503);

    const site = new URL(request.url).origin;
    let res;
    try {
      res = await fetch(url, {
        method: "POST",
        headers: { "Content-Type": "application/json", "X-Contact-Secret": secret },
        body: JSON.stringify({ ...msg, to: settings.email, business: settings.name, site, sentAt: new Date().toISOString() }),
        signal: AbortSignal.timeout(15_000),
      });
    } catch (err) {
      console.error("Contact webhook unreachable:", err);
      return json({ error: "The message couldn't be sent.", fallback: true }, 502);
    }
    if (!res.ok) {
      console.error(`Contact webhook answered ${res.status}`);
      return json({ error: "The message couldn't be sent.", fallback: true }, 502);
    }
    return json({ sent: true });
  },
});
