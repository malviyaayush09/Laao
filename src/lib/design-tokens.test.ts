import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { THEME_COLOR } from "./theme-color";

const files = (dir: string): string[] => readdirSync(dir, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? files(join(dir, e.name)) : [join(dir, e.name)]));
const slashes = (p: string) => p.replaceAll("\\", "/");
/** Files still in the repo that no page uses, and the three-directions preview; both are waiting for a yes to delete. Google's logo keeps Google's colours. */
const SKIP = /design-preview|world-map|route-strip|laao\/icons|google-icon/;
const screens = [...files("src/app"), ...files("src/components")].filter((p) => /\.tsx$|globals\.css$/.test(p) && !SKIP.test(slashes(p)));

const clean = (s: string) => s.replace(/\/\*[\s\S]*?\*\//g, "").replace(/&#\d+;/g, "");

describe("design tokens", () => {
  it("are the only place with raw colours and pixel sizes", () => {
    const found = screens.flatMap((p) => (clean(readFileSync(p, "utf8")).match(/#[0-9a-f]{3,8}\b(?=["'; )\]])|\brgba?\(|\bhsla?\(|\b\d*\.?\d+px\b/gi) ?? []).map((m) => `${slashes(p)}: ${m}`));
    expect(found).toEqual([]);
  });

  it("keep part-coverage fonts in fonts.css, where the Cloudflare build leaves them whole", () => {
    expect(readFileSync("src/app/fonts.ts", "utf8")).not.toMatch(/unicode-range|declarations/);
  });

  it("match the colours the phone's status bar is given", () => {
    const css = readFileSync("src/app/tokens.css", "utf8");
    const night = css.slice(css.indexOf(':root[data-theme="dark"]'));
    expect(css).toContain(`--wine: ${THEME_COLOR.shell};`);
    expect(css).toContain(`--tag: ${THEME_COLOR.tag};`);
    expect(night).toContain(`--wine: ${THEME_COLOR.shellDark};`);
  });

  it("keep both night palettes the same", () => {
    const css = readFileSync("src/app/tokens.css", "utf8");
    const block = (start: string) => { const from = css.indexOf("{", css.indexOf(start)) + 1; return css.slice(from, css.indexOf("}", from)).replace(/\s+/g, " ").trim(); };
    expect(block(':root:not([data-theme="light"])')).toBe(block(':root[data-theme="dark"]'));
  });
});

/** Words on a tag or a notice are painted by CSS that automatic page checkers can't see through, so the pairs are checked here. */
describe("contrast", () => {
  const css = readFileSync("src/app/tokens.css", "utf8");
  const read = (block: string) => Object.fromEntries([...block.matchAll(/(--[\w-]+):\s*([^;]+);/g)].map((m) => [m[1], m[2]?.trim()])) as Record<string, string>;
  const day = read(css.slice(css.indexOf(":root {"), css.indexOf("@media")));
  const night = { ...day, ...read(css.slice(css.indexOf(':root[data-theme="dark"]'), css.indexOf("@theme"))) };
  const hex = (t: Record<string, string>, name: string): string => { const v = t[name] ?? ""; const ref = /^var\((--[\w-]+)\)$/.exec(v)?.[1]; return ref ? hex(t, ref) : v; };
  const light = (h: string) => { const [r = 0, g = 0, b = 0] = [1, 3, 5].map((i) => { const c = parseInt(h.slice(i, i + 2), 16) / 255; return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4; }); return 0.2126 * r + 0.7152 * g + 0.0722 * b; };
  const ratio = (a: string, b: string) => { const [x, y] = [light(a), light(b)].sort((p, q) => q - p) as [number, number]; return (x + 0.05) / (y + 0.05); };
  const words: [string, string][] = [["--tag-ink", "--tag"], ["--tag-ink", "--tag-over"], ["--slip-ink", "--slip"], ["--white", "--alarm-fill"], ["--white", "--done-fill"], ["--shell-quiet", "--shell-deep"],
    ...["shell", "lining", "paper"].flatMap((s) => ["ink", "quiet", "alarm", "done"].map((r): [string, string] => [`--${s}-${r}`, `--${s}-ground`])),
    ...["shell", "lining", "paper"].flatMap((s) => ["ink", "quiet"].map((r): [string, string] => [`--${s}-${r}`, `--${s}-field`]))];
  const edges = ["shell", "lining", "paper"].map((s): [string, string] => [`--${s}-edge`, `--${s}-ground`]);
  it.each([["day", day], ["night", night]] as const)("holds by %s: 4.5 for words, 3 for the edge of a field", (_, t) => {
    const low = [...words.map((p) => [...p, 4.5] as const), ...edges.map((p) => [...p, 3] as const)].filter(([a, b, min]) => ratio(hex(t, a), hex(t, b)) < min);
    expect(low.map(([a, b]) => `${a} on ${b}: ${ratio(hex(t, a), hex(t, b)).toFixed(2)}`)).toEqual([]);
  });
});
