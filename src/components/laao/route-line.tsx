/** "BLR ─ ─ ─ ✈ ─ ─ ─ SFO" — the signature dashed magenta route. */
export function RouteLine({ from, to, label }: { from: string; to: string; label?: string }) {
  return (
    <div className="flex items-center gap-2 text-sm font-extrabold" aria-label={label ?? `${from} to ${to}`}>
      <span>{from}</span>
      <span className="route-line flex-1" aria-hidden />
      <svg width="16" height="16" viewBox="0 0 24 24" aria-hidden className="text-accent" fill="currentColor"><path d="M2 16l20-6-3-3-7 3-5-5-2 1 3 6-4 2-2-1-1 1z" /></svg>
      <span className="route-line flex-1" aria-hidden />
      <span>{to}</span>
    </div>
  );
}
