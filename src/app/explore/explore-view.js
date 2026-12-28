"use client";

import { useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import { useSearchParams } from "next/navigation";
import {
  ArrowUpDown,
  Calendar,
  Compass,
  MapPin,
  RotateCcw,
  Search,
  SlidersHorizontal,
  Tag,
  Wallet,
  X,
} from "lucide-react";
import EventCard from "@/components/events/event-card";
import { FormSelect } from "@/components/ui/form-select";
import { EVENT_CATEGORIES } from "@/constants/event-categories";
import { getPublicEvents, sortActiveEventsFirst } from "@/features/events/api";
import { useClientNow } from "@/lib/use-client-now";
import {
  getPublicEventsServerSnapshot,
  getPublicEventsSnapshot,
  prunePublicEventsAgainstServer,
  subscribePublicEvents,
  toLandingEvent,
} from "@/lib/public-event-store";

const MONTH_INDEX = {
  JAN: 0, FEB: 1, MAR: 2, APR: 3, MEI: 4, JUN: 5,
  JUL: 6, AGU: 7, SEP: 8, OKT: 9, NOV: 10, DES: 11,
};

const SORT_OPTIONS = [
  { value: "newest", label: "Paling Terbaru" },
  { value: "upcoming", label: "Jadwal Terdekat" },
  { value: "price-asc", label: "Harga Terendah" },
  { value: "price-desc", label: "Harga Tertinggi" },
];

const TIME_OPTIONS = [
  { value: "all", label: "Semua Waktu" },
  { value: "today", label: "Hari Ini" },
  { value: "this-week", label: "Minggu Ini" },
  { value: "this-weekend", label: "Akhir Pekan Ini" },
  { value: "this-month", label: "Bulan Ini" },
  { value: "next-month", label: "Bulan Depan" },
];

const PRICE_OPTIONS = [
  { value: "all", label: "Semua" },
  { value: "free", label: "Gratis" },
  { value: "paid", label: "Berbayar" },
];

const CATEGORY_OPTIONS = [
  { value: "all", label: "Semua Kategori" },
  ...EVENT_CATEGORIES.map((cat) => ({ value: cat.id, label: cat.label })),
];

function getPublishedTimestamp(evt, fallbackOrder) {
  if (evt.publishedAt) {
    const ms = new Date(evt.publishedAt).getTime();
    if (!Number.isNaN(ms)) return ms;
  }
  // Event bawaan menggunakan urutan dasar agar event baru dari EO selalu tampil di paling atas.
  return fallbackOrder;
}

function getEventStartTimestamp(evt) {
  if (evt.startAt) {
    const ms = new Date(evt.startAt).getTime();
    if (!Number.isNaN(ms)) return ms;
  }
  const monthIdx = MONTH_INDEX[String(evt.month || "").toUpperCase()] ?? 11;
  const year = Number(evt.year || 2026);
  const day = Number(evt.day || 1);
  return new Date(year, monthIdx, day).getTime();
}

function matchesTimeFilter(evt, timeFilter) {
  if (timeFilter === "all") return true;
  const eventMs = getEventStartTimestamp(evt);
  const now = new Date();
  const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
  const endOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 23, 59, 59, 999).getTime();

  if (timeFilter === "today") {
    return eventMs >= startOfToday && eventMs <= endOfToday;
  }
  if (timeFilter === "this-week") {
    const endOfWeek = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 7, 23, 59, 59, 999).getTime();
    return eventMs >= startOfToday && eventMs <= endOfWeek;
  }
  if (timeFilter === "this-weekend") {
    const dayOfWeek = now.getDay(); // 0=Min, 6=Sab
    const daysToSat = dayOfWeek === 0 ? -1 : 6 - dayOfWeek;
    const satStart = new Date(now.getFullYear(), now.getMonth(), now.getDate() + daysToSat).getTime();
    const sunEnd = new Date(now.getFullYear(), now.getMonth(), now.getDate() + daysToSat + 1, 23, 59, 59, 999).getTime();
    return eventMs >= Math.max(startOfToday, satStart) && eventMs <= sunEnd;
  }
  if (timeFilter === "this-month") {
    const endOfMonth = new Date(now.getFullYear(), now.getMonth() + 1, 0, 23, 59, 59, 999).getTime();
    return eventMs >= startOfToday && eventMs <= endOfMonth;
  }
  if (timeFilter === "next-month") {
    const startNext = new Date(now.getFullYear(), now.getMonth() + 1, 1).getTime();
    const endNext = new Date(now.getFullYear(), now.getMonth() + 2, 0, 23, 59, 59, 999).getTime();
    return eventMs >= startNext && eventMs <= endNext;
  }
  return true;
}

