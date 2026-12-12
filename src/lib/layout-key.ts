// The header and footer (src/content/layout.json) are edited together with each page. In the page's
// markup and in the editor their keys start with this, so they never clash with the page's own keys.
// Its own file: the editor imports it without pulling in every page's content.
export const LAYOUT_PREFIX = "layout:";
