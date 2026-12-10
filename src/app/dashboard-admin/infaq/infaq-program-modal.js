"use client";

import { useEffect, useState } from "react";
import {
  Check,
  Droplets,
  GraduationCap,
  HeartHandshake,
  Utensils,
  X,
} from "lucide-react";
import Button from "@/components/ui/button";
import { FormSelect } from "@/components/ui/form-select";
import {
  INFAQ_CATEGORIES,
  INFAQ_ICON_THEMES,
  resolveIconTheme,
} from "@/constants/infaq-programs";

const ICON_COMPONENTS = {
  heart: HeartHandshake,
  book: GraduationCap,
  utensils: Utensils,
  droplets: Droplets,
};

const CATEGORY_OPTIONS = INFAQ_CATEGORIES.map((category) => ({
  value: category,
  label: category,
}));

function buildInitialForm(program) {
  if (!program) {
    return {
      title: "",
      category: INFAQ_CATEGORIES[0],
      badge: "",
      description: "",
      impact: "",
      iconKey: "heart",
      targetAmount: "",
      active: true,
      isDefault: false,
    };
  }
  return {
    title: program.title || "",
    category: program.category || INFAQ_CATEGORIES[0],
    badge: program.badge || "",
    description: program.description || "",
    impact: program.impact || "",
    iconKey: program.iconKey || "heart",
    targetAmount: program.targetAmount ? String(program.targetAmount) : "",
    active: program.active !== false,
    isDefault: Boolean(program.isDefault),
  };
}

