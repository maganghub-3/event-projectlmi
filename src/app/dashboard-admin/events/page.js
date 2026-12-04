"use client";

import { useState } from "react";
import Link from "next/link";
import Icon from "@/app/landing/Icon";
import { FormSelect } from "@/components/ui/form-select";
import notify from "@/lib/sweetalert";
import {
  appendAuditLog,
  formatRupiah,
  useAdminStore,
} from "@/data/admin-dashboard-store";

const STATUS_BADGE = {
  PENDING_REVIEW: { label: "Menunggu Review", cls: "bg-amber-100 text-amber-800" },
  PUBLISHED: { label: "Dipublikasi", cls: "bg-emerald-100 text-emerald-800" },
  DRAFT: { label: "Draf", cls: "bg-slate-100 text-slate-600" },
  ENDED: { label: "Berakhir", cls: "bg-slate-200 text-slate-700" },
  CANCELLED: { label: "Ditolak / Batal", cls: "bg-rose-100 text-rose-700" },
};

export default function AdminEventsPage() {
  const { data, update } = useAdminStore();
  const [statusFilter, setStatusFilter] = useState("ALL");
  const [search, setSearch] = useState("");

  const events = data.events || [];
  const pendingCount = events.filter((e) => e.status === "PENDING_REVIEW").length;
  const publishedCount = events.filter((e) => e.status === "PUBLISHED").length;
  const featuredCount = events.filter((e) => e.featured).length;

  const filtered = events.filter((ev) => {
    const q = search.trim().toLowerCase();
    const matchQuery =
      !q ||
      ev.title.toLowerCase().includes(q) ||
      ev.organizerName.toLowerCase().includes(q) ||
      ev.city.toLowerCase().includes(q) ||
      ev.category.toLowerCase().includes(q);
    const matchStatus =
      statusFilter === "ALL" ||
      (statusFilter === "FEATURED" ? ev.featured : ev.status === statusFilter);
    return matchQuery && matchStatus;
  });

  const handlePublish = async (ev) => {
    const confirmed = await notify.confirm({
      title: "Publikasikan Event?",
      text: `"${ev.title}" oleh ${ev.organizerName} akan langsung tampil di halaman publik LMI Event.`,
      confirmText: "Ya, Publikasikan",
      cancelText: "Batal",
    });
    if (!confirmed) return;

    update((prev) => ({
      ...prev,
      events: prev.events.map((item) =>
        item.id === ev.id ? { ...item, status: "PUBLISHED" } : item
      ),
      auditLogs: appendAuditLog(prev, {
        action: "PUBLIKASI_EVENT",
        entity: "Event",
        target: ev.title,
        detail: `Menyetujui dan mempublikasikan event "${ev.title}" milik ${ev.organizerName}.`,
      }),
    }));
    notify.success(`Event "${ev.title}" berhasil dipublikasikan.`);
  };

  const handleTakedownOrReject = async (ev) => {
    const isReview = ev.status === "PENDING_REVIEW";
    const confirmed = await notify.confirm({
      title: isReview ? "Tolak Pengajuan Event?" : "Takedown Event?",
      text: isReview
        ? `Event "${ev.title}" akan ditolak dan tidak dipublikasikan.`
        : `Event "${ev.title}" akan diturunkan dari daftar publik dan penjualannya dihentikan.`,
      confirmText: isReview ? "Tolak Event" : "Takedown Event",
      cancelText: "Batal",
      danger: true,
    });
    if (!confirmed) return;

    update((prev) => ({
      ...prev,
      events: prev.events.map((item) =>
        item.id === ev.id ? { ...item, status: "CANCELLED", featured: false } : item
      ),
      auditLogs: appendAuditLog(prev, {
        action: isReview ? "TOLAK_EVENT" : "TAKEDOWN_EVENT",
        entity: "Event",
        target: ev.title,
        detail: isReview
          ? `Menolak pengajuan publikasi event "${ev.title}".`
          : `Menurunkan (takedown) event "${ev.title}" dari halaman publik.`,
      }),
    }));
    notify.warning(isReview ? `Event "${ev.title}" ditolak.` : `Event "${ev.title}" telah diturunkan.`);
  };

  const handleToggleFeatured = (ev) => {
    const nextFeatured = !ev.featured;
    update((prev) => ({
      ...prev,
      events: prev.events.map((item) =>
        item.id === ev.id ? { ...item, featured: nextFeatured } : item
      ),
      auditLogs: appendAuditLog(prev, {
        action: nextFeatured ? "PIN_EVENT_UNGGULAN" : "LEPAS_EVENT_UNGGULAN",
        entity: "Event",
        target: ev.title,
        detail: nextFeatured
          ? `Menandai "${ev.title}" sebagai Event Unggulan landing page.`
          : `Melepas status Event Unggulan dari "${ev.title}".`,
      }),
    }));
    notify.toast(
      nextFeatured
        ? `"${ev.title}" ditandai sebagai Event Unggulan.`
        : `"${ev.title}" dilepas dari Event Unggulan.`
    );
  };

  const handleToggleContactHidden = (ev) => {
    const nextHidden = !ev.contactHidden;
    update((prev) => ({
      ...prev,
      events: prev.events.map((item) =>
        item.id === ev.id ? { ...item, contactHidden: nextHidden } : item
      ),
      auditLogs: appendAuditLog(prev, {
        action: nextHidden ? "SEMBUNYIKAN_KONTAK_PUBLIK" : "TAMPILKAN_KONTAK_PUBLIK",
        entity: "Event",
        target: ev.title,
        detail: nextHidden
          ? `Menyembunyikan kontak publik pada halaman acara "${ev.title}".`
          : `Mengaktifkan kembali kontak publik pada halaman acara "${ev.title}".`,
      }),
    }));
    notify.toast(
      nextHidden
        ? `Kontak publik "${ev.title}" disembunyikan.`
        : `Kontak publik "${ev.title}" ditampilkan kembali.`
    );
  };

  return (
    <div className="space-y-6">
      {/* Summary Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white p-5 rounded-3xl border border-slate-200/80 shadow-sm">
          <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400">Total Event</p>
          <p className="text-2xl font-black text-slate-900 mt-1">{events.length}</p>
        </div>
        <div className="bg-white p-5 rounded-3xl border border-amber-200/80 shadow-sm">
          <p className="text-[11px] font-bold uppercase tracking-wider text-amber-700">Menunggu Review</p>
          <p className="text-2xl font-black text-amber-700 mt-1">{pendingCount}</p>
        </div>
        <div className="bg-white p-5 rounded-3xl border border-slate-200/80 shadow-sm">
          <p className="text-[11px] font-bold uppercase tracking-wider text-emerald-700">Aktif Dipublikasi</p>
          <p className="text-2xl font-black text-emerald-700 mt-1">{publishedCount}</p>
        </div>
        <div className="bg-white p-5 rounded-3xl border border-slate-200/80 shadow-sm">
          <p className="text-[11px] font-bold uppercase tracking-wider text-amber-700">Event Unggulan</p>
          <p className="text-2xl font-black text-slate-900 mt-1">{featuredCount}</p>
        </div>
      </div>

      {/* Main Card */}
      <section className="bg-white rounded-3xl border border-slate-200/80 p-6 shadow-sm space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-2 bg-slate-50 px-3.5 py-2.5 rounded-xl border border-slate-200 focus-within:bg-white focus-within:border-brand-500 transition w-full sm:w-80">
            <Icon name="search" className="w-4 h-4 text-slate-400 shrink-0" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Cari judul event, EO, kota..."
              className="bg-transparent text-xs outline-none w-full text-slate-800 placeholder-slate-400 font-medium"
            />
          </div>

          <FormSelect
            name="eventStatusFilter"
            value={statusFilter}
            onValueChange={setStatusFilter}
            className="w-full sm:w-52"
            options={[
              { value: "ALL", label: "Semua Status" },
              { value: "PENDING_REVIEW", label: "Menunggu Review" },
              { value: "PUBLISHED", label: "Dipublikasi" },
              { value: "FEATURED", label: "Event Unggulan" },
              { value: "ENDED", label: "Berakhir" },
              { value: "CANCELLED", label: "Ditolak / Batal" },
            ]}
          />
        </div>

        <div className="overflow-x-auto -mx-6 px-6">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="border-b border-slate-100 text-slate-400 uppercase tracking-wider text-[10px]">
                <th className="pb-3 font-bold">Acara & Penyelenggara</th>
                <th className="pb-3 font-bold">Jadwal & Lokasi</th>
                <th className="pb-3 font-bold">Kuota & GMV</th>
                <th className="pb-3 font-bold">Infaq</th>
                <th className="pb-3 font-bold">Status</th>
                <th className="pb-3 font-bold text-right">Moderasi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filtered.map((ev) => {
                const badge = STATUS_BADGE[ev.status] || STATUS_BADGE.DRAFT;
                const pct = ev.capacity > 0 ? Math.min(100, Math.round((ev.sold / ev.capacity) * 100)) : 0;
                return (
                  <tr key={ev.id} className="hover:bg-slate-50/70 transition-colors">
                    <td className="py-3.5 max-w-[260px]">
                      <div className="flex items-center gap-1.5">
                        <p className="font-bold text-slate-900 truncate" title={ev.title}>
                          {ev.title}
                        </p>
                        {ev.featured && (
                          <span
                            className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded bg-gold/20 text-amber-800 text-[10px] font-extrabold shrink-0"
                            title="Event Unggulan"
                          >
                            <Icon name="star" className="w-3 h-3 text-gold" />
                            Unggulan
                          </span>
                        )}
                      </div>
                      <p className="text-[11px] text-slate-400">
                        {ev.organizerName} • {ev.category} ({ev.format})
                      </p>
                    </td>
                    <td className="py-3.5 whitespace-nowrap">
                      <p className="font-semibold text-slate-700">{ev.date}</p>
                      <p className="text-[11px] text-slate-400">{ev.city}</p>
                    </td>
                    <td className="py-3.5 whitespace-nowrap">
                      <p className="font-bold text-slate-900">{formatRupiah(ev.revenue)}</p>
                      <p className="text-[11px] text-slate-400">
                        {ev.sold}/{ev.capacity} tiket ({pct}%)
                      </p>
                    </td>
                    <td className="py-3.5 whitespace-nowrap font-semibold text-amber-700">
                      {ev.infaqCollected > 0 ? formatRupiah(ev.infaqCollected) : "-"}
                    </td>
                    <td className="py-3.5 whitespace-nowrap">
                      <div className="flex flex-col items-start gap-1">
                        <span className={`inline-flex px-2.5 py-0.5 rounded-full text-[10px] font-bold ${badge.cls}`}>
                          {badge.label}
                        </span>
                        {ev.contactHidden && (
                          <span className="inline-flex px-2 py-0.5 rounded-full bg-rose-50 text-rose-700 text-[10px] font-bold">
                            Kontak disembunyikan
                          </span>
                        )}
                      </div>
                    </td>
                    <td className="py-3.5 text-right whitespace-nowrap">
                      <div className="inline-flex items-center gap-2">
                        {ev.status === "PENDING_REVIEW" && (
                          <>
                            <button
                              type="button"
                              onClick={() => handlePublish(ev)}
                              className="px-3 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-[11px] font-bold transition"
                            >
                              Setujui
                            </button>
                            <button
                              type="button"
                              onClick={() => handleTakedownOrReject(ev)}
                              className="px-3 py-1.5 rounded-xl text-rose-600 border border-rose-200 hover:bg-rose-50 text-[11px] font-bold transition"
                            >
                              Tolak
                            </button>
                          </>
                        )}

                        {ev.status === "PUBLISHED" && (
                          <>
                            <button
                              type="button"
                              onClick={() => handleToggleFeatured(ev)}
                              className={`px-2.5 py-1.5 rounded-xl border text-[11px] font-bold transition ${
                                ev.featured
                                  ? "border-amber-300 bg-gold/15 text-amber-900"
                                  : "border-slate-200 text-slate-600 hover:bg-slate-100"
                              }`}
                            >
                              {ev.featured ? "Lepas Pin" : "Pin Unggulan"}
                            </button>
                            <button
                              type="button"
                              onClick={() => handleTakedownOrReject(ev)}
                              className="text-[11px] font-bold text-rose-600 hover:underline"
                            >
                              Takedown
                            </button>
                          </>
                        )}

                        {ev.status === "CANCELLED" && (
                          <button
                            type="button"
                            onClick={() => handlePublish(ev)}
                            className="text-[11px] font-bold text-brand-600 hover:underline"
                          >
                            Publikasikan Ulang
                          </button>
                        )}

                        <button
                          type="button"
                          onClick={() => handleToggleContactHidden(ev)}
                          className={`px-2.5 py-1.5 rounded-xl border text-[11px] font-bold transition ${
                            ev.contactHidden
                              ? "border-rose-200 bg-rose-50 text-rose-700 hover:bg-rose-100"
                              : "border-slate-200 text-slate-600 hover:bg-slate-100"
                          }`}
                          title={
                            ev.contactHidden
                              ? "Tampilkan kembali kontak publik acara ini"
                              : "Sembunyikan kontak publik acara ini"
                          }
                        >
                          {ev.contactHidden ? "Tampilkan Kontak" : "Sembunyikan Kontak"}
                        </button>

                        <Link
                          href={`/event/${ev.slug}`}
                          target="_blank"
                          className="p-1.5 rounded-lg text-slate-400 hover:text-brand-600 hover:bg-slate-100 transition"
                          title="Pratinjau halaman publik"
                        >
                          <Icon name="eye" className="w-4 h-4" />
                        </Link>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
