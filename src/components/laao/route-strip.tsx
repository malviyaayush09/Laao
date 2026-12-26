import { cityName, STRIP, stripSrc } from "@/lib/route-map";

/**
 * Strip map: the world turned so this flight is a straight line home (origin left, India right).
 * With `progress`, the flown part is solid and the plane sits where the deal is.
 */
export function RouteStrip({ fromCountry, fromCity, metroId, toName, progress }: { fromCountry: string; fromCity: string; metroId: string; toName: string; progress?: number }) {
  const src = stripSrc(fromCountry, fromCity, metroId);
  if (!src) return null;
  const y = STRIP.h / 2;
  const x0 = STRIP.padX;
  const x1 = STRIP.w - STRIP.padX;
  const at = x0 + (x1 - x0) * (progress ?? 0);
  return (
    <figure className="bleed bg-sea">
      <div className="relative" style={{ aspectRatio: `${STRIP.w} / ${STRIP.h}` }}>
        <div className="land" style={{ "--map": `url(${src})` } as React.CSSProperties} />
        <svg viewBox={`0 0 ${STRIP.w} ${STRIP.h}`} className="absolute inset-0 size-full" aria-hidden>
          <path d={`M${at} ${y}H${x1}`} className="route route-todo" strokeWidth="2.5" />
          {at > x0 ? <path d={`M${x0} ${y}H${at}`} className="route" strokeWidth="2.5" /> : null}
          <circle cx={x0} cy={y} r="5" fill="var(--fg)" stroke="var(--land)" strokeWidth="2" />
          <circle cx={x1} cy={y} r="6.5" fill="var(--land)" stroke="var(--fg)" strokeWidth="3" />
          {progress !== undefined ? (
            <g transform={`translate(${at} ${y})`}>
              <circle r="13" fill="var(--accent)" stroke="var(--land)" strokeWidth="2" />
              <path transform="rotate(45) scale(.62) translate(-12 -12)" fill="var(--accent-fg)" d="M17.8 19.2 16 11l3.5-3.5C21 6 21.5 4 21 3c-1-.5-3 0-4.5 1.5L13 8 4.8 6.2c-.5-.1-.9.1-1.1.5l-.3.5c-.2.5-.1 1 .3 1.3L9 12l-2 3H4l-1 1 3 2 2 3 1-1v-3l3-2 3.5 5.3c.3.4.8.5 1.3.3l.5-.2c.4-.3.6-.7.5-1.2z" />
            </g>
          ) : null}
        </svg>
      </div>
      <figcaption className="flex justify-between gap-6 bg-bg pt-3 text-lg font-extrabold leading-tight tracking-tight max-lg:px-4">
        <span>{cityName(fromCity)}</span>
        <span className="text-right">{toName}</span>
      </figcaption>
    </figure>
  );
}
