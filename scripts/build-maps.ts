/**
 * Builds the route maps from Natural Earth coastlines (public domain, via world-atlas) into public/maps/*.svg,
 * with the matching coordinates in src/generated/maps.json.
 * Coastlines only: no political borders are drawn anywhere, so no border is shown or implied.
 *
 *  - strips: one per origin hub × Indian metro. The map is rotated so the great circle runs as a straight
 *    horizontal line from origin (left) to India (right), like a road atlas strip map.
 *  - world: azimuthal equidistant map centred on India, where every route home is a straight line.
 *
 * Run: pnpm maps   (only needed when hubs or metros change)
 */
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { geoAzimuthalEquidistant, geoDistance, geoEquirectangular, geoInterpolate, geoPath, type GeoPermissibleObjects } from "d3-geo";
import { feature } from "topojson-client";
import type { GeometryCollection, Topology } from "topojson-specification";

type LngLat = [number, number];
const DEG = 180 / Math.PI;

const land = (file: string): GeoPermissibleObjects => {
  const topo = JSON.parse(readFileSync(`node_modules/world-atlas/${file}`, "utf8")) as Topology<{ land: GeometryCollection }>;
  return feature(topo, topo.objects.land);
};
const land110 = land("land-110m.json");
const land50 = land("land-50m.json");

/** Representative departure airports. US and Canada get a west and an east hub because the routes differ. */
const HUBS: Record<string, { at: LngLat; country: string }> = {
  "US-W": { at: [-122.38, 37.62], country: "US" },
  "US-E": { at: [-73.78, 40.64], country: "US" },
  "CA-W": { at: [-123.18, 49.19], country: "CA" },
  "CA-E": { at: [-79.63, 43.68], country: "CA" },
  GB: { at: [-0.45, 51.47], country: "GB" },
  IE: { at: [-6.27, 53.42], country: "IE" },
  FR: { at: [2.55, 49.01], country: "FR" },
  NL: { at: [4.76, 52.31], country: "NL" },
  DE: { at: [8.57, 50.03], country: "DE" },
  AE: { at: [55.36, 25.25], country: "AE" },
  SG: { at: [103.99, 1.36], country: "SG" },
  AU: { at: [151.18, -33.95], country: "AU" },
};
const METROS: Record<string, LngLat> = {
  bengaluru: [77.71, 13.2], mumbai: [72.87, 19.09], delhi: [77.1, 28.56], hyderabad: [78.43, 17.24],
  chennai: [80.17, 12.99], kochi: [76.4, 10.15], pune: [73.92, 18.58], kolkata: [88.45, 22.65],
};

const STRIP = { w: 390, h: 150, padX: 52 };

/** Rotation that puts `mid` at the centre with the a→b great circle along the horizontal axis, a on the left. */
function stripRotation(a: LngLat, b: LngLat): [number, number, number] {
  const mid = geoInterpolate(a, b)(0.5) as LngLat;
  const base: [number, number, number] = [-mid[0], -mid[1], 0];
  const p = geoEquirectangular().rotate(base).translate([0, 0]).scale(1);
  // Bearing of b seen from the centre, sampled close to the centre where the projection is locally true.
  const near = p(geoInterpolate(mid, b)(0.02) as LngLat);
  if (!near) throw new Error("projection failed");
  const angle = Math.atan2(-near[1], near[0]) * DEG;
  return [base[0], base[1], angle];
}

/** Drops points closer than `tol` px to the last kept one, skips specks, rounds to half pixels, writes relative "l" segments. */
function compact(d: string, tol: number): string {
  let out = "";
  for (const ring of d.split("M").slice(1)) {
    const pts = ring.replace("Z", "").split("L").map((p) => p.split(",").map(Number) as LngLat);
    const kept: LngLat[] = [];
    for (const [x, y] of pts) {
      const last = kept.at(-1);
      if (!last || Math.hypot(x - last[0], y - last[1]) >= tol) kept.push([Math.round(x * 2) / 2, Math.round(y * 2) / 2]);
    }
    if (kept.length < 3) continue;
    const xs = kept.map((p) => p[0]);
    const ys = kept.map((p) => p[1]);
    if (Math.max(...xs) - Math.min(...xs) < 1.5 && Math.max(...ys) - Math.min(...ys) < 1.5) continue;
    let [px, py] = kept[0] as LngLat;
    out += `M${px} ${py}l`;
    out += kept.slice(1).map(([x, y]) => {
      const seg = `${x - px} ${y - py}`;
      [px, py] = [x, y];
      return seg;
    }).join(" ") + "z";
  }
  return out;
}

