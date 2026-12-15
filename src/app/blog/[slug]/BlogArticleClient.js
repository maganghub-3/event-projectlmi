"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import Icon from "@/app/landing/Icon";
import { Badge } from "@/components/ui/badge";
import Button from "@/components/ui/button";
import { BRAND } from "@/constants/brand";
import { getNewsBySlug, getPublicNews } from "@/features/news/api";
import ShareButton from "./ShareButton";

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
          .slice(0, 2);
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
        className="max-w-4xl mx-auto w-full px-4 sm:px-6 pt-8 pb-20 animate-pulse"
      >
        <span className="sr-only">Memuat berita...</span>
        <div className="h-3 w-44 rounded-full bg-slate-200" />
        <div className="mt-8 space-y-3">
          <div className="h-4 w-28 rounded-full bg-slate-200" />
          <div className="h-9 w-full rounded-2xl bg-slate-200" />
          <div className="h-9 w-4/5 rounded-2xl bg-slate-200" />
        </div>
        <div className="mt-8 h-64 sm:h-80 rounded-3xl bg-slate-200" />
      </main>
    );
  }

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
          <Button
            href="/#blog"
            variant="primary"
            rounded="full"
            className="mt-6"
          >
            ← Kembali ke Beranda
          </Button>
        </div>
      </main>
    );
  }

  const bodyParagraphs = extractBodyParagraphs(story.content || story.summary);

  return (
    <>
      <nav
        aria-label="Breadcrumb"
        className="max-w-4xl mx-auto w-full px-4 sm:px-6 pt-8 pb-3"
      >
        <ol className="flex items-center gap-2 text-xs text-slate-500">
          <li>
            <Link href="/" className="hover:text-brand-600 transition">
              Beranda
            </Link>
          </li>
          <li>/</li>
          <li>
            <Link href="/#blog" className="hover:text-brand-600 transition">
              Berita &amp; Cerita Event
            </Link>
          </li>
          <li>/</li>
          <li className="text-slate-800 font-semibold truncate max-w-[200px] sm:max-w-xs">
            {story.title}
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
                Berita Event
              </Badge>
              {story.readTime && (
                <>
                  <span className="text-xs text-slate-400">•</span>
                  <span className="inline-flex items-center gap-1 text-xs font-medium text-slate-500">
                    <Icon name="clock" className="h-3.5 w-3.5" />{" "}
                    {story.readTime}
                  </span>
                </>
              )}
              <span className="text-xs text-slate-400">•</span>
              <span
                className={`text-xs font-semibold px-2.5 py-0.5 rounded-full border ${
                  story.status === "published"
                    ? "text-emerald-700 bg-emerald-50 border-emerald-200"
                    : "text-amber-800 bg-amber-50 border-amber-200"
                }`}
              >
                {story.status === "published" ? "Terbit" : "Pratinjau Draft"}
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
                    {story.authorName || BRAND.name}
                  </div>
                  <div className="text-slate-500">
                    {story.updatedAt || "Baru diterbitkan"}
                  </div>
                </div>
              </div>

              <ShareButton title={story.title} />
            </div>
          </header>

          {/* Visual Banner */}
          <div className="relative rounded-3xl h-64 sm:h-80 bg-linear-to-tr from-brand-600 via-indigo-600 to-slate-800 p-8 flex flex-col justify-between text-white shadow-lg overflow-hidden">
            {story.photo && (
              <>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={story.photo}
                  alt={story.title}
                  className="absolute inset-0 h-full w-full object-cover"
                />
                <div className="absolute inset-0 bg-linear-to-t from-slate-950/85 via-slate-950/45 to-slate-950/20 pointer-events-none" />
              </>
            )}
            <div className="flex items-center justify-between z-10">
              <span className="text-xs font-mono font-bold bg-white/20 backdrop-blur-md px-3.5 py-1.5 rounded-full">
                Dokumentasi {BRAND.name}
              </span>
              <Icon name="ticket" className="h-10 w-10" />
            </div>
          </div>

          {/* Isi Artikel */}
          <div className="space-y-4 rounded-3xl border border-slate-200/90 bg-white p-6 sm:p-8 shadow-sm text-sm sm:text-base leading-relaxed text-slate-700 text-justify">
            {bodyParagraphs.map((para, idx) => (
              <p key={idx}>{para}</p>
            ))}
          </div>

          {/* Cerita Lainnya */}
          {otherStories.length > 0 && (
            <section className="pt-4 space-y-4">
              <h2 className="text-lg font-extrabold text-slate-900">
                Berita &amp; Cerita Event Lainnya
              </h2>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                {otherStories.map((other) => (
                  <Link
                    key={other.id}
                    href={`/blog/${encodeURIComponent(other.slug)}`}
                    className="rounded-2xl border border-slate-200 bg-white p-5 transition hover:border-brand-300 hover:shadow-md"
                  >
                    <span className="text-[11px] font-bold uppercase tracking-wider text-brand-700">
                      {other.authorName}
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
