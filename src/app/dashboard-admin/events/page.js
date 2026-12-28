"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { ExternalLink } from "lucide-react";
import Icon from "@/app/landing/Icon";
import Button from "@/components/ui/button";
import { FormSelect } from "@/components/ui/form-select";
import { formatRupiah } from "@/data/admin-dashboard-store";
import { getAdminEventsData } from "@/features/admin/management-api";

const STATUS_BADGE = {
  PUBLISH: { label: "Dipublikasi", cls: "bg-emerald-100 text-emerald-800" },
  DRAFT: { label: "Draft", cls: "bg-amber-100 text-amber-800" },
  DIHAPUS: { label: "Dihapus", cls: "bg-rose-100 text-rose-700" },
};

export default function AdminEventsPage() {
  const [statusFilter, setStatusFilter] = useState("ALL");
  const [formatFilter, setFormatFilter] = useState("ALL");
  const [search, setSearch] = useState("");
  const [reloadTick, setReloadTick] = useState(1);

  const [state, setState] = useState({
    loadedTick: 0,
    events: [],
    error: "",
  });

  useEffect(() => {
    let active = true;
    getAdminEventsData()
      .then((events) => {
        if (!active) return;
        setState({ loadedTick: reloadTick, events, error: "" });
      })
      .catch((err) => {
        if (!active) return;
        setState((prev) => ({
          ...prev,
          loadedTick: reloadTick,
          error: err?.message || "Gagal memuat daftar event dari server.",
        }));
      });
    return () => {
      active = false;
    };
  }, [reloadTick]);

  const loading = state.loadedTick !== reloadTick;
  const events = state.events;

  const counts = useMemo(
    () => ({
      total: events.length,
      published: events.filter((e) => e.status === "PUBLISH").length,
      draft: events.filter((e) => e.status === "DRAFT").length,
      deleted: events.filter((e) => e.status === "DIHAPUS").length,
    }),
    [events]
  );

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return events.filter((ev) => {
      const matchQuery =
        !q ||
        ev.title.toLowerCase().includes(q) ||
        ev.organizerName.toLowerCase().includes(q) ||
        ev.city.toLowerCase().includes(q) ||
        ev.category.toLowerCase().includes(q);
      const matchStatus = statusFilter === "ALL" || ev.status === statusFilter;
      const matchFormat = formatFilter === "ALL" || ev.format === formatFilter;
      return matchQuery && matchStatus && matchFormat;
    });
  }, [events, search, statusFilter, formatFilter]);

  return (
    <div className="space-y-6">
      {state.error && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs text-rose-800">
          <span>{state.error}</span>
          <Button
            variant="outline"
            size="sm"
            rounded="lg"
            onClick={() => setReloadTick((n) => n + 1)}
          >
            Coba lagi
          </Button>
        </div>
      )}

      {/* Summary Strip */}
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <div className="rounded-3xl border border-slate-200/80 bg-white p-5 shadow-sm">
          <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
            Total Event
          </p>
          <p className="mt-1 text-2xl font-black text-slate-900 tabular-nums">
            {counts.total}
          </p>
        </div>
        <div className="rounded-3xl border border-emerald-200/80 bg-white p-5 shadow-sm">
          <p className="text-[11px] font-bold uppercase tracking-wider text-emerald-700">
            Aktif Dipublikasi
          </p>
          <p className="mt-1 text-2xl font-black text-emerald-700 tabular-nums">
            {counts.published}
          </p>
        </div>
        <div className="rounded-3xl border border-amber-200/80 bg-white p-5 shadow-sm">
          <p className="text-[11px] font-bold uppercase tracking-wider text-amber-700">
            Draft EO
          </p>
          <p className="mt-1 text-2xl font-black text-amber-700 tabular-nums">
            {counts.draft}
          </p>
        </div>
        <div className="rounded-3xl border border-rose-200/80 bg-white p-5 shadow-sm">
          <p className="text-[11px] font-bold uppercase tracking-wider text-rose-700">
            Dihapus
          </p>
          <p className="mt-1 text-2xl font-black text-rose-700 tabular-nums">
            {counts.deleted}
          </p>
        </div>
      </div>

      {/* Main Card */}
      <section className="space-y-5 rounded-3xl border border-slate-200/80 bg-white p-6 shadow-sm">
        <div className="flex flex-col justify-between gap-3 lg:flex-row lg:items-center">
          <div className="flex w-full items-center gap-2 rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 transition focus-within:border-brand-500 focus-within:bg-white lg:w-80">
            <Icon name="search" className="h-4 w-4 shrink-0 text-slate-400" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Cari judul event, EO, kota, kategori..."
              className="w-full bg-transparent text-xs font-medium text-slate-800 placeholder-slate-400 outline-none"
            />
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <FormSelect
              name="eventFormatFilter"
              value={formatFilter}
              onValueChange={setFormatFilter}
              className="w-full sm:w-40"
              options={[
                { value: "ALL", label: "Semua Format" },
                { value: "OFFLINE", label: "Offline" },
                { value: "ONLINE", label: "Online" },
                { value: "HYBRID", label: "Hybrid" },
              ]}
            />
            <FormSelect
              name="eventStatusFilter"
              value={statusFilter}
              onValueChange={setStatusFilter}
              className="w-full sm:w-44"
              options={[
                { value: "ALL", label: "Semua Status" },
                { value: "PUBLISH", label: "Dipublikasi" },
                { value: "DRAFT", label: "Draft" },
                { value: "DIHAPUS", label: "Dihapus" },
              ]}
            />
            <Button
              variant="outline"
              size="sm"
              rounded="xl"
              disabled={loading}
              onClick={() => setReloadTick((n) => n + 1)}
              className="w-full justify-center sm:w-auto"
            >
              {loading ? "Memuat..." : "Segarkan"}
            </Button>
          </div>
        </div>

        <div className="-mx-6 overflow-x-auto px-6">
          <table className="w-full border-collapse text-left text-xs">
            <thead>
              <tr className="border-b border-slate-100 text-[10px] uppercase tracking-wider text-slate-400">
                <th className="pb-3 pr-4 font-bold">Acara &amp; Penyelenggara</th>
                <th className="pb-3 pr-4 font-bold">Jadwal &amp; Lokasi</th>
                <th className="pb-3 pr-4 font-bold">Kuota &amp; GMV</th>
                <th className="pb-3 pr-4 font-bold">Infaq</th>
                <th className="pb-3 pr-4 font-bold">Status</th>
                <th className="pb-3 text-right font-bold">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {loading && events.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-10 text-center text-xs text-slate-400">
                    Memuat daftar event dari server...
                  </td>
                </tr>
              ) : filtered.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-10 text-center text-xs text-slate-400">
                    {events.length === 0
                      ? "Belum ada event yang terdaftar di server."
                      : "Tidak ada event yang cocok dengan filter Anda."}
                  </td>
                </tr>
              ) : (
                filtered.map((ev) => {
                  const badge = STATUS_BADGE[ev.status] || STATUS_BADGE.DRAFT;
                  const pct =
                    ev.capacity > 0
                      ? Math.min(100, Math.round((ev.sold / ev.capacity) * 100))
                      : 0;
                  return (
                    <tr key={ev.id} className="transition-colors hover:bg-slate-50/70">
                      <td className="max-w-68 py-3.5 pr-4">
                        <p className="truncate font-bold text-slate-900" title={ev.title}>
                          {ev.title}
                        </p>
                        <p className="mt-0.5 truncate text-[11px] text-slate-400">
                          {ev.organizerName} • {ev.category} ({ev.format})
                        </p>
                      </td>
                      <td className="whitespace-nowrap py-3.5 pr-4">
                        <p className="font-semibold text-slate-700">{ev.date}</p>
                        <p className="text-[11px] text-slate-400">{ev.city}</p>
                      </td>
                      <td className="whitespace-nowrap py-3.5 pr-4">
                        <p className="font-bold text-slate-900">{formatRupiah(ev.revenue)}</p>
                        <p className="text-[11px] text-slate-400">
                          {ev.sold} / {ev.capacity} tiket ({pct}%)
                        </p>
                      </td>
                      <td className="whitespace-nowrap py-3.5 pr-4 font-semibold text-amber-700">
                        {ev.infaqCollected > 0 ? formatRupiah(ev.infaqCollected) : "-"}
                      </td>
                      <td className="whitespace-nowrap py-3.5 pr-4">
                        <span
                          className={`inline-flex rounded-full px-2.5 py-0.5 text-[10px] font-bold ${badge.cls}`}
                        >
                          {badge.label}
                        </span>
                      </td>
                      <td className="whitespace-nowrap py-3.5 text-right">
                        <div className="inline-flex items-center gap-2">
                          {ev.organizerId && (
                            <Link
                              href={`/dashboard-admin/eo/semua/${ev.organizerId}`}
                              className="rounded-xl border border-slate-200 px-2.5 py-1.5 text-[11px] font-bold text-slate-600 transition hover:bg-slate-100"
                            >
                              Profil EO
                            </Link>
                          )}
                          {ev.status === "PUBLISH" && ev.slug && (
                            <Link
                              href={`/event/${ev.slug}`}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex items-center gap-1 rounded-xl border border-brand-200 bg-brand-50/60 px-2.5 py-1.5 text-[11px] font-bold text-brand-700 transition hover:bg-brand-100"
                            >
                              Publik
                              <ExternalLink className="h-3 w-3" />
                            </Link>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
