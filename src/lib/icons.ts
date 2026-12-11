// SVG icon bodies. icon(name) wraps one in the shared <svg> frame.
// DUO = the custom two-tone set drawn for this site (classes d / g / gf / wf are styled in styles.css).
// ICONS = interface glyphs and brand-colored social logos. "{gid}" marks a gradient id made unique per use.

const FRAME = "<svg class=\"icon\" viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"1.8\" stroke-linecap=\"round\" stroke-linejoin=\"round\" aria-hidden=\"true\">{}</svg>";

export const DUO: Record<string, string> = {
  "chat": "<path d=\"M4 5.5A2.5 2.5 0 0 1 6.5 3h11A2.5 2.5 0 0 1 20 5.5v7a2.5 2.5 0 0 1-2.5 2.5H11l-4.5 4v-4A2.5 2.5 0 0 1 4 12.5z\" class=\"d\"/><path d=\"M4 5.5A2.5 2.5 0 0 1 6.5 3h11A2.5 2.5 0 0 1 20 5.5v7a2.5 2.5 0 0 1-2.5 2.5H11l-4.5 4v-4A2.5 2.5 0 0 1 4 12.5z\"/><path class=\"gf\" d=\"m12 5.4 1 2.6 2.6 1-2.6 1-1 2.6-1-2.6-2.6-1 2.6-1z\"/>",
  "audit": "<rect x=\"4.5\" y=\"4\" width=\"15\" height=\"17.5\" rx=\"2.5\" class=\"d\"/><rect x=\"4.5\" y=\"4\" width=\"15\" height=\"17.5\" rx=\"2.5\"/><rect x=\"9\" y=\"2.5\" width=\"6\" height=\"3.2\" rx=\"1.1\" fill=\"var(--icon-bg, #fff)\"/><path class=\"g\" stroke-width=\"2.2\" d=\"M8.8 17.5v-3M12 17.5v-6M15.2 17.5v-4\"/>",
  "map": "<circle cx=\"5.5\" cy=\"18\" r=\"2.3\" class=\"d\"/><circle cx=\"5.5\" cy=\"18\" r=\"2.3\"/><path stroke-dasharray=\"1.6 2.4\" d=\"M7.8 17.2c3.6-.6 3.2-4.6 6.4-6 1.4-.6 3.3-.6 3.3-1.6\"/><path d=\"M17.5 10V3\"/><path class=\"gf\" d=\"M17.5 3h4.3l-1.3 1.8 1.3 1.8h-4.3z\"/>",
  "sliders": "<rect x=\"2.5\" y=\"4\" width=\"17\" height=\"15\" rx=\"3\" class=\"d\"/><rect x=\"2.5\" y=\"4\" width=\"17\" height=\"15\" rx=\"3\"/><circle cx=\"7.6\" cy=\"9.6\" r=\"2.1\"/><path d=\"M12 8.6h4.5M12 11.4h3M6 15h7\"/><circle class=\"gf\" cx=\"18.6\" cy=\"17.6\" r=\"3.6\"/><path stroke=\"#fff\" stroke-width=\"1.6\" d=\"m16.9 17.7 1.1 1.1 2.2-2.3\"/>",
  "layers": "<rect x=\"3.5\" y=\"5\" width=\"17\" height=\"15.5\" rx=\"2.5\" class=\"d\"/><rect x=\"3.5\" y=\"5\" width=\"17\" height=\"15.5\" rx=\"2.5\"/><path d=\"M8 3v4M16 3v4M3.5 10h17\"/><g fill=\"currentColor\" stroke=\"none\"><circle cx=\"8\" cy=\"13.8\" r=\"1\"/><circle cx=\"12\" cy=\"13.8\" r=\"1\"/><circle cx=\"16\" cy=\"13.8\" r=\"1\"/><circle cx=\"8\" cy=\"17.2\" r=\"1\"/><circle cx=\"12\" cy=\"17.2\" r=\"1\"/></g><circle class=\"gf\" cx=\"16\" cy=\"17.2\" r=\"1.8\"/>",
  "website": "<rect x=\"2\" y=\"3.5\" width=\"20\" height=\"16\" rx=\"2.5\" class=\"d\"/><rect x=\"2\" y=\"3.5\" width=\"20\" height=\"16\" rx=\"2.5\"/><path d=\"M2 8h20\"/><g fill=\"currentColor\" stroke=\"none\"><circle cx=\"5\" cy=\"5.8\" r=\".8\"/><circle cx=\"7.6\" cy=\"5.8\" r=\".8\"/></g><path d=\"m8.3 11.2-2.6 2.6 2.6 2.6M12.6 11.2l2.6 2.6-2.6 2.6\"/><circle class=\"gf\" cx=\"18.5\" cy=\"17.5\" r=\"3.6\"/><path stroke=\"#fff\" stroke-width=\"1.5\" d=\"m17.2 16.2 2.6 1.3-2.6 1.3\"/>",
  "search": "<circle cx=\"10.5\" cy=\"10.5\" r=\"7\" class=\"d\"/><circle cx=\"10.5\" cy=\"10.5\" r=\"7\"/><path stroke-width=\"2.4\" d=\"m15.7 15.7 5 5\"/><path class=\"g\" stroke-width=\"1.4\" d=\"M9.6 7.4 8.8 13.6M12.6 7.4l-.8 6.2M7.4 9.4h6M7 11.6h6\"/>",
  "sprout": "<path d=\"M3 13h18M12 13V7.5\"/><path d=\"M12 11C12 7.4 9.5 5.2 5 5.2c0 3.6 2.5 5.8 7 5.8z\" class=\"d\"/><path d=\"M12 11C12 7.4 9.5 5.2 5 5.2c0 3.6 2.5 5.8 7 5.8z\"/><path d=\"M12 9c0-3.6 2.5-6 7-6 0 3.7-2.5 6-7 6z\" class=\"d\"/><path d=\"M12 9c0-3.6 2.5-6 7-6 0 3.7-2.5 6-7 6z\"/><path class=\"g\" d=\"M12 13v7M12 15.2c-1.4 0-2.6.9-3.4 2.8M12 16.2c1.4 0 2.7 1 3.4 2.9M8.6 18l-1.3 1.2M15.4 19.1l1.2 1\"/>",
  "heart": "<path d=\"M12 6.5C10 5 7 4.5 3.5 5v13c3.5-.5 6.5 0 8.5 1.5 2-1.5 5-2 8.5-1.5V5C17 4.5 14 5 12 6.5z\" class=\"d\"/><path d=\"M12 6.5C10 5 7 4.5 3.5 5v13c3.5-.5 6.5 0 8.5 1.5 2-1.5 5-2 8.5-1.5V5C17 4.5 14 5 12 6.5z\"/><path d=\"M12 6.5v13M6 9h3.2M6 12h3.2\"/><path class=\"gf\" d=\"M16.3 13.4c-.4-.3-2.4-1.6-2.4-3a1.2 1.2 0 0 1 2.4-.5 1.2 1.2 0 0 1 2.4.5c0 1.4-2 2.7-2.4 3z\"/>",
  "video": "<rect x=\"6.5\" y=\"2.5\" width=\"11\" height=\"19\" rx=\"2.6\" class=\"d\"/><rect x=\"6.5\" y=\"2.5\" width=\"11\" height=\"19\" rx=\"2.6\"/><path d=\"M10.5 5h3M9 18.3h6\"/><path class=\"g\" stroke-width=\"2\" d=\"M9 18.3h3.4\"/><path class=\"gf\" d=\"M10.6 9.2v5.2l4.3-2.6z\"/>",
  "globe": "<path d=\"M2.5 4.5a2 2 0 0 1 2-2H11a2 2 0 0 1 2 2V9a2 2 0 0 1-2 2H7.5l-3 2.5V11a2 2 0 0 1-2-2z\" class=\"d\"/><path d=\"M2.5 4.5a2 2 0 0 1 2-2H11a2 2 0 0 1 2 2V9a2 2 0 0 1-2 2H7.5l-3 2.5V11a2 2 0 0 1-2-2z\"/><path stroke-width=\"1.4\" d=\"m5.4 8.9 2.35-4.6 2.35 4.6M6.3 7.3h2.9\"/><path class=\"g\" d=\"M11.5 13.5a2 2 0 0 1 2-2h6a2 2 0 0 1 2 2V18a2 2 0 0 1-2 2v2.5l-3-2.5h-3a2 2 0 0 1-2-2z\"/><path class=\"g\" stroke-width=\"1.4\" d=\"M14.8 18.4v-3.6l3.2 3.6v-3.6M14.9 13.6c.5-.4 1-.4 1.6 0s1.1.4 1.6 0\"/>",
  "pin": "<rect x=\"2.5\" y=\"3.5\" width=\"19\" height=\"13\" rx=\"2.2\" class=\"d\"/><rect x=\"2.5\" y=\"3.5\" width=\"19\" height=\"13\" rx=\"2.2\"/><path d=\"M9 20.5h6M12 16.5v4\"/><path class=\"gf\" d=\"M12 14.2s-3.2-2.7-3.2-5a3.2 3.2 0 0 1 6.4 0c0 2.3-3.2 5-3.2 5z\"/><circle class=\"wf\" cx=\"12\" cy=\"9.2\" r=\"1.1\"/>",
  "phone": "<path d=\"M5 3.5h3l1.6 4.2-2.1 1.4a11.5 11.5 0 0 0 5.4 5.4l1.4-2.1 4.2 1.6v3a2 2 0 0 1-2 2A14.5 14.5 0 0 1 3 5.5a2 2 0 0 1 2-2z\" class=\"d\"/><path d=\"M5 3.5h3l1.6 4.2-2.1 1.4a11.5 11.5 0 0 0 5.4 5.4l1.4-2.1 4.2 1.6v3a2 2 0 0 1-2 2A14.5 14.5 0 0 1 3 5.5a2 2 0 0 1 2-2z\"/><path class=\"g\" d=\"M15 3a6 6 0 0 1 6 6M15 6.6A2.4 2.4 0 0 1 17.4 9\"/>",
  "mail": "<rect x=\"2.5\" y=\"5\" width=\"18\" height=\"14\" rx=\"2.5\" class=\"d\"/><rect x=\"2.5\" y=\"5\" width=\"18\" height=\"14\" rx=\"2.5\"/><path d=\"m3.5 6.8 8 5.7 8-5.7\"/><circle class=\"gf\" cx=\"19.6\" cy=\"5.6\" r=\"2.8\"/>",
  "clock": "<circle cx=\"12\" cy=\"13.5\" r=\"7.8\" class=\"d\"/><circle cx=\"12\" cy=\"13.5\" r=\"7.8\"/><path d=\"M10 2.5h4M12 2.5v3.2M18.2 6.6l1.3-1.3\"/><path class=\"g\" stroke-width=\"2\" d=\"M12 9.6v4l2.7 1.7\"/>",
  "form": "<path d=\"M6 2.5h8l4.5 4.5v5.5M11 21.5H6a2 2 0 0 1-2-2v-15a2 2 0 0 1 2-2\" class=\"d\"/><path d=\"M6 2.5h8l4.5 4.5v5.5M11 21.5H6a2 2 0 0 1-2-2v-15a2 2 0 0 1 2-2\"/><path d=\"M14 2.5V7h4.5M7.5 11h6M7.5 14h4\"/><path class=\"gf\" d=\"m13.2 21 .5-2.6 5.6-5.6a1.5 1.5 0 0 1 2.1 2.1l-5.6 5.6z\"/>",
  "steps": "<path class=\"d\" d=\"M3 20.5h5V16h5v-4.5h5V7h3v13.5z\"/><path d=\"M3 20.5h5V16h5v-4.5h5V7h3\"/><path class=\"g\" d=\"M19.5 7V2.5\"/><path class=\"gf\" d=\"M19.5 2.5h3l-1 1.3 1 1.3h-3z\"/>",
};

