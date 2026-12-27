import type { ReactNode } from "react";

/** The figures that decide it, large, each under the words that name it. */
export function Facts({ items }: { items: ([string, ReactNode] | null)[] }) {
  return (
    <dl className="facts">
      {items.filter((i): i is [string, ReactNode] => i !== null).map(([k, v]) => (
        <div key={k} className="min-w-0">
          <dt className="text-sm text-quiet">{k}</dt>
          <dd className="name">{v}</dd>
        </div>
      ))}
    </dl>
  );
}
