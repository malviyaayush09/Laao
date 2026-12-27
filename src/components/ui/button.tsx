import type { ButtonHTMLAttributes } from "react";
import { cn } from "@/lib/utils";

/**
 * primary    a yellow luggage tag: the one thing that moves this on
 * secondary  a white tag, when two choices weigh the same
 * word       everything else: an underlined word
 * alarm      a word that ends or deletes something
 */
const VARIANT = { primary: "tag act", secondary: "tag tag-slip act-slip", word: "word", alarm: "word word-alarm" } as const;
const SIZE = { md: "", big: "act-big", full: "act-big act-full" } as const;
interface Look { variant?: keyof typeof VARIANT; size?: keyof typeof SIZE; className?: string }

export const buttonVariants = ({ variant = "primary", size = "md", className }: Look = {}) => cn(VARIANT[variant], SIZE[size], className);

export function Button({ className, variant, size, type = "button", ...props }: ButtonHTMLAttributes<HTMLButtonElement> & Look) {
  return <button type={type} className={buttonVariants({ variant, size, className })} {...props} />;
}
