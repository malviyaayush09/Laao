import { Case } from "@/components/laao/case";
import { Skeleton } from "@/components/ui/card";

/** The bag opens first; what's in it follows. */
export default function Loading() {
  return (
    <div aria-busy="true" className="duo">
      <Case strap inner="min-h-96 lg:min-h-[34rem]"><Skeleton className="h-9 w-3/4 lg:h-12" /><Skeleton className="mt-3 h-6 w-1/2" /></Case>
      <div className="side flex flex-col gap-6"><Skeleton className="h-8 w-1/2" /><Skeleton className="h-16" /><Skeleton className="h-16" /><Skeleton className="h-16" /></div>
    </div>
  );
}
