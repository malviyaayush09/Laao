import type { ReactNode } from "react";

/** Nothing here yet: says so plainly beside the thing that's missing, and always names the next thing to do. */
export function EmptyState({ children, action, art }: { children: ReactNode; action?: ReactNode; art?: ReactNode }) {
  return (
    <div className="flex flex-wrap items-center gap-x-8 gap-y-5 py-4">
      {art ? <span className="block h-28 w-28 shrink-0 text-quiet [&>svg]:size-full">{art}</span> : null}
      <div className="flex min-w-60 flex-1 flex-col items-start gap-4">
        <p className="name max-w-[34ch]">{children}</p>
        {action}
      </div>
    </div>
  );
}
