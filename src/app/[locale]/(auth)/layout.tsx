import type { ReactNode } from "react";
import { Case } from "@/components/laao/case";
import { PublicBar } from "@/components/laao/public-bar";
import { Suitcase } from "@/components/laao/thing";

/** Joining: the form lies in the open bag; the others are already packed and waiting. */
export default function AuthLayout({ children }: { children: ReactNode }) {
  return (
    <>
      <PublicBar />
      <main id="main" className="pb-12">
        <div className="duo duo-even">
          <Case inner="lg:min-h-[34rem]"><div className="max-w-(--form)">{children}</div></Case>
          <aside aria-hidden className="self-end max-lg:hidden"><div className="queue"><Suitcase id="b" kg={9} /><Suitcase id="a" kg={4} /><Suitcase id="d" kg={12} /></div></aside>
        </div>
      </main>
    </>
  );
}
