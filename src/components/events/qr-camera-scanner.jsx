"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import jsQR from "jsqr";
import {
  AlertTriangle,
  Camera,
  CheckCircle2,
  ImageUp,
  Loader2,
  QrCode,
  RefreshCw,
  SwitchCamera,
  X,
  XCircle,
} from "lucide-react";
import Button from "@/components/ui/button";

function playTone(kind = "success") {
  if (typeof window === "undefined") return;
  try {
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const now = ctx.currentTime;

    const triggerBeep = (freq, startOffset, duration) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = "sine";
      osc.frequency.value = freq;
      gain.gain.value = 0.08;
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now + startOffset);
      osc.stop(now + startOffset + duration);
    };

    if (kind === "success") {
      triggerBeep(880, 0, 0.12);
      window.setTimeout(() => ctx.close().catch(() => null), 250);
    } else if (kind === "warning") {
      // Dua nada pendek tegas untuk peringatan tiket sudah digunakan.
      triggerBeep(420, 0, 0.11);
      triggerBeep(340, 0.15, 0.15);
      window.setTimeout(() => ctx.close().catch(() => null), 420);
    } else {
      triggerBeep(260, 0, 0.24);
      window.setTimeout(() => ctx.close().catch(() => null), 350);
    }
  } catch {
    // Abaikan jika browser memblokir audio otomatis.
  }
}

