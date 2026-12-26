import { hubFor, WORLD, worldPoint } from "@/lib/route-map";

export interface WorldRoute { country: string; metroId: string }
/** The part of the map to show: x, y, width, height in map units (the full sheet is 560 × 500). */
export type View = [number, number, number, number];
export interface WorldLabel { country: string; name: string; note?: string }

const LABEL: Record<string, { dx: number; dy: number; anchor: "start" | "end" | "middle" }> = {
  US: { dx: 11, dy: 4, anchor: "start" }, CA: { dx: -10, dy: -4, anchor: "end" }, GB: { dx: -10, dy: 4, anchor: "end" },
  AE: { dx: -10, dy: 6, anchor: "end" }, SG: { dx: 10, dy: 12, anchor: "start" }, AU: { dx: -4, dy: 20, anchor: "end" },
  DE: { dx: 4, dy: 18, anchor: "end" }, FR: { dx: -10, dy: 14, anchor: "end" }, NL: { dx: -2, dy: -10, anchor: "middle" }, IE: { dx: -10, dy: -8, anchor: "end" },
};
/** On the world map the whole country is one dot: US west coast and eastern Canada keep the two labels apart. */
const hub = (country: string) => (country === "US" ? "US-W" : hubFor(country));

/**
 * The world seen from India (azimuthal equidistant): every route home is a straight line, and distances from India are true.
 * Coastlines only; no political borders are drawn.
 */
export function WorldMap({ routes, labels, alt, view, wideView = view, reveal = false, className = "" }: { routes: WorldRoute[]; labels: WorldLabel[]; alt: string; view: View; wideView?: View; reveal?: boolean; className?: string }) {
  const lines = routes.flatMap((r) => {
    const a = worldPoint("hub", hub(r.country) ?? "");
    const b = worldPoint("metro", r.metroId);
    return a && b ? [{ key: `${r.country}-${r.metroId}`, a, b }] : [];
  });
  const metros = [...new Set(routes.map((r) => r.metroId))].flatMap((m) => worldPoint("metro", m) ?? []);
  const vars = Object.fromEntries((["x", "y", "w", "h"] as const).flatMap((k, i) => [[`--m${k}`, view[i]], [`--l${k}`, wideView[i]]])) as React.CSSProperties;
  return (
    <figure role="img" aria-label={alt} className={`overflow-hidden bg-sea ${className}`}>
      <div className="world relative overflow-hidden" style={vars}>
        <div className="world-sheet absolute" style={{ "--ww": WORLD.w, "--wh": WORLD.h } as React.CSSProperties}>
          <div className="land" style={{ "--map": "url(/maps/world.svg)" } as React.CSSProperties} />
          <svg viewBox={`0 0 ${WORLD.w} ${WORLD.h}`} className="absolute inset-0 size-full" aria-hidden>
            {lines.map(({ key, a, b }) => {
              const d = `M${a.join(" ")}L${b.join(" ")}`;
              return (
                <g key={key}>
                  {reveal ? <mask id={`m-${key}`} maskUnits="userSpaceOnUse" x="0" y="0" width={WORLD.w} height={WORLD.h}><path d={d} pathLength="1" className="route-reveal" stroke="#fff" strokeWidth="8" /></mask> : null}
                  <path d={d} className="route route-todo" strokeWidth="1.75" mask={reveal ? `url(#m-${key})` : undefined} />
                </g>
              );
            })}
            {Array.from({ length: metros.length / 2 }, (_, i) => <circle key={i} cx={metros[i * 2] as number} cy={metros[i * 2 + 1] as number} r="2.6" fill="var(--fg)" />)}
            {labels.map((l) => {
              const p = worldPoint("hub", hub(l.country) ?? "");
              const o = LABEL[l.country];
              if (!p || !o) return null;
              return (
                <g key={l.country}>
                  <circle cx={p[0]} cy={p[1]} r="4" fill="var(--fg)" stroke="var(--land)" strokeWidth="1.5" />
                  <text x={p[0] + o.dx} y={p[1] + o.dy} textAnchor={o.anchor} fontSize="13" fontWeight="800" fill="var(--fg)" paintOrder="stroke" stroke="var(--land)" strokeWidth="3.5" strokeLinejoin="round">
                    {l.name}
                    {l.note ? <tspan x={p[0] + o.dx} dy="13" fontSize="11" fontWeight="600">{l.note}</tspan> : null}
                  </text>
                </g>
              );
            })}
          </svg>
        </div>
      </div>
    </figure>
  );
}
