// While editing, addresses start with /admin (/admin, /admin/about, /admin/es/faqs...), so the
// browser shows when you're in edit mode. vercel.json serves them for logged-in editors; for
// everyone else /admin/... redirects to the normal page.

const PREFIX = "/admin";
const isAdmin = (path: string) => path === PREFIX || path.startsWith(`${PREFIX}/`);

/** "/about#x" -> "/admin/about#x", "/" -> "/admin". Other addresses are returned as they are. */
export function toAdmin(href: string): string {
  if (!href.startsWith("/") || href.startsWith("//")) return href;
  const [, path, rest] = /^([^?#]*)(.*)$/.exec(href)!;
  if (isAdmin(path) || /^\/(api|assets|_astro)(\/|$)/.test(path) || /\.\w+$/.test(path)) return href;
  return `${path === "/" ? PREFIX : PREFIX + path}${rest}`;
}

/** "/admin/about" -> "/about", "/admin" -> "/". */
export function toPublic(href: string): string {
  const [, path, rest] = /^([^?#]*)(.*)$/.exec(href)!;
  if (!isAdmin(path)) return href;
  return `${path.slice(PREFIX.length) || "/"}${rest}`;
}

/** Show the /admin address, and keep links on the site inside edit mode. */
export function useAdminAddress(skip: Element) {
  const here = location.pathname + location.search + location.hash;
  const admin = toAdmin(here);
  if (admin !== here) history.replaceState(history.state, "", admin);
  document.querySelectorAll<HTMLAnchorElement>("a[href]").forEach((a) => {
    if (skip.contains(a)) return;
    const href = a.getAttribute("href")!;
    const next = toAdmin(href);
    if (next !== href) a.setAttribute("href", next);
  });
}

/** The normal address of the page you're on, for leaving edit mode. */
export const publicAddress = () => toPublic(location.pathname + location.search + location.hash);
