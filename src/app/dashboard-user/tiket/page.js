"use client";

import { useEffect, useMemo, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import {
  ArrowRight,
  Calendar,
  Check,
  Clock,
  Copy,
  MapPin,
  Pencil,
  QrCode,
  Ticket,
  User,
  X,
} from "lucide-react";
import { useRequireRole } from "@/lib/useRequireRole";
import { getToken } from "@/lib/authClient";
import { saveTicketHolder } from "@/lib/booking-store";
import { isOptimizableImageSrc } from "@/lib/image-utils";
import { useClientNow } from "@/lib/use-client-now";
import { formatEventDateRange } from "@/features/events/api";
import { findPublicRecord } from "@/lib/public-event-store";
import Button from "@/components/ui/button";
import notify from "@/lib/sweetalert";
import {
  formatEventDate,
  getEventStartDate,
  loadBuyerOrders,
  updateBuyerTicketHolders,
} from "../_data/orders";

const TABS = ["Akan datang", "Sudah dipakai", "Lewat"];

export default function BuyerTicketsPage() {
  const { user } = useRequireRole("buyer");
  const nowMs = useClientNow();
  const [orders, setOrders] = useState([]);
  const [loading, setLoading] = useState(true);
  const [tab, setTab] = useState(TABS[0]);
  const [holderNames, setHolderNames] = useState({});
  const [editingCode, setEditingCode] = useState("");
  const [savingCode, setSavingCode] = useState("");
  const [copiedCode, setCopiedCode] = useState("");

  useEffect(() => {
    let active = true;
    const refresh = () =>
      loadBuyerOrders(user?.email, { includeDetails: true })
        .then((items) => {
          if (active) {
            setOrders(
              items.filter((order) => ["paid", "DIBAYAR"].includes(order.status))
            );
          }
        })
        .catch(() => {})
        .finally(() => {
          if (active) setLoading(false);
        });
    refresh();
    window.addEventListener("storage", refresh);
    return () => {
      active = false;
      window.removeEventListener("storage", refresh);
    };
  }, [user]);

  const tickets = useMemo(
    () =>
      orders.flatMap((order) =>
        (order.tickets || []).map((code, index) => ({
          code,
          ticketId: order.ticketIds?.[index],
          order,
          index,
          attendee: order.attendees?.[index] || order.buyer,
          startDate: getEventStartDate(order.event),
          state: order.ticketStatuses?.[index] || "Aktif",
        }))
      ),
    [orders]
  );

  const isPastTicket = (ticket) =>
    Boolean(nowMs > 0 && ticket.startDate && ticket.startDate.getTime() < nowMs);

  const filterByTab = (list, targetTab) =>
    list.filter((ticket) => {
      if (targetTab === "Sudah dipakai") return ticket.state === "Sudah dipakai";
      if (targetTab === "Lewat") return ticket.state !== "Aktif" || isPastTicket(ticket);
      return ticket.state === "Aktif" && !isPastTicket(ticket);
    });

  const visible = filterByTab(tickets, tab);

  const tabCounts = {
    "Akan datang": filterByTab(tickets, "Akan datang").length,
    "Sudah dipakai": filterByTab(tickets, "Sudah dipakai").length,
    Lewat: filterByTab(tickets, "Lewat").length,
  };

  const handleCopyCode = async (code) => {
    if (!code) return;
    try {
      await navigator.clipboard.writeText(String(code));
      setCopiedCode(code);
      notify.toast("Kode tiket disalin.");
      window.setTimeout(() => {
        setCopiedCode((prev) => (prev === code ? "" : prev));
      }, 1800);
    } catch {
      notify.info(`Kode tiket: ${code}`);
    }
  };

  const updateHolder = async (ticket) => {
    const name = (holderNames[ticket.code] ?? ticket.attendee?.name ?? "").trim();
    if (!name) return notify.error("Isi nama pemegang tiket terlebih dahulu.");
    setSavingCode(ticket.code);
    try {
      const itemPesananId = ticket.attendee?.itemPesananId;
      const isServerTicket = Boolean(
        itemPesananId && getToken() && /^\d+$/.test(String(itemPesananId))
      );
      if (isServerTicket) {
        const sameItemTickets = (ticket.order.ticketItems || []).filter(
          (item) => item.itemPesananId === itemPesananId
        );
        const pemegang = sameItemTickets.map((item) => ({
          nama:
            item.code === ticket.code
              ? name
              : (holderNames[item.code] ?? item.holder ?? "").trim(),
        }));
        await updateBuyerTicketHolders(itemPesananId, pemegang);
        const refreshed = await loadBuyerOrders(user?.email, {
          includeDetails: true,
          force: true,
        });
        setOrders(
          refreshed.filter((order) => ["paid", "DIBAYAR"].includes(order.status))
        );
        setEditingCode("");
        return notify.success("Nama pemegang tiket diperbarui.");
      }
      const saved = saveTicketHolder(ticket.order.id, ticket.index, name);
      if (saved) {
        const refreshed = await loadBuyerOrders(user?.email);
        setOrders(
          refreshed.filter((order) => ["paid", "DIBAYAR"].includes(order.status))
        );
      } else {
        setOrders((current) =>
          current.map((order) => {
            if (order.id !== ticket.order.id) return order;
            const attendees = [...(order.attendees || [])];
            attendees[ticket.index] = { ...(attendees[ticket.index] || {}), name };
            return { ...order, attendees };
          })
        );
      }
      setEditingCode("");
      return notify.success("Nama pemegang tiket diperbarui.");
    } catch (err) {
      return notify.error(
        err?.message || "Nama belum dapat disimpan. Coba lagi."
      );
    } finally {
      setSavingCode("");
    }
  };

  return (
    <div>
      {/* Header Dompet Tiket */}
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-black tracking-tight text-slate-950 sm:text-3xl">
            Tiket Saya
          </h1>
          <p className="mt-1 text-sm text-slate-500">
            Dompet e-ticket digitalmu — klik tiket untuk membuka QR Code check-in.
          </p>
        </div>
        <span className="inline-flex items-center gap-1.5 rounded-full bg-brand-50 px-3.5 py-1.5 text-xs font-extrabold text-brand-700 ring-1 ring-brand-200/70">
          <Ticket className="h-3.5 w-3.5" aria-hidden="true" />
          {tickets.length} tiket
        </span>
      </div>

      {/* Filter Tab Pill */}
      <div className="mt-6 flex gap-2 overflow-x-auto pb-1">
        {TABS.map((item) => {
          const active = tab === item;
          return (
            <button
              key={item}
              type="button"
              onClick={() => setTab(item)}
              className={`inline-flex shrink-0 items-center gap-2 rounded-full px-4 py-2 text-xs font-extrabold transition cursor-pointer ${
                active
                  ? "bg-brand-700 text-white shadow-sm shadow-brand-700/20"
                  : "bg-white text-slate-600 ring-1 ring-slate-200 hover:text-brand-700"
              }`}
            >
              <span>{item}</span>
              <span
                className={`rounded-full px-1.5 py-0.5 text-[10px] font-black tabular-nums ${
                  active ? "bg-white/20 text-white" : "bg-slate-100 text-slate-500"
                }`}
              >
                {tabCounts[item]}
              </span>
            </button>
          );
        })}
      </div>

      {/* Daftar Kartu Wallet Pass */}
      {loading ? (
        <div className="mt-6 grid gap-5 md:grid-cols-2">
          {[1, 2].map((item) => (
            <div
              key={item}
              className="h-72 animate-pulse rounded-[26px] border border-slate-200 bg-white"
            />
          ))}
        </div>
      ) : !visible.length ? (
        <div className="mt-6 rounded-3xl border border-dashed border-slate-300 bg-white p-10 text-center">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-brand-50 text-brand-600">
            <Ticket className="h-6 w-6" />
          </div>
          <h2 className="mt-4 text-base font-extrabold text-slate-900">
            Belum ada tiket {tab.toLowerCase()}
          </h2>
          <p className="mx-auto mt-1 max-w-sm text-sm text-slate-500">
            E-ticket acara yang sudah kamu bayar akan otomatis tersimpan rapi di dompet ini.
          </p>
          <Button href="/explore" size="sm" rounded="xl" className="mt-5">
            Jelajahi acara
          </Button>
        </div>
      ) : (
        <div className="mt-6 grid gap-5 md:grid-cols-2">
          {visible.map((ticket) => {
            const ev = ticket.order.event;
            const past = isPastTicket(ticket);
            const isCancelled = ev?.status === "CANCELLED" || ticket.state === "Dibatalkan";
            const isActive = ticket.state === "Aktif" && !past && !isCancelled;
            const badgeText = isCancelled
              ? "Dibatalkan"
              : ticket.state === "Aktif" && past
                ? "Kedaluwarsa"
                : ticket.state;

            const publicRec = ev?.slug ? findPublicRecord(ev.slug) : null;
            const posterSrc =
              ev?.image || ev?.poster || publicRec?.posterUrl || publicRec?.posterData || "";
            const dateText = ev?.startAt
              ? formatEventDateRange(ev, { short: true })
              : formatEventDate(ev);
            const locationText = ev?.venue || ev?.city || ev?.kota || "Lokasi menyusul";
            const holderName = ticket.attendee?.name || "Belum diisi";
            const isEditing = editingCode === ticket.code;
            const detailHref = `/dashboard-user/tiket/${encodeURIComponent(
              ticket.ticketId || ticket.code
            )}`;

            return (
              <article
                key={ticket.code}
                className="flex flex-col overflow-hidden rounded-[26px] border border-slate-200/90 bg-white shadow-sm transition hover:shadow-md"
              >
                {/* Header Pass — Banner Poster Acara (atau Gradasi Brand bila tanpa poster) */}
                <div
                  className={`relative overflow-hidden text-white ${
                    posterSrc
                      ? "aspect-21/10 flex flex-col justify-between p-4 sm:p-5"
                      : `px-5 pb-5 pt-4 ${
                          isCancelled
                            ? "bg-linear-to-br from-rose-700 via-rose-800 to-slate-900"
                            : isActive
                              ? "bg-linear-to-br from-brand-900 via-brand-800 to-indigo-700"
                              : "bg-linear-to-br from-slate-700 via-slate-700 to-slate-800"
                        }`
                  }`}
                >
                  {posterSrc ? (
                    <>
                      <Image
                        src={posterSrc}
                        alt={ev?.title || "Poster acara"}
                        fill
                        sizes="(max-width: 768px) 100vw, 480px"
                        unoptimized={!isOptimizableImageSrc(posterSrc)}
                        className={`object-cover ${
                          isActive ? "" : "grayscale opacity-80"
                        }`}
                      />
                      <div
                        aria-hidden="true"
                        className="pointer-events-none absolute inset-0 bg-linear-to-b from-slate-950/60 via-slate-950/20 to-slate-950/85"
                      />
                    </>
                  ) : (
                    <div
                      aria-hidden="true"
                      className="pointer-events-none absolute -right-10 -top-10 h-32 w-32 rounded-full bg-white/10 blur-2xl"
                    />
                  )}

                  <div className="relative flex items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-1 rounded-full bg-slate-950/40 px-2.5 py-0.5 text-[10px] font-extrabold uppercase tracking-wider text-white ring-1 ring-white/25 backdrop-blur-xs">
                      <Ticket className="h-3 w-3" aria-hidden="true" />
                      Tiket {ticket.index + 1} · {ticket.order.ticketTypeName || "Tiket"}
                    </span>
                    <span
                      className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-[10px] font-extrabold backdrop-blur-xs ${
                        isActive
                          ? "bg-emerald-500/85 text-white ring-1 ring-emerald-200/50"
                          : isCancelled
                            ? "bg-rose-600/85 text-white ring-1 ring-rose-200/50"
                            : "bg-slate-900/75 text-slate-100 ring-1 ring-white/20"
                      }`}
                    >
                      <span
                        className={`h-1.5 w-1.5 rounded-full ${
                          isActive
                            ? "bg-emerald-100"
                            : isCancelled
                              ? "bg-rose-100"
                              : "bg-slate-300"
                        }`}
                        aria-hidden="true"
                      />
                      {badgeText}
                    </span>
                  </div>

                  <div className={`relative ${posterSrc ? "pt-4" : "mt-3.5"}`}>
                    <h2 className="line-clamp-2 text-base font-black leading-snug text-white drop-shadow-xs sm:text-lg">
                      {ev?.title || "Acara"}
                    </h2>
                    <div className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-white/90 drop-shadow-xs">
                      <span className="inline-flex items-center gap-1">
                        <Calendar className="h-3 w-3 text-white/80" aria-hidden="true" />
                        {dateText}
                      </span>
                      <span className="inline-flex items-center gap-1">
                        <Clock className="h-3 w-3 text-white/80" aria-hidden="true" />
                        {ev?.time || "Menyusul"}
                      </span>
                    </div>
                  </div>
                </div>

                {/* Garis Sobekan Halus */}
                <div className="relative flex items-center px-5" aria-hidden="true">
                  <span className="absolute -left-2.5 h-5 w-5 rounded-full border border-slate-200/80 bg-[#F4F6F9]" />
                  <div className="w-full border-t border-dashed border-slate-200" />
                  <span className="absolute -right-2.5 h-5 w-5 rounded-full border border-slate-200/80 bg-[#F4F6F9]" />
                </div>

                {/* Body Pass Putih Bersih */}
                <div className="flex flex-1 flex-col justify-between p-5 pt-4">
                  <div className="space-y-3">
                    {ev?.status === "CANCELLED" && (
                      <p className="rounded-xl bg-rose-50 px-3 py-2 text-xs font-bold text-rose-800">
                        Acara dibatalkan. Ajukan refund lewat menu Refund &amp; Bantuan.
                      </p>
                    )}

                    <div className="flex items-center gap-2 text-xs text-slate-600">
                      <MapPin className="h-3.5 w-3.5 shrink-0 text-slate-400" aria-hidden="true" />
                      <span className="truncate font-semibold">{locationText}</span>
                    </div>

                    {/* Pemegang Tiket (Ringkas + Toggle Ubah Inline) */}
                    <div className="rounded-2xl border border-slate-200/80 bg-slate-50/70 px-3.5 py-2.5">
                      {isEditing ? (
                        <div className="space-y-2">
                          <label className="block text-[10px] font-bold uppercase tracking-wider text-slate-400">
                            Ubah Nama Pemegang Tiket
                            <input
                              value={holderNames[ticket.code] ?? holderName}
                              onChange={(event) =>
                                setHolderNames((current) => ({
                                  ...current,
                                  [ticket.code]: event.target.value,
                                }))
                              }
                              maxLength={150}
                              placeholder="Masukkan nama lengkap"
                              className="mt-1 h-9 w-full rounded-xl border border-slate-300 bg-white px-3 text-xs font-semibold text-slate-800 outline-none focus:border-brand-500 focus:ring-2 focus:ring-brand-100"
                            />
                          </label>
                          <div className="flex items-center justify-end gap-1.5">
                            <button
                              type="button"
                              onClick={() => setEditingCode("")}
                              className="inline-flex h-8 items-center gap-1 rounded-lg px-2.5 text-[11px] font-bold text-slate-500 hover:bg-slate-200/70 cursor-pointer"
                            >
                              <X className="h-3 w-3" />
                              Batal
                            </button>
                            <Button
                              size="sm"
                              variant="primary"
                              rounded="lg"
                              isLoading={savingCode === ticket.code}
                              onClick={() => updateHolder(ticket)}
                              className="h-8 px-3 text-[11px]"
                            >
                              Simpan
                            </Button>
                          </div>
                        </div>
                      ) : (
                        <div className="flex items-center justify-between gap-2">
                          <div className="min-w-0">
                            <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                              Pemegang Tiket
                            </p>
                            <p className="mt-0.5 flex items-center gap-1.5 truncate text-xs font-extrabold text-slate-900">
                              <User className="h-3.5 w-3.5 shrink-0 text-brand-500" aria-hidden="true" />
                              <span className="truncate">{holderName}</span>
                            </p>
                          </div>
                          {ticket.state === "Aktif" && !isCancelled && (
                            <button
                              type="button"
                              onClick={() => {
                                setHolderNames((prev) => ({
                                  ...prev,
                                  [ticket.code]: prev[ticket.code] ?? holderName,
                                }));
                                setEditingCode(ticket.code);
                              }}
                              className="inline-flex shrink-0 items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-[11px] font-bold text-slate-600 transition hover:border-brand-300 hover:text-brand-700 cursor-pointer"
                            >
                              <Pencil className="h-3 w-3" />
                              Ubah
                            </button>
                          )}
                        </div>
                      )}
                    </div>

                    {/* Kode Tiket + Salin */}
                    <div className="flex items-center justify-between gap-2 rounded-xl bg-slate-50 px-3 py-2 text-[11px]">
                      <span className="truncate font-mono font-bold text-slate-600">
                        {ticket.code}
                      </span>
                      <button
                        type="button"
                        onClick={() => handleCopyCode(ticket.code)}
                        className="inline-flex shrink-0 items-center gap-1 text-[10px] font-bold text-slate-500 transition hover:text-brand-700 cursor-pointer"
                        title="Salin kode tiket"
                      >
                        {copiedCode === ticket.code ? (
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
                  </div>

                  {/* CTA Utama Buka E-Ticket & QR */}
                  <Link
                    href={detailHref}
                    className={`mt-4 flex h-11 w-full items-center justify-center gap-2 rounded-xl text-xs font-extrabold transition ${
                      isActive
                        ? "bg-brand-700 text-white shadow-sm shadow-brand-700/20 hover:bg-brand-800"
                        : "bg-slate-100 text-slate-700 hover:bg-slate-200"
                    }`}
                  >
                    <QrCode className="h-4 w-4" aria-hidden="true" />
                    <span>{isActive ? "Buka E-Ticket & QR" : "Lihat Detail Tiket"}</span>
                    <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                  </Link>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}
