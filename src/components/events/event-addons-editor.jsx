"use client";

import { useState } from "react";
import {
  ChevronDown,
  Package,
  Plus,
  ShoppingBag,
  Sparkles,
  Trash2,
  Truck,
  X,
} from "lucide-react";
import Button from "@/components/ui/button";
import { Field, fieldClass } from "./form-field";
import { EVENT_CATEGORY_LABELS } from "@/constants/event-categories";
import {
  buildAddonFromPreset,
  getSuggestedAddOnsForCategory,
} from "@/constants/ticket-templates";
import { formatRupiahId } from "@/lib/schemas/event-wizard";
import notify from "@/lib/sweetalert";

function makeAddonId() {
  return `addon-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
}

export default function EventAddonsEditor({
  form,
  onChange,
  errors = {},
  onClearError,
}) {
  const addons = Array.isArray(form.addons) ? form.addons : [];
  const [open, setOpen] = useState(addons.length > 0);
  const [variantDrafts, setVariantDrafts] = useState({});

  const categoryId =
    form.categoryId && EVENT_CATEGORY_LABELS[form.categoryId]
      ? form.categoryId
      : "musik";
  const categoryLabel = EVENT_CATEGORY_LABELS[categoryId] || "Acara";
  const suggestedPresets = getSuggestedAddOnsForCategory(categoryId);

  const commit = (nextAddons) => {
    onChange({ addons: nextAddons }, "Merchandise & Add-On");
    onClearError?.("addons");
  };

  const addFromPreset = (preset) => {
    if (addons.length >= 12) {
      notify.warning("Maksimal 12 item merchandise add-on per acara.");
      return;
    }
    const alreadyExists = addons.some(
      (item) =>
        String(item.name || "").trim().toLowerCase() ===
        String(preset.name || "").trim().toLowerCase()
    );
    if (alreadyExists) {
      notify.info(`"${preset.name}" sudah ada di daftar add-on.`);
      return;
    }
    const created = buildAddonFromPreset(preset, makeAddonId());
    commit([...addons, created]);
    setOpen(true);
    notify.toast(`Add-on "${created.name}" ditambahkan.`);
  };

  const addManual = () => {
    if (addons.length >= 12) {
      notify.warning("Maksimal 12 item merchandise add-on per acara.");
      return;
    }
    const created = buildAddonFromPreset(
      {
        name: `Merchandise ${addons.length + 1}`,
        description: "",
        price: 50000,
        quota: 50,
        maxPerOrder: 3,
        pickupMode: "VENUE",
        variantLabel: "",
        variants: [],
      },
      makeAddonId()
    );
    commit([...addons, created]);
    setOpen(true);
  };

  const updateAddon = (index, patch) => {
    const next = addons.map((item, idx) =>
      idx === index ? { ...item, ...patch } : item
    );
    commit(next);
  };

  const removeAddon = async (index) => {
    const target = addons[index];
    if (!target) return;
    if (Number(target.sold || 0) > 0) {
      notify.error("Add-on yang sudah terjual tidak dapat dihapus. Nonaktifkan saja.");
      return;
    }
    const agreed = await notify.confirm({
      title: `Hapus "${target.name || "Add-on"}"?`,
      text: "Item merchandise ini akan dihapus dari daftar penjualan acara.",
      confirmText: "Ya, hapus",
      cancelText: "Batal",
      danger: true,
    });
    if (!agreed) return;
    commit(addons.filter((_, idx) => idx !== index));
    notify.toast(`Add-on "${target.name || "Merchandise"}" dihapus.`);
  };

  const addVariantChip = (index) => {
    const target = addons[index];
    if (!target) return;
    const raw = String(variantDrafts[target.id] || "").trim();
    if (!raw) return;
    const existing = Array.isArray(target.variants) ? target.variants : [];
    const additions = raw
      .split(",")
      .map((part) => part.trim())
      .filter(Boolean);
    const merged = [...existing];
    additions.forEach((v) => {
      if (!merged.some((item) => item.toLowerCase() === v.toLowerCase())) {
        merged.push(v);
      }
    });
    if (merged.length > 12) {
      notify.warning("Maksimal 12 pilihan varian per add-on.");
      return;
    }
    updateAddon(index, {
      variants: merged,
      variantLabel: target.variantLabel || "Varian",
    });
    setVariantDrafts((prev) => ({ ...prev, [target.id]: "" }));
  };

  const removeVariantChip = (index, variant) => {
    const target = addons[index];
    if (!target) return;
    updateAddon(index, {
      variants: (target.variants || []).filter((item) => item !== variant),
    });
  };

  const activeCount = addons.filter((item) => item.active !== false).length;

  return (
    <section className="rounded-2xl border border-slate-200 bg-white shadow-xs overflow-hidden">
      <button
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        aria-expanded={open}
        className="flex w-full items-center justify-between gap-3 bg-slate-50/80 px-4 py-4 text-left transition hover:bg-slate-100/70 sm:px-5 cursor-pointer"
      >
        <div className="flex items-start gap-3 min-w-0">
          <span className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-brand-50 text-brand-700 ring-1 ring-brand-200">
            <ShoppingBag className="h-4.5 w-4.5" aria-hidden="true" />
          </span>
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <h3 className="text-sm font-extrabold text-slate-900">
                Merchandise &amp; Add-On Berbayar
              </h3>
              <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-bold text-slate-600">
                Opsional
              </span>
              {addons.length > 0 && (
                <span className="rounded-full bg-emerald-50 px-2 py-0.5 text-[10px] font-bold text-emerald-700 ring-1 ring-emerald-200">
                  {activeCount} aktif / {addons.length} item
                </span>
              )}
            </div>
            <p className="mt-0.5 text-[11px] text-slate-500">
              Jual kaos, tote bag, buku materi, voucher kuliner, atau pengiriman race pack terpisah dengan stok sendiri.
            </p>
          </div>
        </div>

        <ChevronDown
          className={`h-4 w-4 shrink-0 text-slate-400 transition-transform ${
            open ? "rotate-180" : ""
          }`}
          aria-hidden="true"
        />
      </button>

      {open && (
        <div className="space-y-4 border-t border-slate-200 p-4 sm:p-5">
          {/* Saran cepat sesuai kategori */}
          <div className="rounded-xl border border-brand-200/70 bg-brand-50/40 p-3.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-1.5 text-xs font-extrabold text-brand-800">
                <Sparkles className="h-3.5 w-3.5 text-brand-600" aria-hidden="true" />
                <span>Saran Add-On Populer — {categoryLabel}</span>
              </div>
              <Button
                type="button"
                size="sm"
                variant="outline"
                rounded="lg"
                onClick={addManual}
                leftIcon={<Plus className="h-3.5 w-3.5" aria-hidden="true" />}
              >
                Tambah Manual
              </Button>
            </div>
            <p className="mt-1 text-[11px] text-slate-600">
              Klik untuk langsung menambahkan item ke katalog add-on acara (harga, stok, &amp; varian tetap bebas diubah).
            </p>
            <div className="mt-2.5 flex flex-wrap gap-2">
              {suggestedPresets.map((preset) => {
                const exists = addons.some(
                  (item) =>
                    String(item.name || "").trim().toLowerCase() ===
                    String(preset.name || "").trim().toLowerCase()
                );
                return (
                  <button
                    key={preset.key}
                    type="button"
                    disabled={exists}
                    onClick={() => addFromPreset(preset)}
                    className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-1.5 text-[11px] font-bold transition ${
                      exists
                        ? "border-emerald-200 bg-emerald-50 text-emerald-700 cursor-default"
                        : "border-brand-200 bg-white text-brand-700 hover:border-brand-400 hover:bg-brand-50 cursor-pointer"
                    }`}
                  >
                    <Plus className="h-3 w-3" aria-hidden="true" />
                    <span>{preset.name}</span>
                    <span className="text-[10px] font-semibold opacity-75">
                      ({formatRupiahId(preset.price)})
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Daftar item add-on */}
          {addons.length === 0 ? (
            <div className="rounded-xl border border-dashed border-slate-300 bg-slate-50/50 p-5 text-center">
              <Package className="mx-auto h-6 w-6 text-slate-300" aria-hidden="true" />
              <p className="mt-2 text-xs font-bold text-slate-600">
                Belum ada merchandise add-on berbayar
              </p>
              <p className="mt-0.5 text-[11px] text-slate-400">
                Pilih salah satu saran di atas atau klik &ldquo;Tambah Manual&rdquo; jika ingin menjual item tambahan.
              </p>
            </div>
          ) : (
            <div className="space-y-3">
              {addons.map((addon, index) => {
                const isSold = Number(addon.sold || 0) > 0;
                const isActive = addon.active !== false;
                const nameErr = errors[`addons.${index}.name`];
                const priceErr = errors[`addons.${index}.price`];
                const quotaErr = errors[`addons.${index}.quota`];
                const maxErr = errors[`addons.${index}.maxPerOrder`];

                return (
                  <div
                    key={addon.id}
                    className={`rounded-2xl border p-4 space-y-4 transition ${
                      isActive
                        ? "border-slate-200 bg-white"
                        : "border-slate-200/80 bg-slate-50/70 opacity-80"
                    }`}
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="inline-flex h-6 w-6 items-center justify-center rounded-lg bg-brand-50 text-[11px] font-black text-brand-700">
                          {index + 1}
                        </span>
                        <span className="text-xs font-extrabold text-slate-900">
                          {addon.name || `Add-On #${index + 1}`}
                        </span>
                        <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-bold text-slate-600">
                          {addon.pickupMode === "DELIVERY" ? "Pengiriman Kurir" : "Ambil di Venue"}
                        </span>
                        {isSold && (
                          <span className="rounded-full bg-amber-50 px-2 py-0.5 text-[10px] font-bold text-amber-700">
                            {addon.sold} terjual
                          </span>
                        )}
                      </div>

                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => updateAddon(index, { active: !isActive })}
                          className={`rounded-lg px-2.5 py-1 text-[11px] font-bold transition cursor-pointer ${
                            isActive
                              ? "bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200 hover:bg-emerald-100"
                              : "bg-slate-200 text-slate-600 hover:bg-slate-300"
                          }`}
                        >
                          {isActive ? "Aktif" : "Nonaktif"}
                        </button>
                        <button
                          type="button"
                          onClick={() => removeAddon(index)}
                          disabled={isSold}
                          aria-label={`Hapus add-on ${addon.name || index + 1}`}
                          title={isSold ? "Tidak bisa dihapus karena sudah terjual" : "Hapus add-on"}
                          className="flex h-8 w-8 items-center justify-center rounded-lg text-rose-500 transition hover:bg-rose-50 disabled:cursor-not-allowed disabled:opacity-40 cursor-pointer"
                        >
                          <Trash2 className="h-4 w-4" aria-hidden="true" />
                        </button>
                      </div>
                    </div>

                    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
                      <Field
                        id={`addon-name-${addon.id}`}
                        label="Nama item"
                        required
                        error={nameErr}
                        className="sm:col-span-2"
                      >
                        {({ describedBy, invalid }) => (
                          <input
                            id={`addon-name-${addon.id}`}
                            type="text"
                            value={addon.name || ""}
                            placeholder="Contoh: Kaos Tur Official"
                            aria-describedby={describedBy}
                            aria-invalid={invalid}
                            className={fieldClass(invalid)}
                            onChange={(e) => updateAddon(index, { name: e.target.value })}
                          />
                        )}
                      </Field>

                      <Field
                        id={`addon-price-${addon.id}`}
                        label="Harga (Rp)"
                        required
                        error={priceErr}
                      >
                        {({ describedBy, invalid }) => (
                          <input
                            id={`addon-price-${addon.id}`}
                            type="number"
                            min={0}
                            step={1000}
                            value={addon.price ?? 0}
                            aria-describedby={describedBy}
                            aria-invalid={invalid}
                            className={fieldClass(invalid)}
                            onChange={(e) =>
                              updateAddon(index, { price: Math.max(0, Number(e.target.value || 0)) })
                            }
                          />
                        )}
                      </Field>

                      <Field
                        id={`addon-quota-${addon.id}`}
                        label="Stok tersedia"
                        required
                        error={quotaErr}
                      >
                        {({ describedBy, invalid }) => (
                          <input
                            id={`addon-quota-${addon.id}`}
                            type="number"
                            min={Math.max(1, Number(addon.sold || 0))}
                            step={1}
                            value={addon.quota ?? 50}
                            aria-describedby={describedBy}
                            aria-invalid={invalid}
                            className={fieldClass(invalid)}
                            onChange={(e) =>
                              updateAddon(index, {
                                quota: Math.max(1, Number(e.target.value || 1)),
                              })
                            }
                          />
                        )}
                      </Field>

                      <Field
                        id={`addon-desc-${addon.id}`}
                        label="Deskripsi singkat"
                        className="sm:col-span-2"
                      >
                        {({ describedBy }) => (
                          <input
                            id={`addon-desc-${addon.id}`}
                            type="text"
                            value={addon.description || ""}
                            placeholder="Bahan, ukuran, atau cara pengambilan..."
                            aria-describedby={describedBy}
                            className={fieldClass(false)}
                            onChange={(e) =>
                              updateAddon(index, { description: e.target.value })
                            }
                          />
                        )}
                      </Field>

                      <Field
                        id={`addon-max-${addon.id}`}
                        label="Maks. per pesanan"
                        error={maxErr}
                      >
                        {({ describedBy, invalid }) => (
                          <input
                            id={`addon-max-${addon.id}`}
                            type="number"
                            min={1}
                            max={Math.max(1, Number(addon.quota || 1))}
                            step={1}
                            value={addon.maxPerOrder ?? 3}
                            aria-describedby={describedBy}
                            aria-invalid={invalid}
                            className={fieldClass(invalid)}
                            onChange={(e) =>
                              updateAddon(index, {
                                maxPerOrder: Math.max(1, Number(e.target.value || 1)),
                              })
                            }
                          />
                        )}
                      </Field>

                      <Field
                        id={`addon-pickup-${addon.id}`}
                        label="Cara pengambilan"
                      >
                        {() => (
                          <div className="grid grid-cols-2 gap-1.5">
                            {[
                              { id: "VENUE", label: "Venue", IconCmp: Package },
                              { id: "DELIVERY", label: "Kurir", IconCmp: Truck },
                            ].map(({ id, label, IconCmp }) => {
                              const selected = (addon.pickupMode || "VENUE") === id;
                              return (
                                <button
                                  key={id}
                                  type="button"
                                  onClick={() => updateAddon(index, { pickupMode: id })}
                                  className={`flex min-h-10.5 items-center justify-center gap-1 rounded-xl border text-[11px] font-bold transition cursor-pointer ${
                                    selected
                                      ? "border-brand-600 bg-brand-600 text-white"
                                      : "border-slate-200 bg-white text-slate-600 hover:border-brand-300"
                                  }`}
                                >
                                  <IconCmp className="h-3.5 w-3.5" aria-hidden="true" />
                                  <span>{label}</span>
                                </button>
                              );
                            })}
                          </div>
                        )}
                      </Field>
                    </div>

                    {/* Varian opsional */}
                    <div className="rounded-xl border border-slate-200/80 bg-slate-50/70 p-3 space-y-2.5">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <p className="text-[11px] font-extrabold text-slate-700">
                          Pilihan Varian (Opsional — mis. Ukuran / Warna)
                        </p>
                        <input
                          type="text"
                          value={addon.variantLabel || ""}
                          placeholder="Label varian (mis. Ukuran)"
                          aria-label="Label varian add-on"
                          onChange={(e) =>
                            updateAddon(index, { variantLabel: e.target.value })
                          }
                          className="h-8 w-44 rounded-lg border border-slate-200 bg-white px-2.5 text-[11px] font-semibold text-slate-700 outline-none focus:border-brand-500"
                        />
                      </div>

                      <div className="flex flex-wrap items-center gap-1.5">
                        {(addon.variants || []).map((variant) => (
                          <span
                            key={variant}
                            className="inline-flex items-center gap-1 rounded-lg border border-brand-200 bg-white px-2.5 py-1 text-[11px] font-bold text-brand-700"
                          >
                            {variant}
                            <button
                              type="button"
                              onClick={() => removeVariantChip(index, variant)}
                              aria-label={`Hapus varian ${variant}`}
                              className="text-slate-400 hover:text-rose-600 cursor-pointer"
                            >
                              <X className="h-3 w-3" />
                            </button>
                          </span>
                        ))}

                        <div className="flex items-center gap-1.5">
                          <input
                            type="text"
                            value={variantDrafts[addon.id] || ""}
                            placeholder="Tambah varian (pisahkan koma)..."
                            onChange={(e) =>
                              setVariantDrafts((prev) => ({
                                ...prev,
                                [addon.id]: e.target.value,
                              }))
                            }
                            onKeyDown={(e) => {
                              if (e.key === "Enter") {
                                e.preventDefault();
                                addVariantChip(index);
                              }
                            }}
                            className="h-8 w-48 rounded-lg border border-slate-200 bg-white px-2.5 text-[11px] text-slate-700 outline-none focus:border-brand-500"
                          />
                          <button
                            type="button"
                            onClick={() => addVariantChip(index)}
                            className="inline-flex h-8 items-center gap-1 rounded-lg bg-brand-600 px-2.5 text-[11px] font-bold text-white hover:bg-brand-700 cursor-pointer"
                          >
                            <Plus className="h-3 w-3" />
                            Tambah
                          </button>
                        </div>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}
    </section>
  );
}
