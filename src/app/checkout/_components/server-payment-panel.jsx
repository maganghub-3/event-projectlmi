"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import {
  ArrowRight,
  Calendar,
  Check,
  Clock,
  Copy,
  CreditCard,
  FileText,
  Heart,
  HelpCircle,
  Info,
  MapPin,
  RefreshCw,
  ShieldCheck,
  Ticket,
  XCircle,
} from "lucide-react";
import BookingSteps from "@/components/booking/booking-steps";
import Button from "@/components/ui/button";
import notify from "@/lib/sweetalert";
import { payWithSnap } from "@/lib/payment/snap-client";
import {
  createMidtransPaymentApi,
  formatEventDateRange,
  getMidtransStatusApi,
} from "@/features/events/api";
import {
  cancelBuyerOrder,
  invalidateBuyerOrdersCache,
  loadBuyerOrderDetail,
  updateBuyerTicketHolders,
} from "@/app/dashboard-user/_data/orders";

function formatRupiah(value) {
  const num = Number(value || 0);
  if (num === 0) return "Gratis";
  return `Rp ${num.toLocaleString("id-ID")}`;
}

function formatExpiryWib(iso) {
  if (!iso) return "-";
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "-";
  const formatted = new Intl.DateTimeFormat("id-ID", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    timeZone: "Asia/Jakarta",
  }).format(date);
  return `${formatted.replace(".", ":")} WIB`;
}

async function syncHoldersToServer(
  orderId,
  attendees = [],
  orderNumber = null,
) {
  if (!orderId || !Array.isArray(attendees) || attendees.length === 0) return;
  const detail = await loadBuyerOrderDetail(orderId, orderNumber).catch(
    () => null,
  );
  const items = Array.isArray(detail?.items) ? detail.items : [];
  if (!items.length) return;

  let cursor = 0;
  for (const item of items) {
    const slotCount =
      Array.isArray(item.tiket) && item.tiket.length > 0
        ? item.tiket.length
        : Math.max(
            1,
            Number(item.jumlah || 1) * Number(item.paketBundling?.jumlah || 1),
          );
    const pemegang = [];
    for (let i = 0; i < slotCount; i += 1) {
      const person = attendees[cursor] || attendees[0];
      cursor += 1;
      if (person?.name || person?.identityNumber) {
        pemegang.push({
          nama: person.name || undefined,
          noIdentitas: person.identityNumber || undefined,
        });
      }
    }
    if (pemegang.length > 0) {
      await updateBuyerTicketHolders(item.id, pemegang, orderNumber).catch(
        () => null,
      );
    }
  }
}

