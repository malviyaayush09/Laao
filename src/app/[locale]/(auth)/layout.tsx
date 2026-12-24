import type { ReactNode } from "react";

export default function AuthLayout({ children }: { children: ReactNode }) {
  return (
    <main id="main" className="mx-auto flex min-h-dvh w-full max-w-md flex-col px-5 py-8">
      <p className="mb-8 text-2xl font-extrabold text-accent">Laao</p>
      {children}
    </main>
  );
}
