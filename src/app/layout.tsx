import type { ReactNode } from "react";

// The real root layout is app/[locale]/layout.tsx (next-intl). This passthrough lets
// app/not-found.tsx render for paths outside any locale.
export default function RootLayout({ children }: { children: ReactNode }) {
  return children;
}
