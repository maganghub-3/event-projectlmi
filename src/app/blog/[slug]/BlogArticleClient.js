"use client";

import { useSyncExternalStore } from "react";
import Link from "next/link";
import Icon from "@/app/landing/Icon";
import { Badge } from "@/components/ui/badge";
import Button from "@/components/ui/button";
import { BRAND } from "@/constants/brand";
import {
  CATEGORIES,
  getNewsSnapshot,
  getServerNewsSnapshot,
  subscribeNews,
} from "@/data/news-store";
import ShareButton from "./ShareButton";

const CATEGORY_GRADIENTS = {
  musik: "from-purple-600 via-indigo-600 to-brand-700",
  festival: "from-amber-500 via-orange-600 to-rose-600",
  olahraga: "from-emerald-500 via-teal-600 to-cyan-700",
  workshop: "from-brand-600 via-indigo-600 to-slate-800",
};

export default function BlogArticleClient({ slug, fallbackStory = null }) {
  const allNews = useSyncExternalStore(
    subscribeNews,
    getNewsSnapshot,
    getServerNewsSnapshot
  );

  const published = allNews.filter((item) => item.status === "published");
  const newsMatch = published.find(
    (item) => item.slug === slug || item.id === slug
  );
  const story = newsMatch || fallbackStory;

  if (!story) {
    return (
      <main className="max-w-3xl mx-auto w-full px-4 sm:px-6 py-20 text-center">
        <div className="rounded-3xl border border-slate-200 bg-white p-10 shadow-sm">
          <h1 className="text-2xl font-black text-slate-900">
            Cerita Event Tidak Ditemukan
          </h1>
          <p className="mt-2 text-sm text-slate-500">
            Cerita yang Anda cari belum dipublikasikan atau sudah dihapus.
          </p>
          <Button href="/#blog" variant="primary" rounded="full" className="mt-6">
            ← Kembali ke Beranda
          </Button>
        </div>
      </main>
    );
  }

  const categoryLabel =
    story.categoryLabel ||
    CATEGORIES.find((c) => c.id === story.category)?.label ||
    "Cerita Event";
  const gradient =
    story.gradient ||
    CATEGORY_GRADIENTS[story.category] ||
    "from-brand-600 via-indigo-600 to-slate-800";
  const bodyParagraphs = String(story.content || story.overview || story.summary || "")
    .replace(/<\/(p|div|h[1-6]|li|blockquote)>/gi, "\n")
    .replace(/<br\s*\/?>/gi, "\n")
    .replace(/<[^>]*>/g, "")
    .replace(/&nbsp;/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .split(/\n+/)
    .map((p) => p.trim())
    .filter(Boolean);
  const otherStories = published.filter((s) => s.id !== story.id).slice(0, 2);

  return (
    <>
      <nav aria-label="Breadcrumb" className="max-w-4xl mx-auto w-full px-4 sm:px-6 pt-8 pb-3">
        <ol className="flex items-center gap-2 text-xs text-slate-500">
          <li>
            <Link href="/" className="hover:text-brand-600 transition">
              Beranda
            </Link>
          </li>
          <li>/</li>
          <li>
            <Link href="/#blog" className="hover:text-brand-600 transition">
              Cerita Event
            </Link>
          </li>
          <li>/</li>
          <li className="text-slate-800 font-semibold truncate max-w-[200px] sm:max-w-xs">
            {story.partner || story.title}
          </li>
        </ol>
      </nav>

      <main className="max-w-4xl mx-auto w-full px-4 sm:px-6 pb-20">
        <article className="space-y-8">
          <header className="space-y-4">
            <div className="flex flex-wrap items-center gap-2.5">
              <Badge
                variant="secondary"
                className="bg-brand-50 text-brand-700 border-brand-200 font-bold px-3 py-1"
              >
                {categoryLabel}
              </Badge>
              {story.readTime && (
                <>
                  <span className="text-xs text-slate-400">•</span>
                  <span className="inline-flex items-center gap-1 text-xs font-medium text-slate-500">
                    <Icon name="clock" className="h-3.5 w-3.5" /> {story.readTime}
                  </span>
                </>
              )}
              <span className="text-xs text-slate-400">•</span>
              <span className="text-xs font-semibold text-emerald-700 bg-emerald-50 px-2.5 py-0.5 rounded-full border border-emerald-200">
                ✓ Terbit
              </span>
            </div>

            <h1 className="text-3xl sm:text-4xl md:text-5xl font-black text-slate-900 tracking-tight leading-tight">
              {story.title}
            </h1>

            <div className="pt-2 flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-y border-slate-200/80 py-4 text-xs text-slate-600">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-full bg-brand-100 text-brand-700 font-bold flex items-center justify-center text-sm">
                  <Icon name="building" className="h-5 w-5" />
                </div>
                <div>
                  <div className="font-bold text-slate-900 text-sm">
                    {story.partner || BRAND.name}
                  </div>
                  <div className="flex items-center gap-1 text-slate-500">
                    <Icon name="mapPin" className="h-3.5 w-3.5" />
                    <span>
                      {[story.location || story.city, story.date || story.updatedAt]
                        .filter(Boolean)
                        .join(" • ") || "Indonesia"}
                    </span>
                  </div>
                </div>
              </div>

              <ShareButton title={story.title} />
            </div>
          </header>

          {/* Visual Banner */}
          <div
            className={`relative rounded-3xl h-64 sm:h-80 bg-gradient-to-tr ${gradient} p-8 flex flex-col justify-between text-white shadow-lg overflow-hidden`}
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
            <div className="flex items-center justify-between z-10">
              <span className="text-xs font-mono font-bold bg-white/20 backdrop-blur-md px-3.5 py-1.5 rounded-full">
                Dokumentasi Kemitraan {BRAND.name}
              </span>
              <Icon name="ticket" className="h-10 w-10" />
            </div>
            {story.photoCaption && (
              <p className="z-10 text-xs text-white/90">{story.photoCaption}</p>
            )}
          </div>

          {story.summary && (
            <p className="rounded-2xl border border-brand-100 bg-brand-50/50 p-5 text-sm sm:text-base font-medium leading-relaxed text-slate-700">
              {story.summary}
            </p>
          )}

          {/* Isi Artikel */}
          <div className="space-y-4 rounded-3xl border border-slate-200/90 bg-white p-6 sm:p-8 shadow-sm text-sm sm:text-base leading-relaxed text-slate-700">
            {bodyParagraphs.map((para, idx) => (
              <p key={idx}>{para}</p>
            ))}

            {Array.isArray(story.tags) && story.tags.length > 0 && (
              <div className="flex flex-wrap gap-2 pt-4 border-t border-slate-100">
                {story.tags.map((tag) => (
                  <Badge key={tag} variant="secondary" className="text-xs">
                    #{tag}
                  </Badge>
                ))}
              </div>
            )}
          </div>

          {/* Cerita Lainnya */}
          {otherStories.length > 0 && (
            <section className="pt-4 space-y-4">
              <h2 className="text-lg font-extrabold text-slate-900">
                Cerita Event Lainnya
              </h2>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                {otherStories.map((other) => (
                  <Link
                    key={other.id}
                    href={`/blog/${other.slug}`}
                    className="rounded-2xl border border-slate-200 bg-white p-5 transition hover:border-brand-300 hover:shadow-md"
                  >
                    <span className="text-[11px] font-bold uppercase tracking-wider text-brand-700">
                      {other.categoryLabel || "Cerita Event"}
                    </span>
                    <h3 className="mt-1 font-extrabold text-slate-900 line-clamp-2">
                      {other.title}
                    </h3>
                    {other.summary && (
                      <p className="mt-1.5 text-xs text-slate-500 line-clamp-2">
                        {other.summary}
                      </p>
                    )}
                  </Link>
                ))}
              </div>
            </section>
          )}
        </article>
      </main>
    </>
  );
}
