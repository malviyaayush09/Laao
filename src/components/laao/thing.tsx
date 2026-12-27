import type { ReactNode } from "react";
import type { ThingName } from "@/lib/things";

/** Flat drawings of what people carry, seen from above as they'd lie in a bag. Colours come from the --art tokens. */
const v = (name: string) => `var(--art-${name})`;
const ART: Record<ThingName, [w: number, h: number, art: ReactNode]> = {
  earbuds: [120, 104, <>
    <rect x="3" y="3" width="114" height="98" rx="42" fill={v("white")} /><path d="M3 45c0-23 19-42 42-42h30c23 0 42 19 42 42z" fill={v("pale")} />
    <path d="M3.5 44h113" stroke={v("grey")} strokeWidth="2" /><rect x="48" y="40" width="24" height="8" rx="2" fill={v("grey")} /><circle cx="60" cy="66" r="3" fill={v("green")} />
  </>],
  headphones: [190, 170, <>
    <path d="M30 108C22 40 62 10 95 10s73 30 65 98" fill="none" stroke={v("dark")} strokeWidth="15" strokeLinecap="round" /><path d="M46 60C56 30 76 22 95 22s39 8 49 38" fill="none" stroke={v("steel")} strokeWidth="5" />
    <rect x="8" y="84" width="46" height="76" rx="22" fill={v("black")} /><rect x="136" y="84" width="46" height="76" rx="22" fill={v("black")} />
    <rect x="42" y="90" width="22" height="64" rx="11" fill={v("ochre")} /><rect x="126" y="90" width="22" height="64" rx="11" fill={v("ochre")} />
  </>],
  reader: [150, 208, <>
    <rect width="150" height="208" rx="14" fill={v("black")} /><rect x="14" y="15" width="122" height="162" rx="3" fill={v("page")} />
    <path d="M27 38h70M27 54h96M27 66h92M27 78h96M27 90h88M27 102h96M27 114h60M27 134h96M27 146h90M27 158h52" stroke={v("print")} strokeWidth="3.4" />
  </>],
  phone: [110, 208, <>
    <rect x="2" y="2" width="106" height="204" rx="19" fill={v("teal")} /><rect x="9" y="9" width="52" height="54" rx="14" fill={v("green-deep")} />
    <circle cx="25" cy="25" r="9.5" fill={v("black")} /><circle cx="45" cy="46" r="9.5" fill={v("black")} /><circle cx="25" cy="25" r="4" fill={v("steel")} /><circle cx="45" cy="46" r="4" fill={v("steel")} /><circle cx="46" cy="22" r="4.5" fill={v("sand")} />
  </>],
  laptop: [230, 160, <>
    <rect x="2" y="2" width="226" height="156" rx="12" fill={v("steel")} /><rect x="2" y="2" width="226" height="9" rx="4" fill={v("grey")} />
    <path d="M115 62c14 0 22 9 22 20s-8 20-22 20-22-9-22-20 8-20 22-20z" fill={v("dark")} opacity=".28" /><path d="M2 147h226" stroke={v("dark")} strokeWidth="2" opacity=".35" />
  </>],
  watch: [100, 210, <>
    <path d="M32 6h36l5 60H27zM27 144h46l-5 60H32z" fill={v("dark")} /><path d="M37 20h26M36 32h28M37 176h26M38 188h24" stroke={v("black")} strokeWidth="3" />
    <circle cx="50" cy="105" r="47" fill={v("black")} /><circle cx="50" cy="105" r="37" fill={v("page")} /><path d="M50 82v24l16 11" fill="none" stroke={v("black")} strokeWidth="5" strokeLinecap="round" />
    <path d="M50 73v5M50 132v5M18 105h5M77 105h5" stroke={v("black")} strokeWidth="3" />
  </>],
  beauty: [170, 190, <>
    <g transform="rotate(-7 50 100)"><rect x="24" y="6" width="44" height="36" rx="4" fill={v("ochre")} /><path d="M12 48h68l-6 134H18z" fill={v("rose")} /><path d="M26 84h40M29 96h34" stroke={v("white")} strokeWidth="5" /></g>
    <circle cx="124" cy="136" r="42" fill={v("sand")} /><circle cx="124" cy="136" r="33" fill={v("white")} /><path d="M106 138c8-14 22-14 34-4" fill="none" stroke={v("rose")} strokeWidth="6" strokeLinecap="round" />
  </>],
  kurta: [330, 270, <>
    <path d="M34 60 296 44l22 196c1 10-6 17-16 18L48 268c-10 1-18-6-19-16z" fill={v("ochre")} />
    <path d="M14 34 276 18c10-1 17 5 18 15l18 186c1 10-6 17-16 18L36 251c-10 1-17-5-18-15L6 50c-1-9 0-15 8-16z" fill={v("blue")} />
    <path d="M110 28c4 26 18 40 44 38s38-18 38-44l-22 1c-1 14-6 23-17 24s-18-8-20-21z" fill={v("blue-deep")} /><path d="M150 66l12 176M172 62l10 178" stroke={v("blue-deep")} strokeWidth="3" />
    <g fill={v("sand")}><circle cx="163" cy="92" r="4.4" /><circle cx="166" cy="124" r="4.4" /><circle cx="169" cy="156" r="4.4" /></g><path d="M18 150c96 4 190-6 286-20" stroke={v("denim-deep")} strokeWidth="3" fill="none" />
  </>],
  jeans: [190, 170, <>
    <path d="M8 22 172 8c6 0 10 3 10 9l7 134c0 7-4 11-10 11L16 168c-7 0-11-4-11-10L1 33c0-7 2-11 7-11z" fill={v("denim-deep")} />
    <path d="M3 48 183 34" stroke={v("blue-deep")} strokeWidth="4" /><path d="M104 44l54-4 2 48-26 15-27-11z" fill={v("denim")} stroke={v("ochre")} strokeWidth="2.4" strokeDasharray="6 4" /><rect x="112" y="20" width="34" height="19" fill={v("tan")} transform="rotate(-4 129 29)" />
  </>],
  shoes: [200, 200, <>
    {[0, 98].map((x) => <g key={x} transform={`translate(${x} ${x ? 6 : 0}) rotate(${x ? 4 : -4} 50 100)`}>
      <path d="M50 4c28 0 40 26 40 58 0 26-8 42-8 66 0 34-4 66-32 66s-32-32-32-66c0-24-8-40-8-66C10 30 22 4 50 4z" fill={v("white")} /><path d="M50 14c20 0 30 20 30 46 0 14-4 22-4 22H24s-4-8-4-22c0-26 10-46 30-46z" fill={v("red-light")} />
      <path d="M50 92c14 0 20 12 20 36 0 30-4 54-20 54s-20-24-20-54c0-24 6-36 20-36z" fill={v("black")} /><path d="M30 88h40M31 100h38M32 112h36" stroke={v("grey")} strokeWidth="5" strokeLinecap="round" />
    </g>)}
  </>],
  bricks: [190, 150, <>
    <path d="M6 40h178v98c0 5-3 8-8 8H14c-5 0-8-3-8-8z" fill={v("red")} /><g fill={v("red-light")}><rect x="22" y="18" width="30" height="24" rx="4" /><rect x="60" y="18" width="30" height="24" rx="4" /><rect x="100" y="18" width="30" height="24" rx="4" /><rect x="138" y="18" width="30" height="24" rx="4" /><path d="M6 40h178v16H6z" /></g>
  </>],
  book: [150, 200, <>
    <path d="M12 8h128c5 0 8 3 8 8v176H20c-10 0-16-6-16-15V16c0-5 3-8 8-8z" fill={v("page")} /><path d="M12 2h126c5 0 8 3 8 8v170H20c-10 0-16-6-16-14V10c0-5 3-8 8-8z" fill={v("green-deep")} /><path d="M22 2v178" stroke={v("black")} strokeWidth="3" opacity=".3" />
    <rect x="42" y="34" width="84" height="54" fill={v("sand")} /><path d="M54 52h60M54 66h40" stroke={v("green-deep")} strokeWidth="5" />
  </>],
  jar: [130, 190, <>
    <rect x="22" y="2" width="86" height="36" rx="6" fill={v("dark")} /><path d="M36 2v36M50 2v36M65 2v36M80 2v36M94 2v36" stroke={v("black")} strokeWidth="2.5" /><rect x="6" y="38" width="118" height="150" rx="18" fill={v("white")} />
    <path d="M6 72h118v78H6z" fill={v("ochre")} /><path d="M22 94h70M22 110h54M22 126h62" stroke={v("white")} strokeWidth="6" />
  </>],
  baby: [190, 180, <>
    <path d="M62 8 14 34 2 76l30 12 10-14v66c10 6 22 20 26 34h54c4-14 16-28 26-34V74l10 14 30-12-12-42-48-26c-6 16-16 22-33 22S68 24 62 8z" fill={v("sand")} /><path d="M62 8c6 16 16 22 33 22s27-6 33-22" fill="none" stroke={v("ochre")} strokeWidth="6" />
    <path d="M95 104c-22-22-34-4-22 12 6 8 14 13 22 19 8-6 16-11 22-19 12-16 0-34-22-12z" fill={v("red-light")} /><path d="M68 170h54" stroke={v("ochre")} strokeWidth="6" strokeDasharray="7 9" />
  </>],
  chocolate: [210, 120, <>
    <path d="M6 14h120v92H6z" fill={v("red")} /><path d="M20 38h72M20 54h50" stroke={v("sand")} strokeWidth="8" /><path d="M126 8l14 10-8 12 10 12-10 14 10 12-10 14 8 12-14 12z" fill={v("steel")} />
    <path d="M138 16h66v88h-66l6-12-8-14 8-12-8-14 8-12z" fill={v("brown")} /><path d="M172 16v88M142 60h62" stroke={v("black")} strokeWidth="3" opacity=".5" />
  </>],
  parcel: [200, 160, <>
    <rect x="2" y="2" width="196" height="156" rx="5" fill={v("kraft")} /><path d="M2 34 40 2M198 34 160 2" stroke={v("kraft-deep")} strokeWidth="3" /><path d="M98 2v156M2 84h196" stroke={v("sand")} strokeWidth="5" />
    <path d="M98 84c-26-30-40-18-34-6 5 9 20 8 34 6 14 2 29 3 34-6 6-12-8-24-34 6zM98 84l-18 26M98 84l20 24" fill="none" stroke={v("sand")} strokeWidth="5" strokeLinecap="round" />
  </>],
};

