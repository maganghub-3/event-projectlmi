"use client";

import { useEffect, useMemo, useState } from "react";
import { useRequireRole } from "@/lib/useRequireRole";
import { getToken } from "@/lib/authClient";
import { saveTicketHolder } from "@/lib/booking-store";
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
  const [orders, setOrders] = useState([]);
  const [tab, setTab] = useState(TABS[0]);
  const [holderNames, setHolderNames] = useState({});

  useEffect(() => {
    let active = true;
    const refresh = () => loadBuyerOrders(user?.email, { includeDetails: true })
      .then((items) => { if (active) setOrders(items.filter((order) => ["paid", "DIBAYAR"].includes(order.status))); })
      .catch(() => {});
    refresh();
    window.addEventListener("storage", refresh);
    return () => { active = false; window.removeEventListener("storage", refresh); };
  }, [user]);

  const tickets = useMemo(() => orders.flatMap((order) => (order.tickets || []).map((code, index) => ({
    code,
    ticketId: order.ticketIds?.[index],
    order,
    index,
    attendee: order.attendees?.[index] || order.buyer,
    startDate: getEventStartDate(order.event),
    state: order.ticketStatuses?.[index] || "Aktif",
  }))), [orders]);

  const visible = tickets.filter((ticket) => {
    if (tab === "Sudah dipakai") return ticket.state === "Sudah dipakai";
    if (tab === "Lewat") return ticket.state !== "Aktif" || (ticket.startDate && ticket.startDate < new Date());
    return ticket.state === "Aktif" && (!ticket.startDate || ticket.startDate >= new Date());
  });
  const groups = visible.reduce((result, ticket) => {
    (result[ticket.order.id] ||= []).push(ticket);
    return result;
  }, {});

  const updateHolder = async (ticket) => {
    const name = (holderNames[ticket.code] ?? ticket.attendee?.name ?? "").trim();
    if (!name) return notify.error("Isi nama pemegang tiket terlebih dahulu.");
    const itemPesananId = ticket.attendee?.itemPesananId;
    const isServerTicket = Boolean(
      itemPesananId && getToken() && /^\d+$/.test(String(itemPesananId))
    );
    if (isServerTicket) {
      try {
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
        return notify.success("Nama pemegang tiket diperbarui.");
      } catch (err) {
        return notify.error(
          err?.message || "Nama belum dapat disimpan. Coba lagi."
        );
      }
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
    return notify.success("Nama pemegang tiket diperbarui.");
  };

  return <div>
    <div className="flex flex-wrap items-end justify-between gap-3">
      <div><h1 className="text-2xl font-black text-slate-950 sm:text-3xl">Tiket Saya</h1><p className="mt-2 text-sm text-slate-500">Tiket hanya tersedia setelah pembayaran berhasil.</p></div>
      <span className="text-sm font-bold text-brand-700">{tickets.length} tiket</span>
    </div>
    <div className="mt-6 flex gap-2 overflow-x-auto border-b border-slate-200">
      {TABS.map((item) => <button key={item} type="button" onClick={() => setTab(item)} className={`shrink-0 border-b-2 px-4 py-3 text-sm font-bold ${tab === item ? "border-brand-600 text-brand-700" : "border-transparent text-slate-500"}`}>{item}</button>)}
    </div>
    {!visible.length ? <div className="mt-6 rounded-3xl border border-dashed border-slate-300 bg-white p-8 text-center"><h2 className="font-extrabold text-slate-900">Belum ada tiket {tab.toLowerCase()}</h2><p className="mt-2 text-sm text-slate-500">Tiket acara yang sudah dibayar akan muncul di sini.</p><Button href="/#event" size="sm" className="mt-4">Jelajahi acara</Button></div> :
      <div className="mt-5 space-y-5">
        {Object.entries(groups).map(([orderId, group]) => <article key={orderId} className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
          <header className="border-b border-slate-100 bg-slate-50 px-5 py-4">
            <p className="text-xs font-bold uppercase tracking-wider text-brand-700">{group[0].order.bundleName || (group.length > 1 ? `Paket · ${group.length} tiket` : "Pesanan tiket")}</p>
            <h2 className="mt-1 font-extrabold text-slate-900">{group[0].order.event?.title || "Acara"}</h2>
            <p className="mt-1 text-xs text-slate-500">{formatEventDate(group[0].order.event)} · {group[0].order.event?.time || "Jam menyusul"} · {group[0].order.event?.venue || group[0].order.event?.city || "Lokasi menyusul"}</p>
            {group[0].order.event?.status === "CANCELLED" && <p className="mt-3 rounded-lg bg-rose-50 p-3 text-xs font-bold text-rose-800">Acara dibatalkan. Ajukan refund melalui menu Refund &amp; Bantuan.</p>}
          </header>
          <div className="divide-y divide-slate-100">{group.map((ticket) => <div key={ticket.code} className="p-5">
            <div className="flex flex-wrap items-start justify-between gap-3"><div><p className="text-xs font-bold text-brand-700">Tiket {ticket.index + 1} · {ticket.order.ticketTypeName || "Tiket"}</p><span className={`mt-1 inline-flex rounded-full px-3 py-1 text-xs font-bold ${ticket.state === "Aktif" ? "bg-emerald-50 text-emerald-700" : "bg-slate-100 text-slate-600"}`}>{ticket.state === "Aktif" && ticket.startDate && ticket.startDate < new Date() ? "Kedaluwarsa" : ticket.state}</span></div><Button href={`/dashboard-user/tiket/${encodeURIComponent(ticket.ticketId || ticket.code)}`} variant="secondary" size="sm">Detail tiket</Button></div>
            <div className="mt-4 grid gap-2 sm:grid-cols-[1fr_auto] sm:items-end"><label className="block text-xs font-bold text-slate-500">Nama pemegang tiket<input disabled={ticket.state !== "Aktif"} value={holderNames[ticket.code] ?? ticket.attendee?.name ?? ""} onChange={(event) => setHolderNames((current) => ({ ...current, [ticket.code]: event.target.value }))} maxLength={150} placeholder="Masukkan nama" className="mt-1 h-10 w-full rounded-lg border border-slate-200 px-3 text-sm font-normal text-slate-800 outline-none focus:border-brand-500 focus:ring-2 focus:ring-brand-100 disabled:bg-slate-100" /></label><Button disabled={ticket.state !== "Aktif"} size="sm" variant="outline" onClick={() => updateHolder(ticket)}>Simpan nama</Button></div>
            <p className="mt-3 rounded-lg bg-slate-50 px-3 py-2 font-mono text-xs text-slate-500">Kode tiket: {ticket.code}</p>
          </div>)}</div>
        </article>)}
      </div>}
  </div>;
}
