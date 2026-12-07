"use client";

import * as React from "react";
import { FormControl, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { cn } from "@/lib/utils";

const FIELD_CLASS =
  "h-10 w-full rounded-xl border border-slate-300 bg-white px-3 text-xs text-slate-800 shadow-none outline-none focus-visible:border-brand-500 focus-visible:ring-2 focus-visible:ring-brand-100 aria-invalid:border-rose-500";

const EMPTY_VALUE = "__EMPTY__";

// Normalisasi options -> { value, label }.
function normalizeOptions(options = []) {
  return options.map((option) =>
    typeof option === "string"
      ? { value: option, label: option }
      : { value: option.value ?? option.id ?? option.label, label: option.label ?? option.name ?? option.value ?? option.id }
  );
}

/**
 * Dropdown terkontrol berbasis shadcn/ui (Radix Select) standar LMI Event.
 * Bisa dipakai standalone maupun dengan `onChange` / `onValueChange` / `register`.
 */
export function FormSelect({
  label,
  name,
  id,
  value,
  defaultValue,
  onChange,
  onBlur,
  onValueChange,
  options = [],
  placeholder,
  required = false,
  disabled = false,
  error,
  hint,
  className,
  triggerClassName,
  register,
  "aria-invalid": ariaInvalid,
  "aria-describedby": ariaDescribedBy,
  ...props
}) {
  const inputId = id || name;
  const normalized = normalizeOptions(options);
  const fieldProps = register ? register(name) : {};

  const isControlled = !register && value !== undefined;
  const selectValue = isControlled
    ? value === "" || value === null
      ? ""
      : String(value)
    : undefined;
  const selectDefaultValue =
    !isControlled && defaultValue !== undefined && defaultValue !== "" && defaultValue !== null
      ? String(defaultValue)
      : undefined;

  const handleValueChange = (nextValue) => {
    const resolved = nextValue === EMPTY_VALUE ? "" : nextValue;
    const syntheticEvent = { target: { name, id: inputId, value: resolved } };
    onChange?.(syntheticEvent);
    onValueChange?.(resolved);
    fieldProps.onChange?.(syntheticEvent);
  };

  return (
    <div className={cn("space-y-1.5", className)}>
      {label && (
        <label htmlFor={inputId} className="block text-xs font-bold text-slate-700">
          {label}
          {required && <span className="text-rose-600"> *</span>}
        </label>
      )}
      <Select
        name={fieldProps.name ?? name}
        required={required}
        disabled={disabled}
        {...(isControlled ? { value: selectValue } : { defaultValue: selectDefaultValue })}
        onValueChange={handleValueChange}
      >
        <SelectTrigger
          id={inputId}
          aria-invalid={ariaInvalid ?? (!!error || undefined)}
          aria-describedby={ariaDescribedBy}
          onBlur={(event) => {
            onBlur?.(event);
            fieldProps.onBlur?.(event);
          }}
          className={cn(FIELD_CLASS, triggerClassName)}
          {...props}
        >
          <SelectValue placeholder={placeholder} />
        </SelectTrigger>
        <SelectContent position="popper">
          {placeholder !== undefined && (
            <SelectItem value={EMPTY_VALUE} className="text-xs text-slate-400">
              {placeholder}
            </SelectItem>
          )}
          {normalized.map((option) => (
            <SelectItem
              key={String(option.value)}
              value={option.value === "" ? EMPTY_VALUE : String(option.value)}
              className="text-xs"
            >
              {option.label}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
      {hint && <span className="block text-[11px] text-slate-400">{hint}</span>}
      {error && <p role="alert" className="mt-1 text-[11px] font-semibold text-rose-600">{error}</p>}
    </div>
  );
}

/**
 * Dropdown terintegrasi react-hook-form + zod (`useForm` + `zodResolver` + `Form`).
 * Validasi field datang dari skema zod; pesan tampil via <FormMessage/>.
 */
export function RHFormSelect({
  name,
  label,
  options,
  placeholder,
  required = false,
  disabled = false,
  hint,
  triggerClassName,
  onChange,
  onValueChange,
  ...props
}) {
  const normalized = normalizeOptions(options);
  return (
    <FormField
      name={name}
      render={({ field }) => (
        <FormItem>
          {label && (
            <FormLabel>
              {label}
              {required && <span className="text-rose-600"> *</span>}
            </FormLabel>
          )}
          <Select
            name={field.name}
            value={field.value || undefined}
            disabled={disabled}
            required={required}
            onValueChange={(value) => {
              field.onChange(value);
              onChange?.({ target: { name, value } });
              onValueChange?.(value);
            }}
          >
            <FormControl>
              <SelectTrigger className={cn(FIELD_CLASS, "h-11 px-3.5 text-base sm:text-sm", triggerClassName)} {...props}>
                <SelectValue placeholder={placeholder} />
              </SelectTrigger>
            </FormControl>
            <SelectContent>
              {normalized.map((option) => (
                <SelectItem key={option.value} value={String(option.value)}>
                  {option.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          {hint && <p className="text-[11px] text-slate-400">{hint}</p>}
          <FormMessage />
        </FormItem>
      )}
    />
  );
}

export default FormSelect;
