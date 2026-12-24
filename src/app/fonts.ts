import localFont from "next/font/local";

/** Overpass, self-hosted (headings 800, body 400). */
export const overpass = localFont({
  src: [
    { path: "./fonts/overpass-latin-400-normal.woff2", weight: "400", style: "normal" },
    { path: "./fonts/overpass-latin-800-normal.woff2", weight: "800", style: "normal" },
    { path: "./fonts/overpass-latin-ext-400-normal.woff2", weight: "400", style: "normal" },
    { path: "./fonts/overpass-latin-ext-800-normal.woff2", weight: "800", style: "normal" },
  ],
  variable: "--font-overpass",
  display: "swap",
  fallback: ["system-ui", "Arial"],
});

/** Devanagari fallback for Hindi; preloaded only when the locale is hi. */
export const devanagari = localFont({
  src: [
    { path: "./fonts/noto-sans-devanagari-devanagari-400-normal.woff2", weight: "400", style: "normal" },
    { path: "./fonts/noto-sans-devanagari-devanagari-700-normal.woff2", weight: "800", style: "normal" },
  ],
  variable: "--font-deva",
  display: "swap",
  preload: false,
});
