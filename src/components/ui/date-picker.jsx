"use client";

import { useEffect, useRef, useState } from "react";
import { DayPicker } from "react-day-picker";
import { format, parseISO } from "date-fns";
import { id } from "date-fns/locale";
import { Calendar as CalendarIcon, Clock as ClockIcon } from "lucide-react";
import "react-day-picker/style.css";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { cn } from "@/lib/utils";

// Style kalender LMI Event (react-day-picker v9) selaras dengan shadcn/ui & tema brand.
const DAY_PICKER_VARS =
  "[--rdp-accent-color:#3b4197] [--rdp-accent-background-color:#eef0ff] [--rdp-today-color:#3b4197] [--rdp-day-height:36px] [--rdp-day-width:36px] [--rdp-day_button-height:34px] [--rdp-day_button-width:34px]";

const DAY_PICKER_CLASSES = {
  root: "rdp-root w-fit text-slate-800",
  months: "rdp-months",
  month: "rdp-month",
  month_caption: "rdp-month_caption pb-2",
  caption_label:
    "rdp-caption_label gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-xs font-bold text-slate-800 transition-colors hover:border-brand-200 hover:bg-brand-50/40",
  dropdowns: "rdp-dropdowns gap-1.5",
  dropdown_root: "rdp-dropdown_root",
  dropdown: "rdp-dropdown",
  nav: "rdp-nav gap-1",
  button_previous:
    "rdp-button_previous !h-7 !w-7 rounded-lg border border-slate-200 bg-white text-slate-600 transition-colors hover:border-brand-200 hover:bg-brand-50 hover:text-brand-700",
  button_next:
    "rdp-button_next !h-7 !w-7 rounded-lg border border-slate-200 bg-white text-slate-600 transition-colors hover:border-brand-200 hover:bg-brand-50 hover:text-brand-700",
  weekdays: "rdp-weekdays",
  weekday: "rdp-weekday py-1 text-[11px] font-semibold uppercase text-slate-400",
  week: "rdp-week",
  day: "rdp-day p-0.5 text-center",
  day_button:
    "rdp-day_button h-8 w-8 rounded-xl text-xs font-medium transition-colors hover:bg-brand-50 hover:text-brand-700",
  today:
    "[&>button]:bg-brand-50 [&>button]:font-bold [&>button]:text-brand-700 [&>button]:ring-1 [&>button]:ring-brand-200",
  selected:
    "[&>button]:bg-brand-600 [&>button]:font-bold [&>button]:text-white [&>button]:shadow-xs [&>button]:hover:bg-brand-700 [&>button]:hover:text-white",
  outside: "[&>button]:text-slate-300",
  disabled: "[&>button]:pointer-events-none [&>button]:text-slate-300 [&>button]:opacity-50",
};

const TRIGGER_CLASS =
  "flex h-10 w-full items-center justify-between gap-2 rounded-xl border border-slate-300 bg-white px-3 text-left text-xs text-slate-800 outline-none transition-[color,box-shadow] focus-visible:border-brand-500 focus-visible:ring-2 focus-visible:ring-brand-100 disabled:cursor-not-allowed disabled:opacity-50 data-[invalid]:border-rose-500";

const HOURS = Array.from({ length: 24 }, (_, i) => String(i).padStart(2, "0"));
const MINUTES = Array.from({ length: 60 }, (_, i) => String(i).padStart(2, "0"));

function toDate(value) {
  if (!value) return undefined;
  const d = typeof value === "string" ? parseISO(value) : value;
  return d && !Number.isNaN(d.getTime()) ? d : undefined;
}

function displayDate(value) {
  const d = toDate(value);
  return d ? format(d, "dd MMM yyyy", { locale: id }) : "";
}

function dateValue(d) {
  return d ? format(d, "yyyy-MM-dd") : "";
}

/**
 * DatePicker (react-day-picker v9) — trigger bergaya shadcn/ui + kalender popover.
 * value: "YYYY-MM-DD" | ""; onChange(value: "YYYY-MM-DD" | "").
 */
