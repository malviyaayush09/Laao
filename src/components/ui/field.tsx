import type { ComponentProps, InputHTMLAttributes, ReactNode, SelectHTMLAttributes, TextareaHTMLAttributes } from "react";
import { cn } from "@/lib/utils";

const control =
  "min-h-12 w-full rounded-lg border border-control bg-surface px-3 py-2 text-base text-fg placeholder:text-muted focus:border-fg focus:outline-2 focus:outline-fg aria-[invalid=true]:border-warn";

export function Input({ className, ...props }: ComponentProps<"input">) {
  return <input className={cn(control, className)} {...props} />;
}

export function Textarea({ className, ...props }: TextareaHTMLAttributes<HTMLTextAreaElement>) {
  return <textarea className={cn(control, "min-h-24", className)} {...props} />;
}

export function Select({ className, children, ...props }: SelectHTMLAttributes<HTMLSelectElement>) {
  return <select className={cn(control, "select", className)} {...props}>{children}</select>;
}

export function Field({ label, htmlFor, hint, error, children, optionalLabel }: { label: string; htmlFor: string; hint?: string; error?: string; children: ReactNode; optionalLabel?: string }) {
  return (
    <div className="flex min-w-0 flex-col gap-1.5">
      <label htmlFor={htmlFor} className="text-sm font-semibold">
        {label}
        {optionalLabel ? <span className="ml-1 font-normal text-muted">({optionalLabel})</span> : null}
      </label>
      {children}
      {hint && !error ? <p id={`${htmlFor}-hint`} className="text-xs text-muted">{hint}</p> : null}
      {error ? <p id={`${htmlFor}-error`} role="alert" className="text-xs font-semibold text-warn">{error}</p> : null}
    </div>
  );
}

/** A titled group of fields. Long forms are split into these so each part answers one question. */
export function FormSection({ title, children }: { title: string; children: ReactNode }) {
  return (
    <fieldset className="flex min-w-0 flex-col gap-4 border-t border-line pt-5 first-of-type:border-t-0 first-of-type:pt-0">
      <legend className="float-left mb-1 w-full text-lg font-extrabold tracking-tight">{title}</legend>
      {children}
    </fieldset>
  );
}

export function Checkbox({ label, className, ...props }: InputHTMLAttributes<HTMLInputElement> & { label: ReactNode }) {
  return (
    <label className={cn("flex min-h-11 cursor-pointer items-center gap-3 py-1.5", className)}>
      <input type="checkbox" className="size-5 shrink-0 accent-[var(--fg)]" {...props} />
      <span className="text-sm">{label}</span>
    </label>
  );
}
