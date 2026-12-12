// An in-memory stand-in for the parts of the GitHub REST API the editor uses:
// refs, contents (read, raw, write), compare, merges and commit history.
import { createHash } from "node:crypto";

const blobSha = (bytes) => createHash("sha1").update(bytes).digest("hex");

export class FakeGitHub {
  constructor(repo, files) {
    this.repo = repo;
    this.commits = new Map();
    this.branches = new Map();
    this.counter = 0;
    const root = this.#commit({ tree: new Map(Object.entries(files).map(([p, c]) => [p, Buffer.from(c)])), parents: [], message: "Initial", author: "Dev" });
    this.branches.set("main", root);
    this.calls = [];
  }

  #commit({ tree, parents, message, author }) {
    const sha = createHash("sha1").update(`commit ${++this.counter}`).digest("hex");
    this.commits.set(sha, { sha, tree, parents, message, author, date: new Date(Date.UTC(2026, 0, 1, 0, this.counter)).toISOString() });
    return sha;
  }

  /** Commit straight to a branch, like a developer pushing. */
  push(branch, changes, message = "Developer change") {
    const head = this.commits.get(this.branches.get(branch));
    const tree = new Map(head.tree);
    // null removes the file.
    for (const [p, c] of Object.entries(changes)) c === null ? tree.delete(p) : tree.set(p, Buffer.from(c));
    this.branches.set(branch, this.#commit({ tree, parents: [head.sha], message, author: "Dev" }));
  }

  file(ref, path) {
    const sha = this.branches.get(ref) ?? ref;
    return this.commits.get(sha)?.tree.get(path)?.toString("utf8");
  }

  #ancestors(sha) {
    const seen = new Set();
    const stack = [sha];
    while (stack.length) {
      const s = stack.pop();
      if (seen.has(s)) continue;
      seen.add(s);
      stack.push(...this.commits.get(s).parents);
    }
    return seen;
  }

  #mergeBase(a, b) {
    const ancA = this.#ancestors(a);
    // Newest common ancestor: walk b's ancestors in creation order, newest first.
    return [...this.#ancestors(b)].filter((s) => ancA.has(s)).sort((x, y) => this.commits.get(y).date.localeCompare(this.commits.get(x).date))[0];
  }

  #changed(fromTree, toTree) {
    const paths = new Set([...fromTree.keys(), ...toTree.keys()]);
    return [...paths].filter((p) => !fromTree.get(p)?.equals(toTree.get(p) ?? Buffer.alloc(0)) || !toTree.has(p));
  }

  fetch = async (input, init = {}) => {
    const url = new URL(input);
    const method = init.method ?? "GET";
    const prefix = `/repos/${this.repo}`;
    if (!url.pathname.startsWith(prefix)) return this.#res(404, { message: "wrong repo" });
    if (init.headers?.Authorization !== "Bearer test-token") return this.#res(401, { message: "Bad credentials" });
    const path = decodeURIComponent(url.pathname.slice(prefix.length));
    const body = init.body ? JSON.parse(init.body) : undefined;
    this.calls.push(`${method} ${path}`);
    let m;

    if ((m = /^\/git\/ref\/heads\/(.+)$/.exec(path)) && method === "GET") {
      const sha = this.branches.get(m[1]);
      return sha ? this.#res(200, { object: { sha } }) : this.#res(404, { message: "Not Found" });
    }
    if (path === "/git/refs" && method === "POST") {
      const name = body.ref.replace("refs/heads/", "");
      if (this.branches.has(name)) return this.#res(422, { message: "Reference already exists" });
      this.branches.set(name, body.sha);
      return this.#res(201, { ref: body.ref });
    }
    if ((m = /^\/git\/refs\/heads\/(.+)$/.exec(path)) && method === "DELETE") {
      if (!this.branches.delete(m[1])) return this.#res(422, { message: "Reference does not exist" });
      return new Response(null, { status: 204 });
    }
    if ((m = /^\/contents\/(.+)$/.exec(path)) && method === "GET") {
      const ref = url.searchParams.get("ref");
      const bytes = this.commits.get(this.branches.get(ref) ?? ref)?.tree.get(m[1]);
      if (!bytes) return this.#res(404, { message: "Not Found" });
      if (init.headers.Accept.includes("raw")) return new Response(bytes, { status: 200 });
      return this.#res(200, { content: bytes.toString("base64"), sha: blobSha(bytes) });
    }
    if ((m = /^\/contents\/(.+)$/.exec(path)) && method === "PUT") {
      const head = this.commits.get(this.branches.get(body.branch));
      if (!head) return this.#res(404, { message: "Branch not found" });
      const existing = head.tree.get(m[1]);
      if (existing && !body.sha) return this.#res(422, { message: "sha wasn't supplied" });
      if (existing && body.sha !== blobSha(existing)) return this.#res(409, { message: "does not match" });
      const tree = new Map(head.tree);
      tree.set(m[1], Buffer.from(body.content, "base64"));
      const sha = this.#commit({ tree, parents: [head.sha], message: body.message, author: body.author.name });
      this.branches.set(body.branch, sha);
      return this.#res(200, { commit: { sha } });
    }
    if ((m = /^\/compare\/(.+)\.\.\.(.+)$/.exec(path))) {
      const base = this.branches.get(m[1]);
      const head = this.branches.get(m[2]);
      const mb = this.#mergeBase(base, head);
      const ancBase = this.#ancestors(base);
      const ahead = [...this.#ancestors(head)].filter((s) => !ancBase.has(s)).map((s) => this.commits.get(s))
        .sort((x, y) => x.date.localeCompare(y.date));
      const files = this.#changed(this.commits.get(mb).tree, this.commits.get(head).tree);
      return this.#res(200, {
        ahead_by: ahead.length,
        files: files.map((filename) => ({ filename })),
        commits: ahead.map((c) => ({ sha: c.sha, commit: { message: c.message, author: { name: c.author, date: c.date } } })),
      });
    }
    if (path === "/merges" && method === "POST") {
      const base = this.branches.get(body.base);
      const head = this.branches.get(body.head);
      if (this.#ancestors(base).has(head)) return new Response(null, { status: 204 });
      const mb = this.commits.get(this.#mergeBase(base, head));
      const baseTree = this.commits.get(base).tree;
      const headTree = this.commits.get(head).tree;
      const ours = new Set(this.#changed(mb.tree, baseTree));
      const tree = new Map(baseTree);
      for (const p of this.#changed(mb.tree, headTree)) {
        if (ours.has(p) && !baseTree.get(p)?.equals(headTree.get(p))) return this.#res(409, { message: "Merge conflict" });
        tree.set(p, headTree.get(p));
      }
      this.branches.set(body.base, this.#commit({ tree, parents: [base, head], message: body.commit_message, author: "Merge" }));
      return this.#res(201, {});
    }
    if (path === "/commits" && method === "GET") {
      const file = url.searchParams.get("path");
      const list = [...this.#ancestors(this.branches.get(url.searchParams.get("sha")))]
        .map((s) => this.commits.get(s))
        // Like git log -- path: the first commit with the file, and non-merge commits that change it.
        .filter((c) => (c.parents.length === 0 ? c.tree.has(file) : c.parents.length === 1 && !this.commits.get(c.parents[0]).tree.get(file)?.equals(c.tree.get(file) ?? Buffer.alloc(0))))
        .sort((x, y) => y.date.localeCompare(x.date))
        .slice(0, Number(url.searchParams.get("per_page") ?? 30));
      return this.#res(200, list.map((c) => ({ sha: c.sha, commit: { message: c.message, author: { name: c.author, date: c.date } } })));
    }
    return this.#res(404, { message: `Fake GitHub doesn't know ${method} ${path}` });
  };

  #res(status, data) {
    return new Response(JSON.stringify(data), { status, headers: { "Content-Type": "application/json" } });
  }
}
