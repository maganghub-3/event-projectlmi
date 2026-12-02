"use client";

import { useEffect, useState } from "react";
import { useParams } from "next/navigation";
import Link from "next/link";
import Button from "@/components/ui/button";
import { useRequireRole } from "@/lib/useRequireRole";
import { authFetch, getToken } from "@/lib/authClient";
import { loadBuyerOrders, getOrderStatus, formatEventDate, formatEventTime, formatPaymentMethod } from "../../_data/orders";

const rupiah = (value) => `Rp ${Number(value || 0).toLocaleString("id-ID")}`;

export default function BuyerOrderDetailPage() {
  const { id } = useParams();
  const { user } = useRequireRole("buyer");
  const [order, setOrder] = useState(null);
  const [ready, setReady] = useState(false);
  useEffect(() => {
    const find = () => {
      loadBuyerOrders(user?.email).then((orders) => {
        const listOrder = orders.find((item) => String(item.id) === String(id)) || null;
        if (!listOrder || !getToken() || !/^\d+$/.test(String(id))) {
          setOrder(listOrder);
          setReady(true);
          return;
        }
        authFetch(`/api/dashboard-user/pesanan/${id}`, { cache: "no-store" }).then(async (response) => {
          const result = await response.json();
          if (!response.ok) return setOrder(null);
          const detail = result.order;
          setOrder({
            ...listOrder,
            ...detail,
            paymentMethod: formatPaymentMethod(detail.payment?.metode) || listOrder.paymentMethod,
            event: detail.event
              ? {
                  ...detail.event,
                  title: detail.event.nama,
                  venue: detail.event.lokasi,
                  startAt: detail.event.mulaiPada,
                  timezone: detail.event.timezone,
                  time: formatEventTime(detail.event.mulaiPada, detail.event.timezone || "Asia/Jakarta") || listOrder.event?.time,
                }
              : listOrder.event,
            refundStatus: detail.refund?.status,
          });
        }).catch(() => setOrder(null)).finally(() => setReady(true));
      }).catch(() => setReady(true));
    };
    find();
    window.addEventListener("storage", find);
    return () => window.removeEventListener("storage", find);
  }, [user, id]);

  if (!ready) return <div className="h-56 animate-pulse rounded-2xl bg-white" />;
  if (!order) return <div><Link href="/dashboard-user/pesanan" className="text-sm font-bold text-brand-700">← Kembali ke Pesanan</Link><div className="mt-5 rounded-2xl bg-white p-8 text-center"><h1 className="font-extrabold">Pesanan tidak ditemukan</h1><p className="mt-2 text-sm text-slate-500">Pesanan ini tidak tersedia untuk akunmu.</p></div></div>;

  const status = getOrderStatus(order);
  const pending = status === "Menunggu pembayaran";
  return <div className="mx-auto max-w-3xl"><Link href="/dashboard-user/pesanan" className="text-sm font-bold text-brand-700">← Kembali ke Pesanan</Link><article className="mt-5 rounded-3xl border border-slate-200 bg-white p-5 sm:p-7"><div className="flex flex-wrap items-start justify-between gap-3"><div><p className="font-mono text-xs font-bold text-slate-400">{order.id}</p><h1 className="mt-1 text-2xl font-black text-slate-950">{order.event?.title || "Pesanan tiket"}</h1><p className="mt-2 text-sm text-slate-500">{formatEventDate(order.event)} · {order.event?.time || "Jam menyusul"}</p></div><span className="rounded-full bg-slate-100 px-3 py-1 text-xs font-bold">{status}</span></div><div className="mt-6 space-y-3 border-t border-slate-100 pt-5 text-sm"><div className="flex justify-between gap-4"><span className="text-slate-500">Tiket</span><span className="text-right font-semibold">{order.qty} × {order.ticketTypeName || "Tiket"}</span></div><div className="flex justify-between gap-4"><span className="text-slate-500">Subtotal</span><span className="font-semibold">{rupiah(order.subtotal ?? order.total)}</span></div><div className="flex justify-between gap-4"><span className="text-slate-500">Diskon</span><span className="font-semibold">−{rupiah(order.discount || 0)}</span></div><div className="flex justify-between gap-4"><span className="text-slate-500">Biaya layanan</span><span className="font-semibold">{rupiah(order.serviceFee || 0)}</span></div><div className="flex justify-between gap-4 border-t border-slate-100 pt-3 text-base"><span className="font-extrabold">Total</span><span className="font-black text-brand-700">{rupiah(order.total)}</span></div><div className="flex justify-between gap-4"><span className="text-slate-500">Metode pembayaran</span><span className="font-semibold">{order.paymentMethod || "Belum dipilih"}</span></div></div><div className="mt-6 flex flex-wrap gap-2">{pending && <Button href={`/checkout?orderId=${encodeURIComponent(order.id)}`}>Lanjutkan pembayaran</Button>}{status === "Kedaluwarsa" && order.event?.slug && <Button href={`/event/${order.event.slug}`} variant="outline">Beli lagi</Button>}{status === "Berhasil" && <Button variant="secondary" onClick={() => window.print()}>Unduh invoice</Button>}</div><p className="mt-4 text-xs text-slate-400">TODO: sambungkan unduh invoice ke dokumen transaksi resmi.</p></article></div>;
}
