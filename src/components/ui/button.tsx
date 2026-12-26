import { cva, type VariantProps } from "class-variance-authority";
import type { ButtonHTMLAttributes } from "react";
import { cn } from "@/lib/utils";

/** Primary is magenta and appears once per screen. Everything else is ink. */
export const buttonVariants = cva(
  "inline-flex min-h-11 cursor-pointer items-center justify-center gap-2 rounded-lg px-4 text-sm font-semibold transition-[background-color,filter] duration-150 disabled:cursor-not-allowed disabled:bg-surface-2 disabled:text-muted",
  {
    variants: {
      variant: {
        primary: "bg-accent text-accent-fg hover:brightness-90",
        ink: "bg-fg text-bg hover:brightness-125",
        secondary: "bg-surface-2 text-fg hover:bg-line",
        ghost: "px-0 text-fg underline decoration-control underline-offset-4 hover:decoration-fg",
        danger: "px-0 text-warn underline decoration-warn/50 underline-offset-4 hover:decoration-warn",
      },
      size: { md: "", sm: "", full: "min-h-13 w-full text-base" },
    },
    defaultVariants: { variant: "primary", size: "md" },
  },
);

export interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement>, VariantProps<typeof buttonVariants> {}

export function Button({ className, variant, size, type = "button", ...props }: ButtonProps) {
  return <button type={type} className={cn(buttonVariants({ variant, size }), className)} {...props} />;
}
