"use client";

import { useState } from "react";
import {
  AlertTriangle,
  Check,
  Clock,
  Copy,
  Eye,
  EyeOff,
  Link2,
  MailCheck,
  RefreshCw,
} from "lucide-react";
import Button from "@/components/ui/button";
import { StatusBadge } from "@/components/table";
import notify from "@/lib/sweetalert";

/**
 * Panel "Undangan Aktivasi" pada halaman Tinjau Pengajuan EO.
 * Keputusan produk: admin tidak pernah melihat atau menyalin password EO.
 * Tautan aktivasi hanya hidup di memori dari respons persetujuan/kirim ulang saat itu
 * dan tidak pernah disimpan ke localStorage, sessionStorage, atau alamat halaman.
 */
export default function EoActivationInvitePanel({
  email = "",
  invite = null,
  fallbackStatus = "MENUNGGU_AKTIVASI",
  fallbackExpiresAtLabel = "",
  resending = false,
  onResend,
}) {
  const [showLink, setShowLink] = useState(false);
  const [copied, setCopied] = useState(false);

  const effectiveStatus = invite?.status || fallbackStatus || "MENUNGGU_AKTIVASI";
  const expiresLabel = invite?.expiresAtLabel || fallbackExpiresAtLabel || "";
  const activationUrl = invite?.activationUrl || "";
  const targetEmail = invite?.email || email || "email pendaftar";

  const handleCopyLink = async () => {
    if (!activationUrl) return;
    try {
      await navigator.clipboard.writeText(activationUrl);
      setCopied(true);
      notify.toast("Tautan disalin");
      setTimeout(() => setCopied(false), 2000);
    } catch {
      notify.error("Gagal menyalin tautan aktivasi.");
    }
  };

  const badgeProps =
    effectiveStatus === "KEDALUWARSA"
      ? { label: "Undangan kedaluwarsa", tone: "danger" }
      : effectiveStatus === "GAGAL_KIRIM"
      ? { label: "Email belum terkirim", tone: "warning" }
      : effectiveStatus === "TERKIRIM"
      ? { label: "Undangan terkirim", tone: "success" }
      : { label: "Menunggu aktivasi", tone: "brand" };

  return (
    <div className="rounded-2xl border border-slate-200/90 bg-slate-50/80 p-4 text-xs space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="inline-flex items-center gap-1.5 font-extrabold text-slate-900">
          <Link2 className="h-3.5 w-3.5 text-brand-700" aria-hidden="true" />
          <span>Undangan Aktivasi</span>
        </span>
        <StatusBadge label={badgeProps.label} tone={badgeProps.tone} />
      </div>

      {/* Keadaan 1: Email terkirim */}
      {effectiveStatus === "TERKIRIM" && (
        <div className="flex items-start gap-2 rounded-xl border border-emerald-200 bg-emerald-50/70 p-3 text-emerald-950">
          <MailCheck
            className="mt-0.5 h-4 w-4 shrink-0 text-emerald-700"
            aria-hidden="true"
          />
          <p className="leading-relaxed">
            Undangan aktivasi telah dikirim ke{" "}
            <strong className="break-all">{targetEmail}</strong>.
            {expiresLabel ? (
              <>
                {" "}
                Berlaku sampai <strong>{expiresLabel}</strong>.
              </>
            ) : null}
          </p>
        </div>
      )}

      {/* Keadaan 2: Email gagal terkirim — tautan tersembunyi bawaan + Tampilkan & Salin */}
      {effectiveStatus === "GAGAL_KIRIM" && (
        <div className="space-y-2.5">
          <div className="flex items-start gap-2 rounded-xl border border-amber-200 bg-amber-50 p-3 text-amber-950">
            <AlertTriangle
              className="mt-0.5 h-4 w-4 shrink-0 text-amber-700"
              aria-hidden="true"
            />
            <p className="leading-relaxed">
              {activationUrl
                ? "Email undangan belum terkirim. Kirim tautan aktivasi ini ke EO lewat saluran pribadi, bukan grup."
                : "Email undangan belum terkirim. Gunakan tombol Kirim ulang undangan di bawah atau hubungi EO setelah layanan email siap."}
            </p>
          </div>

          {activationUrl && (
            <div className="space-y-2 rounded-xl border border-slate-200 bg-white p-3">
              <p className="text-[11px] font-semibold text-slate-600">
                Tautan aktivasi sekali pakai
              </p>
              <p className="break-all rounded-lg bg-slate-50 px-2.5 py-2 font-mono text-[11px] font-semibold text-slate-800 select-all">
                {showLink
                  ? activationUrl
                  : "••••••••••••••••••••••••••••••••••••"}
              </p>
              <div className="flex flex-wrap items-center gap-2">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  rounded="lg"
                  onClick={() => setShowLink((prev) => !prev)}
                  leftIcon={
                    showLink ? (
                      <EyeOff className="h-3.5 w-3.5" />
                    ) : (
                      <Eye className="h-3.5 w-3.5" />
                    )
                  }
                  className="h-8 px-2.5 text-xs hover:translate-y-0"
                >
                  {showLink ? "Sembunyikan" : "Tampilkan"}
                </Button>
                <Button
                  type="button"
                  variant="primary"
                  size="sm"
                  rounded="lg"
                  onClick={handleCopyLink}
                  leftIcon={
                    copied ? (
                      <Check className="h-3.5 w-3.5" />
                    ) : (
                      <Copy className="h-3.5 w-3.5" />
                    )
                  }
                  className="h-8 px-2.5 text-xs hover:translate-y-0"
                >
                  Salin tautan
                </Button>
              </div>
              {expiresLabel && (
                <p className="flex items-center gap-1 text-[11px] text-slate-600">
                  <Clock className="h-3.5 w-3.5 shrink-0 text-slate-400" />
                  <span>
                    Berlaku sampai <strong>{expiresLabel}</strong>
                  </span>
                </p>
              )}
            </div>
          )}
        </div>
      )}

      {/* Keadaan 3: Undangan kedaluwarsa */}
      {effectiveStatus === "KEDALUWARSA" && (
        <div className="flex items-start gap-2 rounded-xl border border-rose-200 bg-rose-50/70 p-3 text-rose-950">
          <Clock
            className="mt-0.5 h-4 w-4 shrink-0 text-rose-700"
            aria-hidden="true"
          />
          <p className="leading-relaxed">
            Undangan aktivasi untuk{" "}
            <strong className="break-all">{targetEmail}</strong> sudah
            kedaluwarsa. Kirim ulang undangan untuk membuat tautan aktivasi
            baru.
          </p>
        </div>
      )}

      {/* Keadaan 4: Halaman dimuat ulang (tautan tidak disimpan di browser/URL) */}
      {effectiveStatus === "MENUNGGU_AKTIVASI" && (
        <div className="space-y-1.5 rounded-xl border border-slate-200 bg-white p-3 text-slate-700">
          <p className="leading-relaxed">
            Undangan aktivasi untuk{" "}
            <strong className="break-all text-slate-900">{targetEmail}</strong>{" "}
            sedang menunggu diselesaikan oleh penyelenggara.
            {expiresLabel ? (
              <>
                {" "}
                Perkiraan berlaku sampai{" "}
                <strong className="text-slate-900">{expiresLabel}</strong>.
              </>
            ) : null}
          </p>
          <p className="text-[11px] text-slate-500">
            Demi keamanan, tautan aktivasi tidak disimpan ulang di browser.
            Gunakan tombol di bawah jika penyelenggara memerlukan tautan baru.
          </p>
        </div>
      )}

      <Button
        type="button"
        variant="outline"
        size="sm"
        fullWidth
        rounded="xl"
        isLoading={resending}
        disabled={resending}
        onClick={onResend}
        leftIcon={<RefreshCw className="h-3.5 w-3.5" />}
        className="bg-white hover:translate-y-0"
      >
        Kirim ulang undangan
      </Button>
    </div>
  );
}