export function DatePicker({
  label,
  name,
  id,
  value = "",
  onChange,
  placeholder = "Pilih tanggal",
  required = false,
  disabled = false,
  error,
  hint,
  min,
  max,
  className,
  "aria-invalid": ariaInvalid,
  "aria-describedby": ariaDescribedBy,
}) {
  const inputId = id || name || "date-picker";
  const [open, setOpen] = useState(false);
  const wrapperRef = useRef(null);
  const selected = toDate(value);
  const minDate = toDate(min);
  const maxDate = toDate(max);
  const formatted = displayDate(value);

  useEffect(() => {
    if (!open) return;
    const onDocClick = (event) => {
      if (wrapperRef.current && !wrapperRef.current.contains(event.target)) setOpen(false);
    };
    const onKeyDown = (event) => {
      if (event.key === "Escape") setOpen(false);
    };
    document.addEventListener("mousedown", onDocClick);
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("mousedown", onDocClick);
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [open]);

  const today = new Date();
  const todayDisabled =
    (minDate && today < new Date(minDate.getFullYear(), minDate.getMonth(), minDate.getDate())) ||
    (maxDate && today > new Date(maxDate.getFullYear(), maxDate.getMonth(), maxDate.getDate(), 23, 59, 59));

  return (
    <div ref={wrapperRef} className={cn("relative space-y-1.5", className)}>
      {label && (
        <label htmlFor={inputId} className="block text-xs font-bold text-slate-700">
          {label}
          {required && <span className="text-rose-600"> *</span>}
        </label>
      )}
      <button
        id={inputId}
        name={name}
        type="button"
        disabled={disabled}
        aria-expanded={open}
        data-invalid={(ariaInvalid ?? !!error) || undefined}
        aria-describedby={ariaDescribedBy}
        onClick={() => !disabled && setOpen((v) => !v)}
        className={cn(TRIGGER_CLASS, !formatted && "text-slate-400")}
      >
        <span className="truncate">{formatted || placeholder}</span>
        <CalendarIcon className="h-4 w-4 shrink-0 text-slate-400" />
      </button>
      {hint && <p className="text-[11px] text-slate-400">{hint}</p>}
      {error && <p role="alert" className="mt-1 text-[11px] font-semibold text-rose-600">{error}</p>}

      {open && !disabled && (
        <div
          className={cn(
            "absolute left-0 z-50 mt-1.5 rounded-2xl border border-slate-200 bg-white p-3 shadow-xl",
            DAY_PICKER_VARS
          )}
        >
          <DayPicker
            mode="single"
            locale={id}
            captionLayout="dropdown"
            startMonth={new Date(2020, 0)}
            endMonth={new Date(2035, 11)}
            selected={selected}
            defaultMonth={selected || minDate || new Date()}
            classNames={DAY_PICKER_CLASSES}
            onSelect={(d) => {
              onChange?.(dateValue(d));
              setOpen(false);
            }}
            disabled={[
              ...(minDate ? [{ before: minDate }] : []),
              ...(maxDate ? [{ after: maxDate }] : []),
            ]}
            weekStartsOn={1}
          />
          <div className="mt-2 flex items-center justify-between gap-2 border-t border-slate-100 pt-2">
            <button
              type="button"
              disabled={todayDisabled}
              className="rounded-lg px-2.5 py-1 text-[11px] font-bold text-brand-700 transition-colors hover:bg-brand-50 disabled:pointer-events-none disabled:opacity-40"
              onClick={() => {
                onChange?.(dateValue(new Date()));
                setOpen(false);
              }}
            >
              Hari ini
            </button>
            {selected && (
              <button
                type="button"
                className="rounded-lg px-2.5 py-1 text-[11px] font-bold text-slate-500 transition-colors hover:bg-slate-100"
                onClick={() => {
                  onChange?.("");
                  setOpen(false);
                }}
              >
                Hapus
              </button>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

/**
 * Split date + time dengan shadcn Select.
 * value "YYYY-MM-DDTHH:mm"; onChange("YYYY-MM-DDTHH:mm" | "").
 */
export function DateTimePicker({
  label,
  name,
  id,
  value = "",
  onChange,
  required = false,
  disabled = false,
  error,
  hint,
  min,
  max,
  "aria-invalid": ariaInvalid,
  "aria-describedby": ariaDescribedBy,
}) {
  const [datePart = "", timePart = ""] = String(value || "").split("T");
  const cleanTime = timePart ? timePart.slice(0, 5) : "";
  const [hourPart = "00", minutePart = "00"] = cleanTime ? cleanTime.split(":") : [];

  const emit = (nextDate, nextHour, nextMinute) => {
    if (!nextDate) return onChange?.("");
    onChange?.(`${nextDate}T${nextHour || "00"}:${nextMinute || "00"}`);
  };

  return (
    <div className="space-y-1.5">
      {label && (
        <label htmlFor={id || name} className="block text-xs font-bold text-slate-700">
          {label}
          {required && <span className="text-rose-600"> *</span>}
        </label>
      )}
      <div className="flex flex-wrap items-center gap-2">
        <div className="min-w-[165px] flex-1">
          <DatePicker
            name={name}
            id={id}
            value={datePart}
            onChange={(d) => emit(d, hourPart, minutePart)}
            placeholder="Pilih tanggal"
            required={required}
            disabled={disabled}
            min={min ? String(min).slice(0, 10) : undefined}
            max={max ? String(max).slice(0, 10) : undefined}
            aria-invalid={ariaInvalid ?? (!!error || undefined)}
            aria-describedby={ariaDescribedBy}
          />
        </div>
        <div className="flex items-center gap-1.5">
          <ClockIcon className="h-3.5 w-3.5 shrink-0 text-slate-400" />
          <Select
            value={datePart ? hourPart : ""}
            disabled={disabled || !datePart}
            onValueChange={(nextHour) => emit(datePart, nextHour, minutePart)}
          >
            <SelectTrigger
              aria-label="Jam"
              className="h-10 w-[68px] rounded-xl border-slate-300 bg-white px-2.5 text-xs text-slate-800 shadow-none focus-visible:border-brand-500 focus-visible:ring-2 focus-visible:ring-brand-100"
            >
              <SelectValue placeholder="Jam" />
            </SelectTrigger>
            <SelectContent position="popper" className="max-h-60 min-w-[68px]">
              {HOURS.map((h) => (
                <SelectItem key={h} value={h} className="text-xs">
                  {h}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <span className="text-xs font-bold text-slate-400">:</span>
          <Select
            value={datePart ? minutePart : ""}
            disabled={disabled || !datePart}
            onValueChange={(nextMinute) => emit(datePart, hourPart, nextMinute)}
          >
            <SelectTrigger
              aria-label="Menit"
              className="h-10 w-[68px] rounded-xl border-slate-300 bg-white px-2.5 text-xs text-slate-800 shadow-none focus-visible:border-brand-500 focus-visible:ring-2 focus-visible:ring-brand-100"
            >
              <SelectValue placeholder="Mnt" />
            </SelectTrigger>
            <SelectContent position="popper" className="max-h-60 min-w-[68px]">
              {MINUTES.map((m) => (
                <SelectItem key={m} value={m} className="text-xs">
                  {m}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      </div>
      {hint && <p className="text-[11px] text-slate-400">{hint}</p>}
      {error && !datePart && <p role="alert" className="mt-1 text-[11px] font-semibold text-rose-600">{error}</p>}
    </div>
  );
}

export default DatePicker;
