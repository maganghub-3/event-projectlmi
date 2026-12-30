"use client";

import { useState } from "react";
import Link from "next/link";
import Icon from "@/app/landing/Icon";
import Button from "@/components/ui/button";
import notify from "@/lib/sweetalert";
import { payWithSnap } from "@/lib/payment/snap-client";
import {
  createMidtransPaymentApi,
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

async function syncHoldersToServer(orderId, attendees = [], orderNumber = null) {
  if (!orderId || !Array.isArray(attendees) || attendees.length === 0) return;
  const detail = await loadBuyerOrderDetail(orderId, orderNumber).catch(() => null);
  const items = Array.isArray(detail?.items) ? detail.items : [];
  if (!items.length) return;

  let cursor = 0;
  for (const item of items) {
    const slotCount =
      Array.isArray(item.tiket) && item.tiket.length > 0
        ? item.tiket.length
        : Math.max(
            1,
            Number(item.jumlah || 1) * Number(item.paketBundling?.jumlah || 1)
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
      await updateBuyerTicketHolders(item.id, pemegang, orderNumber).catch(() => null);
    }
  }
}

export default function ServerPaymentPanel({
  pesanan,
  payment: initialPayment,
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

  const payment = paymentOverride ?? initialPayment ?? null;
  const pesananId = pesanan?.rawId ?? pesanan?.id;
  const nomorPesanan = pesanan?.nomorPesanan || pesanan?.number || null;
  const orderNumber = nomorPesanan || `#${pesananId}`;
  const expiresAt = pesanan?.kedaluwarsaPada || pesanan?.expiresAt || payment?.expiresAt;
  const instructions = Array.isArray(payment?.instructions) ? payment.instructions : [];
  const redirectUrl = payment?.redirectUrl || null;
  const token = payment?.token || null;
  const reference =
    payment?.reference ||
    pesanan?.payment?.referensiGateway ||
    null;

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
      notify.error(err?.message || "Gagal membuka pembayaran Midtrans.");
    } finally {
      setCreatingPayment(false);
    }
  };

  const handleCheckStatus = async () => {
    if (!pesananId || checkingStatus) return;
    setCheckingStatus(true);
    try {
      const gatewayRes = await getMidtransStatusApi(pesananId, nomorPesanan).catch(() => null);
      const detailRes = await loadBuyerOrderDetail(pesananId, nomorPesanan).catch(() => null);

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
          `Pesanan berstatus ${nextStatus === "KEDALUWARSA" ? "kedaluwarsa" : "dibatalkan"}.`
        );
      } else {
        notify.info("Pembayaran masih menunggu konfirmasi. Selesaikan pembayaran terlebih dahulu.");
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

  return (
    <section className="mt-7 overflow-hidden rounded-3xl border border-brand-200 bg-white shadow-sm">
      <div className="bg-brand-50 px-6 py-5 border-b border-brand-100">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <p className="text-xs font-bold uppercase tracking-wider text-brand-700">
              {liveStatus === "DIBAYAR"
                ? "Pembayaran Berhasil"
                : "Menunggu Pembayaran"}
            </p>
            <h1 className="mt-1 text-xl font-black text-slate-900 sm:text-2xl">
              {eventTitle || pesanan?.event?.title || "Selesaikan Pembayaran Tiket"}
            </h1>
            <p className="mt-1 font-mono text-xs text-slate-600">
              Nomor Pesanan: <strong>{orderNumber}</strong>
            </p>
          </div>
          <span
            className={`rounded-full px-3 py-1 text-xs font-extrabold ${
              liveStatus === "DIBAYAR"
                ? "bg-emerald-100 text-emerald-800"
                : liveStatus === "MENUNGGU"
                  ? "bg-amber-100 text-amber-800"
                  : "bg-slate-200 text-slate-700"
            }`}
          >
            {liveStatus === "DIBAYAR"
              ? "Lunas"
              : liveStatus === "MENUNGGU"
                ? "Menunggu Pembayaran"
                : liveStatus}
          </span>
        </div>
      </div>

      <div className="space-y-4 p-6 text-sm">
        <div className="grid gap-3 rounded-2xl border border-slate-200 bg-slate-50/70 p-4 sm:grid-cols-2">
          <div>
            <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
              Total Pembayaran
            </p>
            <p className="mt-1 text-2xl font-black text-brand-700 tabular-nums">
              {formatRupiah(pesanan?.total)}
            </p>
          </div>
          <div>
            <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
              Batas Pembayaran
            </p>
            <p className="mt-1 text-sm font-bold text-slate-900">
              {formatExpiryWib(expiresAt)}
            </p>
          </div>
        </div>

        {(Number(pesanan?.potongan || pesanan?.discount || 0) > 0 ||
          Number(pesanan?.biayaAdmin || pesanan?.serviceFee || 0) > 0 ||
          Number(pesanan?.donasi || pesanan?.donation || 0) > 0) && (
          <div className="space-y-1.5 rounded-2xl border border-slate-200 p-4 text-xs">
            <div className="flex justify-between text-slate-600">
              <span>Subtotal Tiket</span>
              <span className="font-semibold tabular-nums">
                {formatRupiah(pesanan?.subtotal)}
              </span>
            </div>
            {Number(pesanan?.potongan || pesanan?.discount || 0) > 0 && (
              <div className="flex justify-between text-emerald-700">
                <span>Potongan Promo</span>
                <span className="font-bold tabular-nums">
                  -{formatRupiah(pesanan?.potongan ?? pesanan?.discount)}
                </span>
              </div>
            )}
            {Number(pesanan?.biayaAdmin || pesanan?.serviceFee || 0) > 0 && (
              <div className="flex justify-between text-slate-600">
                <span>Biaya Layanan Platform</span>
                <span className="font-semibold tabular-nums">
                  {formatRupiah(pesanan?.biayaAdmin ?? pesanan?.serviceFee)}
                </span>
              </div>
            )}
            {Number(pesanan?.donasi || pesanan?.donation || 0) > 0 && (
              <div className="flex justify-between text-emerald-700">
                <span>Infaq Kebaikan</span>
                <span className="font-bold tabular-nums">
                  +{formatRupiah(pesanan?.donasi ?? pesanan?.donation)}
                </span>
              </div>
            )}
          </div>
        )}

        {reference && (
          <div className="rounded-xl border border-slate-200 bg-slate-50 p-3.5 text-xs">
            <p className="font-bold text-slate-500">Referensi Pembayaran</p>
            <p className="mt-1 break-all font-mono font-bold text-slate-900">
              {reference}
            </p>
          </div>
        )}

        {instructions.length > 0 && (
          <div className="rounded-2xl border border-amber-200 bg-amber-50 p-4 text-xs text-amber-900">
            <p className="font-bold">Instruksi Pembayaran</p>
            <ul className="mt-1.5 list-disc space-y-1 pl-4">
              {instructions.map((line) => (
                <li key={line}>{line}</li>
              ))}
            </ul>
          </div>
        )}

        <div className="flex flex-wrap items-center gap-2.5 pt-2">
          {liveStatus === "MENUNGGU" && (
            <>
              <Button
                type="button"
                variant="primary"
                rounded="xl"
                isLoading={creatingPayment}
                onClick={handleOpenOrCreateMidtrans}
                leftIcon={<Icon name="creditCard" className="h-4 w-4" />}
              >
                {token || redirectUrl ? "Lanjutkan Pembayaran Midtrans" : "Bayar via Midtrans"}
              </Button>
              <Button
                type="button"
                variant="outline"
                rounded="xl"
                isLoading={checkingStatus}
                onClick={handleCheckStatus}
              >
                Cek Status Pembayaran
              </Button>
              <Button
                type="button"
                variant="ghost"
                rounded="xl"
                isLoading={cancelling}
                onClick={handleCancel}
                className="text-rose-600 hover:bg-rose-50 hover:text-rose-700"
              >
                Batalkan
              </Button>
            </>
          )}

          <Link
            href={`/dashboard-user/pesanan/${encodeURIComponent(pesananId)}`}
            className="inline-flex min-h-10 items-center rounded-xl border border-slate-200 px-4 text-xs font-bold text-slate-700 transition hover:bg-slate-50"
          >
            Lihat Detail di Pesanan Saya
          </Link>
        </div>
      </div>
    </section>
  );
}
