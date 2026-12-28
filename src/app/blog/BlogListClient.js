"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import Image from "next/image";
import {
  ArrowLeft,
  ArrowRight,
  Clock,
  Newspaper,
  Search,
  X,
} from "lucide-react";
import Navbar from "@/app/landing/Navbar";
import SiteFooter from "@/components/layout/site-footer";
import { Badge } from "@/components/ui/badge";
import Button from "@/components/ui/button";
import { BRAND } from "@/constants/brand";
import { getPublicNews } from "@/features/news/api";
import { isOptimizableImageSrc } from "@/lib/image-utils";

const CARD_GRADIENTS = [
  "from-brand-600 via-indigo-600 to-slate-800",
  "from-emerald-500 via-teal-600 to-cyan-700",
  "from-amber-500 via-orange-600 to-rose-600",
  "from-purple-600 via-indigo-600 to-brand-700",
];

export default function BlogListClient() {
  const [items, setItems] = useState([]);
  const [meta, setMeta] = useState({ page: 1, totalPages: 1, total: 0 });
  const [page, setPage] = useState(1);
  const [searchQuery, setSearchQuery] = useState("");
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    getPublicNews({ page, limit: 9 })
      .then((res) => {
        if (!active) return;
        setItems(res.items || []);
        setMeta(res.meta || { page, totalPages: 1, total: (res.items || []).length });
      })
      .catch(() => {
        if (!active) return;
        setItems([]);
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [page]);

  const normalizedQuery = searchQuery.trim().toLowerCase();
  const visibleItems = useMemo(() => {
    if (!normalizedQuery) return items;
    return items.filter(
      (story) =>
        story.title.toLowerCase().includes(normalizedQuery) ||
        story.summary.toLowerCase().includes(normalizedQuery) ||
        story.authorName.toLowerCase().includes(normalizedQuery)
    );
  }, [items, normalizedQuery]);

  const handlePageChange = (nextPage) => {
    setLoading(true);
    setPage(nextPage);
    if (typeof window !== "undefined") {
      window.scrollTo({ top: 0, behavior: "smooth" });
    }
  };

  return (
    <div className="min-h-screen bg-white text-slate-800 flex flex-col font-sans overflow-x-clip">
      <Navbar />

      <main className="flex-1 min-w-0">
        {/* 1. HERO HEADER */}
        <section className="bg-white border-b border-slate-200/80 py-10 sm:py-14">
          <div className="max-w-6xl mx-auto px-4 sm:px-6 space-y-6">
            <Link
              href="/"
              className="inline-flex items-center gap-1.5 text-xs font-bold text-brand-700 hover:text-brand-800 hover:underline"
            >
              <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Kembali ke Beranda</span>
            </Link>

            <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6">
              <div className="max-w-2xl space-y-2.5">
                <span className="inline-flex items-center gap-1.5 rounded-full border border-brand-200/80 bg-brand-50 px-3 py-1 text-[11px] font-extrabold uppercase tracking-wider text-brand-700">
                  <Newspaper className="h-3.5 w-3.5" aria-hidden="true" />
                  Blog &amp; Berita
                </span>
                <h1 className="text-2xl sm:text-4xl font-black tracking-tight text-slate-900">
                  Berita &amp; Kilas Event {BRAND.name}
                </h1>
                <p className="text-xs sm:text-sm leading-relaxed text-slate-600">
                  Liputan dokumentasi, pengumuman resmi, dan cerita kolaborasi bersama
                  penyelenggara acara di seluruh Indonesia.
                </p>
              </div>

              {/* Pencarian cepat */}
              <div className="w-full lg:max-w-sm">
                <label htmlFor="blog-search" className="sr-only">
                  Cari berita
                </label>
                <div className="flex items-center gap-2 rounded-full border border-slate-300 bg-white px-4 py-2 focus-within:border-brand-500 focus-within:ring-2 focus-within:ring-brand-100">
                  <Search className="h-4 w-4 shrink-0 text-slate-500" aria-hidden="true" />
                  <input
                    id="blog-search"
                    type="text"
                    value={searchQuery}
                    onChange={(event) => setSearchQuery(event.target.value)}
                    placeholder="Cari judul atau penulis berita..."
                    className="min-w-0 flex-1 bg-transparent text-xs sm:text-sm text-slate-900 placeholder:text-slate-500 outline-none"
                  />
                  {searchQuery && (
                    <button
                      type="button"
                      onClick={() => setSearchQuery("")}
                      aria-label="Hapus kata kunci pencarian"
                      className="rounded-full p-1 text-slate-500 hover:bg-slate-100 hover:text-slate-800 cursor-pointer"
                    >
                      <X className="h-3.5 w-3.5" aria-hidden="true" />
                    </button>
                  )}
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* 2. GRID DAFTAR BERITA */}
        <section className="max-w-6xl mx-auto px-4 sm:px-6 py-10 sm:py-14 space-y-8">
          {loading ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
              {Array.from({ length: 6 }).map((_, idx) => (
                <div
                  key={idx}
                  className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xs animate-pulse"
                >
                  <div className="h-44 bg-slate-200" />
                  <div className="p-5 space-y-3">
                    <div className="h-3 w-24 rounded-full bg-slate-200" />
                    <div className="h-5 w-4/5 rounded-lg bg-slate-200" />
                    <div className="h-3 w-full rounded-full bg-slate-100" />
                    <div className="h-3 w-2/3 rounded-full bg-slate-100" />
                  </div>
                </div>
              ))}
            </div>
          ) : visibleItems.length > 0 ? (
            <>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
                {visibleItems.map((story, idx) => {
                  const gradient = CARD_GRADIENTS[idx % CARD_GRADIENTS.length];
                  return (
                    <article
                      key={story.id}
                      className="group flex flex-col justify-between overflow-hidden rounded-2xl border border-slate-200/90 bg-white shadow-2xs transition duration-300 hover:-translate-y-1 hover:border-brand-300 hover:shadow-lg"
                    >
                      <div>
                        <Link
                          href={`/blog/${encodeURIComponent(story.slug)}`}
                          className={`relative block h-44 bg-linear-to-tr ${gradient} p-4 overflow-hidden`}
                        >
                          {story.photo && (
                            <>
                              <Image
                                src={story.photo}
                                alt={story.title}
                                fill
                                sizes="(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 33vw"
                                unoptimized={!isOptimizableImageSrc(story.photo)}
                                className="object-cover transition duration-500 group-hover:scale-105"
                              />
                              <div className="absolute inset-0 bg-linear-to-t from-slate-950/75 via-slate-950/25 to-transparent pointer-events-none" />
                            </>
                          )}
                          <div className="relative z-10 flex items-center justify-between gap-2">
                            <Badge
                              variant="secondary"
                              className="bg-slate-950/60 backdrop-blur-md text-white border-white/25 font-bold"
                            >
                              Berita Event
                            </Badge>
                            {story.readTime && (
                              <span className="inline-flex items-center gap-1 rounded-full bg-slate-950/60 backdrop-blur-md px-2.5 py-0.5 text-[11px] font-semibold text-white">
                                <Clock className="h-3 w-3" aria-hidden="true" />
                                {story.readTime}
                              </span>
                            )}
                          </div>
                        </Link>

                        <div className="p-5 space-y-2.5">
                          <p className="text-[11px] font-bold uppercase tracking-wider text-brand-700">
                            {story.authorName}
                          </p>
                          <h2 className="text-base sm:text-lg font-extrabold leading-snug text-slate-900 line-clamp-2 group-hover:text-brand-700 transition-colors">
                            <Link href={`/blog/${encodeURIComponent(story.slug)}`}>
                              {story.title}
                            </Link>
                          </h2>
                          {story.summary && (
                            <p className="text-xs sm:text-sm leading-relaxed text-slate-600 line-clamp-3">
                              {story.summary}
                            </p>
                          )}
                        </div>
                      </div>

                      <div className="px-5 py-4 border-t border-slate-100 flex items-center justify-between gap-3">
                        <span className="text-xs text-slate-600">{story.updatedAt}</span>
                        <Button
                          href={`/blog/${encodeURIComponent(story.slug)}`}
                          variant="outline"
                          size="sm"
                          rounded="full"
                          rightIcon={<ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />}
                          className="text-xs font-bold text-brand-700 border-brand-200 hover:bg-brand-50"
                        >
                          Baca
                        </Button>
                      </div>
                    </article>
                  );
                })}
              </div>

              {meta.totalPages > 1 && !normalizedQuery && (
                <div className="flex items-center justify-center gap-3 pt-4">
                  <Button
                    variant="outline"
                    size="sm"
                    rounded="full"
                    disabled={page <= 1}
                    onClick={() => handlePageChange(page - 1)}
                  >
                    Sebelumnya
                  </Button>
                  <span className="text-xs font-semibold text-slate-600 tabular-nums">
                    Halaman {page} dari {meta.totalPages}
                  </span>
                  <Button
                    variant="outline"
                    size="sm"
                    rounded="full"
                    disabled={page >= meta.totalPages}
                    onClick={() => handlePageChange(page + 1)}
                  >
                    Berikutnya
                  </Button>
                </div>
              )}
            </>
          ) : (
            <div className="rounded-3xl border border-dashed border-slate-200 bg-slate-50/70 px-6 py-14 text-center space-y-2">
              <Newspaper className="mx-auto h-10 w-10 text-slate-300" aria-hidden="true" />
              <p className="text-sm font-extrabold text-slate-800">
                {normalizedQuery
                  ? `Tidak ada berita yang cocok dengan "${searchQuery.trim()}"`
                  : "Belum ada berita yang dipublikasikan."}
              </p>
              <p className="text-xs text-slate-600">
                {normalizedQuery
                  ? "Coba gunakan kata kunci lain untuk menemukan artikel."
                  : "Berita terbaru dari tim LMI Event akan tampil otomatis di sini."}
              </p>
              {normalizedQuery && (
                <div className="pt-2">
                  <Button
                    variant="outline"
                    size="sm"
                    rounded="full"
                    onClick={() => setSearchQuery("")}
                  >
                    Tampilkan semua berita
                  </Button>
                </div>
              )}
            </div>
          )}
        </section>
      </main>

      <SiteFooter />
    </div>
  );
}
