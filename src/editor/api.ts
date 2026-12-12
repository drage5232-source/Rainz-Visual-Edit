// Calls to the editor backend (api/*.js).
import type { PageContent, Patch } from "./model";
import type { SiteSettings } from "../lib/site";

export type { SiteSettings };

export class ApiError extends Error {
  constructor(public status: number, message: string) {
    super(message);
  }
}

/** advanced: may edit custom structured data ("advanced": true in EDITORS). */
export interface User { name: string; email: string; advanced?: boolean }
export interface DraftStatus {
  hasDraft: boolean;
  pages: string[];
  photos: number;
  saves: { message: string; author: string; date: string }[];
}
export interface Version { sha: string; message: string; author: string; date: string }

async function call<T>(method: string, path: string, body?: unknown, raw?: { data: Blob; name: string }): Promise<T> {
  let res: Response;
  try {
    res = await fetch(path, {
      method,
      credentials: "same-origin",
      headers: raw
        ? { "Content-Type": raw.data.type || "application/octet-stream", "X-File-Name": encodeURIComponent(raw.name) }
        : body !== undefined ? { "Content-Type": "application/json" } : {},
      body: raw ? raw.data : body !== undefined ? JSON.stringify(body) : undefined,
    });
  } catch {
    throw new ApiError(0, "Couldn't reach the server. Check your internet connection and try again.");
  }
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new ApiError(res.status, data.error || `Something went wrong (${res.status}). Please try again.`);
  return data as T;
}

export const api = {
  me: () => call<{ user: User | null }>("GET", "/api/session").then((d) => d.user),
  logout: () => call("DELETE", "/api/session"),
  content: (page: string) => call<{ content: PageContent; source: "draft" | "live" }>("GET", `/api/content?page=${page}`),
  save: (page: string, patch: Patch) => call<{ content: PageContent; saved: boolean }>("PUT", "/api/content", { page, ...patch }),
  status: () => call<DraftStatus>("GET", "/api/draft"),
  publish: () => call<{ published: DraftStatus }>("POST", "/api/draft"),
  discard: () => call("DELETE", "/api/draft"),
  history: (page: string) => call<{ versions: Version[] }>("GET", `/api/history?page=${page}`).then((d) => d.versions),
  restore: (page: string, sha: string) => call<{ content: PageContent }>("POST", "/api/history", { page, sha }),
  settings: () => call<{ settings: SiteSettings; source: "draft" | "live" }>("GET", "/api/settings"),
  saveSettings: (patch: Partial<SiteSettings>) => call<{ settings: SiteSettings; saved: boolean }>("PUT", "/api/settings", patch),
  upload: (data: Blob, name: string) => call<{ src: string }>("POST", "/api/upload", undefined, { data, name }).then((d) => d.src),
};
