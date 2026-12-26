import type { ReactNode } from "react";

/** Label/value pairs in two columns. */
export function Facts({ items }: { items: ([string, ReactNode] | null)[] }) {
  return (
    <dl className="grid grid-cols-2 gap-x-6 gap-y-4 sm:grid-cols-3">
      {items.filter((i): i is [string, ReactNode] => i !== null).map(([k, v]) => (
        <div key={k} className="min-w-0">
          <dt className="text-xs text-muted">{k}</dt>
          <dd className="font-semibold leading-snug">{v}</dd>
        </div>
      ))}
    </dl>
  );
}
