/** Inline SVG icons (no icon font, no extra JS). All decorative unless given a title. */
import type { SVGProps } from "react";

const base = { width: 24, height: 24, viewBox: "0 0 24 24", fill: "none", stroke: "currentColor", strokeWidth: 2, strokeLinecap: "round", strokeLinejoin: "round", "aria-hidden": true } as const;

export const HomeIcon = (p: SVGProps<SVGSVGElement>) => (<svg {...base} {...p}><path d="M3 11 12 4l9 7" /><path d="M5 10v10h14V10" /></svg>);
export const CompassIcon = (p: SVGProps<SVGSVGElement>) => (<svg {...base} {...p}><circle cx="12" cy="12" r="9" /><path d="m15.5 8.5-2 5-5 2 2-5z" /></svg>);
export const PlusIcon = (p: SVGProps<SVGSVGElement>) => (<svg {...base} {...p}><path d="M12 5v14M5 12h14" /></svg>);
export const HandshakeIcon = (p: SVGProps<SVGSVGElement>) => (<svg {...base} {...p}><path d="m11 17 2 2a1 1 0 0 0 1.4-1.4" /><path d="m14 14 2.5 2.5a1 1 0 0 0 1.4-1.4L14 11.2" /><path d="M3 7l4-3 5 2 3-1 6 4-4 4" /><path d="m3 7 1 7 4 4 3-3" /></svg>);
export const UserIcon = (p: SVGProps<SVGSVGElement>) => (<svg {...base} {...p}><circle cx="12" cy="8" r="4" /><path d="M4 21c1.5-4 4.5-6 8-6s6.5 2 8 6" /></svg>);
export const BellIcon = (p: SVGProps<SVGSVGElement>) => (<svg {...base} {...p}><path d="M6 16V11a6 6 0 1 1 12 0v5l1.5 2h-15z" /><path d="M10 21h4" /></svg>);
export const PlaneIcon = (p: SVGProps<SVGSVGElement>) => (<svg {...base} {...p}><path d="M2 16l20-6-3-3-7 3-5-5-2 1 3 6-4 2-2-1-1 1z" /></svg>);
export const BagIcon = (p: SVGProps<SVGSVGElement>) => (<svg {...base} {...p}><path d="M5 8h14l-1 12H6z" /><path d="M9 8V6a3 3 0 0 1 6 0v2" /></svg>);
export const ShieldIcon = (p: SVGProps<SVGSVGElement>) => (<svg {...base} {...p}><path d="M12 3 4 6v6c0 5 3.5 8 8 9 4.5-1 8-4 8-9V6z" /><path d="m9 12 2 2 4-4" /></svg>);
export const ChatIcon = (p: SVGProps<SVGSVGElement>) => (<svg {...base} {...p}><path d="M4 5h16v11H9l-5 4z" /></svg>);
export const CheckIcon = (p: SVGProps<SVGSVGElement>) => (<svg {...base} {...p}><path d="m5 12 4 4 10-10" /></svg>);
export const SettingsIcon = (p: SVGProps<SVGSVGElement>) => (<svg {...base} {...p}><circle cx="12" cy="12" r="3" /><path d="M12 2v3M12 19v3M2 12h3M19 12h3M4.9 4.9l2.1 2.1M17 17l2.1 2.1M4.9 19.1 7 17M17 7l2.1-2.1" /></svg>);
