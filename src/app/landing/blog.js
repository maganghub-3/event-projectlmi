"use client";

import { useEffect, useState } from "react";
import Image from "next/image";
import Button from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { BRAND } from "@/constants/brand";
import { getPublicNews } from "@/features/news/api";
import { isOptimizableImageSrc } from "@/lib/image-utils";

const CARD_GRADIENTS = [
  "from-brand-600 via-indigo-600 to-slate-800",
  "from-emerald-500 via-teal-600 to-cyan-700",
  "from-amber-500 via-orange-600 to-rose-600",
  "from-purple-600 via-indigo-600 to-brand-700",
];

export default function BlogSection() {
  const [stories, setStories] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    getPublicNews({ page: 1, limit: 6 })
      .then(({ items }) => {
        if (active) setStories(items);
      })
      .catch(() => {
        if (active) setStories([]);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  // Kartu berita dimuat asinkron dari API, jadi perlu di-observe ulang agar
  // tidak tertahan di opacity: 0 milik [data-reveal].
  useEffect(() => {
    const elements = document.querySelectorAll("#blog [data-reveal]");
    if (!elements.length) return undefined;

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
  }, [stories.length, loading]);

  return (
    <section
      id="blog"
      className="py-16 md:py-24 bg-white scroll-mt-20 border-b border-slate-200/80"
    >
      <div className="max-w-6xl mx-auto px-4 sm:px-6">
        {/* Section Header */}
        <div data-reveal="bottom" className="text-center max-w-3xl mx-auto mb-10">
          <span className="text-xs font-extrabold uppercase tracking-wider text-brand-700 bg-brand-50 px-3.5 py-1.5 rounded-full border border-brand-200/80">
            Berita &amp; Kilas Event Kerjasama
          </span>
          <h2 className="text-3xl sm:text-4xl font-black text-slate-900 mt-3 tracking-tight">
            Event yang Pernah Tumbuh Bersama {BRAND.name}
          </h2>
          <p className="text-sm sm:text-base text-slate-600 mt-3 leading-relaxed">
            Liputan dokumentasi dan cerita di balik layar bagaimana kami membantu
            penyelenggara event di Indonesia mengelola tiket resmi, sistem
            antrean cepat, dan pencairan dana tepat waktu.
          </p>
        </div>

        {/* Grid Artikel / Kartu Cerita Event */}
        {loading ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
            {Array.from({ length: 3 }).map((_, idx) => (
              <div
                key={idx}
                className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm animate-pulse"
              >
                <div className="h-40 bg-slate-200" />
                <div className="p-5 space-y-3">
                  <div className="h-3 w-24 rounded-full bg-slate-200" />
                  <div className="h-5 w-4/5 rounded-lg bg-slate-200" />
                  <div className="h-3 w-full rounded-full bg-slate-100" />
                  <div className="h-3 w-2/3 rounded-full bg-slate-100" />
                </div>
              </div>
            ))}
          </div>
        ) : stories.length > 0 ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
            {stories.map((story, idx) => {
              const gradient = CARD_GRADIENTS[idx % CARD_GRADIENTS.length];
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
                          <Image
                            src={story.photo}
                            alt={story.title}
                            fill
                            sizes="(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 33vw"
                            unoptimized={!isOptimizableImageSrc(story.photo)}
                            className="object-cover"
                          />
                          <div className="absolute inset-0 bg-linear-to-t from-slate-950/85 via-slate-950/45 to-slate-950/20 pointer-events-none" />
                        </>
                      )}
                      <div className="z-10 flex items-center justify-between gap-2">
                        <Badge
                          variant="secondary"
                          className="bg-slate-950/60 backdrop-blur-md text-white border-white/25 font-bold"
                        >
                          Berita Event
                        </Badge>
                        {story.readTime && (
                          <span className="text-[11px] font-semibold bg-slate-950/60 backdrop-blur-md px-2.5 py-0.5 rounded-full text-white">
                            {story.readTime}
                          </span>
                        )}
                      </div>

                      <div className="absolute -bottom-8 -right-8 w-40 h-40 bg-white/10 rounded-full blur-xl pointer-events-none" />
                    </div>

                    {/* Card Content */}
                    <div className="p-5 sm:p-6 space-y-3">
                      <div className="text-xs font-bold uppercase tracking-wider text-brand-600">
                        {story.authorName}
                      </div>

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
                    <span className="text-xs text-slate-600">
                      {story.updatedAt}
                    </span>
                    <Button
                      href={`/blog/${encodeURIComponent(story.slug)}`}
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
              Belum ada berita atau cerita event yang dipublikasikan.
            </p>
            <p className="mt-1 text-xs text-slate-500">
              Berita yang diterbitkan oleh admin atau penyelenggara akan tampil
              otomatis di sini.
            </p>
          </div>
        )}

        {!loading && stories.length > 0 && (
          <div className="mt-10 text-center">
            <Button
              href="/blog"
              variant="outline"
              size="md"
              rounded="full"
              className="font-bold text-brand-700 border-brand-200 hover:bg-brand-50"
            >
              Lihat Semua Berita &amp; Liputan →
            </Button>
          </div>
        )}
      </div>
    </section>
  );
}
