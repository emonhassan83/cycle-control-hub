"use client";

import { useId } from "react";
import { cn } from "@/lib/utils";

interface BaseProps {
  label: string;
  error?: string;
  hint?: string;
  className?: string;
}

function Shell({ id, label, error, hint, className, children }: BaseProps & { id: string; children: React.ReactNode }) {
  return (
    <div className={className}>
      <label htmlFor={id} className="mb-1.5 block text-xs font-semibold uppercase tracking-[0.08em] text-ink">
        {label}
      </label>
      {children}
      {hint && !error && (
        <p id={`${id}-hint`} className="mt-1 text-xs text-muted">
          {hint}
        </p>
      )}
      {error && (
        <p id={`${id}-err`} role="alert" className="mt-1 text-xs font-medium text-signal">
          {error}
        </p>
      )}
    </div>
  );
}

const control = (error?: string) => cn("field-light w-full", error && "!border-signal");
const describe = (id: string, error?: string, hint?: string) => (error ? `${id}-err` : hint ? `${id}-hint` : undefined);

export function TextField({
  label,
  error,
  hint,
  className,
  ...props
}: BaseProps & Omit<React.InputHTMLAttributes<HTMLInputElement>, "className">) {
  const id = useId();
  return (
    <Shell id={id} label={label} error={error} hint={hint} className={className}>
      <input id={id} aria-invalid={!!error} aria-describedby={describe(id, error, hint)} className={cn(control(error), "h-12")} {...props} />
    </Shell>
  );
}

export function SelectField({
  label,
  error,
  hint,
  className,
  children,
  ...props
}: BaseProps & Omit<React.SelectHTMLAttributes<HTMLSelectElement>, "className">) {
  const id = useId();
  return (
    <Shell id={id} label={label} error={error} hint={hint} className={className}>
      <select id={id} aria-invalid={!!error} aria-describedby={describe(id, error, hint)} className={cn(control(error), "h-12")} {...props}>
        {children}
      </select>
    </Shell>
  );
}

export function TextAreaField({
  label,
  error,
  hint,
  className,
  ...props
}: BaseProps & Omit<React.TextareaHTMLAttributes<HTMLTextAreaElement>, "className">) {
  const id = useId();
  return (
    <Shell id={id} label={label} error={error} hint={hint} className={className}>
      <textarea id={id} aria-invalid={!!error} aria-describedby={describe(id, error, hint)} className={cn(control(error), "min-h-28 py-3")} {...props} />
    </Shell>
  );
}

export function CheckboxField({
  label,
  error,
  className,
  ...props
}: { label: React.ReactNode; error?: string; className?: string } & Omit<React.InputHTMLAttributes<HTMLInputElement>, "className" | "type">) {
  const id = useId();
  return (
    <div className={className}>
      <label htmlFor={id} className="flex cursor-pointer items-start gap-3 text-sm text-ink">
        <input id={id} type="checkbox" className="mt-0.5 h-4 w-4 shrink-0 accent-[#16181c]" aria-invalid={!!error} {...props} />
        <span>{label}</span>
      </label>
      {error && (
        <p role="alert" className="mt-1 text-xs font-medium text-signal">
          {error}
        </p>
      )}
    </div>
  );
}

export const emailRe = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
export const phoneOk = (v: string) => v.replace(/\D/g, "").length >= 10;
