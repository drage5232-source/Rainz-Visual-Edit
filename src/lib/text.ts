// Page text is plain text; the only markup is **bold**, used for lead-in labels such as "Who it's for:".
// Shared by the site build and the editor (which must not pull in every page's content).

const escapeHtml = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

/** Plain text to HTML. */
export function textToHtml(text: string): string {
  return escapeHtml(text).replace(/\*\*(.+?)\*\*/g, "<strong>$1</strong>");
}
