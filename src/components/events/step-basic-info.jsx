"use client";

import { useState } from "react";
import Button from "@/components/ui/button";
import Icon from "@/app/landing/Icon";
import PosterUploader from "./poster-uploader";
import { CharacterCounter, Field, fieldClass } from "./form-field";
import { FormSelect } from "@/components/ui/form-select";
import {
  CATEGORIES,
  DEFAULT_TERMS,
  FORMATS,
  SUB_CATEGORIES,
  makeEventSlug,
} from "@/lib/schemas/event-wizard";

export default function StepBasicInfo({
  form,
  onChange,
  errors = {},
  onClearError,
  onPosterError,
  takenSlugs = [],
}) {
  const [slugTouched, setSlugTouched] = useState(Boolean(form.slug));
  const [benefitDraft, setBenefitDraft] = useState("");
  const subCategories = SUB_CATEGORIES[form.categoryId] || [];
  const benefits = Array.isArray(form.benefits) ? form.benefits : [];

  const set = (key, value) => {
    onChange({ [key]: value });
    onClearError?.(key);
  };

  const addBenefit = () => {
    const clean = benefitDraft.trim();
    if (!clean) return;
    if (benefits.length >= 20) return;
    if (benefits.some((item) => item.toLowerCase() === clean.toLowerCase())) {
      setBenefitDraft("");
      return;
    }
    set("benefits", [...benefits, clean.slice(0, 200)]);
    setBenefitDraft("");
  };

  const removeBenefit = (index) => {
    set(
      "benefits",
      benefits.filter((_, idx) => idx !== index)
    );
  };

  const handleTitle = (value) => {
    const patch = { title: value };
    if (!slugTouched) patch.slug = makeEventSlug(value, takenSlugs);
    onChange(patch);
    onClearError?.("title");
  };

  return (
    <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
      <Field
        id="event-title"
        label="Judul acara"
        required
        hint="5–100 karakter. Slug otomatis dibuat dari judul."
        error={errors.title}
        className="sm:col-span-2"
      >
        {({ describedBy, invalid }) => (
          <>
            <input
              id="event-title"
              type="text"
              value={form.title || ""}
              maxLength={100}
              placeholder="Contoh: Konser Amal Musik Nusantara 2026"
              aria-describedby={describedBy}
              aria-invalid={invalid}
              className={fieldClass(invalid)}
              onChange={(event) => handleTitle(event.target.value)}
            />
            <CharacterCounter value={form.title} min={5} max={100} />
          </>
        )}
      </Field>

      <Field
        id="event-slug"
        label="Slug acara"
        hint="Boleh diubah selama masih draft."
        error={errors.slug}
      >
        {({ describedBy, invalid }) => (
          <input
            id="event-slug"
            type="text"
            value={form.slug || ""}
            aria-describedby={describedBy}
            aria-invalid={invalid}
            className={fieldClass(invalid)}
            onChange={(event) => {
              setSlugTouched(true);
              set("slug", event.target.value.toLowerCase().replace(/\s+/g, "-"));
            }}
          />
        )}
      </Field>

      <Field id="event-category" label="Kategori" required error={errors.categoryId}>
        {({ describedBy, invalid }) => (
          <FormSelect
            id="event-category"
            name="categoryId"
            value={form.categoryId || ""}
            aria-describedby={describedBy}
            aria-invalid={invalid}
            onChange={(event) => onChange({ categoryId: event.target.value, subCategoryId: "" })}
            placeholder="Pilih kategori"
            options={CATEGORIES.map((category) => ({ value: category.id, label: category.label }))}
          />
        )}
      </Field>

      <Field id="event-subcategory" label="Sub-kategori" hint="Mengikuti kategori yang dipilih.">
        {({ describedBy }) => (
          <FormSelect
            id="event-subcategory"
            name="subCategoryId"
            value={form.subCategoryId || ""}
            aria-describedby={describedBy}
            onChange={(event) => set("subCategoryId", event.target.value)}
            placeholder="Tidak ada"
            options={subCategories.map((item) => ({ value: item, label: item }))}
          />
        )}
      </Field>

      <Field id="event-format" label="Format acara" required error={errors.format} className="sm:col-span-2">
        {() => (
          <div className="flex flex-wrap gap-2" role="radiogroup" aria-label="Format acara">
            {FORMATS.map((item) => {
              const active = form.format === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  role="radio"
                  aria-checked={active}
                  onClick={() => set("format", item.id)}
                  className={`min-h-11 rounded-xl px-4 text-xs font-bold transition ${
                    active
                      ? "bg-brand-600 text-white shadow-md shadow-brand-600/20"
                      : "bg-slate-100 text-slate-600 hover:bg-brand-50 hover:text-brand-700"
                  }`}
                >
                  {item.label}
                </button>
              );
            })}
          </div>
        )}
      </Field>

      <Field
        id="event-poster"
        label="Poster acara"
        required
        error={errors.posterData}
        className="sm:col-span-2"
      >
        {() => (
          <PosterUploader
            value={form.posterData || form.posterUrl || ""}
            onChange={(value) => {
              onChange({ posterData: value, posterUrl: "" });
              onClearError?.("posterData");
            }}
            onError={(message) => onPosterError?.(message)}
          />
        )}
      </Field>

      <Field
        id="event-description"
        label="Deskripsi acara"
        required
        hint="Wajib saat publikasi, minimal 50 karakter. Boleh kosong saat draft."
        error={errors.description}
        className="sm:col-span-2"
      >
        {({ describedBy, invalid }) => (
          <>
            <textarea
              id="event-description"
              rows={6}
              maxLength={5000}
              value={form.description || ""}
              placeholder="Ceritakan acara Anda..."
              aria-describedby={describedBy}
              aria-invalid={invalid}
              className={fieldClass(invalid, "min-h-30 py-2.5")}
              onChange={(event) => set("description", event.target.value)}
            />
            <CharacterCounter value={form.description} min={50} max={5000} />
          </>
        )}
      </Field>

      <Field
        id="event-benefits"
        label="Yang kamu dapatkan (Benefit Acara)"
        hint="Opsional, maks 20 poin (maks 200 karakter/poin). Ditampilkan pada bagian 'Yang kamu dapatkan' di halaman acara."
        error={errors.benefits}
        className="sm:col-span-2"
      >
        {({ describedBy }) => (
          <div className="space-y-3">
            <div className="flex flex-wrap items-center gap-2">
              <input
                id="event-benefits"
                type="text"
                value={benefitDraft}
                maxLength={200}
                placeholder="Contoh: E-Sertifikat resmi, Modul digital, Snack & makan siang"
                aria-describedby={describedBy}
                className={`${fieldClass(false)} flex-1 min-w-52`}
                onChange={(event) => setBenefitDraft(event.target.value)}
                onKeyDown={(event) => {
                  if (event.key === "Enter") {
                    event.preventDefault();
                    addBenefit();
                  }
                }}
              />
              <Button
                type="button"
                variant="outline"
                size="sm"
                rounded="xl"
                className="min-h-11"
                disabled={!benefitDraft.trim() || benefits.length >= 20}
                onClick={addBenefit}
                leftIcon={<Icon name="plus" className="h-4 w-4" />}
              >
                Tambah
              </Button>
            </div>

            {benefits.length > 0 && (
              <ul className="grid gap-2 sm:grid-cols-2">
                {benefits.map((item, idx) => (
                  <li
                    key={`${item}-${idx}`}
                    className="flex items-start justify-between gap-2 rounded-xl border border-brand-100 bg-brand-50/60 px-3 py-2 text-xs font-semibold text-slate-700"
                  >
                    <span className="flex items-start gap-2">
                      <span className="mt-0.5 flex h-4 w-4 shrink-0 items-center justify-center rounded-full bg-brand-600 text-[9px] text-white">
                        ✓
                      </span>
                      <span>{item}</span>
                    </span>
                    <button
                      type="button"
                      onClick={() => removeBenefit(idx)}
                      aria-label={`Hapus benefit ${item}`}
                      className="rounded-md p-0.5 text-slate-400 transition hover:bg-white hover:text-rose-600 cursor-pointer"
                    >
                      <Icon name="close" className="h-3.5 w-3.5" />
                    </button>
                  </li>
                ))}
              </ul>
            )}

            <p className="text-[11px] text-slate-400">
              {benefits.length}/20 poin ditambahkan.
            </p>
          </div>
        )}
      </Field>

      <Field
        id="event-terms"
        label="Syarat & Ketentuan acara"
        required
        hint="Wajib saat publikasi, minimal 30 karakter. Boleh kosong saat draft."
        error={errors.terms}
        className="sm:col-span-2"
      >
        {({ describedBy, invalid }) => (
          <>
            <textarea
              id="event-terms"
              rows={6}
              value={form.terms || ""}
              placeholder="Tuliskan ketentuan peserta..."
              aria-describedby={describedBy}
              aria-invalid={invalid}
              className={fieldClass(invalid, "min-h-30 py-2.5")}
              onChange={(event) => set("terms", event.target.value)}
            />
            <div className="flex flex-wrap items-center justify-between gap-2">
              <CharacterCounter value={form.terms} min={30} />
              <Button
                variant="secondary"
                size="sm"
                rounded="lg"
                className="min-h-11"
                leftIcon={<Icon name="news" className="h-4 w-4" />}
                onClick={() => set("terms", DEFAULT_TERMS)}
              >
                Pakai templat LMI
              </Button>
            </div>
          </>
        )}
      </Field>

      <Field id="event-tags" label="Tag" hint="Pisahkan dengan koma.">
        {({ describedBy }) => (
          <input
            id="event-tags"
            type="text"
            value={(form.tags || []).join(", ")}
            placeholder="musik, indie, keluarga"
            aria-describedby={describedBy}
            className={fieldClass(false)}
            onChange={(event) =>
              set(
                "tags",
                event.target.value
                  .split(",")
                  .map((tag) => tag.trim())
                  .filter(Boolean)
              )
            }
          />
        )}
      </Field>

      <Field id="event-age" label="Batas usia" hint="Opsional, contoh: 12 tahun ke atas.">
        {({ describedBy }) => (
          <input
            id="event-age"
            type="text"
            value={form.ageLimit || ""}
            placeholder="12 tahun ke atas"
            aria-describedby={describedBy}
            className={fieldClass(false)}
            onChange={(event) => set("ageLimit", event.target.value)}
          />
        )}
      </Field>
    </div>
  );
}
