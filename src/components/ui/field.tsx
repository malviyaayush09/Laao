import type { ComponentProps, InputHTMLAttributes, ReactNode, SelectHTMLAttributes, TextareaHTMLAttributes } from "react";
import { cn } from "@/lib/utils";

export function Input({ className, ...props }: ComponentProps<"input">) {
  return <input className={cn("control", className)} {...props} />;
}

export function Textarea({ className, ...props }: TextareaHTMLAttributes<HTMLTextAreaElement>) {
  return <textarea className={cn("control min-h-28", className)} {...props} />;
}

export function Select({ className, children, ...props }: SelectHTMLAttributes<HTMLSelectElement>) {
  return <select className={cn("control", className)} {...props}>{children}</select>;
}

export function Field({ label, htmlFor, hint, error, children, optionalLabel }: { label: string; htmlFor: string; hint?: string; error?: string; children: ReactNode; optionalLabel?: string }) {
  return (
    <div className="flex min-w-0 flex-col gap-1.5">
      <label htmlFor={htmlFor} className="font-bold leading-snug">
        {label}
        {optionalLabel ? <span className="ml-1.5 font-medium text-quiet">({optionalLabel})</span> : null}
      </label>
      {children}
      {hint && !error ? <p id={`${htmlFor}-hint`} className="text-sm text-quiet">{hint}</p> : null}
      {error ? <p id={`${htmlFor}-error`} role="alert" className="text-sm font-bold text-alarm">{error}</p> : null}
    </div>
  );
}

/** One part of a long form, stitched off from the next. */
export function FormSection({ title, children }: { title: string; children: ReactNode }) {
  return (
    <fieldset className="ask">
      <legend className="head">{title}</legend>
      <div className="flex flex-col gap-5">{children}</div>
    </fieldset>
  );
}

export function Checkbox({ label, className, ...props }: InputHTMLAttributes<HTMLInputElement> & { label: ReactNode }) {
  return (
    <label className={cn("flex min-h-11 cursor-pointer items-start gap-3.5 py-2", className)}>
      <input type="checkbox" className="tick" {...props} />
      <span className="pt-0.5">{label}</span>
    </label>
  );
}
