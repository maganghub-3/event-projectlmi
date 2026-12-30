"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { ArrowRight, Calendar, Clock, MapPin, QrCode, Ticket } from "lucide-react";
import { useRequireRole } from "@/lib/useRequireRole";
import Button from "@/components/ui/button";
import Icon from "@/app/landing/Icon";
import { formatEventDateRange } from "@/features/events/api";
import {
  loadBuyerOrders,
  getOrderStatus,
  formatEventDate,
  getEventStartDate,
} from "./_data/orders";

function Countdown({ target }) {
  const [remaining, setRemaining] = useState("");
  useEffect(() => {
    const update = () => {
      const diff = new Date(target).getTime() - Date.now();
      if (diff <= 0) {
        setRemaining("Acara sedang berlangsung");
        return;
      }
      const days = Math.floor(diff / 86400000);
      const hours = Math.floor((diff % 86400000) / 3600000);
      setRemaining(days ? `${days} hari lagi` : `${hours} jam lagi`);
    };
    const initTimer = window.setTimeout(update, 0);
    const timer = window.setInterval(update, 60000);
    return () => {
      window.clearTimeout(initTimer);
      window.clearInterval(timer);
    };
  }, [target]);
  return remaining || "Segera dimulai";
}

export default function BuyerHomePage() {
  const { user } = useRequireRole("buyer");
  const [orders, setOrders] = useState([]);
  const [loading, setLoading] = useState(true);
  const [now, setNow] = useState(0);

  useEffect(() => {
    const initialTimer = window.setTimeout(() => setNow(Date.now()), 0);
    const timer = window.setInterval(() => setNow(Date.now()), 60000);
    let active = true;
    const load = () =>
      loadBuyerOrders(user?.email, { includeDetails: true })
        .then((items) => {
          if (active) setOrders(items);
        })
        .catch(() => {})
        .finally(() => {
          if (active) setLoading(false);
        });
    load();
    window.addEventListener("storage", load);
    return () => {
      active = false;
      window.clearTimeout(initialTimer);
      window.clearInterval(timer);
      window.removeEventListener("storage", load);
    };
  }, [user]);

  const paid = orders.filter(
    (order) => ["paid", "DIBAYAR"].includes(order.status) && order.event
  );

  const upcoming = paid
    .map((order) => {
      const start = getEventStartDate(order.event);
      const endMs = order.event?.endAt
        ? new Date(order.event.endAt).getTime()
        : start
          ? start.getTime() + 86_400_000
          : null;
      return { ...order, start, endMs };
    })
    .filter((order) => {
      if (order.event?.status === "CANCELLED") return false;
      if (!order.start) return true;
      if (now === 0) return true;
      return Number.isFinite(order.endMs)
        ? order.endMs >= now
        : order.start.getTime() >= now;
    })
    .sort((a, b) => {
      const ta = a.start ? a.start.getTime() : Number.MAX_SAFE_INTEGER;
      const tb = b.start ? b.start.getTime() : Number.MAX_SAFE_INTEGER;
      return ta - tb;
    });

  const nearest = upcoming[0] || null;
  const otherUpcoming = upcoming.slice(1);
  const pending = orders.filter(
    (order) => getOrderStatus(order, now || 0) === "Menunggu pembayaran"
  );

  const nearestFirstTicketId =
    nearest?.ticketIds?.[0] || nearest?.tickets?.[0] || null;
  const nearestTicketHref =
    nearest && (nearest.tickets?.length === 1 || nearest.qty === 1) && nearestFirstTicketId
      ? `/dashboard-user/tiket/${encodeURIComponent(nearestFirstTicketId)}`
      : "/dashboard-user/tiket";

  return (
    <div>
      <div className="mb-7">
        <p className="text-sm font-bold text-brand-700">Ruang pribadi kamu</p>
        <h1 className="mt-1 text-2xl font-black tracking-tight text-slate-950 sm:text-3xl">
          Beranda Akun
        </h1>
        <p className="mt-2 text-sm text-slate-500">
          Tiket dan pesanan acara yang kamu ikuti, semua di satu tempat.
        </p>
      </div>

      {loading ? (
        <div className="h-52 animate-pulse rounded-3xl bg-white shadow-xs" />
      ) : nearest ? (
        <div className="space-y-4">
          <section className="relative overflow-hidden rounded-3xl bg-linear-to-br from-brand-900 via-brand-800 to-indigo-700 p-6 text-white shadow-lg shadow-brand-900/15 sm:p-8">
            <div
              aria-hidden="true"
              className="pointer-events-none absolute -right-12 -top-12 h-48 w-48 rounded-full bg-white/10 blur-2xl"
            />
            <div className="relative">
              <div className="flex flex-wrap items-center gap-2">
                <span className="inline-flex items-center gap-1.5 rounded-full bg-white/15 px-3 py-1 text-[11px] font-extrabold uppercase tracking-wider text-white/95">
                  <Ticket className="h-3.5 w-3.5" aria-hidden="true" />
                  Acara Berikutnya
                </span>
                <span className="inline-flex items-center rounded-full bg-emerald-400/20 px-3 py-1 text-[11px] font-extrabold text-emerald-100 ring-1 ring-emerald-300/40">
                  {nearest.tickets?.length || nearest.qty || 1} tiket aktif
                </span>
              </div>

              <h2 className="mt-3 max-w-2xl text-2xl font-black leading-tight sm:text-3xl">
                {nearest.event.title}
              </h2>

              <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1.5 text-xs text-white/85 sm:text-sm">
                <span className="inline-flex items-center gap-1.5">
                  <Calendar className="h-4 w-4 text-white/70" aria-hidden="true" />
                  {nearest.event.startAt
                    ? formatEventDateRange(nearest.event, { short: true })
                    : formatEventDate(nearest.event)}
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <Clock className="h-4 w-4 text-white/70" aria-hidden="true" />
                  {nearest.event.time || "Waktu menyusul"}
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <MapPin className="h-4 w-4 text-white/70" aria-hidden="true" />
                  {nearest.event.venue || nearest.event.city || "Lokasi menyusul"}
                </span>
              </div>

              <div className="mt-6 flex flex-wrap items-center gap-3">
                {(nearest.event.startAt || nearest.start) && (
                  <span className="inline-flex items-center rounded-full bg-white/15 px-4 py-2 text-xs font-extrabold backdrop-blur-xs sm:text-sm">
                    <Countdown target={nearest.event.startAt || nearest.start} />
                  </span>
                )}
                <Button
                  href={nearestTicketHref}
                  variant="white"
                  size="sm"
                  rounded="xl"
                  leftIcon={<QrCode className="h-4 w-4" />}
                  rightIcon={<ArrowRight className="h-4 w-4" />}
                >
                  Buka E-Ticket
                </Button>
                <Link
                  href="/dashboard-user/tiket"
                  className="text-xs font-bold text-white/85 underline-offset-4 hover:text-white hover:underline"
                >
                  Lihat semua tiket
                </Link>
              </div>
            </div>
          </section>

          {otherUpcoming.length > 0 && (
            <section className="rounded-3xl border border-slate-200/80 bg-white p-5 shadow-xs">
              <div className="flex items-center justify-between gap-2">
                <h3 className="text-sm font-extrabold text-slate-900">
                  Acara Mendatang Lainnya ({otherUpcoming.length})
                </h3>
                <Link
                  href="/dashboard-user/tiket"
                  className="text-xs font-bold text-brand-700 hover:underline"
                >
                  Lihat semua
                </Link>
              </div>
              <div className="mt-3 divide-y divide-slate-100">
                {otherUpcoming.slice(0, 3).map((order) => {
                  const firstId = order.ticketIds?.[0] || order.tickets?.[0];
                  const href = firstId
                    ? `/dashboard-user/tiket/${encodeURIComponent(firstId)}`
                    : "/dashboard-user/tiket";
                  return (
                    <Link
                      key={order.id}
                      href={href}
                      className="flex flex-wrap items-center justify-between gap-3 py-3 transition hover:text-brand-700"
                    >
                      <div className="min-w-0">
                        <p className="truncate text-sm font-extrabold text-slate-900">
                          {order.event?.title || "Acara"}
                        </p>
                        <p className="mt-0.5 text-xs text-slate-500">
                          {order.event?.startAt
                            ? formatEventDateRange(order.event, { short: true })
                            : formatEventDate(order.event)}{" "}
                          · {order.event?.venue || order.event?.city || "Lokasi menyusul"}
                        </p>
                      </div>
                      <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-brand-50 px-3 py-1 text-xs font-bold text-brand-700">
                        <QrCode className="h-3.5 w-3.5" />
                        E-Ticket
                      </span>
                    </Link>
                  );
                })}
              </div>
            </section>
          )}
        </div>
      ) : (
        <section className="rounded-3xl border border-dashed border-slate-300 bg-white p-6 sm:p-8">
          <div className="flex items-start gap-4">
            <span className="grid h-12 w-12 shrink-0 place-items-center rounded-2xl bg-brand-50 text-brand-700">
              <Icon name="ticket" className="h-6 w-6" />
            </span>
            <div>
              <h2 className="text-lg font-extrabold text-slate-900">
                Belum ada tiket untuk acara mendatang
              </h2>
              <p className="mt-1 max-w-xl text-sm text-slate-500">
                Setelah pembelian berhasil, tiketmu akan muncul di sini. Temukan acara yang
                menarik untuk diikuti.
              </p>
              <Button href="/explore" size="sm" rounded="xl" className="mt-4">
                Jelajahi acara
              </Button>
            </div>
          </div>
        </section>
      )}

      {pending.length > 0 && (
        <section className="mt-6 rounded-2xl border border-amber-200 bg-amber-50 p-5">
          <div className="flex items-center gap-2 text-amber-900">
            <Icon name="creditCard" className="h-5 w-5" />
            <h2 className="font-extrabold">Ada pembayaran yang belum selesai</h2>
          </div>
          <p className="mt-1 text-sm text-amber-800">
            Lanjutkan sesi pesanan yang sama sebelum batas waktunya.
          </p>
          <div className="mt-3 space-y-2">
            {pending.map((order) => (
              <div
                key={order.id}
                className="flex flex-wrap items-center justify-between gap-3 rounded-xl bg-white p-3"
              >
                <span className="text-sm font-bold">
                  {order.event?.title || "Pesanan tiket"} ·{" "}
                  <span className="font-mono text-xs text-slate-500">
                    {order.number || order.id}
                  </span>
                </span>
                <Button
                  href={`/checkout?orderId=${encodeURIComponent(order.id)}`}
                  variant="secondary"
                  size="sm"
                  rounded="xl"
                >
                  Lanjutkan pembayaran
                </Button>
              </div>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
