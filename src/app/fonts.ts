import localFont from "next/font/local";

/**
 * Special Gothic (Alistair McCready) for reading and Special Gothic Expanded One for names of things; Anek Devanagari (Ek Type) for Hindi.
 * All SIL Open Font Licence 1.1, self-hosted and trimmed to the letters we use. next/font needs each option written out in place.
 */
export const text = localFont({ src: "./fonts/gothic-text.woff2", weight: "400 700", variable: "--face-text", display: "swap", fallback: ["Arial"] });
export const wide = localFont({ src: "./fonts/gothic-wide.woff2", weight: "400", variable: "--face-wide", display: "swap", fallback: ["Arial Black", "Arial"] });

/** The rupee sign alone: every page needs it, and the sets it comes from are 17 and 10 KB. */
export const textRupee = localFont({ adjustFontFallback: false, src: "./fonts/gothic-text-rupee.woff2", weight: "400 700", variable: "--face-text-rupee", display: "swap", declarations: [{ prop: "unicode-range", value: "U+20B9" }] });
export const wideRupee = localFont({ adjustFontFallback: false, src: "./fonts/gothic-wide-rupee.woff2", weight: "400", variable: "--face-wide-rupee", display: "swap", declarations: [{ prop: "unicode-range", value: "U+20B9" }] });

/** Accented names. Fetched only when a page needs a letter from them. */
export const textExt = localFont({ adjustFontFallback: false, src: "./fonts/gothic-text-ext.woff2", weight: "400 700", variable: "--face-text-ext", display: "swap", preload: false, declarations: [{ prop: "unicode-range", value: "U+100-24F, U+1E00-1EFF" }] });
export const wideExt = localFont({ adjustFontFallback: false, src: "./fonts/gothic-wide-ext.woff2", weight: "400", variable: "--face-wide-ext", display: "swap", preload: false, declarations: [{ prop: "unicode-range", value: "U+100-24F, U+1E00-1EFF" }] });

/** Hindi, in the two weights that sit level with the Latin. */
export const hindi = localFont({
  src: [{ path: "./fonts/anek-devanagari-500.woff2", weight: "400 599", style: "normal" }, { path: "./fonts/anek-devanagari-800.woff2", weight: "600 700", style: "normal" }],
  variable: "--face-hindi", adjustFontFallback: false, display: "swap", preload: false, declarations: [{ prop: "unicode-range", value: "U+900-97F, U+25CC" }],
});
export const hindiWide = localFont({ adjustFontFallback: false, src: "./fonts/anek-devanagari-800.woff2", weight: "400", variable: "--face-hindi-wide", display: "swap", preload: false, declarations: [{ prop: "unicode-range", value: "U+900-97F, U+25CC" }] });

export const fontVariables = [text, wide, textRupee, wideRupee, textExt, wideExt, hindi, hindiWide].map((f) => f.variable).join(" ");
