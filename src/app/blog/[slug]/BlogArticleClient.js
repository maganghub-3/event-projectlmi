"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import Image from "next/image";
import {
  ArrowLeft,
  ArrowRight,
  Calendar,
  Clock,
  FileText,
  Newspaper,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import Button from "@/components/ui/button";
import { BRAND } from "@/constants/brand";
import { getNewsBySlug, getPublicNews } from "@/features/news/api";
import { isOptimizableImageSrc } from "@/lib/image-utils";
import ShareButton from "./ShareButton";

const CARD_GRADIENTS = [
  "from-brand-600 via-indigo-600 to-slate-800",
  "from-emerald-500 via-teal-600 to-cyan-700",
  "from-amber-500 via-orange-600 to-rose-600",
];

function extractBodyParagraphs(rawContent = "") {
  return String(rawContent || "")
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
}

function authorInitials(name = "") {
  const parts = String(name || "")
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  if (!parts.length) return "LM";
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
}

export default function BlogArticleClient({ slug, fallbackStory = null }) {
  const [story, setStory] = useState(fallbackStory);
  const [otherStories, setOtherStories] = useState([]);
  const [loading, setLoading] = useState(!fallbackStory);

  useEffect(() => {
    let active = true;
    Promise.all([
      getNewsBySlug(slug).catch(() => null),
      getPublicNews({ page: 1, limit: 6 }).catch(() => ({ items: [] })),
    ])
      .then(([detail, listRes]) => {
        if (!active) return;
        const resolved = detail || fallbackStory;
        setStory(resolved);
        const others = (listRes?.items || [])
          .filter((item) => item.slug !== slug && item.id !== resolved?.id)
          .slice(0, 3);
        setOtherStories(others);
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [slug, fallbackStory]);

  if (loading) {
    return (
      <main
        role="status"
        aria-live="polite"
        className="flex-1 max-w-4xl mx-auto w-full px-4 sm:px-6 pt-10 pb-20 animate-pulse"
      >
        <span className="sr-only">Memuat berita...</span>
        <div className="h-3.5 w-48 rounded-full bg-slate-200" />
        <div className="mt-6 space-y-3">
          <div className="h-5 w-32 rounded-full bg-slate-200" />
          <div className="h-9 w-full rounded-2xl bg-slate-200" />
          <div className="h-9 w-4/5 rounded-2xl bg-slate-200" />
        </div>
        <div className="mt-6 flex items-center gap-3 py-4 border-y border-slate-100">
          <div className="h-10 w-10 rounded-full bg-slate-200" />
          <div className="space-y-2">
            <div className="h-3.5 w-32 rounded-full bg-slate-200" />
            <div className="h-3 w-24 rounded-full bg-slate-100" />
          </div>
        </div>
        <div className="mt-8 aspect-video w-full rounded-3xl bg-slate-200" />
      </main>
    );
  }

  if (!story) {
    return (
      <main className="flex-1 max-w-3xl mx-auto w-full px-4 sm:px-6 py-20 text-center">
        <div className="rounded-3xl border border-slate-200/90 bg-white p-10 shadow-xs space-y-4">
          <Newspaper className="mx-auto h-11 w-11 text-slate-300" aria-hidden="true" />
          <h1 className="text-2xl font-black tracking-tight text-slate-900">
            Berita Tidak Ditemukan
          </h1>
          <p className="text-sm text-slate-600 max-w-md mx-auto leading-relaxed">
            Artikel yang Anda cari belum dipublikasikan, tautannya berubah, atau
            sudah dihapus.
          </p>
          <div className="pt-2 flex flex-wrap items-center justify-center gap-3">
            <Button href="/blog" variant="primary" rounded="full">
              Lihat Semua Berita
            </Button>
            <Button href="/" variant="outline" rounded="full">
              Kembali ke Beranda
            </Button>
          </div>
        </div>
      </main>
    );
  }

  const bodyParagraphs = extractBodyParagraphs(story.content || story.summary);
  const authorDisplay = story.authorName || BRAND.name;

  return (
    <main className="flex-1 min-w-0">
      {/* 1. HEADER ARTIKEL */}
      <section className="bg-white border-b border-slate-200/80 pt-8 pb-8 sm:pt-10 sm:pb-10">
        <div className="max-w-4xl mx-auto px-4 sm:px-6 space-y-5">
          {/* Breadcrumb */}
          <nav aria-label="Breadcrumb" className="flex flex-wrap items-center gap-2 text-xs text-slate-600">
            <Link href="/" className="font-semibold hover:text-brand-700 transition">
              Beranda
            </Link>
            <span aria-hidden="true" className="text-slate-300">/</span>
            <Link href="/blog" className="font-semibold hover:text-brand-700 transition">
              Blog &amp; Berita
            </Link>
            <span aria-hidden="true" className="text-slate-300">/</span>
            <span className="text-slate-900 font-bold truncate max-w-[200px] sm:max-w-sm">
              {story.title}
            </span>
          </nav>

          {/* Meta badges */}
          <div className="flex flex-wrap items-center gap-2.5 text-xs">
            <span className="inline-flex items-center gap-1.5 rounded-full border border-brand-200/80 bg-brand-50 px-3 py-1 text-[11px] font-extrabold uppercase tracking-wider text-brand-700">
              <FileText className="h-3.5 w-3.5" aria-hidden="true" />
              Berita &amp; Kilas Event
            </span>
            {story.status !== "published" && (
              <Badge
                variant="secondary"
                className="bg-amber-50 text-amber-800 border-amber-200 font-bold"
              >
                Pratinjau Draft
              </Badge>
            )}
            {story.updatedAt && (
              <span className="inline-flex items-center gap-1.5 font-medium text-slate-600">
                <Calendar className="h-3.5 w-3.5 text-slate-500" aria-hidden="true" />
                {story.updatedAt}
              </span>
            )}
            {story.readTime && (
              <span className="inline-flex items-center gap-1.5 font-medium text-slate-600">
                <Clock className="h-3.5 w-3.5 text-slate-500" aria-hidden="true" />
                {story.readTime}
              </span>
            )}
          </div>

          {/* Judul Artikel */}
          <h1 className="text-2xl sm:text-4xl lg:text-[2.6rem] font-black text-slate-900 tracking-tight leading-tight">
            {story.title}
          </h1>

          {/* Penulis & Tombol Bagikan */}
          <div className="pt-4 border-t border-slate-100 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="flex items-center gap-3">
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-brand-600 text-xs font-extrabold text-white shadow-2xs">
                {authorInitials(authorDisplay)}
              </span>
              <div>
                <p className="text-sm font-bold text-slate-900">{authorDisplay}</p>
                <p className="text-xs text-slate-600">
                  Tim Redaksi &amp; Mitra {BRAND.name}
                </p>
              </div>
            </div>

            <ShareButton title={story.title} />
          </div>
        </div>
      </section>

      {/* 2. GAMBAR SAMPUL & ISI ARTIKEL */}
      <article className="max-w-4xl mx-auto px-4 sm:px-6 py-8 sm:py-12 space-y-8 sm:space-y-10">
        {story.photo && (
          <figure className="space-y-2">
            <div className="relative aspect-video w-full overflow-hidden rounded-2xl sm:rounded-3xl border border-slate-200/80 bg-slate-100 shadow-sm">
              <Image
                src={story.photo}
                alt={story.title}
                fill
                preload
                sizes="(max-width: 896px) 100vw, 896px"
                unoptimized={!isOptimizableImageSrc(story.photo)}
                className="object-cover"
              />
            </div>
          </figure>
        )}

        <div className="max-w-3xl mx-auto space-y-5 text-[15px] sm:text-base leading-8 text-slate-700 text-justify">
          {bodyParagraphs.length > 0 ? (
            bodyParagraphs.map((para, idx) => <p key={idx}>{para}</p>)
          ) : (
            <p className="text-slate-500 italic">
              Belum ada isi artikel untuk berita ini.
            </p>
          )}
        </div>

        {/* Navigasi bawah artikel */}
        <div className="max-w-3xl mx-auto pt-8 border-t border-slate-200/80 flex flex-wrap items-center justify-between gap-3">
          <Link
            href="/blog"
            className="inline-flex min-h-10 items-center gap-2 rounded-full border border-slate-200 bg-white px-4 py-2 text-xs font-bold text-slate-700 transition hover:border-brand-300 hover:bg-brand-50 hover:text-brand-700"
          >
            <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Kembali ke Daftar Berita</span>
          </Link>

          <Button
            href="/explore"
            variant="primary"
            size="sm"
            rounded="full"
            rightIcon={<ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />}
          >
            Jelajahi Event Terbaru
          </Button>
        </div>
      </article>

      {/* 3. REKOMENDASI BERITA LAINNYA */}
      {otherStories.length > 0 && (
        <section className="bg-[#F7F8FC] border-t border-slate-200/80 py-12 sm:py-16">
          <div className="max-w-6xl mx-auto px-4 sm:px-6 space-y-6">
            <div className="flex flex-wrap items-end justify-between gap-4">
              <div>
                <p className="text-xs font-extrabold uppercase tracking-wider text-brand-700">
                  Bacaan Terkait
                </p>
                <h2 className="mt-1 text-xl sm:text-2xl font-black tracking-tight text-slate-900">
                  Berita &amp; Cerita Event Lainnya
                </h2>
              </div>
              <Link
                href="/blog"
                className="inline-flex items-center gap-1.5 text-xs font-bold text-brand-700 hover:text-brand-800 hover:underline"
              >
                <span>Lihat Semua Berita</span>
                <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
              </Link>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
              {otherStories.map((other, idx) => {
                const gradient = CARD_GRADIENTS[idx % CARD_GRADIENTS.length];
                return (
                  <Link
                    key={other.id}
                    href={`/blog/${encodeURIComponent(other.slug)}`}
                    className="group flex flex-col justify-between overflow-hidden rounded-2xl border border-slate-200/90 bg-white shadow-2xs transition duration-300 hover:-translate-y-1 hover:border-brand-300 hover:shadow-lg"
                  >
                    <div>
                      <div
                        className={`relative h-40 bg-linear-to-tr ${gradient} overflow-hidden`}
                      >
                        {other.photo && (
                          <Image
                            src={other.photo}
                            alt={other.title}
                            fill
                            sizes="(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 33vw"
                            unoptimized={!isOptimizableImageSrc(other.photo)}
                            className="object-cover transition duration-500 group-hover:scale-105"
                          />
                        )}
                      </div>
                      <div className="p-5 space-y-2.5">
                        <p className="text-[11px] font-bold uppercase tracking-wider text-brand-700">
                          {other.authorName}
                        </p>
                        <h3 className="text-base font-extrabold leading-snug text-slate-900 line-clamp-2 group-hover:text-brand-700 transition-colors">
                          {other.title}
                        </h3>
                        {other.summary && (
                          <p className="text-xs leading-relaxed text-slate-600 line-clamp-2">
                            {other.summary}
                          </p>
                        )}
                      </div>
                    </div>

                    <div className="px-5 py-3.5 border-t border-slate-100 flex items-center justify-between text-xs">
                      <span className="text-slate-600">{other.updatedAt}</span>
                      <span className="inline-flex items-center gap-1 font-bold text-brand-700 group-hover:translate-x-0.5 transition-transform">
                        Baca
                        <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                      </span>
                    </div>
                  </Link>
                );
              })}
            </div>
          </div>
        </section>
      )}
    </main>
  );
}
