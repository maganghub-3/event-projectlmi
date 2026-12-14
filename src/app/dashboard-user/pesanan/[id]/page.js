"use client";

import { useEffect, useState } from "react";
import { useParams } from "next/navigation";
import Link from "next/link";
import Button from "@/components/ui/button";
import notify from "@/lib/sweetalert";
import { useRequireRole } from "@/lib/useRequireRole";
import { getToken } from "@/lib/authClient";
import {
  cancelBuyerOrder,
  formatEventDate,
  getOrderStatus,
  loadBuyerOrderDetail,
  loadBuyerOrders,
} from "../../_data/orders";

const rupiah = (value) => `Rp ${Number(value || 0).toLocaleString("id-ID")}`;

export default function BuyerOrderDetailPage() {
  const { id } = useParams();
  const { user } = useRequireRole("buyer");
  const [order, setOrder] = useState(null);
  const [ready, setReady] = useState(false);
  const [cancelling, setCancelling] = useState(false);
  const [reloadTick, setReloadTick] = useState(0);

  useEffect(() => {
    let active = true;
    const fetchOrder = async () => {
      try {
        if (getToken() && /^\d+$/.test(String(id))) {
          const detail = await loadBuyerOrderDetail(id);
          if (active) setOrder(detail);
          return;
        }
        const orders = await loadBuyerOrders(user?.email);
        const matched =
          orders.find(
            (item) =>
              String(item.id) === String(id) ||
              String(item.number) === String(id)
          ) || null;
        if (active) setOrder(matched);
      } catch {
        if (active) setOrder(null);
      } finally {
        if (active) setReady(true);
      }
    };
    fetchOrder();
    window.addEventListener("storage", fetchOrder);
    return () => {
      active = false;
      window.removeEventListener("storage", fetchOrder);
    };
  }, [id, user, reloadTick]);

  const handleCancelOrder = async () => {
    if (!order || cancelling) return;
    const confirmed = await notify.confirm({
      title: "Batalkan Pesanan?",
      text: `Pesanan ${order.number || order.id} akan dibatalkan dan kuota tiket dilepas kembali.`,
      confirmText: "Ya, Batalkan",
      cancelText: "Kembali",
      danger: true,
    });
    if (!confirmed) return;

    setCancelling(true);
    try {
      await cancelBuyerOrder(order.rawId || order.id);
      notify.toast("Pesanan berhasil dibatalkan.");
      setReloadTick((prev) => prev + 1);
    } catch (err) {
      notify.error(err?.message || "Gagal membatalkan pesanan.");
    } finally {
      setCancelling(false);
    }
  };

  if (!ready) return <div className="h-56 animate-pulse rounded-2xl bg-white" />;
  if (!order) {
    return (
      <div>
        <Link
          href="/dashboard-user/pesanan"
          className="text-sm font-bold text-brand-700 hover:underline"
        >
          ← Kembali ke Pesanan
        </Link>
        <div className="mt-5 rounded-2xl bg-white p-8 text-center">
          <h1 className="font-extrabold">Pesanan tidak ditemukan</h1>
          <p className="mt-2 text-sm text-slate-500">
            Pesanan ini tidak tersedia untuk akunmu.
          </p>
        </div>
      </div>
    );
  }

  const status = getOrderStatus(order);
  const pending = status === "Menunggu pembayaran";
  const canCancelServerOrder =
    pending && Boolean(getToken()) && /^\d+$/.test(String(order.rawId || order.id));

  return (
    <div className="mx-auto max-w-3xl">
      <Link
        href="/dashboard-user/pesanan"
        className="text-sm font-bold text-brand-700 hover:underline"
      >
        ← Kembali ke Pesanan
      </Link>
      <article className="mt-5 rounded-3xl border border-slate-200 bg-white p-5 sm:p-7">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <p className="font-mono text-xs font-bold text-slate-400">
              {order.number || order.id}
            </p>
            <h1 className="mt-1 text-2xl font-black text-slate-950">
              {order.event?.title || "Pesanan tiket"}
            </h1>
            <p className="mt-2 text-sm text-slate-500">
              {formatEventDate(order.event)} · {order.event?.time || "Jam menyusul"}
            </p>
          </div>
          <span
            className={`rounded-full px-3 py-1 text-xs font-bold ${
              pending
                ? "bg-amber-100 text-amber-800"
                : status === "Berhasil"
                ? "bg-emerald-100 text-emerald-800"
                : "bg-slate-100 text-slate-600"
            }`}
          >
            {status}
          </span>
        </div>

        <div className="mt-6 space-y-3 border-t border-slate-100 pt-5 text-sm">
          <div className="flex justify-between gap-4">
            <span className="text-slate-500">Tiket</span>
            <span className="text-right font-semibold">
              {order.qty} × {order.ticketTypeName || "Tiket"}
            </span>
          </div>
          <div className="flex justify-between gap-4">
            <span className="text-slate-500">Subtotal</span>
            <span className="font-semibold">
              {rupiah(order.subtotal ?? order.total)}
            </span>
          </div>
          {Number(order.discount || 0) > 0 && (
            <div className="flex justify-between gap-4">
              <span className="text-slate-500">Diskon</span>
              <span className="font-semibold text-emerald-700">
                −{rupiah(order.discount)}
              </span>
            </div>
          )}
          <div className="flex justify-between gap-4">
            <span className="text-slate-500">Biaya layanan</span>
            <span className="font-semibold">{rupiah(order.serviceFee || 0)}</span>
          </div>
          {Number(order.donation || 0) > 0 && (
            <div className="flex justify-between gap-4">
              <span className="text-slate-500">Infaq Kebaikan</span>
              <span className="font-semibold text-emerald-700">
                +{rupiah(order.donation)}
              </span>
            </div>
          )}
          <div className="flex justify-between gap-4 border-t border-slate-100 pt-3 text-base">
            <span className="font-extrabold">Total</span>
            <span className="font-black text-brand-700">
              {rupiah(order.total)}
            </span>
          </div>
          <div className="flex justify-between gap-4">
            <span className="text-slate-500">Metode pembayaran</span>
            <span className="font-semibold">
              {order.paymentMethod || "Belum dipilih"}
            </span>
          </div>
        </div>

        <div className="mt-6 flex flex-wrap gap-2">
          {pending && (
            <Button href={`/checkout?orderId=${encodeURIComponent(order.id)}`}>
              Lanjutkan pembayaran
            </Button>
          )}
          {canCancelServerOrder && (
            <Button
              variant="outline"
              isLoading={cancelling}
              onClick={handleCancelOrder}
              className="border-rose-200 text-rose-700 hover:bg-rose-50"
            >
              Batalkan pesanan
            </Button>
          )}
          {status === "Kedaluwarsa" && order.event?.slug && (
            <Button href={`/event/${order.event.slug}`} variant="outline">
              Beli lagi
            </Button>
          )}
          {status === "Berhasil" && (
            <>
              <Button href="/dashboard-user/tiket" variant="primary">
                Lihat Tiket Saya
              </Button>
              <Button variant="secondary" onClick={() => window.print()}>
                Cetak bukti pesanan
              </Button>
            </>
          )}
        </div>
      </article>
    </div>
  );
}