export default function InfaqProgramModal({
  open = false,
  initialProgram = null,
  onClose,
  onSave,
}) {
  const [form, setForm] = useState(() => buildInitialForm(initialProgram));
  const [error, setError] = useState("");

  useEffect(() => {
    if (!open) return undefined;
    const onKeyDown = (event) => {
      if (event.key === "Escape") onClose?.();
    };
    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  const isEdit = Boolean(initialProgram);
  const theme = resolveIconTheme(form.iconKey);
  const PreviewIcon = ICON_COMPONENTS[form.iconKey] || HeartHandshake;

  const setField = (key, value) => {
    setError("");
    setForm((prev) => {
      const next = { ...prev, [key]: value };
      if (key === "active" && !value) {
        next.isDefault = false;
      }
      if (key === "isDefault" && value) {
        next.active = true;
      }
      return next;
    });
  };

  const handleSubmit = (event) => {
    event.preventDefault();
    const title = form.title.trim();
    const description = form.description.trim();
    const impact = form.impact.trim();

    if (title.length < 3) {
      setError("Nama program minimal 3 karakter.");
      return;
    }
    if (description.length < 10) {
      setError("Deskripsi singkat minimal 10 karakter.");
      return;
    }
    if (impact.length < 5) {
      setError("Dampak penyaluran wajib diisi (minimal 5 karakter).");
      return;
    }

    const numericTarget = Number(String(form.targetAmount || "").replace(/\D/g, "")) || 0;

    onSave?.({
      title,
      category: form.category,
      badge: form.badge.trim() || null,
      description,
      impact,
      iconKey: form.iconKey,
      targetAmount: numericTarget,
      active: Boolean(form.active),
      isDefault: Boolean(form.isDefault) && Boolean(form.active),
    });
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-labelledby="infaq-modal-title"
      onClick={onClose}
    >
      <div
        className="max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-3xl border border-slate-200 bg-white p-5 sm:p-6 shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-3 border-b border-slate-100 pb-4">
          <div>
            <p className="text-[11px] font-bold uppercase tracking-wider text-brand-600">
              {isEdit ? "Ubah Program Infaq" : "Program Infaq Baru"}
            </p>
            <h2
              id="infaq-modal-title"
              className="mt-0.5 text-lg font-extrabold text-slate-900"
            >
              {isEdit ? initialProgram.title : "Tambah Program Infaq Kebaikan"}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup dialog"
            className="rounded-xl p-2 text-slate-500 transition hover:bg-slate-100 hover:text-slate-800 cursor-pointer"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="mt-5 space-y-4">
          {error && (
            <div
              role="alert"
              className="rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs font-semibold text-rose-700"
            >
              {error}
            </div>
          )}

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div className="sm:col-span-2">
              <label
                htmlFor="infaq-title"
                className="block text-xs font-bold text-slate-700"
              >
                Nama Program <span className="text-rose-600">*</span>
              </label>
              <input
                id="infaq-title"
                type="text"
                value={form.title}
                onChange={(e) => setField("title", e.target.value)}
                placeholder="Contoh: Beasiswa Yatim & Pelajar Dhuafa"
                className="mt-1.5 h-10 w-full rounded-xl border border-slate-300 bg-white px-3.5 text-sm sm:text-xs font-medium text-slate-900 outline-none transition focus:border-brand-600 focus:ring-2 focus:ring-brand-600/20"
              />
            </div>

            <div>
              <FormSelect
                label="Kategori Program"
                name="infaqCategory"
                value={form.category}
                onValueChange={(val) => setField("category", val)}
                options={CATEGORY_OPTIONS}
                required
                triggerClassName="h-10 rounded-xl border-slate-300 text-xs text-slate-800"
              />
            </div>

            <div>
              <label
                htmlFor="infaq-badge"
                className="block text-xs font-bold text-slate-700"
              >
                Label Penanda (opsional)
              </label>
              <input
                id="infaq-badge"
                type="text"
                maxLength={28}
                value={form.badge}
                onChange={(e) => setField("badge", e.target.value)}
                placeholder="Contoh: Paling Dipilih / Darurat"
                className="mt-1.5 h-10 w-full rounded-xl border border-slate-300 bg-white px-3.5 text-sm sm:text-xs font-medium text-slate-900 outline-none transition focus:border-brand-600 focus:ring-2 focus:ring-brand-600/20"
              />
            </div>

            <div className="sm:col-span-2">
              <span className="block text-xs font-bold text-slate-700">
                Ikon &amp; Tema Kartu
              </span>
              <div className="mt-1.5 grid grid-cols-2 gap-2 sm:grid-cols-4">
                {Object.entries(INFAQ_ICON_THEMES).map(([key, item]) => {
                  const IconComp = ICON_COMPONENTS[key] || HeartHandshake;
                  const selected = form.iconKey === key;
                  return (
                    <button
                      key={key}
                      type="button"
                      onClick={() => setField("iconKey", key)}
                      className={`flex items-center gap-2 rounded-xl border px-3 py-2 text-left text-xs font-bold transition cursor-pointer ${
                        selected
                          ? "border-brand-600 bg-brand-50/70 text-brand-800 ring-2 ring-brand-200/70"
                          : "border-slate-200 bg-white text-slate-700 hover:border-slate-300"
                      }`}
                    >
                      <span
                        className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-lg ring-1 ${item.accentBg} ${item.accentText} ${item.accentRing}`}
                      >
                        <IconComp className="h-3.5 w-3.5" aria-hidden="true" />
                      </span>
                      <span className="truncate">{item.label.split(" (")[0]}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="sm:col-span-2">
              <label
                htmlFor="infaq-desc"
                className="block text-xs font-bold text-slate-700"
              >
                Deskripsi Singkat <span className="text-rose-600">*</span>
              </label>
              <textarea
                id="infaq-desc"
                rows={3}
                maxLength={240}
                value={form.description}
                onChange={(e) => setField("description", e.target.value)}
                placeholder="Jelaskan secara singkat ke mana dana infaq ini disalurkan."
                className="mt-1.5 w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm sm:text-xs font-medium text-slate-900 outline-none transition focus:border-brand-600 focus:ring-2 focus:ring-brand-600/20"
              />
            </div>

            <div>
              <label
                htmlFor="infaq-impact"
                className="block text-xs font-bold text-slate-700"
              >
                Kalimat Dampak <span className="text-rose-600">*</span>
              </label>
              <input
                id="infaq-impact"
                type="text"
                maxLength={120}
                value={form.impact}
                onChange={(e) => setField("impact", e.target.value)}
                placeholder="Contoh: Menjaga pendidikan anak yatim binaan LMI."
                className="mt-1.5 h-10 w-full rounded-xl border border-slate-300 bg-white px-3.5 text-sm sm:text-xs font-medium text-slate-900 outline-none transition focus:border-brand-600 focus:ring-2 focus:ring-brand-600/20"
              />
            </div>

            <div>
              <label
                htmlFor="infaq-target"
                className="block text-xs font-bold text-slate-700"
              >
                Target Penghimpunan (Rp, opsional)
              </label>
              <input
                id="infaq-target"
                type="text"
                inputMode="numeric"
                value={
                  form.targetAmount
                    ? Number(
                        String(form.targetAmount).replace(/\D/g, "") || 0
                      ).toLocaleString("id-ID")
                    : ""
                }
                onChange={(e) =>
                  setField("targetAmount", e.target.value.replace(/\D/g, ""))
                }
                placeholder="Contoh: 50.000.000"
                className="mt-1.5 h-10 w-full rounded-xl border border-slate-300 bg-white px-3.5 text-sm sm:text-xs font-semibold text-slate-900 outline-none tabular-nums transition focus:border-brand-600 focus:ring-2 focus:ring-brand-600/20"
              />
            </div>
          </div>

          {/* Opsi Visibilitas & Default */}
          <div className="flex flex-wrap items-center gap-5 rounded-2xl border border-slate-200/80 bg-slate-50/70 px-4 py-3 text-xs">
            <label className="inline-flex items-center gap-2 font-bold text-slate-700 cursor-pointer">
              <input
                type="checkbox"
                checked={form.active}
                onChange={(e) => setField("active", e.target.checked)}
                className="h-4 w-4 rounded border-slate-300 accent-brand-700"
              />
              <span>Aktif tampil di halaman checkout</span>
            </label>

            <label className="inline-flex items-center gap-2 font-bold text-slate-700 cursor-pointer">
              <input
                type="checkbox"
                checked={form.isDefault}
                onChange={(e) => setField("isDefault", e.target.checked)}
                className="h-4 w-4 rounded border-slate-300 accent-brand-700"
              />
              <span>Jadikan Program Utama (default)</span>
            </label>
          </div>

          {/* Pratinjau Kartu */}
          <div className="rounded-2xl border border-dashed border-slate-300 bg-slate-50/60 p-3.5">
            <p className="mb-2 text-[10px] font-bold uppercase tracking-wider text-slate-500">
              Pratinjau Kartu di Halaman Checkout Pembeli
            </p>
            <div className="rounded-2xl border border-brand-600 bg-white p-3.5 ring-2 ring-brand-100">
              <div className="flex items-start justify-between gap-2">
                <span
                  className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl ring-1 ${theme.accentBg} ${theme.accentText} ${theme.accentRing}`}
                >
                  <PreviewIcon className="h-4 w-4" aria-hidden="true" />
                </span>
                <div className="flex items-center gap-1.5">
                  {form.badge.trim() && (
                    <span className="rounded-full bg-amber-50 px-2 py-0.5 text-[10px] font-bold text-amber-800 ring-1 ring-amber-200/80">
                      {form.badge.trim()}
                    </span>
                  )}
                  <span className="flex h-5 w-5 items-center justify-center rounded-full bg-brand-700 text-white">
                    <Check className="h-3 w-3" aria-hidden="true" />
                  </span>
                </div>
              </div>
              <p className="mt-2.5 text-[10px] font-bold uppercase tracking-wider text-slate-500">
                {form.category}
              </p>
              <p className="mt-0.5 text-sm font-extrabold text-slate-900">
                {form.title.trim() || "Nama Program Infaq"}
              </p>
              <p className="mt-1 text-xs leading-relaxed text-slate-600">
                {form.description.trim() ||
                  "Deskripsi singkat penyaluran program akan tampil di sini."}
              </p>
              <p className="mt-2 border-t border-slate-100 pt-2 text-[11px] font-semibold text-emerald-700">
                {form.impact.trim() || "Ringkasan dampak kebaikan program."}
              </p>
            </div>
          </div>

          <div className="flex items-center justify-end gap-2 border-t border-slate-100 pt-4">
            <Button
              type="button"
              variant="outline"
              size="sm"
              rounded="xl"
              onClick={onClose}
            >
              Batal
            </Button>
            <Button type="submit" variant="primary" size="sm" rounded="xl">
              {isEdit ? "Simpan Perubahan" : "Tambah Program"}
            </Button>
          </div>
        </form>
      </div>
    </div>
  );
}