export default function ExploreView() {
  const searchParams = useSearchParams();
  const initialCategory = searchParams.get("c") || "all";
  const initialQuery = searchParams.get("q") || "";

  const [search, setSearch] = useState(initialQuery);
  const [location, setLocation] = useState("ALL");
  const [category, setCategory] = useState(
    initialCategory === "all" ||
      EVENT_CATEGORIES.some((cat) => cat.id === initialCategory)
      ? initialCategory
      : "all"
  );
  const [timeFilter, setTimeFilter] = useState("all");
  const [priceType, setPriceType] = useState("all");
  const [sortBy, setSortBy] = useState("newest");
  const [filterOpen, setFilterOpen] = useState(false);

  const filterPopoverRef = useRef(null);

  // Tutup popover filter saat klik di luar (abaikan dropdown Radix Select yang dirender di portal) atau tekan Escape.
  useEffect(() => {
    if (!filterOpen) return undefined;

    const handlePointerDown = (event) => {
      const target = event.target;
      if (filterPopoverRef.current?.contains(target)) return;
      if (
        target?.closest?.(
          '[data-slot="select-content"], [data-radix-popper-content-wrapper], [role="listbox"]'
        )
      ) {
        return;
      }
      setFilterOpen(false);
    };

    const handleKeyDown = (event) => {
      if (event.key === "Escape") setFilterOpen(false);
    };

    document.addEventListener("mousedown", handlePointerDown);
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("mousedown", handlePointerDown);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [filterOpen]);

  const [remoteEvents, setRemoteEvents] = useState([]);
  const nowMs = useClientNow();

  useEffect(() => {
    let active = true;
    getPublicEvents()
      .then((items) => {
        prunePublicEventsAgainstServer(items);
        if (active) setRemoteEvents(items);
      })
      .catch(() => null);
    return () => {
      active = false;
    };
  }, []);

  const published = useSyncExternalStore(
    subscribePublicEvents,
    getPublicEventsSnapshot,
    getPublicEventsServerSnapshot
  );

  // Gabungkan seluruh event riil dari API publik (/api/events) + cache publikasi lokal EO.
  const allEvents = useMemo(() => {
    const bySlug = new Map();
    remoteEvents.forEach((evt, idx) => {
      bySlug.set(evt.slug, {
        ...evt,
        format: evt.format || "OFFLINE",
        _order: 2000 + remoteEvents.length - idx,
        _isNew: true,
      });
    });
    published
      .map((record) => toLandingEvent(record))
      .filter(Boolean)
      .forEach((evt, idx) => {
        const existing = bySlug.get(evt.slug);
        if (!existing) {
          bySlug.set(evt.slug, {
            ...evt,
            format: evt.format || "OFFLINE",
            _order: 1000 + published.length - idx,
            _isNew: true,
          });
        } else if (!existing.image && evt.image) {
          bySlug.set(evt.slug, { ...existing, image: evt.image });
        }
      });
    return sortActiveEventsFirst([...bySlug.values()], nowMs);
  }, [remoteEvents, published, nowMs]);

  const locationOptions = useMemo(() => {
    const unique = Array.from(
      new Set(allEvents.map((evt) => String(evt.city || "").trim()).filter(Boolean))
    ).sort((a, b) => a.localeCompare(b, "id"));
    return [
      { value: "ALL", label: "Semua Lokasi" },
      { value: "ONLINE", label: "Online" },
      ...unique.map((name) => ({ value: name, label: name })),
    ];
  }, [allEvents]);

  const filteredEvents = useMemo(() => {
    const q = search.trim().toLowerCase();

    const matched = allEvents.filter((evt) => {
      const matchSearch =
        !q ||
        String(evt.title || "").toLowerCase().includes(q) ||
        String(evt.venue || "").toLowerCase().includes(q) ||
        String(evt.city || "").toLowerCase().includes(q) ||
        String(evt.category || "").toLowerCase().includes(q) ||
        String(evt.host || "").toLowerCase().includes(q) ||
        (Array.isArray(evt.tags) &&
          evt.tags.some((tag) => String(tag).toLowerCase().includes(q)));

      const matchLocation =
        location === "ALL" ||
        (location === "ONLINE"
          ? String(evt.format || "").toUpperCase() === "ONLINE"
          : String(evt.city || "").toLowerCase() === location.toLowerCase());

      const matchCategory =
        category === "all" || evt.categoryKey === category;

      const matchTime = matchesTimeFilter(evt, timeFilter);

      const price = Number(evt.price || 0);
      const matchPrice =
        priceType === "all" ||
        (priceType === "free" && price === 0) ||
        (priceType === "paid" && price > 0);

      return matchSearch && matchLocation && matchCategory && matchTime && matchPrice;
    });

    const sorted = matched.slice().sort((a, b) => {
      if (sortBy === "upcoming") {
        return getEventStartTimestamp(a) - getEventStartTimestamp(b);
      }
      if (sortBy === "price-asc") {
        return Number(a.price || 0) - Number(b.price || 0);
      }
      if (sortBy === "price-desc") {
        return Number(b.price || 0) - Number(a.price || 0);
      }
      // Default: Paling Terbaru (publishedAt terbaru di atas)
      return (
        getPublishedTimestamp(b, b._order) - getPublishedTimestamp(a, a._order)
      );
    });
    return sortActiveEventsFirst(sorted, nowMs);
  }, [allEvents, category, location, nowMs, priceType, search, sortBy, timeFilter]);

  const activeFilterCount =
    (location !== "ALL" ? 1 : 0) +
    (category !== "all" ? 1 : 0) +
    (timeFilter !== "all" ? 1 : 0) +
    (priceType !== "all" ? 1 : 0);

  const hasAnyFilter = activeFilterCount > 0 || Boolean(search.trim());

  const handleResetFilters = () => {
    setLocation("ALL");
    setCategory("all");
    setTimeFilter("all");
    setPriceType("all");
  };

  const handleResetAll = () => {
    setSearch("");
    handleResetFilters();
    setSortBy("newest");
  };

  const activeChips = useMemo(() => {
    const chips = [];
    if (location !== "ALL") {
      chips.push({
        key: "location",
        label: `Lokasi: ${location === "ONLINE" ? "Online" : location}`,
        onRemove: () => setLocation("ALL"),
      });
    }
    if (category !== "all") {
      const catLabel =
        EVENT_CATEGORIES.find((c) => c.id === category)?.label || category;
      chips.push({
        key: "category",
        label: `Kategori: ${catLabel}`,
        onRemove: () => setCategory("all"),
      });
    }
    if (timeFilter !== "all") {
      const timeLabel =
        TIME_OPTIONS.find((t) => t.value === timeFilter)?.label || timeFilter;
      chips.push({
        key: "time",
        label: `Waktu: ${timeLabel}`,
        onRemove: () => setTimeFilter("all"),
      });
    }
    if (priceType !== "all") {
      chips.push({
        key: "price",
        label: `Harga: ${priceType === "free" ? "Gratis" : "Berbayar"}`,
        onRemove: () => setPriceType("all"),
      });
    }
    return chips;
  }, [category, location, priceType, timeFilter]);

  return (
    <div className="mx-auto max-w-6xl w-full px-4 sm:px-6 pt-6 sm:pt-8 space-y-6">
      {/* Header & Bilah Filter Ringkas */}
      <section className="space-y-4">
        <div className="flex flex-col gap-1 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <h1 className="text-2xl sm:text-3xl font-black tracking-tight text-slate-900">
              Explore Event
            </h1>
            <p className="mt-0.5 text-xs sm:text-sm text-slate-500">
              Menampilkan <strong className="text-slate-800">{filteredEvents.length}</strong> event terbaru
            </p>
          </div>
        </div>

        {/* Toolbar: Cari + Ikon Filter + Urutkan */}
        <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center">
          {/* Pencarian */}
          <div className="relative flex-1">
            <Search
              className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400"
              aria-hidden="true"
            />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Cari event, kota, atau kategori..."
              aria-label="Cari event"
              className="h-10 w-full rounded-xl border border-slate-300 bg-white pl-10 pr-9 text-xs font-medium text-slate-800 placeholder:text-slate-400 outline-none transition focus:border-brand-500 focus:ring-2 focus:ring-brand-100"
            />
            {search && (
              <button
                type="button"
                onClick={() => setSearch("")}
                aria-label="Hapus pencarian"
                className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded-full p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700 cursor-pointer"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            )}
          </div>

          <div className="flex items-center gap-2.5">
            {/* Tombol Ikon Filter + Popover */}
            <div className="relative" ref={filterPopoverRef}>
              <button
                type="button"
                onClick={() => setFilterOpen((prev) => !prev)}
                aria-expanded={filterOpen}
                aria-controls="explore-filter-panel"
                className={`inline-flex h-10 items-center gap-2 rounded-xl border px-3.5 text-xs font-bold transition cursor-pointer ${
                  filterOpen || activeFilterCount > 0
                    ? "border-brand-500 bg-brand-50 text-brand-700"
                    : "border-slate-300 bg-white text-slate-700 hover:border-slate-400 hover:bg-slate-50"
                }`}
              >
                <SlidersHorizontal className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span>Filter</span>
                {activeFilterCount > 0 && (
                  <span className="inline-flex h-5 min-w-5 items-center justify-center rounded-full bg-brand-700 px-1.5 text-[10px] font-extrabold text-white">
                    {activeFilterCount}
                  </span>
                )}
              </button>

              {filterOpen && (
                <div
                  id="explore-filter-panel"
                  role="dialog"
                  aria-label="Filter event"
                  className="fixed inset-x-4 top-24 z-40 rounded-2xl border border-slate-200 bg-white p-5 shadow-xl sm:absolute sm:inset-x-auto sm:right-0 sm:top-full sm:mt-2 sm:w-88"
                >
                  <div className="flex items-center justify-between border-b border-slate-100 pb-3">
                    <span className="inline-flex items-center gap-2 text-sm font-extrabold text-slate-900">
                      <SlidersHorizontal className="h-4 w-4 text-brand-600" aria-hidden="true" />
                      <span>Filter Event</span>
                    </span>
                    <button
                      type="button"
                      onClick={() => setFilterOpen(false)}
                      aria-label="Tutup filter"
                      className="rounded-lg p-1 text-slate-400 transition hover:bg-slate-100 hover:text-slate-700 cursor-pointer"
                    >
                      <X className="h-4 w-4" />
                    </button>
                  </div>

                  <div className="mt-4 space-y-3.5">
                    {/* Lokasi */}
                    <div className="space-y-1.5">
                      <label
                        htmlFor="exploreLocation"
                        className="inline-flex items-center gap-1.5 text-xs font-bold text-slate-700"
                      >
                        <MapPin className="h-3.5 w-3.5 text-brand-600" aria-hidden="true" />
                        <span>Lokasi</span>
                      </label>
                      <FormSelect
                        id="exploreLocation"
                        name="exploreLocation"
                        value={location}
                        onValueChange={setLocation}
                        options={locationOptions}
                      />
                    </div>

                    {/* Kategori */}
                    <div className="space-y-1.5">
                      <label
                        htmlFor="exploreCategory"
                        className="inline-flex items-center gap-1.5 text-xs font-bold text-slate-700"
                      >
                        <Tag className="h-3.5 w-3.5 text-brand-600" aria-hidden="true" />
                        <span>Kategori</span>
                      </label>
                      <FormSelect
                        id="exploreCategory"
                        name="exploreCategory"
                        value={category}
                        onValueChange={setCategory}
                        options={CATEGORY_OPTIONS}
                      />
                    </div>

                    {/* Waktu */}
                    <div className="space-y-1.5">
                      <label
                        htmlFor="exploreTime"
                        className="inline-flex items-center gap-1.5 text-xs font-bold text-slate-700"
                      >
                        <Calendar className="h-3.5 w-3.5 text-brand-600" aria-hidden="true" />
                        <span>Waktu</span>
                      </label>
                      <FormSelect
                        id="exploreTime"
                        name="exploreTime"
                        value={timeFilter}
                        onValueChange={setTimeFilter}
                        options={TIME_OPTIONS}
                      />
                    </div>

                    {/* Harga */}
                    <div className="space-y-1.5">
                      <span className="inline-flex items-center gap-1.5 text-xs font-bold text-slate-700">
                        <Wallet className="h-3.5 w-3.5 text-brand-600" aria-hidden="true" />
                        <span>Harga</span>
                      </span>
                      <div className="grid grid-cols-3 gap-1.5 rounded-xl border border-slate-200 bg-slate-50 p-1">
                        {PRICE_OPTIONS.map((opt) => {
                          const active = priceType === opt.value;
                          return (
                            <button
                              key={opt.value}
                              type="button"
                              onClick={() => setPriceType(opt.value)}
                              aria-pressed={active}
                              className={`rounded-lg py-1.5 text-xs font-bold transition cursor-pointer ${
                                active
                                  ? "bg-brand-700 text-white shadow-xs"
                                  : "text-slate-600 hover:bg-white hover:text-slate-900"
                              }`}
                            >
                              {opt.label}
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  </div>

                  {/* Footer Popover */}
                  <div className="mt-5 flex items-center justify-between gap-2 border-t border-slate-100 pt-3.5">
                    <button
                      type="button"
                      onClick={handleResetFilters}
                      disabled={activeFilterCount === 0}
                      className="inline-flex items-center gap-1.5 rounded-xl px-3 py-2 text-xs font-bold text-slate-500 transition hover:bg-slate-100 hover:text-slate-800 disabled:opacity-40 disabled:pointer-events-none cursor-pointer"
                    >
                      <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Reset</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setFilterOpen(false)}
                      className="rounded-xl bg-brand-700 px-4 py-2 text-xs font-bold text-white transition hover:bg-brand-800 cursor-pointer"
                    >
                      Tampilkan ({filteredEvents.length})
                    </button>
                  </div>
                </div>
              )}
            </div>

            {/* Urutkan */}
            <div className="relative flex-1 sm:flex-none sm:w-48">
              <ArrowUpDown
                className="pointer-events-none absolute left-3 top-1/2 z-10 h-3.5 w-3.5 -translate-y-1/2 text-slate-500"
                aria-hidden="true"
              />
              <FormSelect
                name="exploreSort"
                aria-label="Urutkan event"
                value={sortBy}
                onValueChange={setSortBy}
                options={SORT_OPTIONS}
                triggerClassName="pl-8.5 font-bold text-slate-700"
              />
            </div>
          </div>
        </div>

        {/* Chip Filter Aktif (muncul hanya saat ada filter aktif) */}
        {activeChips.length > 0 && (
          <div className="flex flex-wrap items-center gap-2">
            {activeChips.map((chip) => (
              <span
                key={chip.key}
                className="inline-flex items-center gap-1.5 rounded-full border border-brand-200 bg-brand-50 px-3 py-1 text-xs font-bold text-brand-700"
              >
                <span>{chip.label}</span>
                <button
                  type="button"
                  onClick={chip.onRemove}
                  aria-label={`Hapus ${chip.label}`}
                  className="rounded-full p-0.5 transition hover:bg-brand-100 cursor-pointer"
                >
                  <X className="h-3 w-3" />
                </button>
              </span>
            ))}
            <button
              type="button"
              onClick={handleResetFilters}
              className="text-xs font-bold text-slate-500 transition hover:text-brand-700 hover:underline cursor-pointer"
            >
              Reset
            </button>
          </div>
        )}
      </section>

      {/* Hasil Daftar Event */}
      {filteredEvents.length === 0 ? (
        <section className="rounded-3xl border border-dashed border-slate-300 bg-white p-10 text-center">
          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-brand-50 text-brand-600">
            <Compass className="h-7 w-7" aria-hidden="true" />
          </div>
          <h2 className="mt-4 text-lg font-extrabold text-slate-900">
            Belum ada event yang cocok
          </h2>
          <p className="mx-auto mt-1 max-w-md text-xs sm:text-sm text-slate-500">
            Coba ubah atau reset filter pencarian untuk melihat event lain yang tersedia.
          </p>
          {hasAnyFilter && (
            <button
              type="button"
              onClick={handleResetAll}
              className="mt-5 inline-flex items-center gap-2 rounded-xl bg-brand-700 px-5 py-2.5 text-xs font-bold text-white transition hover:bg-brand-800 cursor-pointer"
            >
              <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Tampilkan Semua Event</span>
            </button>
          )}
        </section>
      ) : (
        <section
          aria-label="Daftar event terbaru"
          className="grid grid-cols-1 gap-4 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4"
        >
          {filteredEvents.map((evt) => (
            <EventCard key={evt.slug} event={evt} />
          ))}
        </section>
      )}
    </div>
  );
}
