"use client";

import { useState, useEffect, useMemo, useSyncExternalStore } from "react";
import { useRouter } from "next/navigation";
import Navbar from "./Navbar";
import HeroBanner from "./banner";
import EventSearch from "./event-search";
import KategoriSection from "./kategori";
import EventSection from "./event";
import BlogSection from "./blog";
import BantuanSection from "./bantuan";
import SiteFooter from "@/components/layout/site-footer";
import { INITIAL_EVENTS } from "./data";
import {
  getPublicEventsServerSnapshot,
  getPublicEventsSnapshot,
  subscribePublicEvents,
  toLandingEvent,
} from "@/lib/public-event-store";
import notify from "@/lib/sweetalert";

export default function LandingPage() {
  const [searchQuery, setSearchQuery] = useState("");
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

  const scrollToResults = () => {
    const section = document.getElementById("event");
    if (section) {
      section.scrollIntoView({ behavior: "smooth", block: "start" });
    }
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

        {/* Floating Capsule Search Bar tepat di kaki Hero Banner */}
        <EventSearch
          searchQuery={searchQuery}
          onSearchChange={setSearchQuery}
          events={allEvents}
          onSubmit={scrollToResults}
        />
      </section>

      {/* 3. EVENT SECTION (File: event.js) — langsung di bawah pencarian */}
      <EventSection
        activeCategory={activeCategory}
        searchQuery={searchQuery}
        onClearSearch={() => setSearchQuery("")}
        onClearCategory={() => setActiveCategory("all")}
        onResetFilters={() => {
          setActiveCategory("all");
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
