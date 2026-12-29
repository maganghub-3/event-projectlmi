"use client";

import { useMemo, useEffect, useState, useSyncExternalStore } from "react";
import { X } from "lucide-react";
import Icon from "./Icon";
import EventCard from "@/components/events/event-card";
import { CATEGORIES, INITIAL_EVENTS } from "./data";
import { BRAND } from "@/constants/brand";
import { getPublicEvents, sortActiveEventsFirst } from "@/features/events/api";
import { useClientNow } from "@/lib/use-client-now";
import {
  getPublicEventsServerSnapshot,
  getPublicEventsSnapshot,
  prunePublicEventsAgainstServer,
  subscribePublicEvents,
  toLandingEvent,
} from "@/lib/public-event-store";
export { INITIAL_EVENTS };

export default function EventSection({
  events: providedEvents = null,
  loading: providedLoading = false,
  activeCategory = "all",
  searchQuery = "",
  selectedCity = "Semua Kota",
  onClearSearch,
  onClearCategory,
  onClearCity,
  onResetFilters,
}) {
  const [fetchedEvents, setFetchedEvents] = useState([]);
  const [fetching, setFetching] = useState(providedEvents === null);
  const nowMs = useClientNow();

  useEffect(() => {
    if (providedEvents !== null) return undefined;
    let active = true;
    getPublicEvents()
      .then((items) => {
        prunePublicEventsAgainstServer(items);
        if (active) setFetchedEvents(items);
      })
      .finally(() => {
        if (active) setFetching(false);
      });
    return () => {
      active = false;
    };
  }, [providedEvents]);

  const published = useSyncExternalStore(
    subscribePublicEvents,
    getPublicEventsSnapshot,
    getPublicEventsServerSnapshot,
  );

  const allEvents = useMemo(() => {
    if (providedEvents !== null) return providedEvents;
    const bySlug = new Map(fetchedEvents.map((event) => [event.slug, event]));
    published
      .map((record) => toLandingEvent(record))
      .filter(Boolean)
      .forEach((event) => {
        const existing = bySlug.get(event.slug);
        if (!existing) {
          bySlug.set(event.slug, event);
        } else if (!existing.image && event.image) {
          bySlug.set(event.slug, { ...existing, image: event.image });
        }
      });
    return sortActiveEventsFirst([...bySlug.values()], nowMs);
  }, [providedEvents, fetchedEvents, published, nowMs]);

  const isLoading = providedEvents !== null ? providedLoading : fetching;

  // Filter events realtime (mencocokkan judul, venue, kota, kategori, dan tag)
  const filteredEvents = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const cityFilter = selectedCity.toLowerCase();
    return allEvents.filter((evt) => {
      const matchSearch =
        !q ||
        evt.title.toLowerCase().includes(q) ||
        evt.venue.toLowerCase().includes(q) ||
        evt.city.toLowerCase().includes(q) ||
        String(evt.category || "")
          .toLowerCase()
          .includes(q) ||
        (Array.isArray(evt.tags) &&
          evt.tags.some((tag) => String(tag).toLowerCase().includes(q)));

      const matchCity =
        selectedCity === "Semua Kota" ||
        evt.city.toLowerCase().includes(cityFilter);

      const matchCategory =
        activeCategory === "all" || evt.categoryKey === activeCategory;

      return matchSearch && matchCity && matchCategory;
    });
  }, [activeCategory, allEvents, searchQuery, selectedCity]);

  const activeCategoryLabel =
    CATEGORIES.find((cat) => cat.id === activeCategory)?.name || activeCategory;
  const hasActiveFilters =
    activeCategory !== "all" ||
    selectedCity !== "Semua Kota" ||
    Boolean(searchQuery.trim());

  // Observer untuk animasi kartu event muncul dari samping saat di-scroll
  useEffect(() => {
    const elements = document.querySelectorAll("#event [data-reveal]");
    if (!elements.length) return;

    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            entry.target.classList.add("reveal-visible");
            observer.unobserve(entry.target);
          }
        });
      },
      { threshold: 0.08, rootMargin: "0px 0px -30px 0px" },
    );

    elements.forEach((el) => observer.observe(el));
    return () => observer.disconnect();
  }, [filteredEvents]);

  return (
    <section id="event" className="pt-6 pb-14 md:pt-8 md:pb-16 scroll-mt-20">
      <div className="max-w-6xl mx-auto px-4 sm:px-6">
        {/* Section Header */}
        <div
          data-reveal="left"
          className="flex flex-col md:flex-row md:items-end justify-between mb-6 gap-4"
        >
          <div>
            {/* Badge penanda non-interaktif (tint merek, tanpa hover) */}
            <div className="inline-flex items-center gap-1.5 text-xs font-extrabold uppercase tracking-wider text-brand-700 bg-brand-50 px-3 py-1 rounded-full select-none pointer-events-none">
              <Icon name="sparkles" className="w-3.5 h-3.5 text-brand-500" />
              <span>Paling Ditunggu Minggu Ini</span>
            </div>
            <h2 className="text-3xl sm:text-4xl font-extrabold text-slate-900 mt-2">
              Event Pilihan Teman {BRAND.name}
            </h2>
          </div>

          {/* Quick Filter Status Indicator */}
          <div className="flex items-center gap-3">
            <span className="text-xs font-semibold text-slate-600 bg-slate-100 px-3.5 py-1.5 rounded-full border border-slate-200">
              Ditemukan <strong>{filteredEvents.length}</strong> event
            </span>
          </div>
        </div>

        {/* Chip Filter Aktif di halaman hasil pencarian (terpilih + tombol hapus) */}
        {hasActiveFilters && (
          <div
            role="region"
            aria-label="Filter pencarian aktif"
            className="mb-6 flex flex-wrap items-center gap-2"
          >
            <span className="text-xs font-medium text-slate-500 mr-1">
              Filter aktif:
            </span>
            {searchQuery.trim() && (
              <button
                type="button"
                onClick={onClearSearch}
                aria-label={`Hapus filter pencarian ${searchQuery}`}
                className="inline-flex items-center gap-1.5 min-h-9.5 px-3.5 rounded-full bg-brand-600 text-white text-sm font-medium cursor-pointer transition-all hover:bg-brand-700 active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 focus-visible:ring-offset-2"
              >
                <span>&ldquo;{searchQuery.trim()}&rdquo;</span>
                <X className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            )}
            {activeCategory !== "all" && (
              <button
                type="button"
                onClick={onClearCategory}
                aria-label={`Hapus filter kategori ${activeCategoryLabel}`}
                className="inline-flex items-center gap-1.5 min-h-9.5 px-3.5 rounded-full bg-brand-600 text-white text-sm font-medium cursor-pointer transition-all hover:bg-brand-700 active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 focus-visible:ring-offset-2"
              >
                <span>{activeCategoryLabel}</span>
                <X className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            )}
            {selectedCity !== "Semua Kota" && (
              <button
                type="button"
                onClick={onClearCity}
                aria-label={`Hapus filter kota ${selectedCity}`}
                className="inline-flex items-center gap-1.5 min-h-9.5 px-3.5 rounded-full bg-brand-600 text-white text-sm font-medium cursor-pointer transition-all hover:bg-brand-700 active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 focus-visible:ring-offset-2"
              >
                <span>{selectedCity}</span>
                <X className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            )}
            <button
              type="button"
              onClick={onResetFilters}
              className="ml-1 inline-flex min-h-6 items-center px-1 text-xs font-semibold text-slate-600 hover:text-brand-700 underline underline-offset-2 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 rounded"
            >
              Reset semua
            </button>
          </div>
        )}

        {/* Event Cards Grid */}
        {isLoading ? (
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4">
            {Array.from({ length: 4 }).map((_, idx) => (
              <div
                key={idx}
                className="overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-xs animate-pulse"
              >
                <div className="aspect-video bg-slate-200" />
                <div className="p-3.5 space-y-2.5">
                  <div className="h-3 w-24 rounded-full bg-slate-200" />
                  <div className="h-4 w-4/5 rounded-lg bg-slate-200" />
                  <div className="h-3 w-2/3 rounded-full bg-slate-100" />
                  <div className="pt-2 border-t border-slate-100">
                    <div className="h-4 w-20 rounded-lg bg-slate-200" />
                  </div>
                </div>
              </div>
            ))}
          </div>
        ) : filteredEvents.length === 0 ? (
          <div className="text-center py-14 bg-white rounded-3xl border border-dashed border-slate-300 p-8">
            <Icon name="search" className="mx-auto h-11 w-11 text-slate-400" />
            <h3 className="text-lg font-bold text-slate-800 mt-3">
              {hasActiveFilters
                ? "Event tidak ditemukan"
                : "Belum ada event yang dipublikasikan"}
            </h3>
            <p className="text-sm text-slate-600 max-w-md mx-auto mt-1">
              {hasActiveFilters
                ? "Coba cari dengan kata kunci lain, atau ubah filter kategori dan kota yang kamu pilih."
                : "Event yang dipublikasikan oleh penyelenggara mitra akan langsung tampil di sini."}
            </p>
            {hasActiveFilters && (
              <button
                type="button"
                onClick={onResetFilters}
                className="mt-4 px-5 py-2.5 bg-brand-600 text-white font-bold rounded-full text-xs shadow-md hover:bg-brand-700 transition cursor-pointer"
              >
                Tampilkan Semua Event
              </button>
            )}
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4">
            {filteredEvents.map((event, idx) => (
              <EventCard
                key={event.slug || event.id}
                event={event}
                data-reveal={idx % 2 === 0 ? "left" : "right"}
                style={{ transitionDelay: `${(idx % 4) * 90}ms` }}
              />
            ))}
          </div>
        )}
      </div>
    </section>
  );
}
