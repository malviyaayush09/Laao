import localFont from "next/font/local";

/** Overpass, self-hosted. It descends from highway-sign lettering: 800 for headings, 600 for controls and labels, 400 for text. */
export const overpass = localFont({
  src: [
    { path: "./fonts/overpass-latin-400-normal.woff2", weight: "400", style: "normal" },
    { path: "./fonts/overpass-latin-600-normal.woff2", weight: "600", style: "normal" },
    { path: "./fonts/overpass-latin-800-normal.woff2", weight: "800", style: "normal" },
  ],
  variable: "--font-overpass",
  display: "swap",
  fallback: ["system-ui", "Arial"],
});

/** Latin-extended (₹ and accented names). Not preloaded; the browser fetches it only when a glyph needs it. */
export const overpassExt = localFont({
  src: [
    { path: "./fonts/overpass-latin-ext-400-normal.woff2", weight: "400", style: "normal" },
    { path: "./fonts/overpass-latin-ext-600-normal.woff2", weight: "600", style: "normal" },
    { path: "./fonts/overpass-latin-ext-800-normal.woff2", weight: "800", style: "normal" },
  ],
  variable: "--font-overpass-ext",
  display: "swap",
  preload: false,
});

/** Devanagari for Hindi. */
export const devanagari = localFont({
  src: [
    { path: "./fonts/noto-sans-devanagari-devanagari-400-normal.woff2", weight: "400", style: "normal" },
    { path: "./fonts/noto-sans-devanagari-devanagari-700-normal.woff2", weight: "600 800", style: "normal" },
  ],
  variable: "--font-deva",
  display: "swap",
  preload: false,
});
