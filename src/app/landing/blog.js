"use client";

import { useEffect, useState, useSyncExternalStore } from "react";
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
        <div data-reveal="bottom" className="text-center max-w-3xl mx-auto mb-12">
          <span className="text-xs font-extrabold uppercase tracking-wider text-brand-700 bg-brand-50 px-3.5 py-1.5 rounded-full border border-brand-200/80">
            Berita &amp; Kilas Event Kerjasama
          </span>
          <h2 className="text-3xl sm:text-4xl font-black text-slate-900 mt-3 tracking-tight">
            Event yang Pernah Tumbuh Bersama {BRAND.name}
          </h2>
          <p className="text-sm sm:text-base text-slate-500 mt-3 leading-relaxed">
            Liputan dokumentasi dan cerita di balik layar bagaimana kami membantu penyelenggara event di Indonesia mengelola tiket resmi, sistem antrean cepat, dan pencairan dana tepat waktu.
          </p>

          {/* Filter Kategori Tab */}
          <div className="flex flex-wrap items-center justify-center gap-2 mt-6">
            {[{ id: "all", label: "Semua Liputan" }, ...CATEGORIES].map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setSelectedCategory(tab.id)}
                className={`px-4 py-2 rounded-full text-xs font-bold transition-all ${
                  selectedCategory === tab.id
                    ? "bg-brand-600 text-white shadow-md shadow-brand-600/25"
                    : "bg-slate-100 text-slate-600 hover:bg-slate-200 hover:text-slate-900"
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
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
                      className={`relative h-40 bg-gradient-to-tr ${gradient} p-5 flex flex-col justify-between text-white overflow-hidden`}
                    >
                      {story.photo && (
                        <>
                          {/* eslint-disable-next-line @next/next/no-img-element */}
                          <img
                            src={story.photo}
                            alt={story.photoAlt || story.title}
                            className="absolute inset-0 h-full w-full object-cover"
                          />
                          <div className="absolute inset-0 bg-gradient-to-t from-slate-950/85 via-slate-950/45 to-slate-950/20 pointer-events-none" />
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
