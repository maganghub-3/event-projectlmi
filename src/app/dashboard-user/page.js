"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRequireRole } from "@/lib/useRequireRole";
import Button from "@/components/ui/button";
import Icon from "@/app/landing/Icon";
import { loadBuyerOrders, getOrderStatus, formatEventDate, getEventStartDate } from "./_data/orders";

function Countdown({ target }) {
  const [remaining, setRemaining] = useState("");
  useEffect(() => {
    const update = () => {
      const diff = new Date(target).getTime() - Date.now();
      if (diff <= 0) return setRemaining("Acara sedang berlangsung");
      const days = Math.floor(diff / 86400000);
      const hours = Math.floor((diff % 86400000) / 3600000);
      setRemaining(days ? `${days} hari lagi` : `${hours} jam lagi`);
    };
    update();
    const timer = setInterval(update, 60000);
    return () => clearInterval(timer);
  }, [target]);
  return remaining;
}

export default function BuyerHomePage() {
  const { user } = useRequireRole("buyer");
  const [orders, setOrders] = useState([]);
  const [now, setNow] = useState(0);
  useEffect(() => {
    const initialTimer = setTimeout(() => setNow(Date.now()), 0);
    const timer = setInterval(() => setNow(Date.now()), 60000);
    let active = true;
    const load = () => loadBuyerOrders(user?.email).then((items) => { if (active) setOrders(items); }).catch(() => {});
    load();
    window.addEventListener("storage", load);
    return () => { active = false; clearTimeout(initialTimer); clearInterval(timer); window.removeEventListener("storage", load); };
  }, [user]);

  const paid = orders.filter((order) => ["paid", "DIBAYAR"].includes(order.status) && order.event);
  const nearest = paid.map((order) => ({ ...order, start: getEventStartDate(order.event) }))
    .filter((order) => order.start && order.start.getTime() >= now)
    .sort((a, b) => a.start - b.start)[0];
  const pending = orders.filter((order) => getOrderStatus(order) === "Menunggu pembayaran");

  return <div>
    <div className="mb-7">
      <p className="text-sm font-bold text-brand-700">Ruang pribadi kamu</p>
      <h1 className="mt-1 text-2xl font-black tracking-tight text-slate-950 sm:text-3xl">Beranda Akun</h1>
      <p className="mt-2 text-sm text-slate-500">Tiket dan pesanan acara yang kamu ikuti, semua di satu tempat.</p>
    </div>

    {nearest ? <section className="overflow-hidden rounded-3xl bg-linear-to-r from-brand-700 to-brand-900 p-6 text-white shadow-lg sm:p-8">
      <p className="text-xs font-bold uppercase tracking-widest text-white/70">Acara berikutnya</p>
      <h2 className="mt-3 max-w-2xl text-2xl font-black sm:text-3xl">{nearest.event.title}</h2>
      <p className="mt-2 text-sm text-white/80">{formatEventDate(nearest.event)} · {nearest.event.time || "Waktu menyusul"} · {nearest.event.venue || "Lokasi menyusul"}</p>
      <div className="mt-6 flex flex-wrap items-center gap-3">
        <span className="rounded-full bg-white/15 px-4 py-2 text-sm font-extrabold"><Countdown target={nearest.event.startAt || nearest.start} /></span>
        <Button href="/dashboard-user/tiket" variant="white" size="sm" rightIcon={<Icon name="arrowRight" className="h-4 w-4" />}>Buka Tiket Saya</Button>
      </div>
    </section> : <section className="rounded-3xl border border-dashed border-slate-300 bg-white p-6 sm:p-8">
      <div className="flex items-start gap-4"><span className="grid h-12 w-12 shrink-0 place-items-center rounded-2xl bg-brand-50 text-brand-700"><Icon name="ticket" className="h-6 w-6" /></span><div><h2 className="text-lg font-extrabold text-slate-900">Belum ada tiket untuk acara mendatang</h2><p className="mt-1 max-w-xl text-sm text-slate-500">Setelah pembelian berhasil, tiketmu akan muncul di sini. Temukan acara yang menarik untuk diikuti.</p><Button href="/#event" size="sm" className="mt-4">Jelajahi acara</Button></div></div>
    </section>}

    {pending.length > 0 && <section className="mt-6 rounded-2xl border border-amber-200 bg-amber-50 p-5">
      <div className="flex items-center gap-2 text-amber-900"><Icon name="creditCard" className="h-5 w-5" /><h2 className="font-extrabold">Ada pembayaran yang belum selesai</h2></div>
      <p className="mt-1 text-sm text-amber-800">Lanjutkan sesi pesanan yang sama sebelum batas waktunya.</p>
      <div className="mt-3 space-y-2">{pending.map((order) => <div key={order.id} className="flex flex-wrap items-center justify-between gap-3 rounded-xl bg-white p-3"><span className="text-sm font-bold">{order.event?.title || "Pesanan tiket"} · {order.id}</span><Button href={`/checkout?orderId=${encodeURIComponent(order.id)}`} variant="secondary" size="sm">Lanjutkan pembayaran</Button></div>)}</div>
    </section>}

    <div className="mt-7 grid gap-4 sm:grid-cols-2">
      <Link href="/dashboard-user/tiket" className="group rounded-2xl border border-slate-200 bg-white p-5 transition hover:border-brand-300 hover:shadow-sm"><span className="grid h-11 w-11 place-items-center rounded-xl bg-brand-50 text-brand-700"><Icon name="ticket" className="h-5 w-5" /></span><h2 className="mt-4 font-extrabold text-slate-900">Tiket Saya</h2><p className="mt-1 text-sm text-slate-500">Lihat tiket acara yang sudah dibayar.</p></Link>
      <Link href="/#event" className="group rounded-2xl border border-slate-200 bg-white p-5 transition hover:border-brand-300 hover:shadow-sm"><span className="grid h-11 w-11 place-items-center rounded-xl bg-emerald-50 text-emerald-700"><Icon name="arrowRight" className="h-5 w-5" /></span><h2 className="mt-4 font-extrabold text-slate-900">Jelajahi acara</h2><p className="mt-1 text-sm text-slate-500">Cari pengalaman berikutnya.</p></Link>
    </div>
  </div>;
}
