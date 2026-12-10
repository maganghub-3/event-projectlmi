"use client";

import { useState } from "react";
import {
  Check,
  ChevronDown,
  ClipboardList,
  Plus,
  Shirt,
  Trash2,
  X,
} from "lucide-react";
import {
  COMMON_ATTENDEE_FIELD_PRESETS,
  QUICK_MERCHANDISE_PRESETS,
} from "@/constants/ticket-templates";
import { fieldClass } from "./form-field";
import notify from "@/lib/sweetalert";

function slugKey(text, prefix) {
  const clean = String(text || "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "_")
    .replace(/^_+|_+$/g, "")
    .slice(0, 24);
  return `${prefix}_${clean || Date.now().toString(36)}`;
}

/**
 * Editor opsional per jenis tiket (Progressive Disclosure):
 * 1. Merchandise termasuk di tiket yang memerlukan pilihan varian (mis. ukuran kaos/jersey).
 * 2. Pertanyaan tambahan pemegang tiket di halaman /checkout/pemesan.
 */
export default function TicketExtrasEditor({
  ticketIndex,
  includedItems = [],
  attendeeFields = [],
  suggestedFields = [],
  onChangeIncludedItems,
  onChangeAttendeeFields,
}) {
  const safeMerch = Array.isArray(includedItems) ? includedItems : [];
  const safeFields = Array.isArray(attendeeFields) ? attendeeFields : [];
  const hasAnyExtras = safeMerch.length > 0 || safeFields.length > 0;

  const [open, setOpen] = useState(hasAnyExtras);
  const [variantDrafts, setVariantDrafts] = useState({});
  const [newFieldLabel, setNewFieldLabel] = useState("");
  const [newFieldRequired, setNewFieldRequired] = useState(true);

  const recommendedFields =
    Array.isArray(suggestedFields) && suggestedFields.length > 0
      ? suggestedFields
      : COMMON_ATTENDEE_FIELD_PRESETS.slice(0, 4);

  const addMerchPreset = (preset) => {
    if (safeMerch.length >= 6) {
      notify.warning("Maksimal 6 item merchandise termasuk per jenis tiket.");
      return;
    }
    const existingIds = new Set(safeMerch.map((item) => item.id));
    let nextId = preset.id;
    let suffix = 2;
    while (existingIds.has(nextId)) {
      nextId = `${preset.id}-${suffix}`;
      suffix += 1;
    }
    onChangeIncludedItems?.([
      ...safeMerch,
      {
        ...preset,
        id: nextId,
        variants: [...preset.variants],
      },
    ]);
    setOpen(true);
  };

  const addBlankMerch = () => {
    addMerchPreset({
      id: slugKey(`merch_${safeMerch.length + 1}`, "inc"),
      name: "Merchandise Resmi",
      variantLabel: "Ukuran / Varian",
      variants: ["S", "M", "L", "XL"],
      required: true,
    });
  };

  const updateMerchItem = (itemIdx, patch) => {
    onChangeIncludedItems?.(
      safeMerch.map((item, idx) => (idx === itemIdx ? { ...item, ...patch } : item))
    );
  };

  const removeMerchItem = (itemIdx) => {
    onChangeIncludedItems?.(safeMerch.filter((_, idx) => idx !== itemIdx));
  };

  const addVariantOption = (itemIdx, itemId) => {
    const raw = String(variantDrafts[itemId] || "").trim();
    if (!raw) return;
    const item = safeMerch[itemIdx];
    if (!item) return;
    const current = Array.isArray(item.variants) ? item.variants : [];
    if (current.some((v) => v.toLowerCase() === raw.toLowerCase())) {
      notify.warning(`Varian "${raw}" sudah ada.`);
      return;
    }
    updateMerchItem(itemIdx, { variants: [...current, raw] });
    setVariantDrafts((prev) => ({ ...prev, [itemId]: "" }));
  };

  const removeVariantOption = (itemIdx, variantLabel) => {
    const item = safeMerch[itemIdx];
    if (!item) return;
    const current = Array.isArray(item.variants) ? item.variants : [];
    if (current.length <= 1) {
      notify.warning("Minimal 1 pilihan varian harus tersedia.");
      return;
    }
    updateMerchItem(itemIdx, {
      variants: current.filter((v) => v !== variantLabel),
    });
  };

  const toggleSuggestedField = (presetField) => {
    const exists = safeFields.some(
      (field) =>
        field.id === presetField.id ||
        field.label.toLowerCase() === presetField.label.toLowerCase()
    );
    if (exists) {
      onChangeAttendeeFields?.(
        safeFields.filter(
          (field) =>
            field.id !== presetField.id &&
            field.label.toLowerCase() !== presetField.label.toLowerCase()
        )
      );
      return;
    }
    if (safeFields.length >= 8) {
      notify.warning("Maksimal 8 pertanyaan tambahan per jenis tiket.");
      return;
    }
    onChangeAttendeeFields?.([
      ...safeFields,
      { ...presetField, options: [...(presetField.options || [])] },
    ]);
  };

  const addCustomField = () => {
    const label = newFieldLabel.trim();
    if (label.length < 2) return;
    if (safeFields.some((f) => f.label.toLowerCase() === label.toLowerCase())) {
      notify.warning(`Pertanyaan "${label}" sudah ditambahkan.`);
      return;
    }
    if (safeFields.length >= 8) {
      notify.warning("Maksimal 8 pertanyaan tambahan per jenis tiket.");
      return;
    }
    const existingIds = new Set(safeFields.map((f) => f.id));
    let id = slugKey(label, "cf");
    let suffix = 2;
    while (existingIds.has(id)) {
      id = `${slugKey(label, "cf")}_${suffix}`;
      suffix += 1;
    }
    onChangeAttendeeFields?.([
      ...safeFields,
      {
        id,
        label,
        type: "text",
        placeholder: `Masukkan ${label.toLowerCase()}`,
        options: [],
        required: newFieldRequired,
      },
    ]);
    setNewFieldLabel("");
  };

  const toggleFieldRequired = (fieldIdx) => {
    onChangeAttendeeFields?.(
      safeFields.map((field, idx) =>
        idx === fieldIdx ? { ...field, required: !field.required } : field
      )
    );
  };

  const removeField = (fieldIdx) => {
    onChangeAttendeeFields?.(safeFields.filter((_, idx) => idx !== fieldIdx));
  };

  return (
    <div className="sm:col-span-2 rounded-xl border border-slate-200/90 bg-white overflow-hidden">
      <button
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        aria-expanded={open}
        className="flex w-full items-center justify-between gap-3 px-3.5 py-3 text-left transition hover:bg-slate-50/80 cursor-pointer"
      >
        <div className="flex items-center gap-2.5 min-w-0">
          <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-brand-50 text-brand-700">
            <Shirt className="h-4 w-4" aria-hidden="true" />
          </span>
          <div className="min-w-0">
            <p className="text-xs font-extrabold text-slate-800">
              Merchandise Termasuk &amp; Data Tambahan Peserta
            </p>
            <p className="text-[11px] text-slate-500">
              {hasAnyExtras
                ? `${safeMerch.length} merchandise bervarian · ${safeFields.length} pertanyaan tambahan`
                : "Opsional: atur pilihan ukuran jersey/kaos atau data khusus peserta saat checkout."}
            </p>
          </div>
        </div>
        <ChevronDown
          aria-hidden="true"
          className={`h-4 w-4 shrink-0 text-slate-500 transition-transform ${
            open ? "rotate-180" : ""
          }`}
        />
      </button>

      {open && (
        <div className="space-y-4 border-t border-slate-100 p-3.5 bg-slate-50/40">
          {/* A. MERCHANDISE TERMASUK & PILIHAN VARIAN */}
          <div className="space-y-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-1.5">
                <Shirt className="h-3.5 w-3.5 text-brand-700" aria-hidden="true" />
                <p className="text-xs font-extrabold text-slate-800">
                  Merchandise Termasuk (Pilihan Varian)
                </p>
              </div>
              <button
                type="button"
                onClick={addBlankMerch}
                className="inline-flex items-center gap-1 rounded-lg border border-brand-200 bg-white px-2.5 py-1 text-[11px] font-bold text-brand-700 transition hover:bg-brand-50 cursor-pointer"
              >
                <Plus className="h-3 w-3" aria-hidden="true" />
                <span>Tambah Item</span>
              </button>
            </div>

            <div className="flex flex-wrap gap-1.5">
              {QUICK_MERCHANDISE_PRESETS.map((preset) => (
                <button
                  key={preset.id}
                  type="button"
                  onClick={() => addMerchPreset(preset)}
                  className="inline-flex items-center gap-1 rounded-full border border-slate-200 bg-white px-2.5 py-1 text-[11px] font-semibold text-slate-700 transition hover:border-brand-300 hover:bg-brand-50 hover:text-brand-700 cursor-pointer"
                >
                  <Plus className="h-3 w-3 text-slate-400" aria-hidden="true" />
                  <span>{preset.name}</span>
                </button>
              ))}
            </div>

            {safeMerch.length > 0 && (
              <div className="space-y-2.5">
                {safeMerch.map((item, itemIdx) => (
                  <div
                    key={item.id}
                    className="rounded-xl border border-slate-200 bg-white p-3 space-y-2.5"
                  >
                    <div className="grid grid-cols-1 gap-2 sm:grid-cols-12 sm:items-end">
                      <div className="sm:col-span-6">
                        <label
                          htmlFor={`t-${ticketIndex}-m-${itemIdx}-name`}
                          className="block text-[11px] font-bold text-slate-600"
                        >
                          Nama Merchandise
                        </label>
                        <input
                          id={`t-${ticketIndex}-m-${itemIdx}-name`}
                          type="text"
                          value={item.name}
                          onChange={(e) =>
                            updateMerchItem(itemIdx, { name: e.target.value })
                          }
                          placeholder="Mis. Jersey Race Pack 5K"
                          className={fieldClass(false, "mt-1 min-h-[36px] text-xs")}
                        />
                      </div>

                      <div className="sm:col-span-5">
                        <label
                          htmlFor={`t-${ticketIndex}-m-${itemIdx}-label`}
                          className="block text-[11px] font-bold text-slate-600"
                        >
                          Label Varian
                        </label>
                        <input
                          id={`t-${ticketIndex}-m-${itemIdx}-label`}
                          type="text"
                          value={item.variantLabel}
                          onChange={(e) =>
                            updateMerchItem(itemIdx, {
                              variantLabel: e.target.value,
                            })
                          }
                          placeholder="Mis. Ukuran Jersey"
                          className={fieldClass(false, "mt-1 min-h-[36px] text-xs")}
                        />
                      </div>

                      <div className="sm:col-span-1 flex justify-end">
                        <button
                          type="button"
                          onClick={() => removeMerchItem(itemIdx)}
                          aria-label={`Hapus merchandise ${item.name}`}
                          title="Hapus merchandise"
                          className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-slate-200 text-slate-500 transition hover:border-rose-200 hover:bg-rose-50 hover:text-rose-600 cursor-pointer"
                        >
                          <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                        </button>
                      </div>
                    </div>

                    <div className="space-y-1.5">
                      <p className="text-[11px] font-bold text-slate-600">
                        Pilihan Varian (dipilih pembeli per pemegang tiket)
                      </p>
                      <div className="flex flex-wrap items-center gap-1.5">
                        {(item.variants || []).map((variant) => (
                          <span
                            key={variant}
                            className="inline-flex items-center gap-1 rounded-lg border border-brand-200 bg-brand-50/70 px-2.5 py-1 text-[11px] font-bold text-brand-800"
                          >
                            <span>{variant}</span>
                            <button
                              type="button"
                              onClick={() =>
                                removeVariantOption(itemIdx, variant)
                              }
                              aria-label={`Hapus varian ${variant}`}
                              className="rounded-full p-0.5 text-brand-600 hover:bg-brand-200/70 cursor-pointer"
                            >
                              <X className="h-3 w-3" aria-hidden="true" />
                            </button>
                          </span>
                        ))}

                        <div className="inline-flex items-center gap-1">
                          <input
                            type="text"
                            maxLength={24}
                            value={variantDrafts[item.id] || ""}
                            onChange={(e) =>
                              setVariantDrafts((prev) => ({
                                ...prev,
                                [item.id]: e.target.value,
                              }))
                            }
                            onKeyDown={(e) => {
                              if (e.key === "Enter") {
                                e.preventDefault();
                                addVariantOption(itemIdx, item.id);
                              }
                            }}
                            placeholder="+ Varian (mis. 3XL)"
                            aria-label={`Tambah varian untuk ${item.name}`}
                            className="h-7 w-28 rounded-lg border border-slate-300 bg-white px-2 text-[11px] font-medium text-slate-800 outline-none focus:border-brand-600"
                          />
                          <button
                            type="button"
                            onClick={() => addVariantOption(itemIdx, item.id)}
                            className="inline-flex h-7 items-center rounded-lg bg-slate-100 px-2 text-[11px] font-bold text-slate-700 hover:bg-brand-100 hover:text-brand-700 cursor-pointer"
                          >
                            +
                          </button>
                        </div>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* B. PERTANYAAN TAMBAHAN PESERTA */}
          <div className="space-y-2.5 border-t border-slate-200/80 pt-3.5">
            <div className="flex items-center gap-1.5">
              <ClipboardList
                className="h-3.5 w-3.5 text-brand-700"
                aria-hidden="true"
              />
              <p className="text-xs font-extrabold text-slate-800">
                Pertanyaan Tambahan Peserta (di Form Detail Pemesan)
              </p>
            </div>

            <div className="flex flex-wrap gap-1.5">
              {recommendedFields.map((presetField) => {
                const selected = safeFields.some(
                  (f) =>
                    f.id === presetField.id ||
                    f.label.toLowerCase() === presetField.label.toLowerCase()
                );
                return (
                  <button
                    key={presetField.id}
                    type="button"
                    aria-pressed={selected}
                    onClick={() => toggleSuggestedField(presetField)}
                    className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-1 text-[11px] font-bold transition cursor-pointer ${
                      selected
                        ? "border-brand-700 bg-brand-700 text-white"
                        : "border-slate-200 bg-white text-slate-700 hover:border-brand-300 hover:bg-brand-50 hover:text-brand-700"
                    }`}
                  >
                    {selected ? (
                      <Check className="h-3 w-3" aria-hidden="true" />
                    ) : (
                      <Plus className="h-3 w-3 text-slate-400" aria-hidden="true" />
                    )}
                    <span>{presetField.label}</span>
                  </button>
                );
              })}
            </div>

            {safeFields.length > 0 && (
              <div className="space-y-1.5">
                {safeFields.map((field, fieldIdx) => (
                  <div
                    key={field.id}
                    className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs"
                  >
                    <div className="min-w-0">
                      <span className="font-bold text-slate-800">
                        {field.label}
                      </span>
                      <span className="ml-2 rounded bg-slate-100 px-1.5 py-0.5 text-[10px] font-semibold text-slate-600">
                        {field.type === "select" ? "Pilihan" : "Teks"}
                      </span>
                    </div>
                    <div className="flex items-center gap-1.5 shrink-0">
                      <button
                        type="button"
                        onClick={() => toggleFieldRequired(fieldIdx)}
                        className={`rounded-lg border px-2 py-0.5 text-[10px] font-bold transition cursor-pointer ${
                          field.required
                            ? "border-rose-200 bg-rose-50 text-rose-700"
                            : "border-slate-200 bg-slate-50 text-slate-600"
                        }`}
                      >
                        {field.required ? "Wajib" : "Opsional"}
                      </button>
                      <button
                        type="button"
                        onClick={() => removeField(fieldIdx)}
                        aria-label={`Hapus pertanyaan ${field.label}`}
                        className="rounded-lg p-1 text-slate-400 hover:bg-rose-50 hover:text-rose-600 cursor-pointer"
                      >
                        <X className="h-3.5 w-3.5" aria-hidden="true" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}

            {/* Input Pertanyaan Kustom */}
            <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
              <input
                type="text"
                maxLength={80}
                value={newFieldLabel}
                onChange={(e) => setNewFieldLabel(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter") {
                    e.preventDefault();
                    addCustomField();
                  }
                }}
                placeholder="Tambah pertanyaan kustom, mis. Golongan Darah"
                aria-label={`Tambah pertanyaan peserta untuk tiket ${ticketIndex + 1}`}
                className={fieldClass(false, "min-h-[38px] flex-1 bg-white text-xs")}
              />
              <div className="flex items-center gap-2">
                <label className="inline-flex items-center gap-1.5 text-[11px] font-bold text-slate-600 whitespace-nowrap cursor-pointer">
                  <input
                    type="checkbox"
                    checked={newFieldRequired}
                    onChange={(e) => setNewFieldRequired(e.target.checked)}
                    className="h-3.5 w-3.5 rounded border-slate-300 accent-brand-700"
                  />
                  <span>Wajib</span>
                </label>
                <button
                  type="button"
                  onClick={addCustomField}
                  className="inline-flex h-[38px] shrink-0 items-center gap-1 rounded-xl border border-brand-200 bg-brand-50 px-3 text-xs font-bold text-brand-700 transition hover:bg-brand-100 cursor-pointer"
                >
                  <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Tambah</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
