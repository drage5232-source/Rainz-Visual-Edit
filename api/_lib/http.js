// Small helpers shared by the editor's API functions (api/*.js). Files in api/_lib are not routes.

export class HttpError extends Error {
  /** @param {number} status @param {string} message */
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

/** JSON response that is never cached. */
export function json(data, status = 200, headers = {}) {
  return Response.json(data, { status, headers: { "Cache-Control": "no-store", ...headers } });
}

/**
 * Wrap a function's method handlers: unknown methods get 405, cross-site writes get 403,
 * HttpErrors become JSON errors, anything else a logged 500.
 * @param {Record<string, (request: Request) => Promise<Response>>} handlers
 */
export function route(handlers) {
  return {
    async fetch(request) {
      const handler = handlers[request.method];
      if (!handler) return json({ error: "Method not allowed" }, 405, { Allow: Object.keys(handlers).join(", ") });
      try {
        if (request.method !== "GET") checkSameOrigin(request);
        return await handler(request);
      } catch (err) {
        if (err instanceof HttpError) return json({ error: err.message }, err.status);
        console.error(err);
        return json({ error: "Something went wrong on the server. Please try again." }, 500);
      }
    },
  };
}

/** Writes must come from the site itself (the editor page), not from another site. */
export function checkSameOrigin(request) {
  const origin = request.headers.get("origin");
  const host = request.headers.get("x-forwarded-host") ?? request.headers.get("host");
  let originHost = null;
  try {
    originHost = new URL(origin).host;
  } catch {}
  if (!originHost || !host || originHost !== host) throw new HttpError(403, "Requests must come from the site editor.");
}

/** Parse a JSON body no larger than maxBytes. */
export async function readJson(request, maxBytes = 200_000) {
  const body = await readBytes(request, maxBytes);
  try {
    return JSON.parse(new TextDecoder().decode(body));
  } catch {
    throw new HttpError(400, "The request was not valid JSON.");
  }
}

/** Read the raw body, refusing anything over maxBytes. */
export async function readBytes(request, maxBytes) {
  const declared = Number(request.headers.get("content-length") ?? 0);
  if (declared > maxBytes) throw new HttpError(413, tooLarge(maxBytes));
  const body = new Uint8Array(await request.arrayBuffer());
  if (body.byteLength > maxBytes) throw new HttpError(413, tooLarge(maxBytes));
  return body;
}

const tooLarge = (maxBytes) => `That is too large (limit ${Math.round(maxBytes / 1_000_000)} MB).`;

/** A required environment setting. */
export function env(name) {
  const value = process.env[name];
  if (!value) throw new Error(`Missing environment variable ${name}`);
  return value;
}
