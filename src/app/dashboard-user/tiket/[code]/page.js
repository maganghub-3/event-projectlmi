"use client";

import { useEffect, useState } from "react";
import { useParams } from "next/navigation";
import Link from "next/link";
import Button from "@/components/ui/button";
import Icon from "@/app/landing/Icon";
import { QRCodeSVG } from "qrcode.react";
import { useRequireRole } from "@/lib/useRequireRole";
import { authFetch, getToken } from "@/lib/authClient";
import { loadBuyerOrders, formatEventDate, formatEventTime } from "../../_data/orders";
import { findPublicRecord } from "@/lib/public-event-store";
import { getOrganizationSnapshot } from "@/app/dashboard-eo/_data/eo-dashboard-data";

function eventFromApi(event) {
  return event ? { ...event, title: event.nama, venue: event.lokasi, startAt: event.mulaiPada, timezone: event.timezone || "Asia/Jakarta", time: formatEventTime(event.mulaiPada, event.timezone || "Asia/Jakarta") } : null;
}

export default function BuyerTicketDetailPage() {
  const { code } = useParams();
  const { user } = useRequireRole("buyer");
  const [ticket, setTicket] = useState(null);
  const [loading, setLoading] = useState(true);
  useEffect(() => {
    let active = true;
    async function load() {
      try {
        const orders = await loadBuyerOrders(user?.email);
        let found = null;
        for (const order of orders) {
          const index = (order.tickets || []).indexOf(String(code || ""));
          const idIndex = (order.ticketIds || []).findIndex((ticketId) => String(ticketId) === String(code || ""));
          if (index >= 0 || idIndex >= 0) {
            const ticketIndex = index >= 0 ? index : idIndex;
            found = { order, index: ticketIndex, attendee: order.attendees?.[ticketIndex] || order.buyer, code: order.tickets[ticketIndex], id: order.ticketIds?.[ticketIndex], status: order.ticketStatuses?.[ticketIndex] };
            break;
          }
        }
        if (found?.id && getToken() && /^\d+$/.test(String(found.id))) {
          const response = await authFetch(`/api/dashboard-user/tiket/${found.id}`, { cache: "no-store" });
          const result = await response.json();
          if (!response.ok) throw new Error(result.error || "Tiket tidak ditemukan.");
          found = { ...found, code: result.ticket.code, status: result.ticket.status, holder: result.ticket.holder, event: eventFromApi(result.ticket.event), type: result.ticket.type };
        }
        if (active) setTicket(found);
      } catch {
        if (active) setTicket(null);
      } finally {
        if (active) setLoading(false);
      }
    }
    load();
    return () => { active = false; };
  }, [user, code]);

  const addCalendar = () => {
    if (!ticket?.order.event) return;
    const event = ticket.event || ticket.order.event;
    const start = event.startAt ? new Date(event.startAt) : null;
    const date = start ? start.toISOString().slice(0, 10).replaceAll("-", "") : "";
    const ics = ["BEGIN:VCALENDAR", "VERSION:2.0", "BEGIN:VEVENT", `DTSTART;VALUE=DATE:${date}`, `SUMMARY:${event.title}`, `LOCATION:${event.venue || event.city || ""}`, "END:VEVENT", "END:VCALENDAR"].join("\r\n");
    const url = URL.createObjectURL(new Blob([ics], { type: "text/calendar;charset=utf-8" }));
    const link = document.createElement("a"); link.href = url; link.download = "acara.ics"; link.click(); URL.revokeObjectURL(url);
  };

  if (loading) return <div className="h-64 animate-pulse rounded-2xl bg-white" />;
  if (!ticket) return <div><Link href="/dashboard-user/tiket" className="text-sm font-bold text-brand-700">Kembali ke Tiket Saya</Link><div className="mt-6 rounded-2xl bg-white p-8 text-center"><h1 className="font-extrabold">Tiket tidak ditemukan</h1><p className="mt-2 text-sm text-slate-500">Tiket ini tidak tersedia untuk akunmu.</p></div></div>;

  const event = ticket.event || ticket.order.event;
  const status = ["TERPAKAI", "used", "Sudah dipakai"].includes(ticket.status) ? "Sudah dipakai" : ["DIBATALKAN", "cancelled", "Dibatalkan"].includes(ticket.status) ? "Dibatalkan" : ticket.status === "Di-refund" ? "Di-refund" : ["VALID", "valid", "Aktif"].includes(ticket.status) ? "Aktif" : "Kedaluwarsa";
  const publicRec = event?.slug ? findPublicRecord(event.slug) : null;
  const orgSnap = publicRec?.penyelenggaraId
    ? getOrganizationSnapshot(publicRec.penyelenggaraId)
    : null;
  const directEmail =
    publicRec?.contactEmail || orgSnap?.publicEmail || "";
  const directWhatsapp =
    publicRec?.contactWhatsapp || orgSnap?.whatsapp || "";
  const directRole = publicRec?.contactRole || "Panitia";
  const directName = publicRec?.contactPersonName || "";
  return <div className="mx-auto max-w-2xl">
    <Link href="/dashboard-user/tiket" className="text-sm font-bold text-brand-700">Kembali ke Tiket Saya</Link>
    {event?.status === "CANCELLED" && <div className="mt-5 rounded-2xl border border-rose-200 bg-rose-50 p-4 text-sm font-semibold text-rose-800">Acara dibatalkan. Ajukan refund melalui menu Refund &amp; Bantuan.</div>}
    <article className="mt-5 overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-sm">
      <div className="bg-brand-700 p-6 text-white"><p className="text-xs font-bold uppercase tracking-widest text-white/70">Tiket {ticket.index + 1}</p><h1 className="mt-2 text-2xl font-black">{event?.title || "Acara"}</h1><p className="mt-2 text-sm text-white/80">{formatEventDate(event)} · {event?.time || "Jam menyusul"}</p></div>
      <div className="p-5 sm:p-7">
        <div className="rounded-2xl border border-slate-200 bg-white p-6 text-center">
          {ticket.code && status === "Aktif" && event?.status !== "CANCELLED" ? <div className="mx-auto grid h-52 w-52 place-items-center rounded-xl bg-white p-3"><QRCodeSVG value={ticket.code} size={192} level="M" includeMargin /></div> : <span className="mx-auto grid h-48 w-48 place-items-center rounded-xl border-2 border-dashed border-slate-200 bg-white text-brand-700"><span><Icon name="ticket" className="mx-auto h-10 w-10" /><span className="mt-2 block text-xs font-bold">QR tidak tersedia</span></span></span>}
          {ticket.code && <p className="mt-4 font-mono text-sm font-black tracking-wider text-slate-900">{ticket.code}</p>}
          <p className="mt-3 text-xs leading-relaxed text-slate-500">{status === "Aktif" ? "Naikkan kecerahan layar sebelum menunjukkan tiket kepada petugas." : "Tiket ini sudah tidak aktif untuk check-in."}</p>
        </div>
        <dl className="mt-5 grid grid-cols-2 gap-4 text-sm"><div><dt className="text-xs text-slate-500">Jenis tiket</dt><dd className="mt-1 font-bold">{ticket.type || ticket.order.ticketTypeName || "Tiket"}</dd></div><div><dt className="text-xs text-slate-500">Nama pemegang</dt><dd className="mt-1 font-bold">{ticket.holder || ticket.attendee?.name || "Belum diisi"}</dd></div><div><dt className="text-xs text-slate-500">Lokasi</dt><dd className="mt-1 font-bold">{event?.venue || event?.kota || "Menyusul"}</dd></div><div><dt className="text-xs text-slate-500">Status</dt><dd className={`mt-1 font-bold ${status === "Aktif" ? "text-emerald-700" : "text-slate-600"}`}>{status}</dd></div></dl>
        {(directEmail || directWhatsapp) && (
          <div className="mt-5 rounded-2xl border border-brand-100 bg-brand-50/50 p-4 text-xs">
            <p className="font-extrabold text-brand-900">
              Kontak Langsung {directRole}{directName ? ` (${directName})` : ""}
            </p>
            <p className="mt-0.5 text-[11px] text-slate-500">
              Hanya tampil untuk pemegang tiket yang sudah menyelesaikan pembayaran.
            </p>
            <div className="mt-2.5 flex flex-wrap gap-2">
              {directEmail && (
                <a href={`mailto:${directEmail}`} className="inline-flex items-center gap-1.5 rounded-xl bg-white px-3 py-1.5 font-bold text-slate-700 ring-1 ring-slate-200 hover:text-brand-700">
                  <Icon name="mail" className="h-3.5 w-3.5 text-brand-600" />
                  {directEmail}
                </a>
              )}
              {directWhatsapp && (
                <a href={`https://wa.me/${String(directWhatsapp).replace(/\D/g, "")}`} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1.5 rounded-xl bg-white px-3 py-1.5 font-bold text-slate-700 ring-1 ring-slate-200 hover:text-emerald-700">
                  <Icon name="chat" className="h-3.5 w-3.5 text-emerald-600" />
                  {directWhatsapp}
                </a>
              )}
            </div>
          </div>
        )}
        <div className="mt-6 grid gap-2 sm:grid-cols-2"><Button variant="secondary" onClick={() => window.print()}>Unduh PDF</Button><Button variant="outline" onClick={addCalendar}>Tambahkan ke kalender</Button>{event?.mapUrl && <Button variant="outline" href={event.mapUrl}>Buka peta</Button>}<Button variant="outline" href="/dashboard-user/bantuan">Hubungi penyelenggara</Button></div>
      </div>
    </article>
  </div>;
}
