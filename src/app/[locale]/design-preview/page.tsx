import type { Metadata } from "next";
import { Anek_Devanagari, Anek_Latin, Mukta, Rozha_One, Special_Gothic, Special_Gothic_Expanded_One } from "next/font/google";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Bag } from "./bag";
import { Shutters } from "./shutters";
import { WallCalendar } from "./wall-calendar";
import "./preview.css";

/** Three directions for the home screen, side by side for a decision. A prototype: made-up content, and it never ships. */
const anek = Anek_Latin({ subsets: ["latin", "latin-ext"], axes: ["wdth"], variable: "--f-anek" });
const anekDeva = Anek_Devanagari({ subsets: ["devanagari"], axes: ["wdth"], variable: "--f-anek-deva" });
const rozha = Rozha_One({ subsets: ["latin", "devanagari"], weight: "400", variable: "--f-rozha" });
const mukta = Mukta({ subsets: ["latin", "devanagari"], weight: ["400", "600", "700"], variable: "--f-mukta" });
const gothic = Special_Gothic({ subsets: ["latin", "latin-ext"], variable: "--f-gothic" });
const gothicWide = Special_Gothic_Expanded_One({ subsets: ["latin", "latin-ext"], weight: "400", variable: "--f-gothic-wide" });

export const metadata: Metadata = { title: "Design preview", robots: { index: false } };
const NAMES = { bag: "1. The Bag", shutters: "2. Painted Shutters", calendar: "3. Wall Calendar" } as const;
type Key = keyof typeof NAMES;

export default async function DesignPreview({ searchParams }: { searchParams: Promise<{ d?: string; bare?: string }> }) {
  if (process.env.NODE_ENV === "production") notFound();
  const sp = await searchParams;
  const d: Key = sp.d === "shutters" || sp.d === "calendar" ? sp.d : "bag";
  return (
    <div className={[anek, anekDeva, rozha, mukta, gothic, gothicWide].map((f) => f.variable).join(" ")}>
      {sp.bare ? null : (
        <nav className="pv-switch" aria-label="Directions">
          {(Object.keys(NAMES) as Key[]).map((k) => <Link key={k} href={`/design-preview?d=${k}`} aria-current={k === d ? "page" : undefined}>{NAMES[k]}</Link>)}
        </nav>
      )}
      {d === "bag" ? <Bag /> : d === "shutters" ? <Shutters /> : <WallCalendar />}
    </div>
  );
}
