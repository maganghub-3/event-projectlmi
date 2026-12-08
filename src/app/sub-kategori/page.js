import Link from "next/link";
import { CATEGORIES } from "../landing/data";
import SubKategoriEvents from "./sub-kategori-events";
import Navbar from "../landing/Navbar";
import Icon from "../landing/Icon";
import CategoryIcon from "@/components/events/category-icon";

/**
 * Halaman sub kategori — Server Component.
 *
 * Header (back link, ikon, nama kategori, jumlah event) dirender di server,
 * sehingga header selalu ada di HTML awal — tanpa perlu useSearchParams.
 *
 * URL: /sub-kategori?c=<id>
 * Contoh: /sub-kategori?c=musik
 * Tanpa param (atau c=all) = daftar semua kategori.
 */

/**
 * Route ini memakai `searchParams` (runtime data) sebelum render,
 * jadi `instant = false` dipakai agar route diizinkan blocking —
 * header ikut ada di HTML awal.
 */
export const instant = false;

export default async function Page({ searchParams }) {
  const params = (await searchParams) || {};
  const catId = params.c || "all";
  const cat = CATEGORIES.find((c) => c.id === catId) || CATEGORIES[0];

  return (
    <div className="min-h-screen bg-[#F7F8FC] text-slate-800 flex flex-col font-sans selection:bg-brand-200 selection:text-brand-900">
      {/* Navbar & Promo Header */}
      <Navbar />

      {/* Header halaman sub kategori (server-rendered) */}
      <header className="pt-8 pb-7 px-4 sm:px-6 max-w-6xl mx-auto border-b border-slate-200/60 w-full">
        <Link
          href="/"
          className="inline-flex items-center gap-2 text-brand-600 hover:text-brand-700 font-bold text-sm transition"
        >
          <Icon name="arrowLeft" className="w-5 h-5" />
          Beranda
        </Link>

        <div className="flex items-center gap-3 mt-3.5">
          <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-brand-50 text-brand-700 ring-1 ring-brand-200/70">
            <CategoryIcon categoryId={cat.id} className="h-6 w-6" />
          </span>
          <h1 className="text-3xl sm:text-4xl font-extrabold text-slate-900 tracking-tight">
            {cat.name}
          </h1>
        </div>

        <p className="text-sm text-slate-500 mt-1.5">
          Jelajahi event dalam kategori ini
        </p>
      </header>

      {/* Daftar event (Client Component) */}
      <main className="w-full pb-16">
        <SubKategoriEvents catId={cat.id} />
      </main>
    </div>
  );
}