export const ICONS: Record<string, string> = {
  "arrow": "<path d=\"M7 17 17 7M8 7h9v9\"/>",
  "arrow-right": "<path d=\"M5 12h14M13 6l6 6-6 6\"/>",
  "arrow-up": "<path d=\"M12 19V5M5 12l7-7 7 7\"/>",
  "check": "<path d=\"M20 6 9 17l-5-5\"/>",
  "plus": "<path d=\"M12 5v14M5 12h14\"/>",
  "menu": "<path d=\"M4 7h16M4 12h16M4 17h16\"/>",
  "chevron": "<path d=\"m6 9 6 6 6-6\"/>",
  "chat": "<path d=\"M21 11.5a8.4 8.4 0 0 1-9 8.4 8.6 8.6 0 0 1-3.8-.9L3 20l1.1-4.6A8.4 8.4 0 0 1 3 11.5 8.5 8.5 0 0 1 12 3a8.5 8.5 0 0 1 9 8.5z\"/>",
  "search": "<circle cx=\"11\" cy=\"11\" r=\"7\"/><path d=\"m20 20-3.5-3.5\"/>",
  "trend": "<path d=\"M3 17l6-6 4 4 8-8\"/><path d=\"M14 7h7v7\"/>",
  "map": "<path d=\"M9 4 3 6v14l6-2 6 2 6-2V4l-6 2-6-2z\"/><path d=\"M9 4v14M15 6v14\"/>",
  "sliders": "<path d=\"M4 21v-7M4 10V3M12 21v-9M12 8V3M20 21v-5M20 12V3M1 14h6M9 8h6M17 16h6\"/>",
  "layers": "<path d=\"m12 2 10 5-10 5L2 7l10-5z\"/><path d=\"m2 17 10 5 10-5M2 12l10 5 10-5\"/>",
  "audit": "<rect x=\"8\" y=\"2\" width=\"8\" height=\"4\" rx=\"1\"/><path d=\"M16 4h2a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h2\"/><path d=\"m9 14 2 2 4-4\"/>",
  "sprout": "<path d=\"M7 20h10M12 20v-8\"/><path d=\"M12 12c0-4 3-7 8-7 0 5-3 7-8 7zM12 14c0-3-2-6-7-6 0 4 2 6 7 6z\"/>",
  "heart": "<path d=\"M19 14c1.5-1.5 3-3.2 3-5.5A5.5 5.5 0 0 0 16.5 3c-1.8 0-3 .5-4.5 2-1.5-1.5-2.7-2-4.5-2A5.5 5.5 0 0 0 2 8.5c0 2.3 1.5 4 3 5.5l7 7z\"/>",
  "video": "<rect x=\"2\" y=\"6\" width=\"14\" height=\"12\" rx=\"2\"/><path d=\"m16 10 6-3v10l-6-3\"/>",
  "globe": "<circle cx=\"12\" cy=\"12\" r=\"10\"/><path d=\"M2 12h20M12 2a15 15 0 0 1 0 20M12 2a15 15 0 0 0 0 20\"/>",
  "target": "<circle cx=\"12\" cy=\"12\" r=\"10\"/><circle cx=\"12\" cy=\"12\" r=\"6\"/><circle cx=\"12\" cy=\"12\" r=\"2\"/>",
  "phone": "<path d=\"M22 16.9v3a2 2 0 0 1-2.2 2 19.8 19.8 0 0 1-8.6-3.1 19.5 19.5 0 0 1-6-6A19.8 19.8 0 0 1 2.1 4.2 2 2 0 0 1 4.1 2h3a2 2 0 0 1 2 1.7c.1 1 .4 1.9.7 2.8a2 2 0 0 1-.5 2.1L8 9.9a16 16 0 0 0 6 6l1.3-1.3a2 2 0 0 1 2.1-.4c.9.3 1.8.6 2.8.7a2 2 0 0 1 1.7 2z\"/>",
  "mail": "<rect x=\"2\" y=\"4\" width=\"20\" height=\"16\" rx=\"2\"/><path d=\"m22 7-10 6L2 7\"/>",
  "pin": "<path d=\"M20 10c0 6-8 12-8 12s-8-6-8-12a8 8 0 0 1 16 0z\"/><circle cx=\"12\" cy=\"10\" r=\"3\"/>",
  "clock": "<circle cx=\"12\" cy=\"12\" r=\"10\"/><path d=\"M12 6v6l4 2\"/>",
  "form": "<path d=\"M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z\"/><path d=\"M14 2v6h6M8 13h8M8 17h5\"/>",
  "star": "<path fill=\"currentColor\" stroke=\"none\" d=\"m12 2 3.1 6.3 6.9 1-5 4.9 1.2 6.8L12 17.8 5.8 21l1.2-6.8-5-4.9 6.9-1z\"/>",
  "facebook": "<path fill=\"currentColor\" stroke=\"none\" d=\"M14 8h3V4h-3c-2.8 0-4.5 1.8-4.5 4.6V11H7v4h2.5v8h4v-8h3l.5-4h-3.5V9c0-.6.4-1 1-1z\"/>",
  "linkedin": "<path fill=\"currentColor\" stroke=\"none\" d=\"M4.98 3.5a2.5 2.5 0 1 1 0 5 2.5 2.5 0 0 1 0-5zM3 9.5h4V21H3zM9.5 9.5h3.8v1.6h.1c.5-1 1.8-2 3.8-2 4 0 4.8 2.6 4.8 6V21h-4v-5.2c0-1.3 0-2.9-1.8-2.9s-2.1 1.4-2.1 2.8V21h-4z\"/>",
  "instagram": "<defs><radialGradient id=\"{gid}\" cx=\".3\" cy=\"1.07\" r=\"1.5\"><stop offset=\"0\" stop-color=\"#fdf497\"/><stop offset=\".05\" stop-color=\"#fdf497\"/><stop offset=\".45\" stop-color=\"#fd5949\"/><stop offset=\".6\" stop-color=\"#d6249f\"/><stop offset=\".9\" stop-color=\"#285aeb\"/></radialGradient></defs><rect x=\"2\" y=\"2\" width=\"20\" height=\"20\" rx=\"6\" fill=\"url(#{gid})\" stroke=\"none\"/><rect x=\"6.2\" y=\"6.2\" width=\"11.6\" height=\"11.6\" rx=\"3.6\" stroke=\"#fff\" stroke-width=\"1.7\"/><circle cx=\"12\" cy=\"12\" r=\"2.8\" stroke=\"#fff\" stroke-width=\"1.7\"/><circle cx=\"15.5\" cy=\"8.5\" r=\".9\" fill=\"#fff\" stroke=\"none\"/>",
  "tiktok": "<rect x=\"2\" y=\"2\" width=\"20\" height=\"20\" rx=\"6\" fill=\"#000\" stroke=\"none\"/><g stroke-width=\"1.9\"><g stroke=\"#25f4ee\" transform=\"translate(-.7 -.5)\"><path d=\"M13.4 5.6v8.6a2.7 2.7 0 1 1-2.7-2.7\"/><path d=\"M13.4 5.6c.3 2 1.8 3.5 3.8 3.6\"/></g><g stroke=\"#fe2c55\" transform=\"translate(.7 .5)\"><path d=\"M13.4 5.6v8.6a2.7 2.7 0 1 1-2.7-2.7\"/><path d=\"M13.4 5.6c.3 2 1.8 3.5 3.8 3.6\"/></g><g stroke=\"#fff\"><path d=\"M13.4 5.6v8.6a2.7 2.7 0 1 1-2.7-2.7\"/><path d=\"M13.4 5.6c.3 2 1.8 3.5 3.8 3.6\"/></g></g>",
  "tiktok-glyph": "<path fill=\"#25f4ee\" stroke=\"none\" transform=\"translate(-.8 -.6)\" d=\"M16.6 5.82A4.28 4.28 0 0 1 15.54 3h-3.09v12.4a2.59 2.59 0 0 1-2.59 2.5c-1.42 0-2.6-1.16-2.6-2.6 0-1.72 1.66-3.01 3.37-2.48V9.66c-3.45-.46-6.47 2.22-6.47 5.64 0 3.33 2.76 5.7 5.69 5.7 3.14 0 5.69-2.55 5.69-5.7V9.01a7.35 7.35 0 0 0 4.3 1.38V7.3s-1.88.09-3.24-1.48z\"/><path fill=\"#fe2c55\" stroke=\"none\" transform=\"translate(.8 .6)\" d=\"M16.6 5.82A4.28 4.28 0 0 1 15.54 3h-3.09v12.4a2.59 2.59 0 0 1-2.59 2.5c-1.42 0-2.6-1.16-2.6-2.6 0-1.72 1.66-3.01 3.37-2.48V9.66c-3.45-.46-6.47 2.22-6.47 5.64 0 3.33 2.76 5.7 5.69 5.7 3.14 0 5.69-2.55 5.69-5.7V9.01a7.35 7.35 0 0 0 4.3 1.38V7.3s-1.88.09-3.24-1.48z\"/><path fill=\"#fff\" stroke=\"none\" d=\"M16.6 5.82A4.28 4.28 0 0 1 15.54 3h-3.09v12.4a2.59 2.59 0 0 1-2.59 2.5c-1.42 0-2.6-1.16-2.6-2.6 0-1.72 1.66-3.01 3.37-2.48V9.66c-3.45-.46-6.47 2.22-6.47 5.64 0 3.33 2.76 5.7 5.69 5.7 3.14 0 5.69-2.55 5.69-5.7V9.01a7.35 7.35 0 0 0 4.3 1.38V7.3s-1.88.09-3.24-1.48z\"/>",
  "youtube": "<rect x=\"1.5\" y=\"5\" width=\"21\" height=\"14\" rx=\"4.5\" fill=\"#ff0000\" stroke=\"none\"/><path fill=\"#fff\" stroke=\"none\" d=\"m10 9 5.2 3-5.2 3z\"/>",
  "facebook-c": "<circle cx=\"12\" cy=\"12\" r=\"10.5\" fill=\"#1877f2\" stroke=\"none\"/><path fill=\"#fff\" stroke=\"none\" d=\"M13.4 22.4v-7.3h2.4l.4-2.9h-2.8v-1.8c0-.8.3-1.4 1.4-1.4h1.5V6.4a19 19 0 0 0-2.2-.1c-2.2 0-3.7 1.3-3.7 3.8v2.1H8v2.9h2.4v7.3z\"/>",
  "linkedin-c": "<rect x=\"2\" y=\"2\" width=\"20\" height=\"20\" rx=\"4\" fill=\"#0a66c2\" stroke=\"none\"/><path fill=\"#fff\" stroke=\"none\" transform=\"translate(5 4.6) scale(.6)\" d=\"M4.98 3.5a2.5 2.5 0 1 1 0 5 2.5 2.5 0 0 1 0-5zM3 9.5h4V21H3zM9.5 9.5h3.8v1.6h.1c.5-1 1.8-2 3.8-2 4 0 4.8 2.6 4.8 6V21h-4v-5.2c0-1.3 0-2.9-1.8-2.9s-2.1 1.4-2.1 2.8V21h-4z\"/>",
};

