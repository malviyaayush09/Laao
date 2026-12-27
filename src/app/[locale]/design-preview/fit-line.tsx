"use client";
import { useLayoutEffect, useRef } from "react";

/** Sets one line of lettering to the full width of its band, the way a sign painter would: stretch the letters first, then resize. */
export function FitLine({ children, stretch = 104 }: { children: string; stretch?: number }) {
  const ref = useRef<HTMLSpanElement>(null);
  useLayoutEffect(() => {
    const el = ref.current;
    const box = el?.parentElement;
    if (!el || !box) return;
    const width = (size: number, wdth: number) => {
      el.style.fontSize = `${size}px`;
      el.style.fontVariationSettings = `"wdth" ${wdth}`;
      return el.getBoundingClientRect().width;
    };
    const fit = () => {
      const target = box.clientWidth;
      // `stretch` picks how wide the letters start (75 to 125): wider letters make a shorter line. The search then lands it on the edge.
      const size = (100 * target) / width(100, stretch);
      let [lo, hi] = [75, 125];
      for (let i = 0; i < 9; i++) {
        const mid = (lo + hi) / 2;
        if (width(size, mid) > target) hi = mid; else lo = mid;
      }
      width(size, lo);
      el.style.visibility = "visible";
    };
    void document.fonts.ready.then(fit);
    const ro = new ResizeObserver(fit);
    ro.observe(box);
    return () => ro.disconnect();
  }, [children, stretch]);
  return <span className="sh-line"><span ref={ref}>{children}</span></span>;
}
