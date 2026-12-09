"use client";

import { useState } from "react";
import Button from "@/components/ui/button";
import Icon from "@/app/landing/Icon";
import EventPreview from "@/components/events/event-preview";
import PublishChecklist from "@/components/events/publish-checklist";
import { canPublish } from "@/app/dashboard-eo/_data/event-wizard-store";
import { publishSchema } from "@/lib/schemas/event-wizard";

export default function StepPublish({
  form,
  profile,
  user,
  onChange,
  onSaveDraft,
  saveLabel = "Simpan draft",
  saveLoading = false,
  publishLoading = false,
  onPublish,
  onJump,
  errors = {},
}) {
  const [previewMode, setPreviewMode] = useState("desktop");
  const blockers = canPublish(form, user, profile);
  const fullCheck = publishSchema.safeParse(form);
  const validationReady = fullCheck.success;
  const agreementReady = form.agreedToTerms === true;
  const publishDisabled = blockers.length > 0 || !validationReady || !agreementReady;
  const isReview = Boolean(profile?.moderationEnabled);

  const fieldErrors = Object.entries(errors).filter(([, message]) => Boolean(message));
  const reasons = [
    ...blockers,
    ...(!validationReady ? ["Masih ada kolom wajib publikasi yang belum valid."] : []),
    ...(!agreementReady ? ["Persetujuan Syarat & Ketentuan belum dicentang."] : []),
  ];

  return (
    <div className="space-y-6">
      <section className="rounded-2xl border border-slate-200 bg-slate-50/70 p-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <p className="text-xs font-extrabold text-slate-900">Mode pratinjau</p>
            <p className="text-[11px] text-slate-400">
              Pilih tampilan kartu acara atau halaman detail pembeli.
            </p>
          </div>
          <div className="flex items-center gap-1 rounded-xl bg-white p-1 ring-1 ring-slate-200">
            {[
              ["desktop", "Desktop"],
              ["mobile", "HP"],
            ].map(([id, label]) => (
              <button
                key={id}
                type="button"
                onClick={() => setPreviewMode(id)}
                aria-pressed={previewMode === id}
                className={`min-h-[40px] rounded-lg px-3 text-[11px] font-bold transition ${
                  previewMode === id ? "bg-brand-600 text-white" : "text-slate-500"
                }`}
              >
                {label}
              </button>
            ))}
          </div>
        </div>
        <div className="mt-4">
          <EventPreview event={form} profile={profile} mode={previewMode} />
        </div>
      </section>

      <PublishChecklist form={form} profile={profile} user={user} onJump={onJump} />

      <section className="space-y-3 rounded-2xl border border-slate-200 bg-white p-4">
        <label htmlFor="agree-terms" className="flex min-h-[44px] items-start gap-3 text-xs text-slate-700">
          <input
            id="agree-terms"
            type="checkbox"
            checked={agreementReady}
            onChange={(event) => onChange({ agreedToTerms: event.target.checked })}
            className="mt-0.5 h-4 w-4 shrink-0 accent-brand-600"
          />
          <span>
            <strong>Saya menyetujui Syarat & Ketentuan penyelenggara LMI</strong>
            <span className="mt-0.5 block text-[11px] text-slate-400">
              Wajib dicentang sebelum publikasi.
            </span>
          </span>
        </label>

        {errors.agreedToTerms && (
          <p role="alert" className="text-[11px] font-semibold text-rose-600">
            {errors.agreedToTerms}
          </p>
        )}

        {fieldErrors.length > 0 && (
          <div className="rounded-xl border border-rose-200 bg-rose-50 p-3" role="alert">
            <p className="text-[11px] font-bold text-rose-800">Perbaiki isian berikut:</p>
            <ul className="mt-1 space-y-1">
              {fieldErrors.map(([field, message]) => (
                <li key={field} className="flex flex-wrap items-start justify-between gap-2 text-[11px] text-rose-700">
                  <span>{message}</span>
                  {(field.startsWith("tickets") || field.startsWith("addons")) && (
                    <button
                      type="button"
                      onClick={() => onJump?.(3)}
                      className="font-bold text-brand-700 underline"
                    >
                      Ke langkah tiket
                    </button>
                  )}
                  {(field.startsWith("contact") ||
                    field === "enableWhatsappContact" ||
                    field === "enableEmailContact" ||
                    field === "publicContactConsent" ||
                    field === "refundPolicy") && (
                    <button
                      type="button"
                      onClick={() => onJump?.(4)}
                      className="font-bold text-brand-700 underline"
                    >
                      Ke langkah kebijakan &amp; kontak
                    </button>
                  )}
                </li>
              ))}
            </ul>
          </div>
        )}

        {reasons.length > 0 && (
          <div id="publish-reasons" className="rounded-xl border border-amber-200 bg-amber-50 p-3">
            <p className="text-[11px] font-bold text-amber-800">Belum bisa dipublikasikan:</p>
            <ul className="mt-1 space-y-1">
              {reasons.map((reason) => (
                <li key={reason} className="flex items-start gap-1.5 text-[11px] text-amber-700">
                  <Icon name="close" className="mt-0.5 h-3 w-3 shrink-0" />
                  {reason}
                </li>
              ))}
            </ul>
          </div>
        )}

        <div className="flex flex-wrap gap-2 border-t border-slate-100 pt-3">
          <Button
            variant="outline"
            rounded="xl"
            className="min-h-[44px]"
            onClick={onSaveDraft}
            isLoading={saveLoading}
          >
            {saveLabel}
          </Button>
          <Button
            variant="primary"
            rounded="xl"
            className="min-h-[44px]"
            disabled={publishDisabled}
            isLoading={publishLoading}
            aria-describedby={reasons.length ? "publish-reasons" : undefined}
            onClick={onPublish}
            rightIcon={<Icon name="arrowRight" className="h-4 w-4" />}
          >
            {isReview ? "Ajukan untuk ditinjau" : "Publikasikan acara"}
          </Button>
        </div>
      </section>
    </div>
  );
}