export const FLAGS: Record<"en" | "es", string> = {
  "en": "<svg class=\"flag\" viewBox=\"0 0 20 14\" aria-hidden=\"true\"><rect width=\"20\" height=\"14\" fill=\"#b22234\"/><path d=\"M0 1.62h20M0 3.77h20M0 5.92h20M0 8.08h20M0 10.23h20M0 12.38h20\" stroke=\"#fff\" stroke-width=\"1.08\"/><rect width=\"8.6\" height=\"7.54\" fill=\"#3c3b6e\"/><g fill=\"#fff\"><circle cx=\"1.2\" cy=\"1.3\" r=\".42\"/><circle cx=\"3.2\" cy=\"1.3\" r=\".42\"/><circle cx=\"5.2\" cy=\"1.3\" r=\".42\"/><circle cx=\"7.2\" cy=\"1.3\" r=\".42\"/><circle cx=\"1.2\" cy=\"3.1\" r=\".42\"/><circle cx=\"3.2\" cy=\"3.1\" r=\".42\"/><circle cx=\"5.2\" cy=\"3.1\" r=\".42\"/><circle cx=\"7.2\" cy=\"3.1\" r=\".42\"/><circle cx=\"1.2\" cy=\"4.9\" r=\".42\"/><circle cx=\"3.2\" cy=\"4.9\" r=\".42\"/><circle cx=\"5.2\" cy=\"4.9\" r=\".42\"/><circle cx=\"7.2\" cy=\"4.9\" r=\".42\"/><circle cx=\"1.2\" cy=\"6.6\" r=\".42\"/><circle cx=\"3.2\" cy=\"6.6\" r=\".42\"/><circle cx=\"5.2\" cy=\"6.6\" r=\".42\"/><circle cx=\"7.2\" cy=\"6.6\" r=\".42\"/></g></svg>",
  "es": "<svg class=\"flag\" viewBox=\"0 0 20 14\" aria-hidden=\"true\"><rect width=\"20\" height=\"14\" fill=\"#fff\"/><rect width=\"6.67\" height=\"14\" fill=\"#006847\"/><rect x=\"13.33\" width=\"6.67\" height=\"14\" fill=\"#ce1126\"/><circle cx=\"10\" cy=\"7\" r=\"1.9\" fill=\"#8c6a3f\"/><path d=\"M8.3 8.3a2.3 2.3 0 0 0 3.4 0\" stroke=\"#006847\" stroke-width=\".55\" fill=\"none\"/></svg>",
};

let gid = 0;

export function icon(name: string): string {
  let body = DUO[name] ?? ICONS[name];
  if (body === undefined) throw new Error(`Unknown icon: ${name}`);
  if (body.includes("{gid}")) body = body.replaceAll("{gid}", `ig${++gid}`);
  return FRAME.split("{}").join(body);
}
