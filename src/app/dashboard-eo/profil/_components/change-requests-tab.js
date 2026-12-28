"use client";

import Icon from "@/app/landing/Icon";
import Button from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { FormSelect } from "@/components/ui/form-select";
import {
  BANK_OPTIONS,
  BANK_VERIFICATION,
  ORGANIZER_LIMITS,
  maskBankNumber,
} from "@/lib/organizer-profile-config";
import { InlineError, SectionCard } from "./profile-ui";

function formatRequestDate(iso) {
  if (!iso) return "-";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "-";
  return d.toLocaleString("id-ID", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

function summarizeRequestedChanges(dataDiajukan = {}) {
  const parts = [];
  if (dataDiajukan.nama) {
    parts.push(`Nama EO → ${dataDiajukan.nama}`);
  }
  if (
    dataDiajukan.namaBank ||
    dataDiajukan.nomorRekening ||
    dataDiajukan.namaPemilikRekening
  ) {
    const bankLabel = [
      dataDiajukan.namaBank,
      dataDiajukan.nomorRekening ? maskBankNumber(dataDiajukan.nomorRekening) : null,
      dataDiajukan.namaPemilikRekening ? `a.n. ${dataDiajukan.namaPemilikRekening}` : null,
    ]
      .filter(Boolean)
      .join(" · ");
    parts.push(`Rekening → ${bankLabel}`);
  }
  return parts.length ? parts.join(" | ") : "Perubahan data sensitif";
}

const REQUEST_STATUS_META = {
  MENUNGGU: { label: "Menunggu persetujuan Super Admin", variant: "warning" },
  DISETUJUI: { label: "Disetujui", variant: "success" },
  DITOLAK: { label: "Ditolak", variant: "danger" },
};

export default function ChangeRequestsTab({
  accountEmail,
  draft,
  saved,
  fieldErrors,
  nameRequest,
  picNameRequest,
  bankUnlocked,
  holderMismatch,
  otpOpen,
  otp,
  otpCode,
  changeRequests = [],
  hasPendingRequest = false,
  submittingRequest = false,
  onClearFieldError,
  onChangeNameRequest,
  onChangePicNameRequest,
  onSubmitNameChange,
  onSubmitPicNameChange,
  onRequestUnlockBank,
  onSetBank,
  onCancelBankEdit,
  onSaveBank,
  onChangeOtp,
  onCloseOtp,
  onVerifyOtp,
}) {
  const pendingRequest = changeRequests.find((item) => item?.status === "MENUNGGU") || null;

  return (
    <div className="space-y-6">
      <div className="rounded-3xl border border-amber-200 bg-amber-50/80 p-5 text-xs leading-relaxed text-amber-900">
        <p className="font-bold text-amber-950">
          Pusat Pengajuan Perubahan ke Super Admin
        </p>
        <p className="mt-1">
          Perubahan <strong>Nama Penyelenggara (EO)</strong> dan{" "}
          <strong>Rekening Bank Pencairan</strong> bersifat sensitif dan harus ditinjau
          serta disetujui Super Admin terlebih dahulu. Data lama tetap digunakan sampai
          pengajuan disetujui. Perubahan <strong>Nama PIC</strong> diperbarui langsung ke
          profil akun Anda.
        </p>
      </div>

      {pendingRequest && (
        <div className="rounded-2xl border border-amber-300 bg-amber-50 px-4 py-3.5 text-xs text-amber-900">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="font-extrabold text-amber-950">
              Ada pengajuan yang sedang menunggu tinjauan Super Admin
            </p>
            <Badge variant="warning">Menunggu persetujuan</Badge>
          </div>
          <p className="mt-1 font-semibold">
            {summarizeRequestedChanges(pendingRequest.dataDiajukan)}
          </p>
          <p className="mt-1 text-[11px] text-amber-700">
            Diajukan pada {formatRequestDate(pendingRequest.dibuatPada)}. Pengajuan baru
            untuk Nama EO atau Rekening Bank dapat dikirim setelah pengajuan ini diproses.
          </p>
        </div>
      )}

      {/* 1. Pengajuan Perubahan Nama EO */}
      <SectionCard
        id="pengajuan-nama-eo"
        title="Perubahan Nama Penyelenggara (EO)"
        subtitle="Nama publik penyelenggara yang tampil di halaman acara dan tiket."
      >
        <div className="space-y-4">
          <div className="rounded-2xl border border-slate-200 bg-slate-50/70 p-4 text-xs">
            <p className="text-[11px] font-semibold text-slate-500">
              Nama penyelenggara saat ini
            </p>
            <p className="mt-1 text-sm font-bold text-slate-900">{saved.name || "-"}</p>
          </div>

          <div className="space-y-1.5">
            <label className="block space-y-1.5">
              <span className="text-xs font-bold text-slate-700">
                Nama penyelenggara (EO) baru
              </span>
              <div className="flex flex-wrap items-center gap-2">
                <Input
                  value={nameRequest}
                  onChange={(event) => {
                    onClearFieldError("nameRequest");
                    onChangeNameRequest(event.target.value);
                  }}
                  placeholder="Masukkan nama penyelenggara baru"
                  className="h-10 max-w-md rounded-xl text-xs"
                  maxLength={ORGANIZER_LIMITS.nameMax}
                />
                <Button
                  variant="primary"
                  size="sm"
                  rounded="xl"
                  onClick={onSubmitNameChange}
                  disabled={hasPendingRequest || submittingRequest}
                  isLoading={submittingRequest}
                  className="min-h-10"
                >
                  Ajukan perubahan nama EO
                </Button>
              </div>
            </label>
            <p className="text-[11px] text-slate-400">
              Wajib {ORGANIZER_LIMITS.nameMin}–{ORGANIZER_LIMITS.nameMax} karakter.
            </p>
            <InlineError message={fieldErrors.nameRequest} />
          </div>

          {saved.nameChange && (
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-amber-200 bg-amber-50 px-4 py-3 text-xs text-amber-800">
              <div>
                <span className="font-semibold">Pengajuan terbaru:</span>{" "}
                <strong>{saved.nameChange.pengajuan}</strong>
                <span className="ml-2 text-[11px] text-amber-700">
                  ({saved.nameChange.diajukanPada})
                </span>
              </div>
              <Badge variant="warning">Menunggu persetujuan Super Admin</Badge>
            </div>
          )}
        </div>
      </SectionCard>

      {/* 2. Pengajuan Perubahan Nama PIC */}
      <SectionCard
        id="pengajuan-nama-pic"
        title="Perubahan Nama Penanggung Jawab (PIC)"
        subtitle="Identitas penanggung jawab resmi pemilik akun penyelenggara."
      >
        <div className="space-y-4">
          <div className="rounded-2xl border border-slate-200 bg-slate-50/70 p-4 text-xs">
            <p className="text-[11px] font-semibold text-slate-500">Nama PIC saat ini</p>
            <p className="mt-1 text-sm font-bold text-slate-900">
              {saved.picName || "-"}
            </p>
          </div>

          <div className="space-y-1.5">
            <label className="block space-y-1.5">
              <span className="text-xs font-bold text-slate-700">
                Nama penanggung jawab (PIC) baru
              </span>
              <div className="flex flex-wrap items-center gap-2">
                <Input
                  value={picNameRequest}
                  onChange={(event) => {
                    onClearFieldError("picNameRequest");
                    onChangePicNameRequest(event.target.value);
                  }}
                  placeholder="Masukkan nama PIC baru sesuai identitas"
                  className="h-10 max-w-md rounded-xl text-xs"
                  maxLength={ORGANIZER_LIMITS.nameMax}
                />
                <Button
                  variant="primary"
                  size="sm"
                  rounded="xl"
                  onClick={onSubmitPicNameChange}
                  disabled={submittingRequest}
                  isLoading={submittingRequest}
                  className="min-h-10"
                >
                  Simpan nama PIC
                </Button>
              </div>
            </label>
            <p className="text-[11px] text-slate-400">
              Pastikan sesuai identitas resmi PIC. Disimpan langsung ke profil akun Anda.
            </p>
            <InlineError message={fieldErrors.picNameRequest} />
          </div>

          {saved.picNameChange && (
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-amber-200 bg-amber-50 px-4 py-3 text-xs text-amber-800">
              <div>
                <span className="font-semibold">Pengajuan terbaru:</span>{" "}
                <strong>{saved.picNameChange.pengajuan}</strong>
                <span className="ml-2 text-[11px] text-amber-700">
                  ({saved.picNameChange.diajukanPada})
                </span>
              </div>
              <Badge variant="warning">Menunggu persetujuan Super Admin</Badge>
            </div>
          )}
        </div>
      </SectionCard>

      {/* 3. Pengajuan Perubahan Rekening Bank */}
      <SectionCard
        id="pengajuan-rekening"
        title="Perubahan Rekening Bank Pencairan"
        subtitle="Memerlukan verifikasi ulang akun dan persetujuan Super Admin. Penarikan dana terkunci sementara sampai rekening baru disetujui."
      >
        <div className="mb-4 flex flex-wrap items-center gap-2">
          <Badge
            variant={
              draft.bankVerification === BANK_VERIFICATION.TERVERIFIKASI
                ? "success"
                : "warning"
            }
          >
            {draft.bankVerification === BANK_VERIFICATION.TERVERIFIKASI
              ? "Rekening Terverifikasi"
              : draft.bankVerification || "Menunggu verifikasi"}
          </Badge>
          {draft.payoutLocked && (
            <span className="inline-flex items-center gap-1 rounded-full border border-rose-200 bg-rose-50 px-2.5 py-1 text-[11px] font-bold text-rose-700">
              <Icon name="alert" className="h-3.5 w-3.5" /> Penarikan dana terkunci
            </span>
          )}
        </div>

        {!bankUnlocked ? (
          <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-slate-200 bg-slate-50/60 p-4">
            <div>
              <p className="text-xs text-slate-500">Rekening pencairan saat ini</p>
              <p className="mt-1 font-mono text-base font-bold tracking-wider text-slate-900 tabular-nums">
                {maskBankNumber(draft.bank?.number)}
              </p>
              <p className="text-[11px] text-slate-500">
                {draft.bank?.name || "Bank terdaftar"} • a.n.{" "}
                {draft.bank?.holder || saved.name || "-"}
              </p>
            </div>
            <div className="flex flex-col items-end gap-1.5">
              <Button
                variant="primary"
                size="sm"
                rounded="xl"
                onClick={onRequestUnlockBank}
                disabled={hasPendingRequest || submittingRequest}
                className="min-h-10"
              >
                Verifikasi &amp; Ubah Rekening
              </Button>
              <InlineError message={fieldErrors["bank.unlock"]} />
            </div>
          </div>
        ) : (
          <div className="space-y-4">
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
              <label className="space-y-1.5">
                <span className="text-xs font-bold text-slate-700">Nama bank</span>
                <FormSelect
                  name="bank.name"
                  value={draft.bank?.name ?? ""}
                  onChange={(event) => onSetBank("name", event.target.value)}
                  placeholder="Pilih bank"
                  error={fieldErrors["bank.name"]}
                  options={BANK_OPTIONS.map((bank) => ({
                    value: bank.label,
                    label: bank.label,
                  }))}
                />
              </label>
              <label className="space-y-1.5">
                <span className="text-xs font-bold text-slate-700">
                  Nomor rekening baru
                </span>
                <Input
                  inputMode="numeric"
                  value={draft.bank?.number ?? ""}
                  onChange={(event) =>
                    onSetBank("number", event.target.value.replace(/\D/g, ""))
                  }
                  className="h-10 rounded-xl text-xs"
                />
                <InlineError message={fieldErrors["bank.number"]} />
              </label>
              <label className="space-y-1.5">
                <span className="text-xs font-bold text-slate-700">
                  Nama pemilik rekening
                </span>
                <Input
                  value={draft.bank?.holder ?? ""}
                  onChange={(event) => onSetBank("holder", event.target.value)}
                  className="h-10 rounded-xl text-xs"
                />
                <InlineError message={fieldErrors["bank.holder"]} />
              </label>
              {holderMismatch && (
                <div className="flex items-start gap-2 rounded-xl border border-amber-200 bg-amber-50 p-3 text-[11px] text-amber-800 sm:col-span-3">
                  <Icon name="alert" className="mt-0.5 h-4 w-4 shrink-0" />
                  Nama pemilik rekening berbeda dari nama organisasi atau nama penanggung
                  jawab. Peringatan ini tidak memblokir, tapi pastikan rekening memang
                  milik penyelenggara.
                </div>
              )}
            </div>

            <div className="flex flex-wrap items-center justify-end gap-2 pt-1">
              <Button variant="ghost" size="sm" rounded="xl" onClick={onCancelBankEdit}>
                Batal
              </Button>
              <Button
                variant="primary"
                size="sm"
                rounded="xl"
                onClick={onSaveBank}
                disabled={hasPendingRequest || submittingRequest}
                isLoading={submittingRequest}
                className="min-h-10"
              >
                Ajukan Perubahan Rekening
              </Button>
            </div>
          </div>
        )}
      </SectionCard>

      {/* 4. Riwayat Pengajuan ke Super Admin */}
      {changeRequests.length > 0 && (
        <SectionCard
          id="riwayat-pengajuan"
          title="Riwayat Pengajuan Perubahan"
          subtitle="Status terbaru seluruh pengajuan perubahan nama EO dan rekening pencairan."
        >
          <div className="space-y-3">
            {changeRequests.map((item) => {
              const meta = REQUEST_STATUS_META[item.status] || {
                label: item.status || "Menunggu",
                variant: "neutral",
              };
              return (
                <div
                  key={item.id}
                  className="rounded-2xl border border-slate-200 bg-slate-50/60 p-4 text-xs"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="font-bold text-slate-900">
                      {summarizeRequestedChanges(item.dataDiajukan)}
                    </span>
                    <Badge variant={meta.variant}>{meta.label}</Badge>
                  </div>
                  <p className="mt-1.5 text-[11px] text-slate-500">
                    Diajukan {formatRequestDate(item.dibuatPada)}
                    {item.verifikator?.nama ? ` · Ditinjau oleh ${item.verifikator.nama}` : ""}
                  </p>
                  {item.catatanAdmin && (
                    <p className="mt-2 rounded-xl border border-slate-200 bg-white px-3 py-2 text-[11px] text-slate-700">
                      <span className="font-bold">Catatan Super Admin:</span>{" "}
                      {item.catatanAdmin}
                    </p>
                  )}
                </div>
              );
            })}
          </div>
        </SectionCard>
      )}

      {/* Modal OTP Verifikasi Ulang */}
      {otpOpen && (
        <div className="fixed inset-0 z-110 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-sm">
          <div className="w-full max-w-sm rounded-3xl bg-white p-6 shadow-2xl">
            <div className="flex items-start justify-between">
              <div>
                <h3 className="text-lg font-black text-slate-900">Verifikasi Ulang</h3>
                <p className="mt-1 text-xs text-slate-500">
                  Langkah verifikasi tambahan. Kode dikirim ke email akun{" "}
                  {accountEmail || saved.email}. Masukkan 6 digit kode.
                </p>
              </div>
              <button
                type="button"
                onClick={onCloseOtp}
                aria-label="Tutup verifikasi"
                className="rounded-xl p-2 text-slate-400 hover:bg-slate-100 cursor-pointer"
              >
                <Icon name="close" className="h-5 w-5" />
              </button>
            </div>
            <div className="mt-5 rounded-xl border border-dashed border-brand-200 bg-brand-50/60 p-3 text-center text-xs text-brand-800">
              {/* OTP tiruan sementara. TODO(backend): kirim kode ke email akun; jangan tampilkan di UI. */}
              Kode demo (sementara, belum dikirim email):{" "}
              <strong className="tracking-widest">{otpCode}</strong>
            </div>
            <Input
              inputMode="numeric"
              value={otp}
              onChange={(event) => {
                onClearFieldError("otp");
                onChangeOtp(event.target.value.replace(/\D/g, "").slice(0, 6));
              }}
              placeholder="000000"
              className="mt-4 h-12 text-center text-lg tracking-[0.5em]"
              aria-label="Kode verifikasi"
            />
            <InlineError message={fieldErrors.otp} />
            <div className="mt-4 flex justify-end gap-2">
              <Button variant="ghost" rounded="xl" onClick={onCloseOtp}>
                Batal
              </Button>
              <Button
                variant="primary"
                rounded="xl"
                onClick={onVerifyOtp}
                disabled={otp.length !== 6}
              >
                Verifikasi
              </Button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
