"use client";

import Link from "next/link";
import Image from "next/image";
import { Calendar, MapPin } from "lucide-react";
import { isOptimizableImageSrc } from "@/lib/image-utils";
import { formatEventDateRange } from "@/features/events/api";

/**
 * Kartu event standar (digunakan di halaman Landing dan Explore).
 * Menampilkan poster bersih tanpa badge, logo & nama EO, nama acara, lokasi, tanggal, dan harga.
 */
export default function EventCard({ event, className = "", ...props }) {
  if (!event) return null;

  const isFree = Number(event.price || 0) === 0;
  const organizerName =
    event.organizer?.name || event.host || "Penyelenggara LMI";
  const organizerLogo = event.organizer?.logo || "";
  const locationText =
    event.format === "ONLINE"
      ? "Acara Online"
      : [event.venue, event.city].filter(Boolean).join(", ");

  return (
    <Link
      href={`/event/${event.slug}`}
      className={`group flex flex-col overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-xs transition duration-300 hover:-translate-y-1 hover:border-brand-200 hover:shadow-lg hover:shadow-brand-900/5 ${className}`}
      {...props}
    >
      {/* Poster bersih tanpa badge */}
      <div className="relative aspect-video overflow-hidden bg-slate-100">
        {event.image ? (
          <Image
            src={event.image}
            alt={event.alt || event.title}
            fill
            sizes="(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 25vw"
            unoptimized={!isOptimizableImageSrc(event.image)}
            className="object-cover transition duration-500 group-hover:scale-105"
          />
        ) : (
          <div className="flex h-full w-full items-center justify-center bg-linear-to-tr from-brand-700 via-brand-600 to-indigo-500 p-4 text-center text-xs font-extrabold text-white/90">
            <span className="line-clamp-2">{event.title}</span>
          </div>
        )}
      </div>

      {/* Konten Kartu: Logo & Nama EO, Nama Acara, Lokasi & Tanggal, Harga */}
      <div className="flex flex-1 flex-col p-3.5">
        <div className="flex items-center gap-1.5 min-w-0">
          {organizerLogo ? (
            <Image
              src={organizerLogo}
              alt={organizerName}
              width={20}
              height={20}
              unoptimized={!isOptimizableImageSrc(organizerLogo)}
              className="h-5 w-5 shrink-0 rounded-full border border-slate-200 bg-white object-cover"
            />
          ) : (
            <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-brand-50 text-[10px] font-extrabold text-brand-700 ring-1 ring-brand-200/60">
              {organizerName.charAt(0).toUpperCase()}
            </span>
          )}
          <span className="truncate text-[11px] font-semibold text-slate-600">
            {organizerName}
          </span>
        </div>

        <h3 className="mt-2 line-clamp-2 text-sm font-extrabold leading-snug text-slate-900 transition group-hover:text-brand-700">
          {event.title}
        </h3>

        <div className="mt-2.5 mb-3 space-y-1 text-[11px] text-slate-600">
          <p className="flex items-center gap-1.5 truncate">
            <MapPin className="h-3.5 w-3.5 shrink-0 text-slate-500" aria-hidden="true" />
            <span className="truncate">{locationText}</span>
          </p>
          <p className="flex items-center gap-1.5 truncate">
            <Calendar className="h-3.5 w-3.5 shrink-0 text-slate-500" aria-hidden="true" />
            <span className="truncate">
              {formatEventDateRange(event, { short: true })}
            </span>
          </p>
        </div>

        <div className="mt-auto border-t border-slate-100 pt-2.5">
          <p className="text-sm font-black text-brand-700 tabular-nums">
            {isFree
              ? "Gratis"
              : `Rp ${Number(event.price || 0).toLocaleString("id-ID")}`}
          </p>
        </div>
      </div>
    </Link>
  );
}
