// The editor's storage is this site's GitHub repository.
// Drafts are commits on a draft branch; Publish merges it into the live branch, and Vercel deploys.
//
// Settings: GITHUB_TOKEN (fine-grained token, Contents: read and write, this repository only),
// GITHUB_REPO ("owner/name"), optional GITHUB_BRANCH (default "main") and DRAFT_BRANCH
// (default "content-draft").
import { env, HttpError } from "./http.js";

const API = "https://api.github.com";

export const liveBranch = () => process.env.GITHUB_BRANCH || "main";
export const draftBranch = () => process.env.DRAFT_BRANCH || "content-draft";

async function gh(method, path, body, accept = "application/vnd.github+json") {
  const res = await fetch(`${API}/repos/${env("GITHUB_REPO")}${path}`, {
    method,
    headers: {
      Authorization: `Bearer ${env("GITHUB_TOKEN")}`,
      Accept: accept,
      "X-GitHub-Api-Version": "2022-11-28",
      "User-Agent": "site-editor",
      ...(body ? { "Content-Type": "application/json" } : {}),
    },
    body: body ? JSON.stringify(body) : undefined,
  });
  return res;
}

async function ghJson(method, path, body) {
  const res = await gh(method, path, body);
  if (res.status === 204) return null;
  const data = await res.json().catch(() => null);
  if (!res.ok) {
    const err = new Error(`GitHub ${method} ${path}: ${res.status} ${data?.message ?? ""}`);
    err.status = res.status;
    throw err;
  }
  return data;
}

const enc = (path) => path.split("/").map(encodeURIComponent).join("/");

/** Head commit sha of a branch, or null if it doesn't exist. */
export async function branchSha(branch) {
  try {
    const ref = await ghJson("GET", `/git/ref/heads/${enc(branch)}`);
    return ref.object.sha;
  } catch (err) {
    if (err.status === 404) return null;
    throw err;
  }
}

/** Make sure the draft branch exists, starting it from the live branch. */
export async function ensureDraftBranch() {
  if (await branchSha(draftBranch())) return;
  const base = await branchSha(liveBranch());
  if (!base) throw new Error(`Live branch ${liveBranch()} not found`);
  try {
    await ghJson("POST", "/git/refs", { ref: `refs/heads/${draftBranch()}`, sha: base });
  } catch (err) {
    if (err.status !== 422) throw err; // 422: someone else just created it
  }
}

/** The branch drafts are read from: the draft branch if there is one, else the live branch. */
export async function readBranch() {
  return (await branchSha(draftBranch())) ? draftBranch() : liveBranch();
}

/** A text file at a branch or commit: { text, sha } or null if missing. */
export async function getFile(path, ref) {
  const res = await gh("GET", `/contents/${enc(path)}?ref=${encodeURIComponent(ref)}`);
  if (res.status === 404) return null;
  const data = await res.json();
  if (!res.ok) throw new Error(`GitHub read ${path}@${ref}: ${res.status} ${data?.message ?? ""}`);
  return { text: Buffer.from(data.content, "base64").toString("utf8"), sha: data.sha };
}

/** A file's raw bytes at a branch, or null if missing. */
export async function getRaw(path, ref) {
  const res = await gh("GET", `/contents/${enc(path)}?ref=${encodeURIComponent(ref)}`, undefined, "application/vnd.github.raw+json");
  if (res.status === 404) return null;
  if (!res.ok) throw new Error(`GitHub raw ${path}@${ref}: ${res.status}`);
  return new Uint8Array(await res.arrayBuffer());
}

/**
 * Create or update a file on the draft branch as one commit by the editor.
 * sha: the version the change was based on (null for a new file). A mismatch means someone
 * else saved the same file in the meantime, and the caller gets a 409.
 */
export async function putFile(path, content, { message, sha, author }) {
  try {
    const data = await ghJson("PUT", `/contents/${enc(path)}`, {
      message,
      content: Buffer.from(content).toString("base64"),
      branch: draftBranch(),
      ...(sha ? { sha } : {}),
      author: { name: author.name, email: author.email },
    });
    return data.commit.sha;
  } catch (err) {
    if (err.status === 409 || err.status === 422)
      throw new HttpError(409, "This page was changed by someone else a moment ago. Reload to see the latest version.");
    throw err;
  }
}

/** What the draft holds compared with the live site. */
export async function draftStatus() {
  if (!(await branchSha(draftBranch()))) return { hasDraft: false, files: [], commits: [] };
  const cmp = await ghJson("GET", `/compare/${enc(liveBranch())}...${enc(draftBranch())}`);
  return {
    hasDraft: cmp.ahead_by > 0,
    files: (cmp.files ?? []).map((f) => f.filename),
    commits: (cmp.commits ?? []).map((c) => ({
      sha: c.sha,
      message: c.commit.message,
      author: c.commit.author.name,
      date: c.commit.author.date,
    })),
  };
}

/** Put the draft live: merge the draft branch into the live branch, then remove it. */
export async function publishDraft(user) {
  const status = await draftStatus();
  if (!status.hasDraft) throw new HttpError(400, "There are no unpublished changes.");
  const names = [...new Set(status.commits.map((c) => c.author))].join(", ");
  try {
    await ghJson("POST", "/merges", {
      base: liveBranch(),
      head: draftBranch(),
      commit_message: `Publish site edits\n\nPublished by ${user.name}. Edits by ${names}.`,
    });
  } catch (err) {
    if (err.status === 409)
      throw new HttpError(409, "The live site changed in a way that clashes with these edits. Please ask your web developer to publish them.");
    throw err;
  }
  await deleteDraft();
  return status;
}

/** Throw away all unpublished changes. */
export async function deleteDraft() {
  try {
    await ghJson("DELETE", `/git/refs/heads/${enc(draftBranch())}`);
  } catch (err) {
    if (err.status !== 404 && err.status !== 422) throw err;
  }
}

/** Past versions of a file on the live branch, newest first. */
export async function fileHistory(path, limit = 30) {
  const list = await ghJson("GET", `/commits?sha=${enc(liveBranch())}&path=${encodeURIComponent(path)}&per_page=${limit}`);
  return list.map((c) => ({
    sha: c.sha,
    message: c.commit.message.split("\n")[0],
    author: c.commit.author.name,
    date: c.commit.author.date,
  }));
}
