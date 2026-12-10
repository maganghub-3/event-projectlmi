import { Suspense } from "react";
import Navbar from "@/app/landing/Navbar";
import SiteFooter from "@/components/layout/site-footer";
import ExploreView from "./explore-view";

export const metadata = {
  title: "Explore Event Terbaru — LMI Event",
  description:
    "Jelajahi seluruh event terbaru dari berbagai kategori lengkap dengan filter kategori, kota, format, dan harga.",
};

function ExploreFallback() {
  return (
    <div className="mx-auto max-w-6xl w-full px-4 sm:px-6 pt-6 sm:pt-8 pb-10 space-y-6">
      <div className="h-28 animate-pulse rounded-3xl bg-white border border-slate-200/80" />
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4">
        {[1, 2, 3, 4].map((item) => (
          <div
            key={item}
            className="h-68 animate-pulse rounded-2xl bg-white border border-slate-200/80"
          />
        ))}
      </div>
    </div>
  );
}

export default function ExplorePage() {
  return (
    <div className="min-h-screen bg-[#F7F8FC] text-slate-800 flex flex-col font-sans selection:bg-brand-200 selection:text-brand-900">
      <Navbar />
      <main className="flex-1 w-full pb-16">
        <Suspense fallback={<ExploreFallback />}>
          <ExploreView />
        </Suspense>
      </main>
      <SiteFooter />
    </div>
  );
}
