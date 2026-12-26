"use client";
import { useLayoutEffect, useRef } from "react";

type Control = HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement;

/** Replays what the person already did to one control, so React hears about it. */
function replay(el: Control): void {
  const fire = (type: "input" | "change") => el.dispatchEvent(new Event(type, { bubbles: true }));
  if (el instanceof HTMLSelectElement) {
    if ([...el.options].some((o) => o.selected !== o.defaultSelected)) fire("change");
  } else if (el instanceof HTMLInputElement && el.type === "file") {
    if (el.files?.length) fire("change");
  } else if (el instanceof HTMLInputElement && (el.type === "checkbox" || el.type === "radio")) {
    if (el.checked === el.defaultChecked || (el.type === "radio" && !el.checked)) return;
    el.checked = el.defaultChecked;
    el.click(); // back to what they chose, this time with React listening
  } else if (el.value !== el.defaultValue) {
    // React skips an event whose value it thinks it has already seen, so tell it the field was still untouched.
    (el as Control & { _valueTracker?: { setValue(v: string): void } })._valueTracker?.setValue(el.defaultValue);
    fire("input");
  }
}

/**
 * On a slow connection people start using a form before its JavaScript arrives: they type, tick a box or pick a photo.
 * React then starts from empty state and none of it counts. Put this ref on such a form to replay it once the form is live.
 */
export function useKeepTyped<T extends HTMLElement>() {
  const ref = useRef<T>(null);
  // Layout effect, not effect: it runs in the same step that makes the form live. With a gap, a choice made inside it was undone.
  useLayoutEffect(() => {
    ref.current?.querySelectorAll<Control>("input, textarea, select").forEach(replay);
  }, []);
  return ref;
}