/** `asked` draws only a dashed outline: somebody wants it, nobody has said yes. */
export function Thing({ name, asked = false, className }: { name: ThingName; asked?: boolean; className?: string }) {
  const [w, h, art] = ART[name];
  return (
    <svg data-size={w * h < 25_000 ? "s" : undefined} viewBox={`0 0 ${w} ${h}`} preserveAspectRatio="xMidYMid meet" aria-hidden className={className}>
      {asked ? <><rect className="asked" x="3" y="3" width={w - 6} height={h - 6} rx="13" strokeWidth="3" strokeDasharray="9 8" /><g opacity=".45">{art}</g></> : art}
    </svg>
  );
}

const SHELLS = ["teal", "ochre", "blue", "red", "green-deep"] as const;
/** A closed suitcase standing on its wheels: somebody's trip. More spare kilos, taller case. */
export function Suitcase({ id, kg, className }: { id: string; kg: number; className?: string }) {
  const colour = SHELLS[[...id].reduce((n, c) => (n * 31 + c.charCodeAt(0)) % 997, 7) % SHELLS.length] ?? "teal";
  const h = 104 + Math.min(12, Math.max(1, kg)) * 6;
  const top = 206 - h;
  return (
    <svg viewBox="0 0 150 220" aria-hidden className={className}>
      <path d={`M52 ${top + 4}V${top - 14}c0-5 3-8 8-8h30c5 0 8 3 8 8v18`} fill="none" stroke={v("steel")} strokeWidth="7" />
      <rect x="12" y={top} width="126" height={h} rx="17" fill={v(colour)} /><path d={`M38 ${top + 14}v${h - 28}M63 ${top + 14}v${h - 28}M88 ${top + 14}v${h - 28}M113 ${top + 14}v${h - 28}`} stroke={v("black")} strokeWidth="4" strokeLinecap="round" opacity=".22" />
      <path d={`M12 ${top + h * 0.5}h126`} stroke={v("black")} strokeWidth="3" opacity=".35" /><rect x="65" y={top + h * 0.5 - 8} width="20" height="16" rx="3" fill={v("steel")} />
      <circle cx="34" cy="211" r="8" fill={v("black")} /><circle cx="116" cy="211" r="8" fill={v("black")} />
    </svg>
  );
}
