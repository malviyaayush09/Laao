import localFont from "next/font/local";

/**
 * Special Gothic (Alistair McCready) for reading and Special Gothic Expanded One for names of things; Anek Devanagari (Ek Type) for Hindi.
 * All SIL Open Font Licence 1.1, self-hosted and trimmed to the letters we use. next/font needs each option written out in place.
 * Only the two files every page needs are here, so they preload. The rest (rupee, accents, Hindi, size-matched Arial) are in fonts.css.
 */
export const text = localFont({ adjustFontFallback: false, src: "./fonts/gothic-text.woff2", weight: "400 700", variable: "--face-text", display: "swap", fallback: ["Laao Text Fallback", "Arial"] });
export const wide = localFont({ adjustFontFallback: false, src: "./fonts/gothic-wide.woff2", weight: "400", variable: "--face-wide", display: "swap", fallback: ["Laao Wide Fallback", "Arial"] });

export const fontVariables = [text, wide].map((f) => f.variable).join(" ");
