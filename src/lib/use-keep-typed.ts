"use client";
import { useEffect, useRef } from "react";

type Control = HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement;

function changedByUser(el: Control): boolean {
  if (el instanceof HTMLSelectElement) return [...el.options].some((o) => o.selected !== o.defaultSelected);
  if (el instanceof HTMLInputElement && (el.type === "checkbox" || el.type === "radio")) return false; // React keeps these
  if (el instanceof HTMLInputElement && el.type === "file") return false;
  return el.value !== el.defaultValue;
}

/**
 * On a slow connection people start filling a form before its JavaScript arrives. React then starts with empty state and the
 * typed text is ignored (and later wiped). Put this ref on a form with controlled fields to replay that early input once it is live.
 */
export function useKeepTyped<T extends HTMLElement>() {
  const ref = useRef<T>(null);
  useEffect(() => {
    for (const el of ref.current?.querySelectorAll<Control>("input, textarea, select") ?? []) {
      if (!changedByUser(el)) continue;
      // React ignores an event whose value it thinks it has already seen, so tell it the field was still untouched.
      (el as Control & { _valueTracker?: { setValue(v: string): void } })._valueTracker?.setValue(el instanceof HTMLSelectElement ? "" : el.defaultValue);
      el.dispatchEvent(new Event(el instanceof HTMLSelectElement ? "change" : "input", { bubbles: true }));
    }
  }, []);
  return ref;
}
