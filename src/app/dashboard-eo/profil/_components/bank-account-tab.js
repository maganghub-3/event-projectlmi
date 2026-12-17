"use client";

import { useEffect, useState } from "react";
import { Eye, EyeOff } from "lucide-react";
import Icon from "@/app/landing/Icon";
import Button from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import notify from "@/lib/sweetalert";
import { BANK_VERIFICATION, maskBankNumber } from "@/lib/organizer-profile-config";
import { SectionCard } from "./profile-ui";

export default function BankAccountTab({
  draft,
  saved,
  verified,
  remoteSyncState,
  onGoToChangeRequests,
}) {
  const [revealed, setRevealed] = useState(false);
  const [secondsLeft, setSecondsLeft] = useState(0);

  useEffect(() => {
    if (!revealed) return undefined;
    const timer = setInterval(() => {
      setSecondsLeft((prev) => {
        if (prev <= 1) {
          setRevealed(false);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => clearInterval(timer);
  }, [revealed]);

  const handleToggleReveal = () => {
    if (revealed) {
      setRevealed(false);
      setSecondsLeft(0);
      return;
    }
    const digits = String(draft.bank?.number || "").replace(/\D/g, "");
    if (!digits) {
      notify.info(
        "Nomor rekening pendaftaran tersimpan aman di server dan akan tampil setelah disinkronkan dari backend."
      );
      return;
    }
    setRevealed(true);
    setSecondsLeft(30);
  };

  return (
    <div className="space-y-6">
      <SectionCard
        title="Rekening Bank"
        subtitle="Data sensitif pencairan dana. Perubahan rekening diajukan melalui tab Pengajuan Perubahan dan memerlukan persetujuan Super Admin."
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

        {!remoteSyncState.loading &&
          verified &&
          draft.bank?.number &&
          (!draft.bank?.name || !draft.bank?.holder) && (
            <div className="mb-4 rounded-2xl border border-amber-200 bg-amber-50/80 p-4 text-xs leading-relaxed text-amber-900">
              Nomor rekening pendaftaran sudah tersinkron, namun{" "}
              <strong>Nama Bank</strong> atau <strong>Nama Pemilik Rekening</strong> belum
              lengkap. Lengkapi lewat tombol <strong>Ubah</strong> agar penarikan dana
              dapat diproses.
            </div>
          )}

        {!remoteSyncState.loading &&
          !remoteSyncState.hasVerifikasi &&
          verified &&
          !draft.bank?.number && (
            <div className="mb-4 rounded-2xl border border-brand-200 bg-brand-50/70 p-4 text-xs leading-relaxed text-brand-900">
              Akun penyelenggara Anda sudah <strong>aktif</strong>. Data rekening dari
              formulir pendaftaran akan tampil otomatis di sini setelah disinkronkan dari
              server.
            </div>
          )}

        <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-slate-200 bg-slate-50/60 p-4">
          <div>
            <p className="text-xs text-slate-500">Nomor rekening tersimpan</p>
            <p className="mt-1 font-mono text-lg font-bold tracking-wider text-slate-900 tabular-nums">
              {revealed && draft.bank?.number
                ? draft.bank.number
                : maskBankNumber(draft.bank?.number)}
            </p>
            <p className="text-[11px] text-slate-500">
              {draft.bank?.name || "Bank terdaftar"} • a.n.{" "}
              {draft.bank?.holder || saved.name || "-"}
            </p>
            {revealed && secondsLeft > 0 && (
              <p className="mt-1 text-[11px] font-medium text-brand-700">
                Nomor penuh otomatis disembunyikan dalam {secondsLeft} detik.
              </p>
            )}
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <Button
              variant="ghost"
              size="sm"
              rounded="lg"
              onClick={handleToggleReveal}
              leftIcon={
                revealed ? (
                  <EyeOff className="h-3.5 w-3.5" aria-hidden="true" />
                ) : (
                  <Eye className="h-3.5 w-3.5" aria-hidden="true" />
                )
              }
            >
              {revealed ? `Sembunyikan (${secondsLeft}s)` : "Lihat"}
            </Button>
            <Button
              variant="outline"
              size="sm"
              rounded="lg"
              onClick={onGoToChangeRequests}
            >
              Ubah
            </Button>
          </div>
        </div>

        <div className="mt-5">
          <p className="text-xs font-bold text-slate-700">Riwayat perubahan rekening</p>
          <p className="text-[11px] text-slate-400">Siapa &amp; kapan; tanpa nomor lengkap.</p>
          <div className="mt-2 divide-y divide-slate-100">
            {(draft.bankHistory || []).map((entry) => (
              <div
                key={entry.id}
                className="flex flex-wrap justify-between gap-3 py-2 text-[11px]"
              >
                <span className="text-slate-600">
                  {entry.note}
                  {entry.bank ? ` • ${entry.bank}` : ""}
                  {entry.maskedNumber ? ` ${entry.maskedNumber}` : ""}
                </span>
                <span className="text-slate-400">
                  {entry.actor} • {entry.date}
                </span>
              </div>
            ))}
            {(draft.bankHistory || []).length === 0 && (
              <p className="py-2 text-[11px] text-slate-400">Belum ada perubahan.</p>
            )}
          </div>
        </div>
      </SectionCard>
    </div>
  );
}
