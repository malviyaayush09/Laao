/**
 * Hand-built inline SVG of India with animated dashed magenta routes into cities (no map library, no JS).
 * Animation respects prefers-reduced-motion via the .route-anim class.
 */
export interface Corridor {
  fromCountry: string; // ISO-2
  fromName: string;
  cityId: string;
  cityName: string;
  lat: number;
  lng: number;
  trips: number;
  requests: number;
}

const OUTLINE: [number, number][] = [
  [68.2, 23.7], [70, 22.5], [72.6, 21], [72.8, 19], [73.4, 16], [74.5, 13], [76, 9.5], [77.5, 8.1], [78.2, 9], [79.9, 10.3],
  [80.3, 13.1], [81.3, 16.3], [82.3, 17], [84.8, 19.3], [86.9, 20.8], [87, 21.6], [88.6, 22], [89, 21.9], [89.2, 25.5], [92, 25],
  [92.5, 22.7], [93.3, 24], [94.6, 25.6], [95.2, 27], [97, 27.8], [96.1, 29.4], [94.3, 29], [92, 27.8], [89.7, 26.7], [88.1, 27.9],
  [88.1, 26.4], [85.8, 26.6], [84, 27.5], [81, 28.8], [79.7, 30.9], [78.8, 31.3], [78.9, 32.5], [79.5, 32.7], [78.4, 34.5], [77.8, 35.5],
  [76.4, 35.8], [74.3, 35], [74, 34], [74.6, 33], [75, 32.3], [74.5, 31.7], [73.9, 30.4], [73.4, 29.9], [72, 28], [70.2, 27.9],
  [69.5, 26.7], [70.6, 25.7], [71.1, 24.4], [68.8, 24.3],
];

const W = 340;
const H = 340;
const project = (lng: number, lat: number): [number, number] => [40 + (lng - 68) * 9.5, 10 + (37 - lat) * 10];

/** Where a route enters the frame, by origin country. */
const ENTRY: Record<string, [number, number]> = {
  US: [0, 40], CA: [0, 10], GB: [30, 0], DE: [60, 0], FR: [20, 0], NL: [45, 0], IE: [10, 0],
  AE: [0, 170], SG: [W, 320], AU: [W, H],
};

export function CorridorMap({ corridors, label }: { corridors: Corridor[]; label: string }) {
  const outline = OUTLINE.map(([lng, lat]) => project(lng, lat).map((n) => n.toFixed(1)).join(",")).join(" ");
  const cities = new Map<string, { x: number; y: number; name: string; trips: number; requests: number }>();
  for (const c of corridors) {
    const [x, y] = project(c.lng, c.lat);
    const prev = cities.get(c.cityId);
    cities.set(c.cityId, { x, y, name: c.cityName, trips: (prev?.trips ?? 0) + c.trips, requests: (prev?.requests ?? 0) + c.requests });
  }
  return (
    <figure className="overflow-hidden rounded-[var(--radius-card)] border-2 border-line bg-water">
      <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label={label} className="block h-auto w-full">
        <polygon points={outline} fill="var(--bg)" stroke="var(--contour)" strokeWidth="1.5" strokeLinejoin="round" />
        {corridors.map((c) => {
          const [x, y] = project(c.lng, c.lat);
          const [ex, ey] = ENTRY[c.fromCountry] ?? [0, 0];
          const cx = (ex + x) / 2 + (ey < y ? 30 : -30);
          const cy = (ey + y) / 2 - 20;
          return (
            <path key={`${c.fromCountry}-${c.cityId}`} d={`M${ex},${ey} Q${cx.toFixed(1)},${cy.toFixed(1)} ${x.toFixed(1)},${y.toFixed(1)}`}
              fill="none" stroke="var(--accent)" strokeWidth={Math.min(4, 1.5 + (c.trips + c.requests) / 6)} className="route-anim" opacity="0.85" />
          );
        })}
        {[...cities.values()].map((c) => {
          // West-coast and southern-tip cities label to the left so neighbours (Bengaluru/Chennai) don't collide.
          const left = c.x < 135;
          const tx = left ? c.x - 8 : c.x + 8;
          const anchor = left ? "end" : "start";
          return (
            <g key={c.name}>
              <circle cx={c.x} cy={c.y} r="5" fill="var(--accent)" stroke="var(--bg)" strokeWidth="2" />
              <text x={tx} y={c.y + 4} fontSize="11" fontWeight="800" fill="var(--fg)" textAnchor={anchor} paintOrder="stroke" stroke="var(--bg)" strokeWidth="3">{c.name}</text>
              <text x={tx} y={c.y + 16} fontSize="9.5" fill="var(--fg)" textAnchor={anchor} paintOrder="stroke" stroke="var(--bg)" strokeWidth="3">{c.trips} ✈ · {c.requests} req</text>
            </g>
          );
        })}
      </svg>
    </figure>
  );
}