function strip(a: LngLat, b: LngLat): string {
  const arc = geoDistance(a, b);
  const scale = (STRIP.w - 2 * STRIP.padX) / arc;
  const make = (rot: [number, number, number]) =>
    geoEquirectangular().rotate(rot).scale(scale).translate([STRIP.w / 2, STRIP.h / 2]).precision(0.4)
      .clipExtent([[-4, -4], [STRIP.w + 4, STRIP.h + 4]]);
  let rot = stripRotation(a, b);
  const check = (r: [number, number, number]) => {
    const p = geoEquirectangular().rotate(r).scale(scale).translate([STRIP.w / 2, STRIP.h / 2]);
    return [p(a), p(b)] as [LngLat, LngLat];
  };
  let [pa, pb] = check(rot);
  if (Math.abs(pa[1] - STRIP.h / 2) > 1) {
    rot = [rot[0], rot[1], -rot[2]];
    [pa, pb] = check(rot);
  }
  const ok = Math.abs(pa[1] - STRIP.h / 2) < 1 && Math.abs(pb[1] - STRIP.h / 2) < 1 && Math.abs(pa[0] - STRIP.padX) < 1.5 && Math.abs(pb[0] - (STRIP.w - STRIP.padX)) < 1.5;
  if (!ok) throw new Error(`strip not straight: ${JSON.stringify([pa, pb])}`);
  return compact(geoPath(make(rot))(arc * DEG > 45 ? land110 : land50) ?? "", 1.4);
}

const strips: Record<string, string> = {};
for (const [hub, { at }] of Object.entries(HUBS)) {
  for (const [metro, to] of Object.entries(METROS)) strips[`${hub}>${metro}`] = strip(at, to);
}

// World map centred on India. 1° of distance = the same length in every direction from the centre.
const WORLD = { w: 560, h: 500, cx: 276, cy: 330, pxPerDeg: 2.32 };
const worldProj = geoAzimuthalEquidistant().rotate([-79, -21]).scale(WORLD.pxPerDeg * DEG).translate([WORLD.cx, WORLD.cy]).clipAngle(128)
  .precision(0.4).clipExtent([[-4, -4], [WORLD.w + 4, WORLD.h + 4]]);
const pt = (p: LngLat) => (worldProj(p) as LngLat).map((n) => Math.round(n * 10) / 10) as LngLat;
const world = {
  w: WORLD.w, h: WORLD.h, land: compact(geoPath(worldProj)(land110) ?? "", 1.3),
  hubs: Object.fromEntries(Object.entries(HUBS).map(([k, v]) => [k, pt(v.at)])),
  metros: Object.fromEntries(Object.entries(METROS).map(([k, v]) => [k, pt(v)])),
};

// Land shapes are static files used as CSS masks (themeable, cached, nothing in the HTML); only coordinates go in the bundle.
const svg = (w: number, h: number, d: string) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}" width="${w}" height="${h}"><path d="${d}"/></svg>`;
mkdirSync("src/generated", { recursive: true });
mkdirSync("public/maps", { recursive: true });
for (const [key, d] of Object.entries(strips)) writeFileSync(`public/maps/strip-${key.replace(">", "-")}.svg`, svg(STRIP.w, STRIP.h, d));
writeFileSync("public/maps/world.svg", svg(WORLD.w, WORLD.h, world.land));
const { land: _land, ...worldPoints } = world;
writeFileSync("src/generated/maps.json", JSON.stringify({ strip: STRIP, world: worldPoints }, null, 1) + "\n");
console.log(`${Object.keys(strips).length} strips, largest ${(Math.max(...Object.values(strips).map((x) => x.length)) / 1024).toFixed(1)} KB; world ${(world.land.length / 1024).toFixed(1)} KB`);
