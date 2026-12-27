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
