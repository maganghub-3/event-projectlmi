"use client";

import { useState, useEffect, useMemo, useSyncExternalStore } from "react";
import { useRouter } from "next/navigation";
import {
  Activity,
  BookOpen,
  Hash,
  MapPin,
  Music,
  Palette,
  Ticket,
  TrendingUp,
  Utensils,
  X,
} from "lucide-react";
import Navbar from "./Navbar";
import HeroBanner from "./banner";
import KategoriSection from "./kategori";
import EventSection from "./event";
import BlogSection from "./blog";
import BantuanSection from "./bantuan";
import SiteFooter from "@/components/layout/site-footer";
import Icon from "./Icon";
import { INITIAL_EVENTS } from "./data";
import { buildTrendingItems } from "./trending";
import {
  getPublicEventsServerSnapshot,
  getPublicEventsSnapshot,
  subscribePublicEvents,
  toLandingEvent,
} from "@/lib/public-event-store";
import notify from "@/lib/sweetalert";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

const TREND_ICON_MAP = {
  musik: Music,
  festival: Utensils,
  workshop: BookOpen,
  seni: Palette,
  olahraga: Activity,
  presale: Ticket,
  city: MapPin,
  tag: Hash,
};

const BASE_CITIES = [
  "Jakarta",
  "Bandung",
  "Surabaya",
  "Yogyakarta",
  "Bali",
];

