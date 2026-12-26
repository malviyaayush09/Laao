import type { ReactNode } from "react";
import { Link } from "@/i18n/navigation";

export default function AuthLayout({ children }: { children: ReactNode }) {
  return (
    <div className="mx-auto w-full max-w-[26rem] px-5">
      <header className="flex h-16 items-center">
        <Link href="/" className="flex min-h-11 items-center text-lg font-extrabold tracking-tight">Laao</Link>
      </header>
      <main id="main" className="pb-12 pt-[8vh]">{children}</main>
    </div>
  );
}
