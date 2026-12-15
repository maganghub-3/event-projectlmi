"use client";

import { useEffect, useId, useRef, useState } from "react";
import {
  AlertTriangle,
  Check,
  CheckCircle2,
  Clock,
  Copy,
  Eye,
  EyeOff,
  Landmark,
} from "lucide-react";
import Button from "@/components/ui/button";
import notify from "@/lib/sweetalert";
import { revealEoBankNumber } from "@/features/organizers/api";

// Koordinator memori ringan untuk memastikan hanya satu nomor rekening yang terbuka
// dalam satu waktu di seluruh layar. Tidak pernah menyimpan nomor rekening.
const activeRevealListeners = new Set();
let activeRevealOwner = null;

function claimSingleReveal(ownerId) {
  activeRevealOwner = ownerId;
  activeRevealListeners.forEach((listener) => listener(ownerId));
}

function releaseSingleReveal(ownerId) {
  if (activeRevealOwner === ownerId) {
    activeRevealOwner = null;
  }
}

/**
 * Panel "Rekening Pencairan" di halaman Tinjau Pengajuan EO.
 * - Nomor rekening tampil tersamar secara bawaan (mis. •••• •••• 4821).
 * - Nama bank, nama pemilik, dan penanda kecocokan nama (dari data, bukan dihitung di UI) selalu terlihat.
 * - Tombol "Tampilkan nomor" membuka nomor penuh selama 30 detik dengan hitungan mundur
 *   lalu menyamarkannya kembali otomatis (maksimal 1 nomor terbuka dalam satu waktu).
 * - Tombol "Salin" hanya tampil jika izin data menyatakan boleh.
 * - Nomor penuh tidak pernah ditaruh di URL, storage browser, tooltip, log konsol, atau pesan galat.
 */