export default function QrCameraScannerModal({
  open,
  onClose,
  scanMode = "checkin",
  onScanModeChange,
  onDetected,
}) {
  const videoRef = useRef(null);
  const canvasRef = useRef(null);
  const fileInputRef = useRef(null);
  const streamRef = useRef(null);
  const rafRef = useRef(0);
  const lastFrameTsRef = useRef(0);
  const processingRef = useRef(false);
  const lastScannedRef = useRef({ code: "", at: 0 });
  const onDetectedRef = useRef(onDetected);

  const [facingMode, setFacingMode] = useState("environment");
  const [cameraState, setCameraState] = useState("idle"); // idle | starting | ready | error
  const [cameraError, setCameraError] = useState("");
  const [processing, setProcessing] = useState(false);
  const [lastResult, setLastResult] = useState(null);
  const [flashStatus, setFlashStatus] = useState("");
  const [retryTick, setRetryTick] = useState(0);
  const flashTimerRef = useRef(0);

  useEffect(() => {
    onDetectedRef.current = onDetected;
  }, [onDetected]);

  const stopCamera = useCallback(() => {
    if (rafRef.current) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = 0;
    }
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
    }
    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }
  }, []);

  const processDecodedText = useCallback(async (rawText, source = "camera") => {
    const code = String(rawText || "").trim();
    if (!code) return;

    const now = Date.now();
    if (processingRef.current) return;
    if (
      source === "camera" &&
      lastScannedRef.current.code === code &&
      now - lastScannedRef.current.at < 2800
    ) {
      return;
    }

    processingRef.current = true;
    lastScannedRef.current = { code, at: now };
    setProcessing(true);

    try {
      const outcome = await onDetectedRef.current?.(code, { source });
      const normalized = outcome || {
        status: "success",
        title: "Kode QR Terbaca",
        detail: code,
        code,
      };
      setLastResult({ ...normalized, code, at: Date.now() });
      setFlashStatus(normalized.status || "success");
      window.clearTimeout(flashTimerRef.current);
      flashTimerRef.current = window.setTimeout(() => setFlashStatus(""), 1800);
      playTone(normalized.status || "success");
    } catch (err) {
      setLastResult({
        status: "error",
        title: "Validasi Tiket Gagal",
        detail: err?.message || "Tidak dapat memproses kode QR ini.",
        code,
        at: Date.now(),
      });
      setFlashStatus("error");
      window.clearTimeout(flashTimerRef.current);
      flashTimerRef.current = window.setTimeout(() => setFlashStatus(""), 1800);
      playTone("error");
    } finally {
      processingRef.current = false;
      setProcessing(false);
    }
  }, []);

  // Kelola lifecycle kamera & loop pemindaian saat modal terbuka.
  useEffect(() => {
    if (!open) {
      stopCamera();
      lastScannedRef.current = { code: "", at: 0 };
      window.clearTimeout(flashTimerRef.current);
      const clearTimer = window.setTimeout(() => {
        setLastResult(null);
        setFlashStatus("");
      }, 0);
      return () => window.clearTimeout(clearTimer);
    }

    let cancelled = false;
    const initTimer = window.setTimeout(() => {
      if (cancelled) return;
      setCameraState("starting");
      setCameraError("");

      if (
        typeof navigator === "undefined" ||
        !navigator.mediaDevices?.getUserMedia
      ) {
        setCameraState("error");
        setCameraError(
          "Kamera tidak tersedia di browser ini (pastikan akses lewat HTTPS atau localhost). Kamu tetap bisa pakai tombol Upload Foto QR di bawah."
        );
        return;
      }

      const startStream = async () => {
        try {
          let stream;
          try {
            stream = await navigator.mediaDevices.getUserMedia({
              video: {
                facingMode: { ideal: facingMode },
                width: { ideal: 1280 },
                height: { ideal: 720 },
              },
              audio: false,
            });
          } catch {
            // Fallback bila perangkat tidak punya kamera belakang/depan spesifik.
            stream = await navigator.mediaDevices.getUserMedia({
              video: true,
              audio: false,
            });
          }

          if (cancelled) {
            stream.getTracks().forEach((track) => track.stop());
            return;
          }

          streamRef.current = stream;
          const video = videoRef.current;
          if (!video) return;
          video.srcObject = stream;
          await video.play().catch(() => null);
          if (cancelled) return;
          setCameraState("ready");

          const scanFrame = (timestamp) => {
            if (cancelled) return;
            rafRef.current = requestAnimationFrame(scanFrame);

            if (timestamp - lastFrameTsRef.current < 180) return;
            lastFrameTsRef.current = timestamp;

            if (processingRef.current) return;
            const currentVideo = videoRef.current;
            const canvas = canvasRef.current;
            if (
              !currentVideo ||
              !canvas ||
              currentVideo.readyState < 2 ||
              !currentVideo.videoWidth ||
              !currentVideo.videoHeight
            ) {
              return;
            }

            const maxDim = 640;
            const scale = Math.min(
              1,
              maxDim / Math.max(currentVideo.videoWidth, currentVideo.videoHeight)
            );
            const width = Math.max(1, Math.round(currentVideo.videoWidth * scale));
            const height = Math.max(1, Math.round(currentVideo.videoHeight * scale));

            if (canvas.width !== width || canvas.height !== height) {
              canvas.width = width;
              canvas.height = height;
            }

            const ctx = canvas.getContext("2d", { willReadFrequently: true });
            if (!ctx) return;
            ctx.drawImage(currentVideo, 0, 0, width, height);
            const imageData = ctx.getImageData(0, 0, width, height);
            const decoded = jsQR(imageData.data, width, height, {
              inversionAttempts: "dontInvert",
            });

            if (decoded?.data) {
              void processDecodedText(decoded.data, "camera");
            }
          };

          rafRef.current = requestAnimationFrame(scanFrame);
        } catch (err) {
          if (cancelled) return;
          const name = String(err?.name || "");
          if (name === "NotAllowedError" || name === "PermissionDeniedError") {
            setCameraError(
              "Izin kamera ditolak. Aktifkan izin kamera di address bar browser lalu klik Coba Lagi, atau gunakan Upload Foto QR."
            );
          } else if (name === "NotFoundError" || name === "DevicesNotFoundError") {
            setCameraError(
              "Kamera tidak ditemukan pada perangkat ini. Kamu bisa gunakan tombol Upload Foto QR untuk memindai tangkapan layar tiket."
            );
          } else {
            setCameraError(
              "Kamera belum dapat dijalankan. Tutup aplikasi lain yang memakai kamera atau gunakan Upload Foto QR."
            );
          }
          setCameraState("error");
        }
      };

      void startStream();
    }, 0);

    return () => {
      cancelled = true;
      window.clearTimeout(initTimer);
      stopCamera();
    };
  }, [facingMode, open, processDecodedText, retryTick, stopCamera]);

  // Tutup dengan tombol Escape.
  useEffect(() => {
    if (!open) return undefined;
    const onKeyDown = (e) => {
      if (e.key === "Escape") onClose?.();
    };
    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, [open, onClose]);

  const handleUploadQrImage = (event) => {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;

    const objectUrl = URL.createObjectURL(file);
    const img = new window.Image();
    img.onload = () => {
      try {
        const maxDim = 1200;
        const scale = Math.min(1, maxDim / Math.max(img.width, img.height));
        const width = Math.max(1, Math.round(img.width * scale));
        const height = Math.max(1, Math.round(img.height * scale));
        const canvas = document.createElement("canvas");
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext("2d", { willReadFrequently: true });
        if (!ctx) return;
        ctx.drawImage(img, 0, 0, width, height);
        const imageData = ctx.getImageData(0, 0, width, height);
        const decoded = jsQR(imageData.data, width, height, {
          inversionAttempts: "attemptBoth",
        });

        if (decoded?.data) {
          void processDecodedText(decoded.data, "upload");
        } else {
          setLastResult({
            status: "error",
            title: "QR Tidak Terbaca pada Gambar",
            detail:
              "Pastikan gambar menampilkan QR Code e-ticket secara jelas dan tidak terpotong.",
            code: "",
            at: Date.now(),
          });
          playTone("error");
        }
      } finally {
        URL.revokeObjectURL(objectUrl);
      }
    };
    img.onerror = () => {
      URL.revokeObjectURL(objectUrl);
      setLastResult({
        status: "error",
        title: "Gambar tidak dapat dibaca",
        detail: "Gunakan file JPG, PNG, atau WebP yang valid.",
        code: "",
        at: Date.now(),
      });
    };
    img.src = objectUrl;
  };

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/70 p-4 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-label="Pemindai Kamera QR Tiket"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose?.();
      }}
    >
      <div className="flex max-h-[92vh] w-full max-w-lg flex-col overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-2xl">
        {/* Header Modal */}
        <div className="flex items-center justify-between gap-3 border-b border-slate-100 px-5 py-4">
          <div className="flex items-center gap-2.5 min-w-0">
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-brand-50 text-brand-700 ring-1 ring-brand-200/70">
              <Camera className="h-4.5 w-4.5" aria-hidden="true" />
            </span>
            <div className="min-w-0">
              <h2 className="truncate text-sm font-black text-slate-900 sm:text-base">
                Scanner Kamera QR
              </h2>
              <p className="text-[11px] text-slate-500">
                Arahkan kamera ke QR Code pada e-ticket peserta.
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-slate-200 text-slate-500 transition hover:bg-slate-100 hover:text-slate-900 cursor-pointer"
            aria-label="Tutup scanner"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="overflow-y-auto p-5 space-y-4">
          {/* Switch Mode Check-in vs Redeem */}
          {onScanModeChange && (
            <div className="grid grid-cols-2 gap-1.5 rounded-2xl bg-slate-100 p-1">
              <button
                type="button"
                onClick={() => onScanModeChange("checkin")}
                className={`rounded-xl py-2 text-xs font-extrabold transition cursor-pointer ${
                  scanMode === "checkin"
                    ? "bg-brand-700 text-white shadow-xs"
                    : "text-slate-600 hover:text-slate-900"
                }`}
              >
                Pintu Masuk (Check-in)
              </button>
              <button
                type="button"
                onClick={() => onScanModeChange("redeem")}
                className={`rounded-xl py-2 text-xs font-extrabold transition cursor-pointer ${
                  scanMode === "redeem"
                    ? "bg-emerald-600 text-white shadow-xs"
                    : "text-slate-600 hover:text-slate-900"
                }`}
              >
                Booth Merch (Redeem)
              </button>
            </div>
          )}

          {/* Viewfinder Kamera */}
          <div
            className={`relative aspect-4/3 w-full overflow-hidden rounded-2xl bg-slate-950 transition-all duration-200 ${
              flashStatus === "success"
                ? "ring-4 ring-emerald-400"
                : flashStatus === "warning"
                  ? "ring-4 ring-amber-400"
                  : flashStatus === "error"
                    ? "ring-4 ring-rose-500"
                    : ""
            }`}
          >
            <video
              ref={videoRef}
              playsInline
              muted
              autoPlay
              className={`h-full w-full object-cover ${
                cameraState === "ready" ? "opacity-100" : "opacity-0"
              }`}
            />
            <canvas ref={canvasRef} className="hidden" aria-hidden="true" />

            {/* Badge Status Cepat di Viewfinder */}
            {flashStatus && (
              <div className="pointer-events-none absolute inset-x-3 top-3 z-10 flex justify-center">
                <span
                  className={`inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-extrabold shadow-lg backdrop-blur-xs ${
                    flashStatus === "success"
                      ? "bg-emerald-600/95 text-white"
                      : flashStatus === "warning"
                        ? "bg-amber-500/95 text-slate-950"
                        : "bg-rose-600/95 text-white"
                  }`}
                >
                  {flashStatus === "success" ? (
                    <>
                      <CheckCircle2 className="h-3.5 w-3.5" />
                      Check-in Berhasil
                    </>
                  ) : flashStatus === "warning" ? (
                    <>
                      <AlertTriangle className="h-3.5 w-3.5" />
                      Tiket Sudah Digunakan
                    </>
                  ) : (
                    <>
                      <XCircle className="h-3.5 w-3.5" />
                      Tiket Tidak Valid
                    </>
                  )}
                </span>
              </div>
            )}

            {/* Overlay Bingkai Pemindaian */}
            {cameraState === "ready" && (
              <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
                <div className="relative h-48 w-48 sm:h-56 sm:w-56">
                  <span className="absolute left-0 top-0 h-8 w-8 rounded-tl-2xl border-l-4 border-t-4 border-white/95" />
                  <span className="absolute right-0 top-0 h-8 w-8 rounded-tr-2xl border-r-4 border-t-4 border-white/95" />
                  <span className="absolute bottom-0 left-0 h-8 w-8 rounded-bl-2xl border-b-4 border-l-4 border-white/95" />
                  <span className="absolute bottom-0 right-0 h-8 w-8 rounded-br-2xl border-b-4 border-r-4 border-white/95" />
                  <span
                    className={`absolute inset-x-3 top-1/2 h-0.5 -translate-y-1/2 animate-pulse rounded-full ${
                      scanMode === "checkin"
                        ? "bg-brand-300 shadow-[0_0_12px_rgba(147,197,253,0.95)]"
                        : "bg-emerald-300 shadow-[0_0_12px_rgba(110,231,183,0.95)]"
                    }`}
                  />
                </div>
              </div>
            )}

            {/* Status Memulai Kamera */}
            {cameraState === "starting" && (
              <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 p-6 text-center text-white">
                <Loader2 className="h-7 w-7 animate-spin text-brand-300" />
                <p className="text-xs font-bold">Mengaktifkan kamera...</p>
                <p className="text-[11px] text-white/70">
                  Klik &quot;Allow&quot; bila browser meminta izin akses kamera.
                </p>
              </div>
            )}

            {/* Status Error Kamera */}
            {cameraState === "error" && (
              <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 p-6 text-center text-white">
                <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-white/10 text-amber-300">
                  <Camera className="h-6 w-6" />
                </span>
                <p className="max-w-xs text-xs leading-relaxed text-white/85">
                  {cameraError}
                </p>
                <button
                  type="button"
                  onClick={() => setRetryTick((n) => n + 1)}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-white/15 px-3.5 py-2 text-xs font-bold text-white transition hover:bg-white/25 cursor-pointer"
                >
                  <RefreshCw className="h-3.5 w-3.5" />
                  Coba Lagi
                </button>
              </div>
            )}

            {/* Indicator Sedang Memvalidasi */}
            {processing && (
              <div className="absolute inset-x-3 bottom-3 flex items-center justify-center gap-2 rounded-xl bg-slate-900/85 px-3 py-2 text-xs font-bold text-white backdrop-blur-xs">
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
                <span>Memvalidasi tiket ke server...</span>
              </div>
            )}
          </div>

          {/* Kontrol Kamera & Upload Foto QR */}
          <div className="flex flex-wrap items-center justify-between gap-2">
            <button
              type="button"
              onClick={() =>
                setFacingMode((prev) =>
                  prev === "environment" ? "user" : "environment"
                )
              }
              className="inline-flex h-10 items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 text-xs font-bold text-slate-700 transition hover:border-brand-300 hover:text-brand-700 cursor-pointer"
            >
              <SwitchCamera className="h-4 w-4" aria-hidden="true" />
              <span>
                {facingMode === "environment" ? "Kamera Belakang" : "Kamera Depan"}
              </span>
            </button>

            <div>
              <input
                ref={fileInputRef}
                type="file"
                accept="image/*"
                onChange={handleUploadQrImage}
                className="hidden"
              />
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="inline-flex h-10 items-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50 px-3.5 text-xs font-bold text-slate-700 transition hover:border-brand-300 hover:bg-brand-50 hover:text-brand-700 cursor-pointer"
              >
                <ImageUp className="h-4 w-4" aria-hidden="true" />
                <span>Upload Foto QR</span>
              </button>
            </div>
          </div>

          {/* Hasil Pindai Terakhir */}
          {lastResult ? (
            <div
              className={`rounded-2xl border p-4 text-xs ${
                lastResult.status === "success"
                  ? "border-emerald-200 bg-emerald-50/80 text-emerald-950"
                  : lastResult.status === "warning"
                    ? "border-amber-200 bg-amber-50/80 text-amber-950"
                    : "border-rose-200 bg-rose-50/80 text-rose-950"
              }`}
            >
              <div className="flex items-start gap-2.5">
                {lastResult.status === "success" ? (
                  <CheckCircle2 className="mt-0.5 h-4.5 w-4.5 shrink-0 text-emerald-600" />
                ) : lastResult.status === "warning" ? (
                  <AlertTriangle className="mt-0.5 h-4.5 w-4.5 shrink-0 text-amber-600" />
                ) : (
                  <XCircle className="mt-0.5 h-4.5 w-4.5 shrink-0 text-rose-600" />
                )}
                <div className="min-w-0 flex-1">
                  <p className="font-extrabold">{lastResult.title}</p>
                  {lastResult.detail && (
                    <p className="mt-0.5 leading-relaxed opacity-90">
                      {lastResult.detail}
                    </p>
                  )}
                  {lastResult.code && (
                    <p className="mt-1.5 inline-flex items-center gap-1 rounded-lg bg-white/75 px-2 py-0.5 font-mono text-[11px] font-bold">
                      <QrCode className="h-3 w-3" aria-hidden="true" />
                      {lastResult.code}
                    </p>
                  )}
                </div>
              </div>
            </div>
          ) : (
            <div className="rounded-2xl border border-dashed border-slate-200 bg-slate-50/70 px-4 py-3 text-center text-xs text-slate-500">
              Posisi kamera aktif — pindai QR peserta secara beruntun tanpa perlu menutup jendela ini.
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="flex items-center justify-end border-t border-slate-100 bg-slate-50/60 px-5 py-3">
          <Button type="button" variant="outline" size="sm" rounded="xl" onClick={onClose}>
            Selesai &amp; Tutup
          </Button>
        </div>
      </div>
    </div>
  );
}
