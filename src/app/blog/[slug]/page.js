import { Suspense } from "react";
import Icon from "@/app/landing/Icon";
import Link from "next/link";
import Button from "@/components/ui/button";
import { BRAND } from "@/constants/brand";
import BlogArticleClient from "./BlogArticleClient";

export const metadata = {
  title: `Cerita Event | ${BRAND.name}`,
};

export default function BlogDetailPage({ params }) {
  return (
    <div className="min-h-screen bg-[#F7F8FC] text-slate-800 flex flex-col font-sans">
      {/* 1. TOP HEADER / NAVBAR */}
      <header className="sticky top-0 z-30 bg-white/95 backdrop-blur-md border-b border-slate-200">
        <div className="max-w-5xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between">
          <Link href="/" className="flex items-center gap-2 group">
            <div className="w-8 h-8 rounded-xl bg-gradient-to-tr from-brand-600 to-brand-500 flex items-center justify-center text-white shadow-sm group-hover:scale-105 transition-transform">
              <Icon name="ticket" className="h-4 w-4 text-white" />
            </div>
            <span className="font-extrabold text-lg tracking-tight text-slate-900">
              {BRAND.name}<span className="text-brand-600">.</span>
            </span>
          </Link>

          <div className="flex items-center gap-3">
            <Button href="/#blog" variant="ghost" size="sm" rounded="full">
              ← Semua Cerita Event
            </Button>
            <Button href="/authentication/login" variant="primary" size="sm" rounded="full">
              Masuk
            </Button>
          </div>
        </div>
      </header>

      <Suspense fallback={<BlogArticleSkeleton />}>
        <BlogArticle params={params} />
      </Suspense>

      <footer className="mt-auto border-t border-slate-200 bg-white py-8 text-center text-xs text-slate-400">
        <p>{BRAND.copyright}</p>
      </footer>
    </div>
  );
}

function BlogArticleSkeleton() {
  return (
    <main
      role="status"
      aria-live="polite"
      className="max-w-4xl mx-auto w-full px-4 sm:px-6 pt-8 pb-20 animate-pulse"
    >
      <span className="sr-only">Memuat cerita event…</span>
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

async function BlogArticle({ params }) {
  const { slug } = await params;
  return <BlogArticleClient slug={slug} />;
}