export default function ServerPaymentPanel({
  pesanan,
  payment: initialPayment,
  event = null,
  eventTitle = "",
  attendees = [],
  onPaidSuccess,
  onCancelSuccess,
}) {
  const [paymentOverride, setPaymentOverride] = useState(null);
  const [creatingPayment, setCreatingPayment] = useState(false);
  const [checkingStatus, setCheckingStatus] = useState(false);
  const [cancelling, setCancelling] = useState(false);
  const [liveStatus, setLiveStatus] = useState(pesanan?.status || "MENUNGGU");
  const [remainingSec, setRemainingSec] = useState(null);
  const [copiedKey, setCopiedKey] = useState("");

  const payment = paymentOverride ?? initialPayment ?? null;
  const pesananId = pesanan?.rawId ?? pesanan?.id;
  const nomorPesanan = pesanan?.nomorPesanan || pesanan?.number || null;
  const orderNumber = nomorPesanan || `#${pesananId}`;
  const expiresAt =
    pesanan?.kedaluwarsaPada || pesanan?.expiresAt || payment?.expiresAt;
  const instructions = Array.isArray(payment?.instructions)
    ? payment.instructions.filter((line) => String(line || "").trim())
    : [];
  const redirectUrl = payment?.redirectUrl || null;
  const token = payment?.token || null;
  const reference =
    payment?.reference || pesanan?.payment?.referensiGateway || null;

  const displayTitle =
    eventTitle ||
    event?.title ||
    pesanan?.event?.title ||
    "Selesaikan Pembayaran Tiket";
  const displayDate = event
    ? formatEventDateRange(event, { short: false })
    : pesanan?.event?.date || "";
  const displayVenue =
    event?.venue || pesanan?.event?.venue || pesanan?.event?.city || "";

  const subtotal = Number(pesanan?.subtotal ?? 0);
  const discount = Number(pesanan?.potongan ?? pesanan?.discount ?? 0);
  const serviceFee = Number(pesanan?.biayaAdmin ?? pesanan?.serviceFee ?? 0);
  const donation = Number(pesanan?.donasi ?? pesanan?.donation ?? 0);
  const totalAmount = Number(pesanan?.total ?? 0);
  const hasBreakdown =
    discount > 0 || serviceFee > 0 || donation > 0 || subtotal > 0;

  const isWaiting = liveStatus === "MENUNGGU";
  const isPaid = liveStatus === "DIBAYAR";
  const isExpiredOrCancelled =
    liveStatus === "KEDALUWARSA" || liveStatus === "DIBATALKAN";

  // Hitung mundur batas pembayaran di sisi klien (aman terhadap prerender Next.js 16).
  useEffect(() => {
    if (!expiresAt || !isWaiting) return undefined;
    const expiryMs = new Date(expiresAt).getTime();
    if (!Number.isFinite(expiryMs)) return undefined;

    const tick = () => {
      setRemainingSec(Math.max(0, Math.floor((expiryMs - Date.now()) / 1000)));
    };

    const initTimer = window.setTimeout(tick, 0);
    const interval = window.setInterval(tick, 1000);
    return () => {
      window.clearTimeout(initTimer);
      window.clearInterval(interval);
    };
  }, [expiresAt, isWaiting]);

  const handleCopy = async (key, text, label) => {
    if (!text) return;
    try {
      await navigator.clipboard.writeText(String(text));
      setCopiedKey(key);
      notify.toast(`${label} disalin.`);
      window.setTimeout(() => {
        setCopiedKey((prev) => (prev === key ? "" : prev));
      }, 1800);
    } catch {
      notify.info(`Salin manual: ${text}`);
    }
  };

  const handleCheckStatus = async () => {
    if (!pesananId || checkingStatus) return;
    setCheckingStatus(true);
    try {
      const gatewayRes = await getMidtransStatusApi(pesananId).catch(
        () => null,
      );
      const detailRes = await loadBuyerOrderDetail(pesananId).catch(() => null);

      const gatewayStatus = gatewayRes?.status;
      const detailStatus = detailRes?.status;
      const nextStatus =
        gatewayStatus === "DIBAYAR"
          ? "DIBAYAR"
          : detailStatus || gatewayStatus || liveStatus || "MENUNGGU";
      setLiveStatus(nextStatus);
      invalidateBuyerOrdersCache();

      if (nextStatus === "DIBAYAR") {
        await syncHoldersToServer(pesananId, attendees);
        notify.success("Pembayaran terkonfirmasi! E-ticket kamu sudah aktif.");
        onPaidSuccess?.(detailRes || pesanan);
      } else if (nextStatus === "KEDALUWARSA" || nextStatus === "DIBATALKAN") {
        notify.warning(
          `Pesanan berstatus ${nextStatus === "KEDALUWARSA" ? "kedaluwarsa" : "dibatalkan"}.`,
        );
      } else {
        notify.info(
          "Pembayaran masih menunggu konfirmasi. Selesaikan pembayaran terlebih dahulu.",
        );
      }
    } catch (err) {
      notify.error(err?.message || "Belum dapat memeriksa status pembayaran.");
    } finally {
      setCheckingStatus(false);
    }
  };

  const openPayment = async (paymentData) => {
    const snapToken = paymentData?.token || null;
    const snapRedirectUrl = paymentData?.redirectUrl || null;

    if (snapToken) {
      const opened = payWithSnap(snapToken, {
        onSuccess: () => {
          void handleCheckStatus();
        },
        onPending: () => {
          notify.info("Pembayaran masih diproses. Status akan diperbarui.");
          void handleCheckStatus();
        },
        onError: () => {
          notify.error("Pembayaran gagal diproses. Silakan coba lagi.");
        },
        onClose: () => {
          void handleCheckStatus();
        },
      });
      if (opened) return;
    }

    if (snapRedirectUrl) {
      window.open(snapRedirectUrl, "_blank", "noopener,noreferrer");
      return;
    }

    notify.info("Token pembayaran belum tersedia. Coba buat transaksi lagi.");
  };

  const handleOpenOrCreateMidtrans = async () => {
    if (token || redirectUrl) {
      await openPayment(payment);
      return;
    }
    if (!pesananId || creatingPayment) return;
    setCreatingPayment(true);
    try {
      const res = await createMidtransPaymentApi(pesananId, nomorPesanan);
      if (res?.payment) {
        setPaymentOverride(res.payment);
        await openPayment(res.payment);
      }
    } catch (err) {
      notify.error(
        err?.message || "Gagal membuka halaman pembayaran Midtrans.",
      );
    } finally {
      setCreatingPayment(false);
    }
  };

  const handleCheckStatus = async () => {
    if (!pesananId || checkingStatus) return;
    setCheckingStatus(true);
    try {
      const gatewayRes = await getMidtransStatusApi(
        pesananId,
        nomorPesanan,
      ).catch(() => null);
      const detailRes = await loadBuyerOrderDetail(
        pesananId,
        nomorPesanan,
      ).catch(() => null);

      const gatewayStatus = gatewayRes?.status;
      const detailStatus = detailRes?.status;
      const nextStatus =
        gatewayStatus === "DIBAYAR"
          ? "DIBAYAR"
          : detailStatus || gatewayStatus || liveStatus || "MENUNGGU";
      setLiveStatus(nextStatus);
      invalidateBuyerOrdersCache();

      if (nextStatus === "DIBAYAR") {
        await syncHoldersToServer(pesananId, attendees, nomorPesanan);
        notify.success("Pembayaran terkonfirmasi! E-ticket kamu sudah aktif.");
        onPaidSuccess?.(detailRes || pesanan);
      } else if (nextStatus === "KEDALUWARSA" || nextStatus === "DIBATALKAN") {
        notify.warning(
          `Pesanan berstatus ${nextStatus === "KEDALUWARSA" ? "kedaluwarsa" : "dibatalkan"}.`,
        );
      } else {
        notify.info(
          "Pembayaran masih menunggu konfirmasi. Selesaikan pembayaran terlebih dahulu.",
        );
      }
    } catch (err) {
      notify.error(err?.message || "Belum dapat memeriksa status pembayaran.");
    } finally {
      setCheckingStatus(false);
    }
  };

  const handleCancel = async () => {
    if (!pesananId || cancelling) return;
    const confirmed = await notify.confirm({
      title: "Batalkan Pesanan?",
      text: `Pesanan ${orderNumber} akan dibatalkan dan kuota tiket dilepas kembali.`,
      confirmText: "Ya, Batalkan",
      cancelText: "Kembali",
      danger: true,
    });
    if (!confirmed) return;

    setCancelling(true);
    try {
      await cancelBuyerOrder(pesananId, nomorPesanan);
      notify.toast("Pesanan berhasil dibatalkan.");
      onCancelSuccess?.();
    } catch (err) {
      notify.error(err?.message || "Gagal membatalkan pesanan.");
    } finally {
      setCancelling(false);
    }
  };

  const countdown = remainingSec != null ? splitCountdown(remainingSec) : null;
  const isCountdownExpired = isWaiting && remainingSec === 0;

  return (
    <div className="space-y-5">
      {/* Indikator tahapan pemesanan */}
      <BookingSteps current={isPaid ? 4 : 3} />

      {/* Hero Status Banner */}
      <section
        className={`relative overflow-hidden rounded-3xl p-6 text-white shadow-lg sm:p-7 ${
          isPaid
            ? "bg-linear-to-br from-emerald-600 via-emerald-600 to-teal-600 shadow-emerald-900/10"
            : isExpiredOrCancelled
              ? "bg-linear-to-br from-slate-700 via-slate-700 to-slate-600 shadow-slate-900/10"
              : "bg-linear-to-br from-brand-900 via-brand-800 to-indigo-700 shadow-brand-900/15"
        }`}
      >
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -right-14 -top-16 h-52 w-52 rounded-full bg-white/10 blur-2xl"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -bottom-16 left-1/3 h-44 w-44 rounded-full bg-brand-400/20 blur-2xl"
        />

        <div className="relative flex flex-col gap-5 lg:flex-row lg:items-center lg:justify-between">
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-2">
              <span
                className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-[11px] font-extrabold tracking-wide ${
                  isPaid
                    ? "bg-white/20 text-white"
                    : isExpiredOrCancelled
                      ? "bg-white/15 text-slate-100"
                      : "bg-amber-400/20 text-amber-200 ring-1 ring-amber-300/40"
                }`}
              >
                <span
                  className={`h-1.5 w-1.5 rounded-full ${
                    isPaid
                      ? "bg-emerald-200"
                      : isExpiredOrCancelled
                        ? "bg-slate-300"
                        : "animate-pulse bg-amber-300"
                  }`}
                  aria-hidden="true"
                />
                {isPaid
                  ? "Pembayaran Lunas"
                  : isWaiting
                    ? "Menunggu Pembayaran"
                    : liveStatus === "KEDALUWARSA"
                      ? "Pesanan Kedaluwarsa"
                      : "Pesanan Dibatalkan"}
              </span>

              {attendees.length > 0 && (
                <span className="inline-flex items-center gap-1 rounded-full bg-white/10 px-2.5 py-1 text-[11px] font-semibold text-white/90">
                  <Ticket className="h-3 w-3" aria-hidden="true" />
                  {attendees.length} tiket
                </span>
              )}
            </div>

            <h1 className="mt-3 text-xl font-black tracking-tight text-white sm:text-2xl lg:text-3xl">
              {displayTitle}
            </h1>

            <div className="mt-2.5 flex flex-wrap items-center gap-x-4 gap-y-1.5 text-xs text-white/80">
              <span className="inline-flex items-center gap-1.5">
                <span className="text-white/60">No. Pesanan:</span>
                <strong className="font-mono font-bold text-white">
                  {orderNumber}
                </strong>
                <button
                  type="button"
                  onClick={() =>
                    handleCopy("order", orderNumber, "Nomor pesanan")
                  }
                  className="inline-flex items-center gap-1 rounded-lg bg-white/15 px-2 py-0.5 text-[10px] font-bold text-white transition hover:bg-white/25 cursor-pointer"
                  title="Salin nomor pesanan"
                >
                  {copiedKey === "order" ? (
                    <>
                      <Check className="h-3 w-3" />
                      Disalin
                    </>
                  ) : (
                    <>
                      <Copy className="h-3 w-3" />
                      Salin
                    </>
                  )}
                </button>
              </span>

              {displayDate && (
                <span className="inline-flex items-center gap-1.5">
                  <Calendar
                    className="h-3.5 w-3.5 text-white/65"
                    aria-hidden="true"
                  />
                  {displayDate}
                </span>
              )}

              {displayVenue && (
                <span className="inline-flex items-center gap-1.5">
                  <MapPin
                    className="h-3.5 w-3.5 text-white/65"
                    aria-hidden="true"
                  />
                  <span className="truncate max-w-60">{displayVenue}</span>
                </span>
              )}
            </div>
          </div>

          {/* Widget Batas Waktu & Countdown */}
          {isWaiting && expiresAt && (
            <div className="shrink-0 rounded-2xl border border-white/15 bg-white/10 p-4 backdrop-blur-xs lg:min-w-57.5">
              <div className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-white/75">
                <Clock
                  className="h-3.5 w-3.5 text-amber-300"
                  aria-hidden="true"
                />
                <span>Sisa Waktu Bayar</span>
              </div>

              {countdown ? (
                isCountdownExpired ? (
                  <p className="mt-2 text-sm font-extrabold text-amber-200">
                    Waktu habis — periksa status
                  </p>
                ) : (
                  <div className="mt-2 flex items-center gap-1.5 font-mono">
                    {[
                      { value: countdown.hours, unit: "Jam" },
                      { value: countdown.minutes, unit: "Mnt" },
                      { value: countdown.seconds, unit: "Dtk" },
                    ].map((part, idx) => (
                      <div
                        key={part.unit}
                        className="flex items-center gap-1.5"
                      >
                        {idx > 0 && (
                          <span className="text-sm font-black text-white/60">
                            :
                          </span>
                        )}
                        <div className="rounded-xl bg-slate-950/35 px-2.5 py-1.5 text-center ring-1 ring-white/10">
                          <span className="block text-lg font-black leading-none tabular-nums text-white">
                            {part.value}
                          </span>
                          <span className="mt-0.5 block text-[9px] font-semibold uppercase text-white/65">
                            {part.unit}
                          </span>
                        </div>
                      </div>
                    ))}
                  </div>
                )
              ) : (
                <p className="mt-2 text-sm font-extrabold text-white">
                  {formatExpiryWib(expiresAt)}
                </p>
              )}

              <p className="mt-2 text-[11px] text-white/75">
                Batas:{" "}
                <strong className="text-white">
                  {formatExpiryWib(expiresAt)}
                </strong>
              </p>
            </div>
          )}
        </div>
      </section>

      {/* Grid Utama: Kiri (Aksi & Panduan), Kanan (Rincian & Navigasi) */}
      <div className="grid gap-5 lg:grid-cols-12 lg:items-start">
        {/* Kolom Kiri — Fokus Pembayaran */}
        <div className="space-y-5 lg:col-span-7">
          {/* Kartu Total & Tombol Bayar Utama */}
          <section className="rounded-3xl border border-slate-200/80 bg-white p-6 shadow-xs">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                  Total yang Harus Dibayar
                </p>
                <p className="mt-1 text-3xl font-black tracking-tight text-brand-700 tabular-nums sm:text-4xl">
                  {formatRupiah(totalAmount)}
                </p>
              </div>
              {totalAmount > 0 && isWaiting && (
                <button
                  type="button"
                  onClick={() =>
                    handleCopy(
                      "amount",
                      String(Math.round(totalAmount)),
                      "Nominal pembayaran",
                    )
                  }
                  className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-bold text-slate-700 transition hover:border-brand-300 hover:bg-brand-50 hover:text-brand-700 cursor-pointer"
                >
                  {copiedKey === "amount" ? (
                    <>
                      <Check className="h-3.5 w-3.5 text-emerald-600" />
                      Nominal Disalin
                    </>
                  ) : (
                    <>
                      <Copy className="h-3.5 w-3.5" />
                      Salin Nominal
                    </>
                  )}
                </button>
              )}
            </div>

            {/* Referensi Pembayaran (jika tersedia) */}
            {reference && (
              <div className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200/80 bg-slate-50/80 px-4 py-3">
                <div className="min-w-0 flex-1">
                  <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                    Referensi Pembayaran
                  </p>
                  <p className="mt-0.5 truncate font-mono text-xs font-bold text-slate-800 sm:text-sm">
                    {reference}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() =>
                    handleCopy("ref", reference, "Referensi pembayaran")
                  }
                  className="inline-flex shrink-0 items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-[11px] font-bold text-slate-600 transition hover:border-brand-300 hover:text-brand-700 cursor-pointer"
                >
                  {copiedKey === "ref" ? (
                    <>
                      <Check className="h-3 w-3 text-emerald-600" />
                      Disalin
                    </>
                  ) : (
                    <>
                      <Copy className="h-3 w-3" />
                      Salin
                    </>
                  )}
                </button>
              </div>
            )}

            {/* Tombol Aksi Utama */}
            <div className="mt-5 space-y-2.5">
              {isWaiting ? (
                <>
                  <Button
                    type="button"
                    variant="primary"
                    size="lg"
                    rounded="xl"
                    fullWidth
                    isLoading={creatingPayment}
                    onClick={handleOpenOrCreateMidtrans}
                    leftIcon={<CreditCard className="h-4.5 w-4.5" />}
                    rightIcon={<ArrowRight className="h-4 w-4" />}
                    className="h-12 text-sm font-extrabold shadow-lg shadow-brand-700/20"
                  >
                    {token || redirectUrl
                      ? "Lanjutkan Pembayaran Midtrans"
                      : "Bayar Sekarang via Midtrans"}
                  </Button>

                  <Button
                    type="button"
                    variant="outline"
                    size="md"
                    rounded="xl"
                    fullWidth
                    isLoading={checkingStatus}
                    onClick={handleCheckStatus}
                    leftIcon={<RefreshCw className="h-4 w-4" />}
                    className="h-11 text-xs font-bold"
                  >
                    Cek Status Pembayaran
                  </Button>
                </>
              ) : isPaid ? (
                <Button
                  href="/dashboard-user/tiket"
                  variant="primary"
                  size="lg"
                  rounded="xl"
                  fullWidth
                  leftIcon={<Ticket className="h-4.5 w-4.5" />}
                  rightIcon={<ArrowRight className="h-4 w-4" />}
                  className="h-12 bg-emerald-600 hover:bg-emerald-700 text-sm font-extrabold"
                >
                  Buka E-Ticket Saya
                </Button>
              ) : (
                <Button
                  href="/explore"
                  variant="primary"
                  size="lg"
                  rounded="xl"
                  fullWidth
                  rightIcon={<ArrowRight className="h-4 w-4" />}
                  className="h-12 text-sm font-extrabold"
                >
                  Jelajahi Acara Lainnya
                </Button>
              )}
            </div>

            <div className="mt-4 flex items-start gap-2.5 rounded-2xl bg-brand-50/70 px-3.5 py-3 text-xs text-brand-900/80">
              <ShieldCheck
                className="mt-0.5 h-4 w-4 shrink-0 text-brand-600"
                aria-hidden="true"
              />
              <p className="leading-relaxed">
                Transaksi diproses aman dan terverifikasi otomatis. Begitu
                pembayaran berhasil,
                <strong> e-ticket langsung aktif</strong> di menu{" "}
                <span className="font-semibold text-brand-800">Tiket Saya</span>
                .
              </p>
            </div>
          </section>

          {/* Kartu Panduan & Instruksi Pembayaran */}
          <section className="rounded-3xl border border-slate-200/80 bg-white p-6 shadow-xs">
            <h2 className="text-sm font-extrabold text-slate-900">
              Cara Menyelesaikan Pembayaran
            </h2>
            <ol className="mt-4 space-y-3">
              {[
                {
                  title: "Buka jendela pembayaran Midtrans",
                  desc: "Klik tombol Bayar via Midtrans di atas, lalu pilih metode pembayaran pilihanmu (QRIS, Virtual Account, atau E-Wallet).",
                },
                {
                  title: "Selesaikan sebelum batas waktu berakhir",
                  desc: expiresAt
                    ? `Pastikan pembayaran lunas sebelum ${formatExpiryWib(expiresAt)} agar kuota tiketmu tidak terlepas.`
                    : "Selesaikan pembayaran sesuai nominal agar pesanan segera terkonfirmasi.",
                },
                {
                  title: "Verifikasi & terima E-Ticket otomatis",
                  desc: "Setelah transfer berhasil, klik Cek Status Pembayaran (atau tunggu beberapa detik) hingga e-ticket muncul di akunmu.",
                },
              ].map((step, index) => (
                <li key={step.title} className="flex items-start gap-3">
                  <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-brand-50 text-xs font-black text-brand-700 ring-1 ring-brand-200">
                    {index + 1}
                  </span>
                  <div className="min-w-0">
                    <p className="text-xs font-extrabold text-slate-900">
                      {step.title}
                    </p>
                    <p className="mt-0.5 text-xs leading-relaxed text-slate-500">
                      {step.desc}
                    </p>
                  </div>
                </li>
              ))}
            </ol>

            {instructions.length > 0 && (
              <div className="mt-4 rounded-2xl border border-amber-200/80 bg-amber-50/70 p-4 text-xs text-amber-900">
                <div className="flex items-center gap-1.5 font-extrabold text-amber-900">
                  <Info
                    className="h-3.5 w-3.5 shrink-0 text-amber-600"
                    aria-hidden="true"
                  />
                  <span>Catatan dari Gateway Pembayaran</span>
                </div>
                <ul className="mt-2 list-disc space-y-1 pl-4 text-amber-900/90">
                  {instructions.map((line) => (
                    <li key={line}>{line}</li>
                  ))}
                </ul>
              </div>
            )}
          </section>
        </div>

        {/* Kolom Kanan — Rincian Pembayaran & Aksi Sekunder */}
        <aside className="space-y-4 lg:col-span-5 lg:sticky lg:top-24">
          <section className="rounded-3xl border border-slate-200/80 bg-white p-6 shadow-xs">
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-sm font-extrabold text-slate-900">
                Rincian Pembayaran
              </h2>
              <span className="rounded-full bg-slate-100 px-2.5 py-0.5 font-mono text-[10px] font-bold text-slate-600">
                {orderNumber}
              </span>
            </div>

            {hasBreakdown ? (
              <div className="mt-4 space-y-2.5 text-xs">
                <div className="flex items-center justify-between gap-2 text-slate-600">
                  <span>Subtotal Tiket</span>
                  <span className="font-bold text-slate-800 tabular-nums">
                    {formatRupiah(
                      subtotal ||
                        totalAmount - donation - serviceFee + discount,
                    )}
                  </span>
                </div>

                {discount > 0 && (
                  <div className="flex items-center justify-between gap-2 text-emerald-700">
                    <span>Potongan Promo</span>
                    <span className="font-extrabold tabular-nums">
                      -{formatRupiah(discount)}
                    </span>
                  </div>
                )}

                {serviceFee > 0 && (
                  <div className="flex items-center justify-between gap-2 text-slate-600">
                    <span>Biaya Layanan Platform</span>
                    <span className="font-bold text-slate-800 tabular-nums">
                      {formatRupiah(serviceFee)}
                    </span>
                  </div>
                )}

                {donation > 0 && (
                  <div className="flex items-center justify-between gap-2 rounded-xl bg-emerald-50/80 px-3 py-2 text-emerald-800 ring-1 ring-emerald-200/70">
                    <span className="inline-flex items-center gap-1.5 font-bold">
                      <Heart
                        className="h-3.5 w-3.5 fill-emerald-500 text-emerald-600"
                        aria-hidden="true"
                      />
                      Infaq Kebaikan
                    </span>
                    <span className="font-extrabold tabular-nums">
                      +{formatRupiah(donation)}
                    </span>
                  </div>
                )}

                <div className="border-t border-dashed border-slate-200 pt-3">
                  <div className="flex items-baseline justify-between gap-2">
                    <span className="text-xs font-extrabold text-slate-900">
                      Total Pembayaran
                    </span>
                    <span className="text-lg font-black text-brand-700 tabular-nums">
                      {formatRupiah(totalAmount)}
                    </span>
                  </div>
                </div>
              </div>
            ) : (
              <div className="mt-4 border-t border-dashed border-slate-200 pt-3">
                <div className="flex items-baseline justify-between gap-2">
                  <span className="text-xs font-extrabold text-slate-900">
                    Total Pembayaran
                  </span>
                  <span className="text-lg font-black text-brand-700 tabular-nums">
                    {formatRupiah(totalAmount)}
                  </span>
                </div>
              </div>
            )}

            <div className="mt-5 space-y-2 border-t border-slate-100 pt-4">
              <Link
                href={`/dashboard-user/pesanan/${encodeURIComponent(pesananId)}`}
                className="flex min-h-10 w-full items-center justify-center gap-2 rounded-xl border border-slate-200 bg-slate-50/80 px-4 text-xs font-bold text-slate-700 transition hover:border-brand-300 hover:bg-brand-50 hover:text-brand-700"
              >
                <FileText className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Lihat Detail di Pesanan Saya</span>
              </Link>

              {isWaiting && (
                <button
                  type="button"
                  disabled={cancelling}
                  onClick={handleCancel}
                  className="flex min-h-10 w-full items-center justify-center gap-1.5 rounded-xl px-4 text-xs font-bold text-rose-600 transition hover:bg-rose-50 hover:text-rose-700 disabled:opacity-50 cursor-pointer"
                >
                  <XCircle className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>
                    {cancelling ? "Membatalkan..." : "Batalkan Pesanan"}
                  </span>
                </button>
              )}
            </div>
          </section>

          <section className="rounded-2xl border border-slate-200/80 bg-white p-4 text-xs">
            <div className="flex items-start gap-2.5">
              <HelpCircle
                className="mt-0.5 h-4 w-4 shrink-0 text-slate-400"
                aria-hidden="true"
              />
              <div>
                <p className="font-bold text-slate-800">
                  Ada kendala saat membayar?
                </p>
                <p className="mt-0.5 text-slate-500">
                  Kamu bisa menutup halaman ini dan melanjutkan pembayaran kapan
                  saja sebelum batas waktu dari menu{" "}
                  <strong>Pesanan Saya</strong>.
                </p>
                <Link
                  href="/hubungi-kami"
                  className="mt-2 inline-flex items-center gap-1 font-extrabold text-brand-700 hover:underline"
                >
                  Hubungi Tim Bantuan
                  <ArrowRight className="h-3 w-3" />
                </Link>
              </div>
            </div>
          </section>
        </aside>
      </div>
    </div>
  );
}