export default function EoBankAccountCard({
  applicationId,
  rekening,
  adminName = "Admin",
}) {
  const instanceId = useId();
  const [revealing, setRevealing] = useState(false);
  const [fullNumber, setFullNumber] = useState("");
  const [secondsLeft, setSecondsLeft] = useState(0);
  const [copied, setCopied] = useState(false);
  const [revealAudit, setRevealAudit] = useState(null);
  const revealBusyRef = useRef(false);

  const canReveal = Boolean(rekening?.permissions?.canRevealFullNumber ?? true);
  const canCopy = Boolean(rekening?.permissions?.canCopyNumber);
  const isRevealed = Boolean(fullNumber) && secondsLeft > 0;

  // Tutup otomatis bila kartu rekening lain membuka nomor (hanya satu terbuka dalam satu waktu)
  useEffect(() => {
    const onClaim = (ownerId) => {
      if (ownerId !== instanceId) {
        setFullNumber("");
        setSecondsLeft(0);
      }
    };
    activeRevealListeners.add(onClaim);
    return () => {
      activeRevealListeners.delete(onClaim);
      releaseSingleReveal(instanceId);
    };
  }, [instanceId]);

  // Hitung mundur 30 detik lalu samarkan kembali otomatis & buang dari memori
  useEffect(() => {
    if (secondsLeft <= 0) return undefined;
    const timer = setTimeout(() => {
      if (secondsLeft <= 1) {
        setFullNumber("");
        setSecondsLeft(0);
        releaseSingleReveal(instanceId);
      } else {
        setSecondsLeft((prev) => prev - 1);
      }
    }, 1000);
    return () => clearTimeout(timer);
  }, [secondsLeft, instanceId]);

  // Pastikan nomor penuh langsung dihapus bila berganti pengajuan
  useEffect(() => {
    return () => {
      setFullNumber("");
      setSecondsLeft(0);
      releaseSingleReveal(instanceId);
    };
  }, [applicationId, instanceId]);

  const handleReveal = async () => {
    if (revealBusyRef.current || !canReveal) return;
    revealBusyRef.current = true;
    setRevealing(true);
    try {
      const res = await revealEoBankNumber(applicationId, { adminName });
      claimSingleReveal(instanceId);
      setFullNumber(res.fullNumber);
      setSecondsLeft(Number(res.ttlSeconds) || 30);
      setRevealAudit({
        by: res.revealedBy || adminName,
        at: res.revealedAtLabel || "",
      });
    } catch {
      notify.error("Gagal menampilkan nomor rekening. Silakan coba lagi.");
    } finally {
      revealBusyRef.current = false;
      setRevealing(false);
    }
  };

  const handleHide = () => {
    setFullNumber("");
    setSecondsLeft(0);
    releaseSingleReveal(instanceId);
  };

  const handleCopyNumber = async () => {
    if (!canCopy || !fullNumber) return;
    try {
      await navigator.clipboard.writeText(fullNumber);
      setCopied(true);
      notify.toast("Nomor rekening disalin");
      setTimeout(() => setCopied(false), 2000);
    } catch {
      notify.error("Gagal menyalin nomor rekening.");
    }
  };

  const lastRevealedBy = revealAudit?.by || rekening?.lastRevealedBy || null;
  const lastRevealedAt = revealAudit?.at || rekening?.lastRevealedAt || null;

  const isNameMismatch = rekening?.nameMatchStatus === "BERBEDA";
  const matchNote =
    rekening?.nameMatchNote ||
    (isNameMismatch
      ? "Nama pemilik rekening berbeda dari nama organisasi atau PIC."
      : "Nama pemilik rekening sesuai dengan nama organisasi atau PIC.");

  return (
    <div className="sm:col-span-2 rounded-2xl border border-slate-200/90 bg-slate-50/75 p-4 space-y-3.5 text-xs">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Landmark className="h-4 w-4 text-brand-700" aria-hidden="true" />
          <span className="font-extrabold text-slate-900">
            Rekening Pencairan Dana
          </span>
        </div>

        {/* Penanda kecocokan nama (nilainya murni dari data) */}
        <span
          className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[11px] font-bold ${
            isNameMismatch
              ? "border-amber-300 bg-amber-100 text-amber-950"
              : "border-emerald-200 bg-emerald-50 text-emerald-800"
          }`}
        >
          {isNameMismatch ? (
            <AlertTriangle className="h-3.5 w-3.5 shrink-0 text-amber-700" />
          ) : (
            <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-emerald-700" />
          )}
          <span>
            {isNameMismatch
              ? "Nama pemilik berbeda"
              : "Nama pemilik cocok"}
          </span>
        </span>
      </div>

      {/* Peringatan kuning bila nama pemilik rekening berbeda */}
      {isNameMismatch && (
        <div
          role="status"
          className="flex items-start gap-2 rounded-xl border border-amber-300 bg-amber-50 p-3 text-amber-950"
        >
          <AlertTriangle
            className="mt-0.5 h-4 w-4 shrink-0 text-amber-700"
            aria-hidden="true"
          />
          <p className="leading-relaxed">{matchNote}</p>
        </div>
      )}

      {/* Detail Bank, Nama Pemilik, dan Nomor Tersamar / Terbuka */}
      <div className="grid grid-cols-1 gap-3 rounded-xl border border-slate-200/80 bg-white p-3.5 sm:grid-cols-3">
        <div>
          <p className="text-[11px] font-semibold text-slate-500">Nama Bank</p>
          <p className="mt-0.5 font-bold text-slate-900">
            {rekening?.namaBank || "—"}
          </p>
        </div>
        <div>
          <p className="text-[11px] font-semibold text-slate-500">
            Nama Pemilik Rekening
          </p>
          <p className="mt-0.5 font-bold text-slate-900">
            {rekening?.namaPemilik || "—"}
          </p>
        </div>
        <div>
          <p className="text-[11px] font-semibold text-slate-500">
            Nomor Rekening
          </p>
          <p className="mt-0.5 font-mono text-sm font-extrabold tracking-wider text-slate-900">
            {isRevealed
              ? fullNumber
              : rekening?.nomorRekeningMasked || "—"}
          </p>
        </div>
      </div>

      {/* Baris Aksi: Tampilkan nomor (30 dtk) + Salin (bila diizinkan) */}
      <div className="flex flex-wrap items-center justify-between gap-2.5">
        <div className="flex flex-wrap items-center gap-2">
          {!isRevealed ? (
            <Button
              type="button"
              variant="outline"
              size="sm"
              rounded="lg"
              isLoading={revealing}
              disabled={revealing || !canReveal}
              onClick={handleReveal}
              leftIcon={<Eye className="h-3.5 w-3.5" />}
              className="h-8 bg-white px-3 text-xs hover:translate-y-0"
            >
              Tampilkan nomor
            </Button>
          ) : (
            <>
              <Button
                type="button"
                variant="outline"
                size="sm"
                rounded="lg"
                onClick={handleHide}
                leftIcon={<EyeOff className="h-3.5 w-3.5" />}
                className="h-8 bg-white px-3 text-xs hover:translate-y-0"
              >
                Sembunyikan
              </Button>

              {canCopy && (
                <Button
                  type="button"
                  variant="primary"
                  size="sm"
                  rounded="lg"
                  onClick={handleCopyNumber}
                  leftIcon={
                    copied ? (
                      <Check className="h-3.5 w-3.5" />
                    ) : (
                      <Copy className="h-3.5 w-3.5" />
                    )
                  }
                  className="h-8 px-3 text-xs hover:translate-y-0"
                >
                  Salin
                </Button>
              )}

              <span className="inline-flex items-center gap-1 rounded-full bg-amber-100 px-2.5 py-1 text-[11px] font-bold text-amber-900 tabular-nums">
                <Clock className="h-3 w-3 shrink-0" aria-hidden="true" />
                <span>Tersamar otomatis dalam {secondsLeft} dtk</span>
              </span>
            </>
          )}
        </div>

        {/* Jejak pembukaan nomor rekening */}
        {lastRevealedBy && lastRevealedAt && (
          <p className="text-[11px] font-medium text-slate-600">
            Dibuka oleh <strong className="text-slate-800">{lastRevealedBy}</strong>,{" "}
            {lastRevealedAt}
          </p>
        )}
      </div>
    </div>
  );
}
