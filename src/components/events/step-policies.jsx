"use client";

import Button from "@/components/ui/button";
import Icon from "@/app/landing/Icon";
import { Field, fieldClass } from "./form-field";
import { FormSelect } from "@/components/ui/form-select";
import {
  DEFAULT_CONTACT_ROLE,
  normalizeInternationalWhatsapp,
  REFUND_POLICIES,
} from "@/lib/schemas/event-wizard";
import notify from "@/lib/sweetalert";

const MASK = (number = "") =>
  String(number).length > 4 ? `•••• ${String(number).slice(-4)}` : number || "-";

export default function StepPolicies({ form, onChange, errors = {}, onClearError, profile }) {
  const set = (key, value) => {
    onChange({ [key]: value });
    onClearError?.(key);
  };
  const buyer = form.buyerFields || { nama: true, email: true, phone: true, tambahan: "" };
  const faq = form.faq || [];

  const setBuyer = (patch) => {
    onChange({ buyerFields: { ...buyer, ...patch } });
    onClearError?.("buyerFields");
  };

  const setFaq = (index, patch) =>
    onChange({
      faq: faq.map((item, i) => (i === index ? { ...item, ...patch } : item)),
    });

  const removeFaq = async (index) => {
    const confirmed = await notify.confirm({
      title: "Hapus FAQ ini?",
      text: "Pertanyaan dan jawaban ini akan dihapus dari acara.",
      confirmText: "Ya, hapus",
      cancelText: "Batal",
      danger: true,
    });
    if (!confirmed) return;
    onChange({ faq: faq.filter((_, i) => i !== index) });
    notify.toast(`FAQ "${faq[index]?.question || `ke-${index + 1}`}" dihapus.`);
  };

  return (
    <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
      <Field
        id="refund-policy"
        label="Kebijakan refund"
        required
        error={errors.refundPolicy}
        className="sm:col-span-2"
      >
        {({ describedBy, invalid }) => (
          <FormSelect
            id="refund-policy"
            name="refundPolicy"
            value={form.refundPolicy || ""}
            aria-describedby={describedBy}
            aria-invalid={invalid}
            onChange={(event) => set("refundPolicy", event.target.value)}
            placeholder="Pilih kebijakan refund"
            options={REFUND_POLICIES.map((item) => ({ value: item.id, label: item.label }))}
          />
        )}
      </Field>

      <section className="space-y-3 rounded-2xl border border-slate-200 bg-slate-50/70 p-4 sm:col-span-2">
        <p className="text-xs font-extrabold text-slate-800">Data pembeli yang diminta</p>
        <div className="flex flex-wrap gap-4">
          {[
            ["nama", "Nama"],
            ["email", "Email"],
            ["phone", "Nomor HP"],
          ].map(([key, label]) => (
            <label key={key} className="flex min-h-[44px] items-center gap-2 text-xs font-semibold text-slate-700">
              <input
                type="checkbox"
                checked={buyer[key] !== false}
                disabled
                className="h-4 w-4 accent-brand-600"
                onChange={() => {}}
              />
              {label}
              <span className="text-[10px] font-normal text-slate-400">(wajib)</span>
            </label>
          ))}
        </div>
        <Field id="buyer-extra" label="Field tambahan" hint="Opsional, pisahkan dengan koma.">
          {({ describedBy }) => (
            <input
              id="buyer-extra"
              type="text"
              value={buyer.tambahan || ""}
              placeholder="Contoh: institusi, ukuran baju"
              aria-describedby={describedBy}
              className={fieldClass(false)}
              onChange={(event) => setBuyer({ tambahan: event.target.value })}
            />
          )}
        </Field>
      </section>

      <section className="rounded-2xl border border-brand-200 bg-brand-50/60 p-4 sm:col-span-2">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <p className="text-xs font-extrabold text-slate-800">Rekening pencairan</p>
            <p className="mt-0.5 text-[11px] text-slate-500">
              Diambil dari profil organisasi dan tidak dapat diubah di wizard.
            </p>
          </div>
          <Icon name="wallet" className="h-5 w-5 text-brand-600" />
        </div>
        <div className="mt-3 grid gap-2 text-xs text-slate-600 sm:grid-cols-3">
          <p>
            <span className="font-semibold text-slate-500">Bank:</span> {profile?.bank?.name || "-"}
          </p>
          <p>
            <span className="font-semibold text-slate-500">Nomor:</span>{" "}
            {MASK(profile?.bank?.number)}
          </p>
          <p>
            <span className="font-semibold text-slate-500">Atas nama:</span>{" "}
            {profile?.bank?.holder || "-"}
          </p>
        </div>
      </section>

      <section className="space-y-4 rounded-2xl border border-slate-200 bg-white p-4 sm:p-5 sm:col-span-2">
        <div className="space-y-1">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="text-sm font-extrabold text-slate-900">
              Kontak yang ditampilkan ke publik
            </h3>
            <span className="rounded-full bg-amber-50 px-2.5 py-0.5 text-[11px] font-bold text-amber-700 ring-1 ring-amber-200">
              Siapa pun bisa melihat ini
            </span>
          </div>
          <p className="text-xs text-slate-500">
            Jika dikosongkan, memakai kontak publik di Profil Organisasi. Email akun login tidak pernah dipakai otomatis sebagai kontak publik.
          </p>
        </div>

        {/* Pilihan saluran kontak */}
        <div className="space-y-3 rounded-xl border border-slate-200/80 bg-slate-50/70 p-3.5">
          <p className="text-xs font-extrabold text-slate-800">Saluran kontak publik</p>

          {/* 1. Formulir platform — selalu aktif */}
          <label className="flex items-start gap-3 rounded-xl border border-brand-200/80 bg-white p-3">
            <input
              type="checkbox"
              checked
              disabled
              onChange={() => {}}
              className="mt-0.5 h-4 w-4 shrink-0 accent-brand-600"
            />
            <span className="text-xs">
              <span className="flex flex-wrap items-center gap-2 font-bold text-slate-900">
                <span>Formulir pesan lewat platform</span>
                <span className="rounded-full bg-brand-50 px-2 py-0.5 text-[10px] font-bold text-brand-700 ring-1 ring-brand-200">
                  Aktif (bawaan)
                </span>
              </span>
              <span className="mt-0.5 block text-[11px] text-slate-500">
                Selalu aktif dan tidak dapat dimatikan. Pengunjung mengirim pesan lewat tombol &ldquo;Hubungi panitia&rdquo; tanpa melihat alamat email panitia.
              </span>
            </span>
          </label>

          {/* 2. WhatsApp opsional */}
          <div className="rounded-xl border border-slate-200 bg-white p-3 space-y-3">
            <label htmlFor="enable-whatsapp-contact" className="flex items-start gap-3 cursor-pointer">
              <input
                id="enable-whatsapp-contact"
                type="checkbox"
                checked={Boolean(form.enableWhatsappContact)}
                onChange={(event) => {
                  const checked = event.target.checked;
                  onChange({ enableWhatsappContact: checked });
                  onClearError?.("enableWhatsappContact");
                  onClearError?.("publicContactConsent");
                  if (!checked) onClearError?.("contactWhatsapp");
                }}
                className="mt-0.5 h-4 w-4 shrink-0 accent-brand-600"
              />
              <span className="text-xs">
                <span className="font-bold text-slate-900">WhatsApp (opsional)</span>
                <span className="mt-0.5 block text-[11px] text-slate-500">
                  Tampil di halaman publik sebagai tombol, bukan teks nomor. Anjuran: gunakan nomor khusus acara, bukan nomor pribadi.
                </span>
              </span>
            </label>

            {(form.enableWhatsappContact || Boolean(form.contactWhatsapp)) && (
              <div className="pl-7">
                <Field
                  id="contact-whatsapp"
                  label="Nomor WhatsApp khusus acara"
                  hint="Opsional. Format internasional (+62812...). Kosongkan untuk memakai WhatsApp publik di Profil Organisasi."
                  error={errors.contactWhatsapp}
                >
                  {({ describedBy, invalid }) => (
                    <input
                      id="contact-whatsapp"
                      type="tel"
                      inputMode="tel"
                      value={form.contactWhatsapp || ""}
                      placeholder="+6281234567890"
                      aria-describedby={describedBy}
                      aria-invalid={invalid}
                      className={fieldClass(invalid)}
                      onChange={(event) => {
                        set("contactWhatsapp", event.target.value);
                        onClearError?.("publicContactConsent");
                      }}
                      onBlur={(event) => {
                        const raw = event.target.value.trim();
                        if (!raw) return;
                        const normalized = normalizeInternationalWhatsapp(raw);
                        if (normalized && normalized !== raw) {
                          set("contactWhatsapp", normalized);
                        }
                      }}
                    />
                  )}
                </Field>
              </div>
            )}
          </div>

          {/* 3. Email organisasi opsional */}
          <div className="rounded-xl border border-slate-200 bg-white p-3 space-y-3">
            <label htmlFor="enable-email-contact" className="flex items-start gap-3 cursor-pointer">
              <input
                id="enable-email-contact"
                type="checkbox"
                checked={Boolean(form.enableEmailContact)}
                onChange={(event) => {
                  const checked = event.target.checked;
                  onChange({ enableEmailContact: checked });
                  onClearError?.("enableEmailContact");
                  onClearError?.("publicContactConsent");
                  if (!checked) onClearError?.("contactEmail");
                }}
                className="mt-0.5 h-4 w-4 shrink-0 accent-brand-600"
              />
              <span className="text-xs">
                <span className="font-bold text-slate-900">Email organisasi (opsional)</span>
                <span className="mt-0.5 block text-[11px] text-slate-500">
                  Tampil di halaman publik sebagai tombol saluran email, bukan alamat teks.
                </span>
              </span>
            </label>

            {(form.enableEmailContact || Boolean(form.contactEmail)) && (
              <div className="pl-7">
                <Field
                  id="contact-email"
                  label="Email organisasi untuk acara ini"
                  hint="Opsional. Kosongkan untuk memakai email publik di Profil Organisasi."
                  error={errors.contactEmail}
                >
                  {({ describedBy, invalid }) => (
                    <input
                      id="contact-email"
                      type="email"
                      value={form.contactEmail || ""}
                      placeholder="panitia@organisasi.id"
                      aria-describedby={describedBy}
                      aria-invalid={invalid}
                      className={fieldClass(invalid)}
                      onChange={(event) => {
                        set("contactEmail", event.target.value);
                        onClearError?.("publicContactConsent");
                      }}
                    />
                  )}
                </Field>
              </div>
            )}
          </div>
        </div>

        {/* Jabatan tampil & nama orang (opsional) */}
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <Field
            id="contact-role"
            label="Jabatan tampil"
            hint={`Bawaan "${DEFAULT_CONTACT_ROLE}". Contoh lain: "Tim Pendaftaran".`}
            error={errors.contactRole}
          >
            {({ describedBy, invalid }) => (
              <input
                id="contact-role"
                type="text"
                maxLength={60}
                value={form.contactRole ?? DEFAULT_CONTACT_ROLE}
                placeholder="Panitia"
                aria-describedby={describedBy}
                aria-invalid={invalid}
                className={fieldClass(invalid)}
                onChange={(event) => set("contactRole", event.target.value)}
              />
            )}
          </Field>

          <Field
            id="contact-person-name"
            label="Nama orang (opsional)"
            hint="Peringatan: nama yang diisi di sini bersifat publik dan dapat dilihat siapa pun."
            error={errors.contactPersonName}
          >
            {({ describedBy, invalid }) => (
              <input
                id="contact-person-name"
                type="text"
                maxLength={80}
                value={form.contactPersonName || ""}
                placeholder="Kosongkan jika cukup menampilkan jabatan"
                aria-describedby={describedBy}
                aria-invalid={invalid}
                className={fieldClass(invalid)}
                onChange={(event) => {
                  const val = event.target.value;
                  onChange({ contactPersonName: val, contactName: val });
                  onClearError?.("contactPersonName");
                  onClearError?.("publicContactConsent");
                }}
              />
            )}
          </Field>
        </div>

        {Boolean(String(form.contactPersonName || "").trim()) && (
          <div className="rounded-xl border border-amber-200 bg-amber-50 px-3.5 py-2.5 text-xs text-amber-800">
            <span className="font-bold">Perhatian privasi:</span> Nama orang yang Anda isi akan tampil sebagai informasi publik. Disarankan cukup memakai jabatan seperti &ldquo;Panitia&rdquo; atau &ldquo;Tim Pendaftaran&rdquo;.
          </div>
        )}

        {/* Kotak centang persetujuan wajib jika WhatsApp, email, atau nama orang diisi/diaktifkan */}
        {(Boolean(form.enableWhatsappContact) ||
          Boolean(form.enableEmailContact) ||
          Boolean(String(form.contactWhatsapp || "").trim()) ||
          Boolean(String(form.contactEmail || "").trim()) ||
          Boolean(String(form.contactPersonName || "").trim())) && (
          <div
            className={`rounded-xl border p-3.5 ${
              errors.publicContactConsent
                ? "border-rose-300 bg-rose-50/70"
                : "border-brand-200 bg-brand-50/40"
            }`}
          >
            <label
              htmlFor="public-contact-consent"
              className="flex items-start gap-3 text-xs text-slate-800 cursor-pointer"
            >
              <input
                id="public-contact-consent"
                type="checkbox"
                checked={Boolean(form.publicContactConsent)}
                aria-invalid={Boolean(errors.publicContactConsent)}
                onChange={(event) => {
                  set("publicContactConsent", event.target.checked);
                }}
                className="mt-0.5 h-4 w-4 shrink-0 accent-brand-600"
              />
              <span className="font-semibold leading-relaxed">
                Saya memahami kontak ini akan tampil di halaman publik acara.
              </span>
            </label>
            {errors.publicContactConsent && (
              <p role="alert" className="mt-1.5 pl-7 text-[11px] font-semibold text-rose-600">
                {errors.publicContactConsent}
              </p>
            )}
          </div>
        )}
      </section>

      <section className="space-y-3 sm:col-span-2">
        <div className="flex items-center justify-between">
          <p className="text-xs font-extrabold text-slate-800">FAQ</p>
          <Button
            variant="outline"
            size="sm"
            rounded="lg"
            className="min-h-[44px]"
            leftIcon={<Icon name="plus" className="h-4 w-4" />}
            onClick={() => onChange({ faq: [...faq, { question: "", answer: "" }] })}
          >
            Tambah FAQ
          </Button>
        </div>
        {faq.length === 0 && (
          <p className="rounded-xl border border-dashed border-slate-300 p-4 text-center text-[11px] text-slate-400">
            Belum ada FAQ. FAQ bersifat opsional.
          </p>
        )}
        {faq.map((item, index) => (
          <div key={index} className="grid gap-2 rounded-xl border border-slate-200 p-3 sm:grid-cols-2">
            <input
              type="text"
              aria-label={`Pertanyaan FAQ ${index + 1}`}
              value={item.question || ""}
              placeholder="Pertanyaan"
              className={fieldClass(false)}
              onChange={(event) => setFaq(index, { question: event.target.value })}
            />
            <div className="flex gap-2">
              <input
                type="text"
                aria-label={`Jawaban FAQ ${index + 1}`}
                value={item.answer || ""}
                placeholder="Jawaban"
                className={fieldClass(false)}
                onChange={(event) => setFaq(index, { answer: event.target.value })}
              />
              <button
                type="button"
                aria-label={`Hapus FAQ ${index + 1}`}
                title="Hapus FAQ"
                onClick={() => removeFaq(index)}
                className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl text-rose-500 hover:bg-rose-50"
              >
                <Icon name="trash" className="h-4 w-4" />
              </button>
            </div>
          </div>
        ))}
      </section>
    </div>
  );
}
