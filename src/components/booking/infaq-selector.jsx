"use client";

import { useState } from "react";
import { HeartHandshake, X } from "lucide-react";

const INFAQ_PRESETS = [
  { value: 5000, label: "Rp 5.000" },
  { value: 10000, label: "Rp 10.000" },
  { value: 15000, label: "Rp 15.000" },
];

const PRESET_VALUES = new Set(INFAQ_PRESETS.map((p) => p.value));

export default function InfaqSelector({
  value = 0,
  onChange,
  inputId = "custom-infaq",
}) {
  const safeValue = Math.max(0, Math.round(Number(value) || 0));
  const [customFocused, setCustomFocused] = useState(false);

  const isCustomValue = safeValue > 0 && !PRESET_VALUES.has(safeValue);
  const showCustomText = isCustomValue || customFocused;
  const displayCustom =
    isCustomValue || (customFocused && safeValue > 0)
      ? safeValue.toLocaleString("id-ID")
      : "";

  const handleSelectPreset = (presetValue) => {
    setCustomFocused(false);
    onChange?.(safeValue === presetValue && !isCustomValue ? 0 : presetValue);
  };

  const handleCustomChange = (raw) => {
    const digits = raw.replace(/\D/g, "");
    setCustomFocused(true);
    onChange?.(digits ? Number(digits) : 0);
  };

  const handleClear = () => {
    setCustomFocused(false);
    onChange?.(0);
  };

  return (
    <section className="rounded-3xl border border-slate-200/90 bg-white p-5 sm:p-6 shadow-xs">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex items-start gap-3">
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-emerald-50 text-emerald-600">
            <HeartHandshake className="h-5 w-5" />
          </span>
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="text-base font-extrabold text-slate-900">
                Infaq Kebaikan
              </h2>
              <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-[11px] font-semibold text-slate-500">
                Opsional
              </span>
            </div>
            <p className="mt-0.5 text-xs text-slate-500">
              Sertakan infaq terbaikmu bersama pembelian tiket untuk program sosial Lembaga Manajemen Infaq.
            </p>
          </div>
        </div>
        {safeValue > 0 && (
          <button
            type="button"
            onClick={handleClear}
            className="inline-flex items-center gap-1 text-xs font-semibold text-slate-400 transition hover:text-rose-600 cursor-pointer"
          >
            <X className="h-3.5 w-3.5" />
            Batal infaq
          </button>
        )}
      </div>

      {/* Preset Nominal 5k, 10k, 15k */}
      <div
        role="group"
        aria-label="Pilih nominal infaq"
        className="mt-4 flex flex-wrap gap-2"
      >
        {INFAQ_PRESETS.map((preset) => {
          const isSelected = !showCustomText && safeValue === preset.value;
          return (
            <button
              key={preset.value}
              type="button"
              aria-pressed={isSelected}
              onClick={() => handleSelectPreset(preset.value)}
              className={`inline-flex min-h-[40px] items-center gap-1.5 rounded-full border px-4 text-sm font-semibold transition-all cursor-pointer active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 focus-visible:ring-offset-2 ${
                isSelected
                  ? "border-brand-600 bg-brand-600 text-white shadow-xs hover:bg-brand-700"
                  : "border-slate-200 bg-white text-slate-700 hover:border-brand-300 hover:bg-brand-50 hover:text-brand-700"
              }`}
            >
              <span>{preset.label}</span>
              {isSelected && <X className="h-3.5 w-3.5" aria-hidden="true" />}
            </button>
          );
        })}
      </div>

      {/* Form Atur Nominal Sendiri */}
      <div className="mt-4">
        <label
          htmlFor={inputId}
          className="block text-xs font-semibold text-slate-600"
        >
          Atur nominal sendiri
        </label>
        <div className="mt-1.5 flex items-center gap-2 rounded-2xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 transition-all focus-within:border-brand-500 focus-within:bg-white focus-within:ring-2 focus-within:ring-brand-100">
          <span className="text-sm font-bold text-slate-400">Rp</span>
          <input
            id={inputId}
            type="text"
            inputMode="numeric"
            value={displayCustom}
            onFocus={() => setCustomFocused(true)}
            onBlur={() => {
              if (!isCustomValue) setCustomFocused(false);
            }}
            onChange={(e) => handleCustomChange(e.target.value)}
            placeholder="Contoh: 25.000"
            className="w-full bg-transparent text-sm font-semibold text-slate-800 placeholder-slate-400 outline-none"
          />
          {displayCustom && (
            <button
              type="button"
              onClick={handleClear}
              aria-label="Hapus nominal infaq"
              className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-slate-400 hover:bg-slate-200/70 hover:text-slate-700 cursor-pointer"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          )}
        </div>
      </div>
    </section>
  );
}
