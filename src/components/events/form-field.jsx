"use client";

import { cn } from "@/lib/utils";

export function fieldClass(error, extra = "") {
  return cn(
    "min-h-[44px] w-full rounded-xl border bg-white px-3 text-sm text-slate-800 outline-none transition placeholder:text-slate-400 focus-visible:ring-2 focus-visible:ring-brand-500 focus-visible:ring-offset-1",
    error ? "border-rose-400" : "border-slate-300 hover:border-brand-300",
    extra
  );
}

export function Field({ id, label, required, hint, error, children, className }) {
  const describedBy = [hint ? `${id}-hint` : null, error ? `${id}-error` : null]
    .filter(Boolean)
    .join(" ");

  return (
    <div className={cn("space-y-1.5", className)}>
      <label htmlFor={id} className="block text-xs font-bold text-slate-700">
        {label}
        {required && <span className="ml-1 text-rose-500">*</span>}
      </label>
      {children({ describedBy, invalid: Boolean(error) })}
      {hint && (
        <p id={`${id}-hint`} className="text-[11px] leading-relaxed text-slate-400">
          {hint}
        </p>
      )}
      {error && (
        <p id={`${id}-error`} role="alert" className="text-[11px] font-semibold text-rose-600">
          {error}
        </p>
      )}
    </div>
  );
}

export function CharacterCounter({ value = "", min, max }) {
  const length = String(value || "").length;
  const short = min && length < min;

  return (
    <p
      className={cn(
        "text-right text-[11px] font-semibold",
        short ? "text-amber-600" : "text-slate-400"
      )}
      aria-live="polite"
    >
      {length}
      {max ? ` / ${max}` : ""} karakter
      {short ? ` · minimal ${min}` : ""}
    </p>
  );
}
