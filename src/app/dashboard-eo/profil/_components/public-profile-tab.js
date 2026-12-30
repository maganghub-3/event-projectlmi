"use client";

/* eslint-disable @next/next/no-img-element */

import Icon from "@/app/landing/Icon";
import Button from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { CATEGORIES } from "@/lib/schemas/event-wizard";
import { ORGANIZER_LIMITS } from "@/lib/organizer-profile-config";
import { slugifyOrganizer } from "@/lib/organizer-profile-validation";
import { hasPublishedEvents } from "@/app/dashboard-eo/_data/eo-dashboard-data";
import { InlineError, SectionCard, TabSaveBar } from "./profile-ui";

export default function PublicProfileTab({
  ownerId,
  accountEmail,
  draft,
  saved,
  verified,
  slugPreview,
  slugChanged,
  publicPrefix,
  fieldErrors,
  profilDirty,
  savingProfil,
  onSetField,
  onSetSocial,
  onSetSlugManual,
  onLogoFile,
  onBannerFile,
  onSave,
  onOpenPublic,
}) {
  return (
    <div className="space-y-6">
      <SectionCard
        title="Identitas Publik"
        subtitle="Yang tampil di halaman publik dan kartu 'Diselenggarakan oleh'. Data penanggung jawab (PIC) tidak pernah tampil ke publik."
      >
        <div className="space-y-4">
          {/* Nama penyelenggara */}
          <label id="profil-field-name" className="block scroll-mt-28 space-y-1.5">
            <span className="text-xs font-bold text-slate-700">Nama penyelenggara</span>
            <Input
              value={verified ? saved.name : draft.name ?? ""}
              onChange={(event) => onSetField("name", event.target.value)}
              readOnly={verified}
              className={`h-10 rounded-xl text-xs ${
                verified ? "bg-slate-50 text-slate-500" : ""
              }`}
              maxLength={ORGANIZER_LIMITS.nameMax}
            />
            <p className="text-[11px] text-slate-400">
              Wajib, {ORGANIZER_LIMITS.nameMin}–{ORGANIZER_LIMITS.nameMax} karakter.
            </p>
            <InlineError message={fieldErrors.name} />
          </label>

          {/* Slug */}
          <div id="profil-field-slug" className="scroll-mt-28 space-y-1.5">
            <span className="text-xs font-bold text-slate-700">Alamat halaman (slug)</span>
            <div className="flex flex-wrap items-center gap-2">
              <Input
                value={slugPreview}
                onChange={(event) => {
                  onSetSlugManual(true);
                  onSetField(
                    "slug",
                    event.target.value.toLowerCase().replace(/[^a-z0-9-]/g, "")
                  );
                }}
                className="h-10 max-w-xs rounded-xl text-xs"
                maxLength={ORGANIZER_LIMITS.slugMax}
                placeholder={slugifyOrganizer(draft.name || "nama-organisasi")}
              />
              <Button
                variant="ghost"
                size="sm"
                rounded="lg"
                onClick={() => {
                  onSetSlugManual(false);
                  onSetField("slug", slugifyOrganizer(draft.name));
                }}
              >
                Buat otomatis
              </Button>
            </div>
            <p className="text-[11px] text-slate-400">
              Dibuat otomatis dari nama; huruf kecil, angka, tanda hubung;{" "}
              {ORGANIZER_LIMITS.slugMin}–{ORGANIZER_LIMITS.slugMax} karakter; unik.
            </p>
            <p className="text-[11px] text-slate-500">
              Pratinjau alamat lengkap:{" "}
              <span className="font-semibold text-brand-700">
                {publicPrefix}/{slugPreview || "nama-organisasi"}
              </span>
            </p>
            <InlineError message={fieldErrors.slug} />
            {slugChanged && hasPublishedEvents(ownerId) && (
              <p className="mt-1 flex items-start gap-1.5 text-[11px] font-semibold text-amber-700">
                <Icon name="alert" className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                Ada acara terbit. Mengubah slug membuat tautan lama berhenti bekerja.
              </p>
            )}
            <p className="text-[10px] text-slate-400">
              Kata yang dicadangkan sistem (mis. admin, api, dashboard-eo,
              dashboard-admin, event, authentication, checkout) ditolak.
            </p>
          </div>

          {/* Logo & Banner */}
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div id="profil-field-logo" className="scroll-mt-28 space-y-1.5">
              <span className="text-xs font-bold text-slate-700">Logo</span>
              <div className="flex items-center gap-3">
                <label className="relative flex h-28 w-28 cursor-pointer items-center justify-center overflow-hidden rounded-2xl border-2 border-dashed border-slate-300 bg-slate-50 transition hover:border-brand-400">
                  {draft.logoData || draft.logo ? (
                    <img
                      src={draft.logoData || draft.logo}
                      alt="Pratinjau logo"
                      className="h-full w-full object-cover"
                    />
                  ) : (
                    <Icon name="camera" className="h-7 w-7 text-slate-400" />
                  )}
                  <input
                    type="file"
                    accept="image/jpeg,image/png,image/webp"
                    onChange={onLogoFile}
                    className="hidden"
                    aria-label="Unggah logo penyelenggara"
                  />
                </label>
                {(draft.logoData || draft.logo) && (
                  <Button
                    variant="ghost"
                    size="sm"
                    rounded="lg"
                    onClick={() => {
                      onSetField("logoData", "");
                      onSetField("logo", "");
                    }}
                    leftIcon={<Icon name="trash" className="h-4 w-4" />}
                  >
                    Hapus logo
                  </Button>
                )}
              </div>
              <span className="block text-[11px] text-slate-400">
                JPG/PNG/WebP, maksimal 2 MB, rasio persegi.
              </span>
              <label className="mt-2 block space-y-1">
                <span className="text-[11px] font-semibold text-slate-600">
                  Atau URL logo publik (tersimpan di server, maks. 255 karakter)
                </span>
                <Input
                  value={draft.logo ?? ""}
                  onChange={(event) => {
                    onSetField("logo", event.target.value);
                    if (draft.logoData) onSetField("logoData", "");
                  }}
                  className="h-9 rounded-xl text-xs"
                  maxLength={255}
                  placeholder="https://domain.id/logo-eo.png"
                />
              </label>
              {String(draft.logoData || "").startsWith("data:") && (
                <p className="rounded-xl border border-amber-200 bg-amber-50 px-3 py-2 text-[11px] leading-relaxed text-amber-800">
                  File logo dari perangkat sementara hanya tampil di browser ini
                  karena endpoint unggah file logo backend (
                  <code className="font-semibold">POST /api/penyelenggara/[id]/logo</code>
                  ) belum tersedia. Untuk menampilkan logo di server saat ini,
                  isi <strong>URL logo publik</strong> di atas.
                </p>
              )}
              <InlineError message={fieldErrors.logo} />
            </div>

            <div id="profil-field-banner" className="scroll-mt-28 space-y-1.5">
              <span className="text-xs font-bold text-slate-700">Banner (opsional)</span>
              <div className="relative h-28 w-full overflow-hidden rounded-2xl border-2 border-dashed border-slate-300 bg-slate-50">
                {draft.bannerData || draft.banner ? (
                  <img
                    src={draft.bannerData || draft.banner}
                    alt="Pratinjau banner"
                    className="h-full w-full object-cover"
                  />
                ) : (
                  <label className="flex h-full w-full cursor-pointer items-center justify-center">
                    <Icon name="camera" className="h-7 w-7 text-slate-400" />
                    <input
                      type="file"
                      accept="image/jpeg,image/png,image/webp"
                      onChange={onBannerFile}
                      className="hidden"
                      aria-label="Unggah banner penyelenggara"
                    />
                  </label>
                )}
                {(draft.bannerData || draft.banner) && (
                  <label className="absolute inset-0 flex cursor-pointer items-center justify-center bg-black/30 text-[11px] font-bold text-white opacity-0 transition hover:opacity-100">
                    Ganti banner
                    <input
                      type="file"
                      accept="image/jpeg,image/png,image/webp"
                      onChange={onBannerFile}
                      className="hidden"
                    />
                  </label>
                )}
              </div>
              <div className="flex items-center justify-between">
                <span className="block text-[11px] text-slate-400">
                  JPG/PNG/WebP, maksimal 3 MB, rasio lebar (disarankan 3:1).
                </span>
                <InlineError message={fieldErrors.banner} />
                {(draft.bannerData || draft.banner) && (
                  <Button
                    variant="ghost"
                    size="sm"
                    rounded="lg"
                    onClick={() => {
                      onSetField("bannerData", "");
                      onSetField("banner", "");
                    }}
                    leftIcon={<Icon name="trash" className="h-4 w-4" />}
                  >
                    Hapus banner
                  </Button>
                )}
              </div>
              {String(draft.bannerData || "").startsWith("data:") && (
                <p className="rounded-xl border border-amber-200 bg-amber-50 px-3 py-2 text-[11px] leading-relaxed text-amber-800">
                  Banner profil sementara tersimpan lokal di browser ini
                  (menunggu dukungan kolom &amp; unggah banner di backend).
                </p>
              )}
            </div>
          </div>

          {/* Deskripsi */}
          <label id="profil-field-description" className="block scroll-mt-28 space-y-1.5">
            <span className="text-xs font-bold text-slate-700">Deskripsi</span>
            <textarea
              value={draft.description ?? ""}
              onChange={(event) =>
                onSetField(
                  "description",
                  event.target.value.slice(0, ORGANIZER_LIMITS.descriptionMax)
                )
              }
              rows={3}
              maxLength={ORGANIZER_LIMITS.descriptionMax}
              className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-xs outline-none focus:border-brand-500 focus:ring-2 focus:ring-brand-100"
            />
            <span className="block text-right text-[11px] text-slate-400">
              {(draft.description || "").length}/{ORGANIZER_LIMITS.descriptionMax} karakter
            </span>
            <InlineError message={fieldErrors.description} />
            <p className="text-[11px] text-slate-400">Teks biasa, tanpa HTML.</p>
          </label>

          {/* Kota/domisili */}
          <label id="profil-field-kota" className="block scroll-mt-28 space-y-1.5">
            <span className="text-xs font-bold text-slate-700">Kota / domisili</span>
            <Input
              value={draft.kota ?? ""}
              onChange={(event) => onSetField("kota", event.target.value)}
              className="h-10 rounded-xl text-xs"
              placeholder="mis. Jakarta Selatan"
            />
            <InlineError message={fieldErrors.kota} />
          </label>

          {/* Kategori acara */}
          <div id="profil-field-kategori" className="scroll-mt-28 space-y-1.5">
            <span className="text-xs font-bold text-slate-700">
              Kategori acara yang biasa dibuat (opsional)
            </span>
            <div className="flex flex-wrap gap-2">
              {CATEGORIES.map((category) => {
                const active = (draft.kategori || []).includes(category.id);
                return (
                  <button
                    key={category.id}
                    type="button"
                    onClick={() => {
                      const current = draft.kategori || [];
                      onSetField(
                        "kategori",
                        active
                          ? current.filter((id) => id !== category.id)
                          : [...current, category.id]
                      );
                    }}
                    className={`rounded-full border px-3 py-1.5 text-[11px] font-bold transition cursor-pointer ${
                      active
                        ? "border-brand-300 bg-brand-50 text-brand-700"
                        : "border-slate-200 bg-white text-slate-600 hover:border-brand-300"
                    }`}
                  >
                    {category.label}
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      </SectionCard>

      {/* Kontak publik */}
      <SectionCard
        id="profil-section-kontak"
        title="Kontak publik"
        subtitle="Terpisah dari email akun. Minimal email publik atau WhatsApp wajib. Kontak panitia di tingkat acara, jika diisi, menimpa kontak profil."
      >
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <label className="space-y-1.5">
            <span className="text-xs font-bold text-slate-700">Email publik</span>
            <Input
              value={draft.publicEmail ?? ""}
              onChange={(event) => onSetField("publicEmail", event.target.value)}
              className="h-10 rounded-xl text-xs"
              placeholder="halo@organisasi.id"
            />
            <Button
              variant="ghost"
              size="sm"
              rounded="lg"
              onClick={() => onSetField("publicEmail", accountEmail)}
              disabled={!accountEmail}
            >
              Pakai email akun
            </Button>
            <InlineError message={fieldErrors.publicEmail} />
          </label>
          <label className="space-y-1.5">
            <span className="text-xs font-bold text-slate-700">Nomor WhatsApp</span>
            <Input
              value={draft.whatsapp ?? ""}
              onChange={(event) => onSetField("whatsapp", event.target.value)}
              className="h-10 rounded-xl text-xs"
              placeholder="0812... / +62812..."
            />
            <p className="text-[11px] text-slate-400">
              Dinormalisasi ke format internasional (+62812...).
            </p>
            <InlineError message={fieldErrors.whatsapp} />
          </label>
        </div>
      </SectionCard>

      {/* Media sosial */}
      <SectionCard
        id="profil-section-medsos"
        title="Media sosial"
        subtitle="Instagram & TikTok nama akun dengan awalan @; website URL http(s)."
      >
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
          {[
            ["instagram", "Instagram", "@"],
            ["tiktok", "TikTok", "@"],
            ["website", "Website", "https://"],
          ].map(([key, label, prefix]) => (
            <label key={key} className="space-y-1.5">
              <span className="text-xs font-bold text-slate-700">{label}</span>
              <div className="flex h-10 items-center gap-1 rounded-xl border border-slate-300 px-3 focus-within:border-brand-500 focus-within:ring-2 focus-within:ring-brand-100">
                <span className="text-xs text-slate-400">{prefix}</span>
                <input
                  value={
                    key === "website"
                      ? String(draft.socials?.website ?? "").replace(/^https?:\/\//, "")
                      : String(draft.socials?.[key] ?? "").replace(
                          /^@+|^https?:\/\//,
                          ""
                        )
                  }
                  onChange={(event) => onSetSocial(key, event.target.value)}
                  className="w-full text-xs outline-none"
                  placeholder={key === "website" ? "namadomain.id" : "username"}
                />
              </div>
              <InlineError message={fieldErrors[key]} />
            </label>
          ))}
        </div>
      </SectionCard>

      <TabSaveBar
        dirty={profilDirty}
        label={savingProfil ? "Menyimpan..." : "Simpan Profil Publik"}
        saveDisabled={savingProfil}
        onSave={onSave}
        onPublic={onOpenPublic}
      />
    </div>
  );
}
