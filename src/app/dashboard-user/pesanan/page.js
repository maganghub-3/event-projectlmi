"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRequireRole } from "@/lib/useRequireRole";
import Button from "@/components/ui/button";
import { FormSelect } from "@/components/ui/form-select";
import { loadBuyerOrders, getOrderStatus, formatEventDate, formatEventTime } from "../_data/orders";

const STATUSES = ["Semua status", "Menunggu pembayaran", "Berhasil", "Kedaluwarsa", "Dibatalkan", "Refund"];
function rupiah(value) { return `Rp ${Number(value || 0).toLocaleString("id-ID")}`; }

export default function BuyerOrdersPage() {
  const { user } = useRequireRole("buyer");
  const [orders, setOrders] = useState([]);
  const [now, setNow] = useState(0);
  const [filter, setFilter] = useState(STATUSES[0]);
  useEffect(() => {
    let active = true;
    const refresh = () => loadBuyerOrders(user?.email).then((items) => { if (active) setOrders(items); }).catch(() => {});
    refresh();
    const initialTimer = setTimeout(() => setNow(Date.now()), 0);
    const timer = setInterval(() => setNow(Date.now()), 30000);
    window.addEventListener("storage", refresh);
    return () => { active = false; clearTimeout(initialTimer); clearInterval(timer); window.removeEventListener("storage", refresh); };
  }, [user]);
  const visibleOrders = useMemo(() => orders.filter((order) => filter === STATUSES[0] || getOrderStatus(order, now) === filter), [orders, filter, now]);

  return <div>
    <h1 className="text-2xl font-black text-slate-950 sm:text-3xl">Pesanan</h1>
    <p className="mt-2 text-sm text-slate-500">Pantau status pesanan dan batas waktu pembayaranmu.</p>
    {!orders.length ? <div className="mt-7 rounded-3xl border border-dashed border-slate-300 bg-white p-8 text-center"><h2 className="font-extrabold">Belum ada pesanan</h2><p className="mt-2 text-sm text-slate-500">Pesananmu akan tampil di sini setelah checkout.</p><Button href="/#event" size="sm" className="mt-4">Jelajahi acara</Button></div> :
      <><div className="mt-5 max-w-xs"><FormSelect name="filter" label="Filter status" value={filter} onValueChange={setFilter} options={STATUSES} /></div>{!visibleOrders.length ? <p className="mt-5 rounded-2xl bg-white p-6 text-sm text-slate-500">Tidak ada pesanan dengan status ini.</p> : <div className="mt-5 space-y-4">{visibleOrders.map((order) => {
        const status = getOrderStatus(order, now);
        const pending = status === "Menunggu pembayaran";
        return <article key={order.id} className="rounded-2xl border border-slate-200 bg-white p-5 sm:p-6">
          <div className="flex flex-wrap items-start justify-between gap-3"><div><p className="font-mono text-xs font-bold text-slate-400">{order.number || order.id}</p><h2 className="mt-1 text-lg font-extrabold text-slate-900">{order.event?.title || "Pesanan tiket"}</h2><p className="mt-1 text-sm text-slate-500">{formatEventDate(order.event)}{order.event?.time ? ` · ${order.event.time}` : ""}</p></div><span className={`rounded-full px-3 py-1 text-xs font-extrabold ${pending ? "bg-amber-100 text-amber-800" : status === "Berhasil" ? "bg-emerald-100 text-emerald-800" : "bg-slate-100 text-slate-600"}`}>{status}</span></div>
          <div className="mt-4 flex flex-wrap items-end justify-between gap-4 border-t border-slate-100 pt-4"><div><p className="text-sm text-slate-500">{order.qty} × {order.ticketTypeName || "Tiket"}</p><p className="mt-1 font-black text-brand-700">{rupiah(order.total)}</p>{pending && order.expiresAt && <p className="mt-1 text-xs text-amber-700">Lanjutkan sebelum {formatEventTime(order.expiresAt, order.event?.timezone || "Asia/Jakarta")}.</p>}</div><div className="flex flex-wrap gap-2">{pending && <Button href={`/checkout?orderId=${encodeURIComponent(order.id)}`} size="sm">Lanjutkan pembayaran</Button>}{status === "Kedaluwarsa" && order.event?.slug && <Button href={`/event/${order.event.slug}`} variant="outline" size="sm">Beli lagi</Button>}<Button href={`/dashboard-user/pesanan/${encodeURIComponent(order.id)}`} variant="secondary" size="sm">Detail pesanan</Button>{order.event?.slug && <Link href={`/event/${order.event.slug}`} className="inline-flex items-center rounded-full px-3 py-2 text-xs font-bold text-slate-600 hover:text-brand-700">Detail acara</Link>}</div></div>
        </article>;
      })}</div>}</>}
  </div>;
}
