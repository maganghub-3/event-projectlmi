"use client";

import { useEffect, useState } from "react";
import { useParams } from "next/navigation";
import Link from "next/link";
import {
  ArrowLeft,
  Calendar,
  CalendarPlus,
  Check,
  CheckCircle2,
  Clock,
  Copy,
  Download,
  HelpCircle,
  MapPin,
  Navigation,
  Sparkles,
  Ticket,
  User,
} from "lucide-react";
import { QRCodeSVG } from "qrcode.react";
import Button from "@/components/ui/button";
import Icon from "@/app/landing/Icon";
import notify from "@/lib/sweetalert";
import { useRequireRole } from "@/lib/useRequireRole";
import { getToken } from "@/lib/authClient";
import { BRAND } from "@/constants/brand";
import { formatEventDateRange } from "@/features/events/api";
import {
  formatEventDate,
  loadBuyerOrders,
  loadBuyerTicketDetail,
} from "../../_data/orders";
import { findPublicRecord } from "@/lib/public-event-store";
import { getStoredOrganizationSnapshot } from "@/app/dashboard-eo/_data/eo-dashboard-data";

export default function BuyerTicketDetailPage() {
  const { code } = useParams();
  const { user } = useRequireRole("buyer");
  const [ticket, setTicket] = useState(null);
  const [loading, setLoading] = useState(true);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    let active = true;
    async function load() {
      try {
        const rawParam = String(code || "");
        if (getToken() && /^\d+$/.test(rawParam)) {
          const detail = await loadBuyerTicketDetail(rawParam);
          if (detail) {
            if (active) setTicket({ ...detail, index: 0 });
            return;
          }
        }

        const orders = await loadBuyerOrders(user?.email);
        let found = null;
        for (const order of orders) {
          const index = (order.tickets || []).indexOf(rawParam);
          const idIndex = (order.ticketIds || []).findIndex(
            (ticketId) => String(ticketId) === rawParam
          );
          if (index >= 0 || idIndex >= 0) {
            const ticketIndex = index >= 0 ? index : idIndex;
            found = {
              order,
              index: ticketIndex,
              attendee: order.attendees?.[ticketIndex] || order.buyer,
              code: order.tickets[ticketIndex],
              id: order.ticketIds?.[ticketIndex],
              status: order.ticketStatuses?.[ticketIndex],
            };
            break;
          }
        }
        if (found?.id && getToken() && /^\d+$/.test(String(found.id))) {
          const detail = await loadBuyerTicketDetail(found.id);
          if (detail) {
            found = {
              ...found,
              ...detail,
              index: found.index,
            };
          }
        }
        if (active) setTicket(found);
      } catch {
        if (active) setTicket(null);
      } finally {
        if (active) setLoading(false);
      }
    }
    load();
    return () => {
      active = false;
    };
  }, [user, code]);

  const addCalendar = () => {
    if (!ticket?.order?.event && !ticket?.event) return;
    const ev = ticket.event || ticket.order.event;
    const start = ev.startAt ? new Date(ev.startAt) : null;
    const date = start ? start.toISOString().slice(0, 10).replaceAll("-", "") : "";
    const ics = [
      "BEGIN:VCALENDAR",
      "VERSION:2.0",
      "BEGIN:VEVENT",
      `DTSTART;VALUE=DATE:${date}`,
      `SUMMARY:${ev.title}`,
      `LOCATION:${ev.venue || ev.city || ""}`,
      "END:VEVENT",
      "END:VCALENDAR",
    ].join("\r\n");
    const url = URL.createObjectURL(
      new Blob([ics], { type: "text/calendar;charset=utf-8" })
    );
    const link = document.createElement("a");
    link.href = url;
    link.download = `${(ev.slug || "acara").slice(0, 40)}.ics`;
    link.click();
    URL.revokeObjectURL(url);
    notify.toast("File kalender acara diunduh.");
  };

  const handleCopyCode = async () => {
    if (!ticket?.code) return;
    try {
      await navigator.clipboard.writeText(String(ticket.code));
      setCopied(true);
      notify.toast("Kode tiket disalin.");
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      notify.info(`Kode tiket: ${ticket.code}`);
    }
  };

  const handlePrintPdf = async () => {
    const imgs = Array.from(
      document.querySelectorAll(".eticket-print-card img")
    );
    await Promise.all(
      imgs.map((img) =>
        img.complete
          ? img.decode?.().catch(() => null)
          : new Promise((resolve) => {
              img.addEventListener("load", resolve, { once: true });
              img.addEventListener("error", resolve, { once: true });
            })
      )
    );
    window.print();
  };

  if (loading) {
    return (
      <div className="mx-auto max-w-110 space-y-4">
        <div className="h-5 w-36 animate-pulse rounded-lg bg-slate-200" />
        <div className="h-135 animate-pulse rounded-[28px] bg-white shadow-sm" />
      </div>
    );
  }

  if (!ticket) {
    return (
      <div className="mx-auto max-w-110">
        <Link
          href="/dashboard-user/tiket"
          className="inline-flex items-center gap-1.5 text-sm font-bold text-brand-700 hover:underline"
        >
          <ArrowLeft className="h-4 w-4" />
          Kembali ke Tiket Saya
        </Link>
        <div className="mt-5 rounded-3xl border border-slate-200 bg-white p-8 text-center shadow-xs">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-slate-100 text-slate-400">
            <Ticket className="h-6 w-6" />
          </div>
          <h1 className="mt-4 text-lg font-extrabold text-slate-900">
            Tiket tidak ditemukan
          </h1>
          <p className="mt-1.5 text-sm text-slate-500">
            Tiket ini tidak tersedia untuk akunmu atau sudah dihapus.
          </p>
          <Button href="/dashboard-user/tiket" size="sm" rounded="xl" className="mt-5">
            Lihat Semua Tiket
          </Button>
        </div>
      </div>
    );
  }

  const event = ticket.event || ticket.order?.event;
  const status = ["TERPAKAI", "used", "Sudah dipakai"].includes(ticket.status)
    ? "Sudah dipakai"
    : ["DIBATALKAN", "cancelled", "Dibatalkan"].includes(ticket.status)
      ? "Dibatalkan"
      : ticket.status === "Di-refund"
        ? "Di-refund"
        : ["VALID", "valid", "Aktif"].includes(ticket.status)
          ? "Aktif"
          : "Kedaluwarsa";

  const isActive = status === "Aktif" && event?.status !== "CANCELLED";
  const isCancelled = status === "Dibatalkan" || event?.status === "CANCELLED";

  const publicRec = event?.slug ? findPublicRecord(event.slug) : null;
  const orgSnap = publicRec?.penyelenggaraId
    ? getStoredOrganizationSnapshot(publicRec.penyelenggaraId)
    : null;
  const posterSrc =
    event?.image || event?.poster || publicRec?.posterUrl || publicRec?.posterData || "";
  const directEmail = publicRec?.contactEmail || orgSnap?.publicEmail || "";
  const directWhatsapp = publicRec?.contactWhatsapp || orgSnap?.whatsapp || "";
  const directRole = publicRec?.contactRole || "Panitia";
  const directName = publicRec?.contactPersonName || "";

  const dateText = event?.startAt
    ? formatEventDateRange(event, { short: true })
    : formatEventDate(event);
  const timeText = event?.time || "Menyusul";
  const locationText =
    [event?.venue, event?.city || event?.kota]
      .filter((v, i, arr) => v && arr.indexOf(v) === i)
      .join(", ") || "Lokasi menyusul";
  const ticketTypeName = ticket.type || ticket.order?.ticketTypeName || "Tiket";
  const holderName = ticket.holder || ticket.attendee?.name || "Belum diisi";
  const orderNumber = ticket.order?.number || "";
  const organizerName =
    event?.organizerName || orgSnap?.name || publicRec?.organizerName || "";
  const rawIdentity = String(
    ticket.identityNumber || ticket.attendee?.identityNumber || ""
  ).trim();
  const maskedIdentity =
    rawIdentity.length > 6
      ? `${rawIdentity.slice(0, 4)}${"•".repeat(
          Math.min(8, Math.max(2, rawIdentity.length - 8))
        )}${rawIdentity.slice(-4)}`
      : rawIdentity;

  return (
    <div className="mx-auto max-w-110">
      {/* Navigasi atas (tersembunyi saat print PDF) */}
      <div className="mb-4 flex items-center justify-between gap-3 print:hidden">
        <Link
          href="/dashboard-user/tiket"
          className="inline-flex items-center gap-1.5 text-xs font-bold text-brand-700 hover:underline sm:text-sm"
        >
          <ArrowLeft className="h-4 w-4" />
          Kembali ke Tiket Saya
        </Link>
      </div>

      {event?.status === "CANCELLED" && (
        <div className="mb-4 rounded-2xl border border-rose-200 bg-rose-50 p-4 text-xs font-semibold text-rose-800 print:hidden">
          Acara dibatalkan oleh penyelenggara. Ajukan pengembalian dana melalui menu{" "}
          <Link href="/dashboard-user/bantuan" className="underline">
            Refund &amp; Bantuan
          </Link>
          .
        </div>
      )}

      {/* KARTU WALLET PASS (Apple / Google Wallet Minimalis dengan Banner Poster Acara) */}
      <article className="eticket-print-card overflow-hidden rounded-[28px] border border-slate-200/90 bg-white shadow-xl shadow-brand-950/10 print:break-inside-avoid print:rounded-2xl print:border-slate-300 print:shadow-none">
        {/* Bagian Atas — Banner Poster Acara (atau Gradasi Brand bila tanpa poster) */}
        <div
          className={`relative overflow-hidden text-white ${
            posterSrc
              ? "flex h-56 flex-col justify-between p-5 sm:h-60"
              : `px-6 pb-6 pt-5 ${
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
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={posterSrc}
                alt={event?.title || "Poster acara"}
                loading="eager"
                decoding="sync"
                className={`absolute inset-0 h-full w-full object-cover ${
                  isActive ? "" : "grayscale opacity-80"
                }`}
              />
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-0 bg-linear-to-b from-slate-950/65 via-slate-950/20 to-slate-950/85"
              />
            </>
          ) : (
            <div
              aria-hidden="true"
              className="pointer-events-none absolute -right-10 -top-12 h-40 w-40 rounded-full bg-white/10 blur-2xl"
            />
          )}

          {/* Top bar: Brand + Status Pill */}
          <div className="relative flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <span className="flex h-7 w-7 items-center justify-center rounded-xl bg-slate-950/35 ring-1 ring-white/25 backdrop-blur-xs">
                <Ticket className="h-3.5 w-3.5 text-white" aria-hidden="true" />
              </span>
              <div className="leading-tight drop-shadow-xs">
                <p className="text-[10px] font-black uppercase tracking-[0.16em] text-white">
                  {BRAND.name}
                </p>
                <p className="text-[10px] font-semibold text-white/80">E-Ticket Pass</p>
              </div>
            </div>

            <span
              className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-[11px] font-extrabold backdrop-blur-xs ${
                isActive
                  ? "bg-emerald-500/85 text-white ring-1 ring-emerald-200/50"
                  : isCancelled
                    ? "bg-rose-600/85 text-white ring-1 ring-rose-200/50"
                    : "bg-slate-900/75 text-slate-100 ring-1 ring-white/25"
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
              {status}
            </span>
          </div>

          {/* Judul Acara, Jenis Tiket & Penyelenggara */}
          <div className={`relative ${posterSrc ? "pt-6" : "mt-5"}`}>
            <span className="inline-flex items-center rounded-full bg-white/20 px-2.5 py-0.5 text-[10px] font-extrabold uppercase tracking-wider text-white ring-1 ring-white/25 backdrop-blur-xs">
              {ticketTypeName}
            </span>
            <h1 className="mt-2 text-xl font-black leading-snug tracking-tight text-white drop-shadow-xs">
              {event?.title || "Acara"}
            </h1>
            {organizerName && (
              <p className="mt-0.5 text-[11px] font-semibold text-white/80 drop-shadow-xs">
                Diselenggarakan oleh {organizerName}
              </p>
            )}
          </div>
        </div>

        {/* Bagian Tengah — Metadata Ringkas & Bersih */}
        <div className="px-6 py-5">
          <dl className="grid grid-cols-2 gap-x-4 gap-y-4">
            <div>
              <dt className="flex items-center gap-1 text-[10px] font-bold uppercase tracking-wider text-slate-400">
                <Calendar className="h-3 w-3 text-brand-500" aria-hidden="true" />
                Tanggal
              </dt>
              <dd className="mt-1 text-xs font-extrabold text-slate-900 sm:text-sm">
                {dateText}
              </dd>
            </div>

            <div>
              <dt className="flex items-center gap-1 text-[10px] font-bold uppercase tracking-wider text-slate-400">
                <Clock className="h-3 w-3 text-brand-500" aria-hidden="true" />
                Waktu
              </dt>
              <dd className="mt-1 text-xs font-extrabold text-slate-900 sm:text-sm">
                {timeText}
              </dd>
            </div>

            <div className="col-span-2">
              <dt className="flex items-center gap-1 text-[10px] font-bold uppercase tracking-wider text-slate-400">
                <MapPin className="h-3 w-3 text-brand-500" aria-hidden="true" />
                Lokasi Acara
              </dt>
              <dd className="mt-1 text-xs font-bold leading-snug text-slate-800 sm:text-sm">
                {locationText}
              </dd>
            </div>

            <div>
              <dt className="flex items-center gap-1 text-[10px] font-bold uppercase tracking-wider text-slate-400">
                <User className="h-3 w-3 text-brand-500" aria-hidden="true" />
                Pemegang Tiket
              </dt>
              <dd className="mt-1 truncate text-xs font-extrabold text-slate-900 sm:text-sm">
                {holderName}
              </dd>
              {maskedIdentity && (
                <p className="mt-0.5 font-mono text-[10px] font-semibold text-slate-400">
                  ID: {maskedIdentity}
                </p>
              )}
            </div>

            <div>
              <dt className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                {orderNumber ? "No. Pesanan" : "Nomor Tiket"}
              </dt>
              <dd className="mt-1 truncate font-mono text-xs font-bold text-slate-700">
                {orderNumber || `Tiket #${ticket.index + 1}`}
              </dd>
            </div>
          </dl>
        </div>

        {/* Garis Sobekan Wallet (Notch Kiri-Kanan) */}
        <div className="relative flex items-center px-6" aria-hidden="true">
          <span className="absolute -left-3 h-6 w-6 rounded-full border border-slate-200/80 bg-[#F4F6F9] print:border-slate-300 print:bg-white" />
          <div className="w-full border-t-2 border-dashed border-slate-200" />
          <span className="absolute -right-3 h-6 w-6 rounded-full border border-slate-200/80 bg-[#F4F6F9] print:border-slate-300 print:bg-white" />
        </div>

        {/* Bagian Bawah — Zona QR Check-in */}
        <div className="px-6 pb-6 pt-5 text-center">
          {status === "Sudah dipakai" && (
            <div className="mb-3 flex justify-center">
              <span className="inline-flex items-center gap-1.5 rounded-full border border-slate-200 bg-slate-100 px-3 py-1 text-[11px] font-extrabold text-slate-700">
                <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600" aria-hidden="true" />
                Tiket Sudah Dipakai (Check-in Selesai)
              </span>
            </div>
          )}

          {ticket.code && !isCancelled ? (
            <div
              className={`mx-auto inline-flex rounded-2xl border bg-white p-3.5 shadow-xs ${
                isActive ? "border-slate-200/90" : "border-slate-200 opacity-85"
              }`}
            >
              <QRCodeSVG value={ticket.code} size={184} level="M" includeMargin={false} />
            </div>
          ) : (
            <div className="mx-auto grid h-44 w-44 place-items-center rounded-2xl border-2 border-dashed border-slate-200 bg-slate-50 text-slate-400">
              <div>
                <Ticket className="mx-auto h-8 w-8" />
                <span className="mt-2 block text-[11px] font-bold">
                  QR tidak tersedia
                </span>
              </div>
            </div>
          )}

          {ticket.code && (
            <div className="mt-4 flex items-center justify-center gap-2">
              <p className="rounded-xl bg-slate-100 px-3 py-1.5 font-mono text-xs font-extrabold tracking-wider text-slate-800">
                {ticket.code}
              </p>
              <button
                type="button"
                onClick={handleCopyCode}
                className="inline-flex h-8 w-8 items-center justify-center rounded-xl border border-slate-200 bg-white text-slate-600 transition hover:border-brand-300 hover:text-brand-700 cursor-pointer print:hidden"
                title="Salin kode tiket"
                aria-label="Salin kode tiket"
              >
                {copied ? (
                  <Check className="h-3.5 w-3.5 text-emerald-600" />
                ) : (
                  <Copy className="h-3.5 w-3.5" />
                )}
              </button>
            </div>
          )}

          <p className="mt-3 text-[11px] leading-relaxed text-slate-400">
            {isActive
              ? "Naikkan kecerahan layar dan tunjukkan QR ini ke petugas saat check-in."
              : status === "Sudah dipakai"
                ? "Tiket ini sudah tercatat check-in. QR tetap ditampilkan sebagai bukti & verifikasi panitia."
                : "Tiket ini sudah tidak aktif digunakan untuk check-in."}
          </p>
        </div>
      </article>

      {/* TOMBOL AKSI DI LUAR KARTU (agar pass bersih saat screenshot & disembunyikan saat print PDF) */}
      <div className="mt-4 space-y-2.5 print:hidden">
        <div className="grid grid-cols-2 gap-2.5">
          <Button
            type="button"
            variant="primary"
            rounded="xl"
            onClick={handlePrintPdf}
            leftIcon={<Download className="h-4 w-4" />}
            className="h-11 text-xs font-extrabold"
          >
            Unduh PDF
          </Button>
          <Button
            type="button"
            variant="outline"
            rounded="xl"
            onClick={addCalendar}
            leftIcon={<CalendarPlus className="h-4 w-4" />}
            className="h-11 bg-white text-xs font-bold"
          >
            Simpan Kalender
          </Button>
        </div>

        <div className={`grid gap-2.5 ${event?.mapUrl ? "grid-cols-2" : "grid-cols-1"}`}>
          {event?.mapUrl && (
            <Button
              variant="outline"
              rounded="xl"
              href={event.mapUrl}
              target="_blank"
              rel="noopener noreferrer"
              leftIcon={<Navigation className="h-3.5 w-3.5" />}
              className="h-10 bg-white text-xs font-bold"
            >
              Petunjuk Arah
            </Button>
          )}
          <Button
            variant="outline"
            rounded="xl"
            href="/dashboard-user/bantuan"
            leftIcon={<HelpCircle className="h-3.5 w-3.5" />}
            className="h-10 bg-white text-xs font-bold"
          >
            Pusat Bantuan
          </Button>
        </div>

        {(directEmail || directWhatsapp) && (
          <section className="rounded-2xl border border-brand-100 bg-white p-4 text-xs shadow-2xs">
            <p className="font-extrabold text-brand-900">
              Kontak Langsung {directRole}
              {directName ? ` (${directName})` : ""}
            </p>
            <p className="mt-0.5 text-[11px] text-slate-500">
              Khusus untuk pemegang tiket yang sudah menyelesaikan pembayaran.
            </p>
            <div className="mt-2.5 flex flex-wrap gap-2">
              {directEmail && (
                <a
                  href={`mailto:${directEmail}`}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-slate-50 px-3 py-1.5 font-bold text-slate-700 ring-1 ring-slate-200 transition hover:text-brand-700"
                >
                  <Icon name="mail" className="h-3.5 w-3.5 text-brand-600" />
                  {directEmail}
                </a>
              )}
              {directWhatsapp && (
                <a
                  href={`https://wa.me/${String(directWhatsapp).replace(/\D/g, "")}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 rounded-xl bg-slate-50 px-3 py-1.5 font-bold text-slate-700 ring-1 ring-slate-200 transition hover:text-emerald-700"
                >
                  <Icon name="chat" className="h-3.5 w-3.5 text-emerald-600" />
                  {directWhatsapp}
                </a>
              )}
            </div>
          </section>
        )}
      </div>
    </div>
  );
}
