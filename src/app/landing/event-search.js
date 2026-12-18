"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import Image from "next/image";
import { ArrowRight, Calendar, MapPin, Search, X } from "lucide-react";
import { isOptimizableImageSrc } from "@/lib/image-utils";

function getPublishedOrder(evt, fallbackIndex) {
  if (evt.publishedAt) {
    const ms = new Date(evt.publishedAt).getTime();
    if (!Number.isNaN(ms)) return ms;
  }
  return fallbackIndex;
}

export default function EventSearch({
  searchQuery = "",
  onSearchChange,
  events = [],
  onSubmit,
}) {
  const [open, setOpen] = useState(false);
  const containerRef = useRef(null);
  const inputRef = useRef(null);

  // Tutup kotak melayang saat klik di luar atau tekan Escape.
  useEffect(() => {
    if (!open) return undefined;

    const handlePointerDown = (event) => {
      if (!containerRef.current?.contains(event.target)) {
        setOpen(false);
      }
    };

    const handleKeyDown = (event) => {
      if (event.key === "Escape") {
        setOpen(false);
        inputRef.current?.blur();
      }
    };

    document.addEventListener("mousedown", handlePointerDown);
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("mousedown", handlePointerDown);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [open]);

  // Urutkan terbaru dulu lalu saring sesuai kata kunci secara real-time.
  const matchedEvents = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const withOrder = events.map((evt, idx) => ({
      evt,
      order: getPublishedOrder(evt, idx + 1),
    }));

    const filtered = withOrder.filter(({ evt }) => {
      if (!q) return true;
      return (
        String(evt.title || "").toLowerCase().includes(q) ||
        String(evt.venue || "").toLowerCase().includes(q) ||
        String(evt.city || "").toLowerCase().includes(q) ||
        String(evt.category || "").toLowerCase().includes(q) ||
        String(evt.host || evt.organizer?.name || "").toLowerCase().includes(q) ||
        (Array.isArray(evt.tags) &&
          evt.tags.some((tag) => String(tag).toLowerCase().includes(q)))
      );
    });

    return filtered
      .sort((a, b) => b.order - a.order)
      .map(({ evt }) => evt);
  }, [events, searchQuery]);

  const visibleEvents = matchedEvents.slice(0, 5);
  const trimmedQuery = searchQuery.trim();

  const handleSubmit = (e) => {
    e.preventDefault();
    setOpen(false);
    inputRef.current?.blur();
    onSubmit?.();
  };

  return (
    <div
      ref={containerRef}
      className="relative z-30 mt-3 md:-mt-8 lg:-mt-9 mx-auto w-full max-w-2xl px-4 sm:px-6 text-left"
    >
      {/* Search Bar Liquid Glass Murni (tanpa tombol Cari) */}
      <form
        role="search"
        onSubmit={handleSubmit}
        onClick={() => {
          setOpen(true);
          inputRef.current?.focus();
        }}
        className={`relative flex items-center gap-3 overflow-hidden rounded-full border px-5 sm:px-6 py-1.5 backdrop-blur-2xl backdrop-saturate-150 transition-all duration-300 cursor-text ${
          open
            ? "border-white bg-white/95 ring-2 ring-brand-500/25 shadow-[inset_0_1px_2px_rgba(255,255,255,1),0_24px_56px_-14px_rgba(59,65,151,0.25)]"
            : "border-white/85 bg-white/85 ring-1 ring-slate-900/6 shadow-[inset_0_1px_1.5px_rgba(255,255,255,0.9),0_20px_48px_-14px_rgba(15,23,42,0.18)] hover:bg-white/92"
        }`}
      >
        {/* Kilau refraksi kaca bagian atas */}
        <span
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 top-0 h-1/2 rounded-t-full bg-linear-to-b from-white/60 to-transparent"
        />

        <Search
          className="relative z-10 h-5 w-5 shrink-0 text-brand-700"
          aria-hidden="true"
        />

        <input
          ref={inputRef}
          id="hero-search"
          type="text"
          role="combobox"
          value={searchQuery}
          onFocus={() => setOpen(true)}
          onChange={(e) => {
            onSearchChange?.(e.target.value);
            if (!open) setOpen(true);
          }}
          placeholder="Cari konser, workshop, kajian, atau nama EO..."
          aria-label="Cari acara"
          aria-expanded={open}
          aria-controls={open ? "landing-search-results" : undefined}
          autoComplete="off"
          className="relative z-10 min-w-0 flex-1 bg-transparent py-2.5 sm:py-3 text-sm sm:text-base font-medium text-slate-900 outline-none placeholder:font-normal placeholder:text-slate-600"
        />

        {searchQuery && (
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onSearchChange?.("");
              inputRef.current?.focus();
            }}
            aria-label="Hapus kata kunci pencarian"
            className="relative z-10 flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-white/60 text-slate-500 ring-1 ring-white/80 transition hover:bg-white hover:text-slate-800 cursor-pointer"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        )}
      </form>

      {/* Container Box Melayang Liquid Glass */}
      {open && (
        <div
          id="landing-search-results"
          role="region"
          aria-label="Daftar saran event"
          className="absolute inset-x-4 sm:inset-x-6 top-full z-40 mt-3 overflow-hidden rounded-3xl border border-white/80 bg-white/75 backdrop-blur-2xl backdrop-saturate-150 ring-1 ring-slate-900/6 shadow-[inset_0_1px_1.5px_rgba(255,255,255,0.95),0_28px_64px_-16px_rgba(15,23,42,0.22)]"
        >
          {/* Header Box Melayang */}
          <div className="flex items-center justify-between gap-2 border-b border-slate-900/6 px-5 py-3">
            <span className="text-xs font-extrabold uppercase tracking-wider text-slate-600">
              {trimmedQuery
                ? `Hasil pencarian (${matchedEvents.length})`
                : "Event Terbaru"}
            </span>
            <Link
              href={
                trimmedQuery
                  ? `/explore?q=${encodeURIComponent(trimmedQuery)}`
                  : "/explore"
              }
              onClick={() => setOpen(false)}
              className="inline-flex items-center gap-1 text-xs font-bold text-brand-700 transition hover:underline"
            >
              <span>Lihat semua</span>
              <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
            </Link>
          </div>

          {/* Daftar Event Live */}
          {visibleEvents.length > 0 ? (
            <ul className="max-h-96 divide-y divide-slate-900/6 overflow-y-auto">
              {visibleEvents.map((evt) => {
                const isFree = Number(evt.price || 0) === 0;
                const organizerName =
                  evt.organizer?.name || evt.host || "Penyelenggara LMI";
                const organizerLogo = evt.organizer?.logo || "";
                const locationText =
                  evt.format === "ONLINE"
                    ? "Acara Online"
                    : [evt.venue, evt.city].filter(Boolean).join(", ");

                return (
                  <li key={evt.slug}>
                    <Link
                      href={`/event/${evt.slug}`}
                      onClick={() => setOpen(false)}
                      className="group flex items-center gap-3.5 px-4 sm:px-5 py-3 transition hover:bg-white/70"
                    >
                      {/* Thumbnail Poster */}
                      <div className="relative h-14 w-22 sm:h-15 sm:w-24 shrink-0 overflow-hidden rounded-xl bg-slate-100 ring-1 ring-slate-900/5">
                        {evt.image ? (
                          <Image
                            src={evt.image}
                            alt={evt.alt || evt.title}
                            fill
                            sizes="96px"
                            unoptimized={!isOptimizableImageSrc(evt.image)}
                            className="object-cover transition duration-300 group-hover:scale-105"
                          />
                        ) : (
                          <div className="h-full w-full bg-linear-to-br from-brand-700 to-brand-900" />
                        )}
                      </div>

                      {/* Info Event */}
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-1.5 min-w-0">
                          {organizerLogo ? (
                            <Image
                              src={organizerLogo}
                              alt={organizerName}
                              width={16}
                              height={16}
                              unoptimized={!isOptimizableImageSrc(organizerLogo)}
                              className="h-4 w-4 shrink-0 rounded-full border border-white/90 bg-white object-cover shadow-2xs"
                            />
                          ) : (
                            <span className="flex h-4 w-4 shrink-0 items-center justify-center rounded-full bg-brand-50 text-[9px] font-extrabold text-brand-700">
                              {organizerName.charAt(0).toUpperCase()}
                            </span>
                          )}
                          <span className="truncate text-[11px] font-semibold text-slate-600">
                            {organizerName}
                          </span>
                        </div>

                        <p className="mt-0.5 truncate text-sm font-extrabold text-slate-900 transition group-hover:text-brand-700">
                          {evt.title}
                        </p>

                        <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-0.5 text-[11px] text-slate-600">
                          <span className="inline-flex items-center gap-1 truncate">
                            <Calendar className="h-3 w-3 shrink-0 text-slate-400" aria-hidden="true" />
                            <span>
                              {evt.day} {evt.month} {evt.year}
                            </span>
                          </span>
                          {locationText && (
                            <span className="inline-flex items-center gap-1 truncate max-w-48">
                              <MapPin className="h-3 w-3 shrink-0 text-slate-400" aria-hidden="true" />
                              <span className="truncate">{locationText}</span>
                            </span>
                          )}
                        </div>
                      </div>

                      {/* Harga */}
                      <div className="shrink-0 text-right">
                        <p className="text-xs sm:text-sm font-black text-brand-700 tabular-nums">
                          {isFree
                            ? "Gratis"
                            : `Rp ${Number(evt.price || 0).toLocaleString("id-ID")}`}
                        </p>
                      </div>
                    </Link>
                  </li>
                );
              })}
            </ul>
          ) : (
            <div className="px-5 py-8 text-center">
              <p className="text-sm font-bold text-slate-800">
                Event tidak ditemukan
              </p>
              <p className="mt-1 text-xs text-slate-600">
                Tidak ada acara yang cocok dengan kata kunci &ldquo;{trimmedQuery}&rdquo;.
              </p>
              <Link
                href="/explore"
                onClick={() => setOpen(false)}
                className="mt-3 inline-flex items-center gap-1.5 rounded-full bg-white/80 px-4 py-2 text-xs font-bold text-brand-700 ring-1 ring-white shadow-xs transition hover:bg-white"
              >
                <span>Jelajahi semua event</span>
                <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
              </Link>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
