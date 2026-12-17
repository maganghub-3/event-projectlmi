import { Suspense } from "react";
import Navbar from "@/app/landing/Navbar";
import SiteFooter from "@/components/layout/site-footer";
import { BRAND } from "@/constants/brand";
import BlogArticleClient from "./BlogArticleClient";

export const metadata = {
  title: `Blog & Berita | ${BRAND.name}`,
  description: `Liputan dokumentasi, berita, dan cerita event terbaru bersama ${BRAND.name}.`,
};

export default function BlogDetailPage({ params }) {
  return (
    <div className="min-h-screen bg-white text-slate-800 flex flex-col font-sans overflow-x-clip">
      <Navbar />

      <Suspense fallback={<BlogArticleSkeleton />}>
        <BlogArticle params={params} />
      </Suspense>

      <SiteFooter />
    </div>
  );
}

function BlogArticleSkeleton() {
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
      <div className="mt-8 max-w-3xl mx-auto space-y-3">
        <div className="h-4 w-full rounded-full bg-slate-100" />
        <div className="h-4 w-11/12 rounded-full bg-slate-100" />
        <div className="h-4 w-5/6 rounded-full bg-slate-100" />
      </div>
    </main>
  );
}

async function BlogArticle({ params }) {
  const { slug } = await params;
  return <BlogArticleClient slug={slug} />;
}
