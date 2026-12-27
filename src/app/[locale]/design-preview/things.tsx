/** Flat drawings of the things people carry, seen from above as they'd lie in a bag. */
type P = { className?: string };
export const AirPods = (p: P) => (
  <svg viewBox="0 0 120 104" aria-hidden {...p}>
    <rect x="3" y="3" width="114" height="98" rx="42" fill="#fff" />
    <path d="M3 45c0-23 19-42 42-42h30c23 0 42 19 42 42z" fill="#f1eeee" />
    <path d="M3.5 44h113" stroke="#cbc2c2" strokeWidth="2" /><rect x="48" y="40" width="24" height="8" rx="2" fill="#d9d2d2" /><circle cx="60" cy="66" r="3" fill="#4e9c62" />
  </svg>
);
export const Kindle = ({ ghost, ...p }: P & { ghost?: boolean }) => ghost ? (
  <svg viewBox="0 0 150 208" aria-hidden {...p}>
    <rect x="3" y="3" width="144" height="202" rx="13" fill="none" stroke="#4a1220" strokeWidth="3" strokeDasharray="9 8" />
    <rect x="17" y="18" width="116" height="158" rx="3" fill="none" stroke="#4a1220" strokeWidth="2" strokeDasharray="5 7" />
  </svg>
) : (
  <svg viewBox="0 0 150 208" aria-hidden {...p}>
    <rect width="150" height="208" rx="14" fill="#23262b" /><rect x="14" y="15" width="122" height="162" rx="3" fill="#dfe1da" />
    <g stroke="#6d7069" strokeWidth="3.4"><path d="M27 38h70M27 54h96M27 66h92M27 78h96M27 90h88M27 102h96M27 114h60M27 134h96M27 146h90M27 158h52" /></g>
  </svg>
);
export const Kurtas = (p: P) => (
  <svg viewBox="0 0 330 270" aria-hidden {...p}>
    <path d="M34 60 296 44l22 196c1 10-6 17-16 18L48 268c-10 1-18-6-19-16z" fill="#c9842a" />
    <path d="M296 44l9 82-268 18-5-84z" fill="#d8953a" />
    <path d="M14 34 276 18c10-1 17 5 18 15l18 186c1 10-6 17-16 18L36 251c-10 1-17-5-18-15L6 50c-1-9 0-15 8-16z" fill="#28527a" />
    <path d="M110 28c4 26 18 40 44 38s38-18 38-44l-22 1c-1 14-6 23-17 24s-18-8-20-21z" fill="#1d3f60" />
    <path d="M150 66l12 176M172 62l10 178" stroke="#1d3f60" strokeWidth="3" />
    <g fill="#e9dcc6"><circle cx="163" cy="92" r="4.4" /><circle cx="166" cy="124" r="4.4" /><circle cx="169" cy="156" r="4.4" /></g>
    <path d="M18 150c96 4 190-6 286-20" stroke="#34638f" strokeWidth="3" fill="none" />
  </svg>
);
export const Watch = (p: P) => (
  <svg viewBox="0 0 100 210" aria-hidden {...p}>
    <path d="M32 6h36l5 60H27zM27 144h46l-5 60H32z" fill="#39424b" /><g stroke="#262d34" strokeWidth="3"><path d="M37 20h26M36 32h28M37 176h26M38 188h24" /></g>
    <circle cx="50" cy="105" r="47" fill="#1d2329" /><circle cx="50" cy="105" r="37" fill="#e8ebe6" />
    <text x="50" y="115" textAnchor="middle" fontSize="27" fontWeight="700" fill="#1d2329" fontFamily="var(--f-gothic)">9:41</text>
  </svg>
);
export const Jeans = (p: P) => (
  <svg viewBox="0 0 190 170" aria-hidden {...p}>
    <path d="M8 22 172 8c6 0 10 3 10 9l7 134c0 7-4 11-10 11L16 168c-7 0-11-4-11-10L1 33c0-7 2-11 7-11z" fill="#3b5877" />
    <path d="M3 48 183 34" stroke="#2a425c" strokeWidth="4" /><path d="M104 44l54-4 2 48-26 15-27-11z" fill="#45658a" stroke="#d6a45a" strokeWidth="2.4" strokeDasharray="6 4" />
    <rect x="112" y="20" width="34" height="19" fill="#b5713a" transform="rotate(-4 129 29)" />
  </svg>
);
export const Bricks = (p: P) => (
  <svg viewBox="0 0 190 150" aria-hidden {...p}>
    <path d="M6 40h178v98c0 5-3 8-8 8H14c-5 0-8-3-8-8z" fill="#c7352b" /><g fill="#dc4a3e"><rect x="22" y="18" width="30" height="24" rx="4" /><rect x="60" y="18" width="30" height="24" rx="4" /><rect x="100" y="18" width="30" height="24" rx="4" /><rect x="138" y="18" width="30" height="24" rx="4" /></g>
    <path d="M6 40h178v16H6z" fill="#dc4a3e" />
  </svg>
);