export default function LandingPage() {
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedCity, setSelectedCity] = useState("Semua Kota");
  const [activeCategory, setActiveCategory] = useState("all");
  const router = useRouter();

  const published = useSyncExternalStore(
    subscribePublicEvents,
    getPublicEventsSnapshot,
    getPublicEventsServerSnapshot
  );

  const allEvents = useMemo(() => {
    const fromEO = published.map((record) => toLandingEvent(record));
    const bySlug = new Map(INITIAL_EVENTS.map((event) => [event.slug, event]));
    fromEO.forEach((event) => bySlug.set(event.slug, event));
    return [...bySlug.values()];
  }, [published]);

  const trendingItems = useMemo(
    () => buildTrendingItems(allEvents, 6),
    [allEvents]
  );

  const cityOptions = useMemo(() => {
    const set = new Set(BASE_CITIES);
    allEvents.forEach((evt) => {
      if (evt.city) set.add(evt.city);
    });
    return ["Semua Kota", ...set];
  }, [allEvents]);

  const scrollToResults = () => {
    const section = document.getElementById("event");
    if (section) {
      section.scrollIntoView({ behavior: "smooth", block: "start" });
    }
  };

  const handleSelectTrend = (chip) => {
    if (chip.type === "category") {
      const next = activeCategory === chip.value ? "all" : chip.value;
      setActiveCategory(next);
      if (next !== "all") scrollToResults();
      return;
    }
    const isSame = searchQuery.trim().toLowerCase() === chip.value.toLowerCase();
    const next = isSame ? "" : chip.value;
    setSearchQuery(next);
    if (next) scrollToResults();
  };

  // Scroll reveal observer — animasi kartu muncul saat di-scroll
  useEffect(() => {
    const elements = document.querySelectorAll("[data-reveal]");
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
      { threshold: 0.12, rootMargin: "0px 0px -40px 0px" }
    );

    elements.forEach((el) => observer.observe(el));
    return () => observer.disconnect();
  }, []);

  // Pindah ke halaman sub kategori setelah user memilih kategori
  const handleSelectCategory = (id) => {
    router.push(`/sub-kategori?c=${encodeURIComponent(id)}`);
  };

  return (
    <div className="min-h-screen bg-[#F7F8FC] text-slate-800 flex flex-col font-sans selection:bg-brand-200 selection:text-brand-900">

      {/* 1. NAVBAR & HEADER (File: Navbar.js) */}
      <Navbar />

      {/* 2. FULL-HERO AUTO-SLIDER + FLOATING CAPSULE SEARCH BAR */}
      <section id="beranda" className="relative pb-8 md:pb-12 scroll-mt-20">
        <h1 className="sr-only">
          Cari &amp; Beli Tiket Resmi Paling Nyaman di Indonesia
        </h1>

        {/* Full-Width Auto-Sliding Banner */}
        <HeroBanner
          onSlideClick={(banner, idx) => {
            if (banner.link && banner.link !== "#") {
              router.push(banner.link);
              return;
            }
            notify.toast(`Membuka banner ke-${idx + 1}`);
          }}
        />

        {/* Floating Capsule Search Bar tepat di kaki Hero Banner (sejajar lebar max-w-6xl dengan daftar event) */}
        <div className="relative z-20 -mt-10 sm:-mt-14 max-w-6xl mx-auto px-4 sm:px-6">
          <div className="bg-white p-4 sm:p-6 rounded-3xl shadow-2xl shadow-slate-900/12 border border-slate-200/90 text-left">
            <div className="grid grid-cols-1 sm:grid-cols-12 gap-3 items-stretch">
              <div className="sm:col-span-6 lg:col-span-7 flex items-center gap-3 px-4 py-3 rounded-2xl bg-slate-50 border border-slate-200/80 focus-within:border-brand-500 focus-within:bg-white focus-within:ring-2 focus-within:ring-brand-100 transition-all">
                <Icon name="search" className="w-5 h-5 text-brand-600 shrink-0" />
                <div className="w-full min-w-0">
                  <label
                    htmlFor="hero-search"
                    className="block text-xs font-medium text-slate-500"
                  >
                    Cari acara
                  </label>
                  <input
                    id="hero-search"
                    type="text"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === "Enter") scrollToResults();
                    }}
                    placeholder="Konser, artis, atau workshop..."
                    className="w-full bg-transparent text-sm font-semibold text-slate-800 placeholder-slate-400 outline-none"
                  />
                </div>
                {searchQuery && (
                  <button
                    type="button"
                    onClick={() => setSearchQuery("")}
                    aria-label="Hapus kata kunci pencarian"
                    className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-slate-400 transition hover:bg-slate-200/70 hover:text-slate-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500"
                  >
                    <X className="h-4 w-4" />
                  </button>
                )}
              </div>

              <div className="sm:col-span-4 lg:col-span-3 flex items-center gap-3 px-4 py-3 rounded-2xl bg-slate-50 border border-slate-200/80 focus-within:border-brand-500 focus-within:bg-white focus-within:ring-2 focus-within:ring-brand-100 transition-all">
                <Icon name="mapPin" className="w-5 h-5 text-brand-500 shrink-0" />
                <div className="w-full min-w-0">
                  <label
                    htmlFor="city-select"
                    className="block text-xs font-medium text-slate-500"
                  >
                    Lokasi kota
                  </label>
                  <Select value={selectedCity} onValueChange={setSelectedCity}>
                    <SelectTrigger
                      id="city-select"
                      className="h-auto w-full border-0 bg-transparent p-0 text-sm font-semibold text-slate-800 shadow-none focus-visible:ring-0 data-[size=default]:h-auto"
                    >
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent position="popper">
                      {cityOptions.map((city) => (
                        <SelectItem key={city} value={city}>
                          {city}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              </div>

              <div className="sm:col-span-2">
                <button
                  type="button"
                  onClick={scrollToResults}
                  className="flex h-full min-h-12 w-full items-center justify-center gap-2 rounded-2xl bg-brand-600 px-5 text-sm font-bold text-white shadow-md shadow-brand-600/20 transition-all hover:bg-brand-700 active:scale-[0.98] cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 focus-visible:ring-offset-2"
                >
                  <Icon name="search" className="h-4 w-4 shrink-0" />
                  <span>Cari</span>
                </button>
              </div>
            </div>

            {/* Tren saat ini (dinamis dari acara aktif, interaktif, aksesibel) */}
            {trendingItems.length > 0 && (
              <div
                role="group"
                aria-labelledby="trending-label"
                className="mt-3.5 pt-3.5 border-t border-slate-100 flex flex-col sm:flex-row sm:items-center gap-2.5"
              >
                <span
                  id="trending-label"
                  className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-600 shrink-0"
                >
                  <TrendingUp className="h-4 w-4 text-brand-600 shrink-0" />
                  <span>Tren saat ini</span>
                </span>

                <div className="relative min-w-0 flex-1">
                  <div className="flex flex-nowrap sm:flex-wrap items-center gap-2 overflow-x-auto pb-1 sm:pb-0 pr-8 sm:pr-0 scrollbar-none [&::-webkit-scrollbar]:hidden">
                    {trendingItems.map((chip) => {
                      const isSelected =
                        chip.type === "category"
                          ? activeCategory === chip.value
                          : searchQuery.trim().toLowerCase() ===
                            chip.value.toLowerCase();
                      const ChipIcon = TREND_ICON_MAP[chip.icon] || Hash;

                      return (
                        <button
                          key={chip.id}
                          type="button"
                          aria-pressed={isSelected}
                          aria-label={
                            isSelected
                              ? `Hapus filter ${chip.label}`
                              : `Cari acara ${chip.label} (${chip.count} acara)`
                          }
                          onClick={() => handleSelectTrend(chip)}
                          className={`inline-flex items-center gap-1.5 shrink-0 min-h-10.5 sm:min-h-9.5 px-3.5 rounded-full border text-sm font-medium cursor-pointer transition-all active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 focus-visible:ring-offset-2 ${
                            isSelected
                              ? "bg-brand-600 border-brand-600 text-white shadow-xs hover:bg-brand-700"
                              : "bg-white border-slate-200 text-slate-700 hover:border-brand-300 hover:bg-brand-50 hover:text-brand-700"
                          }`}
                        >
                          <ChipIcon className="h-3.5 w-3.5 shrink-0" />
                          <span>{chip.label}</span>
                          <span
                            className={`text-xs ${
                              isSelected ? "text-white/80" : "text-slate-400"
                            }`}
                          >
                            · {chip.count}
                          </span>
                          {isSelected && (
                            <X className="h-3.5 w-3.5 shrink-0 ml-0.5" aria-hidden="true" />
                          )}
                        </button>
                      );
                    })}
                  </div>
                  {/* Efek pudar di tepi kanan pada tampilan HP agar terlihat bisa digeser */}
                  <div
                    aria-hidden="true"
                    className="pointer-events-none absolute inset-y-0 right-0 w-10 bg-linear-to-l from-white via-white/85 to-transparent sm:hidden"
                  />
                </div>
              </div>
            )}
          </div>
        </div>
      </section>

      {/* 3. EVENT SECTION (File: event.js) — langsung di bawah pencarian */}
      <EventSection
        activeCategory={activeCategory}
        searchQuery={searchQuery}
        selectedCity={selectedCity}
        onClearSearch={() => setSearchQuery("")}
        onClearCategory={() => setActiveCategory("all")}
        onClearCity={() => setSelectedCity("Semua Kota")}
        onResetFilters={() => {
          setActiveCategory("all");
          setSelectedCity("Semua Kota");
          setSearchQuery("");
        }}
      />

      {/* 4. KATEGORI SECTION (File: kategori.js) — di bawah daftar event */}
      <KategoriSection
        activeCategory={activeCategory}
        onSelectCategory={handleSelectCategory}
      />

      

      {/* 6. BLOG & KILAS EVENT KERJASAMA (File: blog.js) */}
      <BlogSection />

      {/* 7. BANTUAN SECTION (File: bantuan.js) */}
      <BantuanSection />

      {/* 8. FOOTER (Terpusat: site-footer.jsx) */}
      <SiteFooter />

    </div>
  );
}
