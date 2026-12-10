"use client";

import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import Button from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { BRAND } from "@/constants/brand";
import {
  CATEGORIES,
  getNewsSnapshot,
  getServerNewsSnapshot,
  subscribeNews,
} from "@/data/news-store";

const CATEGORY_GRADIENTS = {
  musik: "from-purple-600 via-indigo-600 to-brand-700",
  festival: "from-amber-500 via-orange-600 to-rose-600",
  olahraga: "from-emerald-500 via-teal-600 to-cyan-700",
  workshop: "from-brand-600 via-indigo-600 to-slate-800",
};

export default function BlogSection() {
  const [selectedCategory, setSelectedCategory] = useState("all");
  const tabsRef = useRef(null);
  const dragRef = useRef({ active: false, startX: 0, startScrollLeft: 0, dragged: false });
  const [isDragging, setIsDragging] = useState(false);
  const [scrollEdge, setScrollEdge] = useState({ left: false, right: true });

  const syncScrollState = useCallback(() => {
    const el = tabsRef.current;
    if (!el) return;
    const left = el.scrollLeft > 4;
    const right = el.scrollLeft + el.clientWidth < el.scrollWidth - 4;
    setScrollEdge((prev) =>
      prev.left === left && prev.right === right ? prev : { left, right }
    );
  }, []);

  useEffect(() => {
    const el = tabsRef.current;
    if (!el) return undefined;

    const frame = requestAnimationFrame(syncScrollState);
    const resizeObserver =
      typeof ResizeObserver !== "undefined"
        ? new ResizeObserver(syncScrollState)
        : null;
    resizeObserver?.observe(el);
    window.addEventListener("resize", syncScrollState);

    return () => {
      cancelAnimationFrame(frame);
      resizeObserver?.disconnect();
      window.removeEventListener("resize", syncScrollState);
    };
  }, [syncScrollState]);

  const handleScrollTabs = (direction) => {
    const el = tabsRef.current;
    if (!el) return;
    el.scrollBy({ left: direction * 260, behavior: "smooth" });
  };

  // Dukung geser horizontal dengan klik & seret kursor (drag-to-scroll).
  const handleMouseDownTabs = (event) => {
    if (event.button !== 0) return;
    const el = tabsRef.current;
    if (!el) return;
    dragRef.current = {
      active: true,
      startX: event.clientX,
      startScrollLeft: el.scrollLeft,
      dragged: false,
    };
    setIsDragging(true);
  };

  useEffect(() => {
    if (!isDragging) return undefined;

    const handleMouseMove = (event) => {
      const el = tabsRef.current;
      if (!el || !dragRef.current.active) return;
      const dx = event.clientX - dragRef.current.startX;
      if (Math.abs(dx) > 4) {
        dragRef.current.dragged = true;
      }
      el.scrollLeft = dragRef.current.startScrollLeft - dx;
    };

    const handleMouseUp = () => {
      dragRef.current.active = false;
      setIsDragging(false);
    };

    window.addEventListener("mousemove", handleMouseMove);
    window.addEventListener("mouseup", handleMouseUp);
    return () => {
      window.removeEventListener("mousemove", handleMouseMove);
      window.removeEventListener("mouseup", handleMouseUp);
    };
  }, [isDragging]);

  const handleSelectTab = (tabId) => {
    if (dragRef.current.dragged) {
      dragRef.current.dragged = false;
      return;
    }
    setSelectedCategory(tabId);
  };

  const allNews = useSyncExternalStore(
    subscribeNews,
    getNewsSnapshot,
    getServerNewsSnapshot
  );

  const publishedStories = allNews.filter((item) => item.status === "published");
  const filteredStories =
    selectedCategory === "all"
      ? publishedStories
      : publishedStories.filter((s) => s.category === selectedCategory);

  // Kartu hasil filter dibuat ulang, jadi perlu di-observe lagi agar
  // tidak tetap opacity: 0 dari [data-reveal].
  useEffect(() => {
    const elements = document.querySelectorAll("#blog [data-reveal]");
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
      { threshold: 0.08, rootMargin: "0px 0px -30px 0px" }
    );

    elements.forEach((el) => observer.observe(el));
    return () => observer.disconnect();
  }, [selectedCategory, filteredStories.length]);

  return (
    <section
      id="blog"
      className="py-16 md:py-24 bg-white scroll-mt-20 border-b border-slate-200/80"
    >
      <div className="max-w-6xl mx-auto px-4 sm:px-6">
        {/* Section Header */}
        <div data-reveal="bottom" className="text-center max-w-3xl mx-auto">
          <span className="text-xs font-extrabold uppercase tracking-wider text-brand-700 bg-brand-50 px-3.5 py-1.5 rounded-full border border-brand-200/80">
            Berita &amp; Kilas Event Kerjasama
          </span>
          <h2 className="text-3xl sm:text-4xl font-black text-slate-900 mt-3 tracking-tight">
            Event yang Pernah Tumbuh Bersama {BRAND.name}
          </h2>
          <p className="text-sm sm:text-base text-slate-500 mt-3 leading-relaxed">
            Liputan dokumentasi dan cerita di balik layar bagaimana kami membantu penyelenggara event di Indonesia mengelola tiket resmi, sistem antrean cepat, dan pencairan dana tepat waktu.
          </p>
        </div>

        {/* Filter Kategori Tab: 1 baris geser horizontal + tombol panah kiri/kanan */}
        <div
          data-reveal="bottom"
          className="relative mx-auto mt-7 mb-10 flex max-w-5xl items-center gap-2"
        >
          <button
            type="button"
            onClick={() => handleScrollTabs(-1)}
            disabled={!scrollEdge.left}
            aria-label="Geser kategori ke kiri"
            className="hidden sm:inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-slate-200 bg-white text-slate-600 shadow-xs transition hover:border-brand-300 hover:bg-brand-50 hover:text-brand-700 disabled:opacity-35 disabled:pointer-events-none cursor-pointer"
          >
            <ChevronLeft className="h-4 w-4" aria-hidden="true" />
          </button>

          <div className="relative min-w-0 flex-1">
            {scrollEdge.left && (
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-y-0 left-0 z-10 w-8 bg-linear-to-r from-white to-transparent"
              />
            )}
            <div
              ref={tabsRef}
              onScroll={syncScrollState}
              onMouseDown={handleMouseDownTabs}
              role="tablist"
              aria-label="Filter kategori berita"
              className={`flex flex-nowrap items-center gap-2 overflow-x-auto py-1 select-none scrollbar-none [&::-webkit-scrollbar]:hidden ${
                isDragging ? "cursor-grabbing" : "cursor-grab"
              }`}
            >
              {[{ id: "all", label: "Semua Liputan" }, ...CATEGORIES].map((tab) => {
                const active = selectedCategory === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    role="tab"
                    aria-selected={active}
                    onClick={() => handleSelectTab(tab.id)}
                    className={`shrink-0 whitespace-nowrap px-4 py-2 rounded-full text-xs font-bold transition-all ${
                      isDragging ? "cursor-grabbing" : "cursor-pointer"
                    } ${
                      active
                        ? "bg-brand-600 text-white shadow-sm shadow-brand-600/25"
                        : "bg-slate-100 text-slate-600 hover:bg-slate-200 hover:text-slate-900"
                    }`}
                  >
                    {tab.label}
                  </button>
                );
              })}
            </div>
            {scrollEdge.right && (
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-y-0 right-0 z-10 w-8 bg-linear-to-l from-white to-transparent"
              />
            )}
          </div>

          <button
            type="button"
            onClick={() => handleScrollTabs(1)}
            disabled={!scrollEdge.right}
            aria-label="Geser kategori ke kanan"
            className="hidden sm:inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-slate-200 bg-white text-slate-600 shadow-xs transition hover:border-brand-300 hover:bg-brand-50 hover:text-brand-700 disabled:opacity-35 disabled:pointer-events-none cursor-pointer"
          >
            <ChevronRight className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        {/* Grid Artikel / Kartu Cerita Event */}
        {filteredStories.length > 0 ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
            {filteredStories.map((story) => {
              const gradient =
                story.gradient ||
                CATEGORY_GRADIENTS[story.category] ||
                "from-brand-600 via-indigo-600 to-slate-800";
              const categoryLabel =
                story.categoryLabel ||
                CATEGORIES.find((c) => c.id === story.category)?.label ||
                "Cerita Event";

              return (
                <article
                  key={story.id}
                  data-reveal="bottom"
                  className="group flex flex-col justify-between rounded-2xl border border-slate-200 bg-white shadow-sm hover:shadow-xl hover:border-brand-300 hover:-translate-y-1.5 transition-all duration-300 overflow-hidden"
                >
                  <div>
                    {/* Visual Header Banner */}
                    <div
                      className={`relative h-40 bg-linear-to-tr ${gradient} p-5 flex flex-col justify-between text-white overflow-hidden`}
                    >
                      {story.photo && (
                        <>
                          {/* eslint-disable-next-line @next/next/no-img-element */}
                          <img
                            src={story.photo}
                            alt={story.photoAlt || story.title}
                            className="absolute inset-0 h-full w-full object-cover"
                          />
                          <div className="absolute inset-0 bg-linear-to-t from-slate-950/85 via-slate-950/45 to-slate-950/20 pointer-events-none" />
                        </>
                      )}
                      <div className="z-10 flex items-center justify-between gap-2">
                        <Badge
                          variant="secondary"
                          className="bg-white/20 backdrop-blur-md text-white border-white/20 font-bold"
                        >
                          {categoryLabel}
                        </Badge>
                        {story.readTime && (
                          <span className="text-[11px] font-semibold bg-white/20 backdrop-blur-md px-2.5 py-0.5 rounded-full text-white/95">
                            {story.readTime}
                          </span>
                        )}
                      </div>

                      {story.city && (
                        <div className="z-10">
                          <span className="text-xs font-semibold bg-white/20 backdrop-blur-md px-3 py-1 rounded-full text-white/95">
                            {story.city}
                          </span>
                        </div>
                      )}

                      <div className="absolute -bottom-8 -right-8 w-40 h-40 bg-white/10 rounded-full blur-xl pointer-events-none" />
                    </div>

                    {/* Card Content */}
                    <div className="p-5 sm:p-6 space-y-3">
                      {story.partner && (
                        <div className="text-xs font-bold uppercase tracking-wider text-brand-600">
                          Mitra: {story.partner}
                        </div>
                      )}

                      <h3 className="text-base sm:text-lg font-extrabold text-slate-900 leading-snug group-hover:text-brand-600 transition-colors">
                        {story.title}
                      </h3>

                      {story.summary && (
                        <p className="text-xs sm:text-sm text-slate-600 leading-relaxed line-clamp-3">
                          {story.summary}
                        </p>
                      )}
                    </div>
                  </div>

                  {/* Footer Action */}
                  <div className="px-5 pb-5 pt-3 sm:px-6 sm:pb-6 flex flex-wrap items-center justify-between gap-x-4 gap-y-2 border-t border-slate-100 mt-2">
                    <span className="text-xs text-slate-400">
                      {story.updatedAt || "Baru diterbitkan"}
                    </span>
                    <Button
                      href={`/blog/${story.slug}`}
                      variant="outline"
                      size="sm"
                      className="text-xs font-bold text-brand-600 hover:text-brand-700 border-brand-200 hover:bg-brand-50"
                    >
                      Baca Cerita Lengkap →
                    </Button>
                  </div>
                </article>
              );
            })}
          </div>
        ) : (
          <div className="rounded-3xl border border-dashed border-slate-200 bg-slate-50/70 px-6 py-12 text-center">
            <p className="text-sm font-bold text-slate-700">
              {publishedStories.length === 0
                ? "Belum ada cerita event yang dipublikasikan."
                : "Belum ada cerita pada kategori ini."}
            </p>
            <p className="mt-1 text-xs text-slate-500">
              {publishedStories.length === 0
                ? "Cerita yang diterbitkan dari menu Cerita Event akan tampil otomatis di sini."
                : "Pilih kategori lain untuk melihat liputan event yang tersedia."}
            </p>
          </div>
        )}
      </div>
    </section>
  );
}
