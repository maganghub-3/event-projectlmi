"use client";

import { useState } from "react";
import Link from "next/link";
import Image from "next/image";
import { Calendar, MapPin } from "lucide-react";
import { isOptimizableImageSrc, isValidImageSrc } from "@/lib/image-utils";
import { useClientNow } from "@/lib/use-client-now";
import { formatEventDateRange, isEventEnded } from "@/features/events/api";

/**
 * Kartu event standar (digunakan di halaman Landing dan Explore).
 * Menampilkan poster bersih, logo & nama EO, nama acara, lokasi, tanggal, dan harga.
 * Event yang sudah berakhir tetap tampil dengan nuansa abu-abu (grayscale) dan badge "Berakhir".
 */
export default function EventCard({ event, className = "", ...props }) {
  const nowMs = useClientNow();
  const [failedLogoSrc, setFailedLogoSrc] = useState("");
  if (!event) return null;

  const ended = isEventEnded(event, nowMs);
  const isFree = Number(event.price || 0) === 0;
  const organizerName =
    event.organizer?.name || event.host || "Penyelenggara LMI";
  const organizerLogo = String(event.organizer?.logo || "").trim();
  const showOrganizerLogo = Boolean(
    organizerLogo &&
      isValidImageSrc(organizerLogo) &&
      failedLogoSrc !== organizerLogo
  );
  const locationText =
    event.format === "ONLINE"
      ? "Acara Online"
      : [event.venue, event.city].filter(Boolean).join(", ");

  return (
    <Link
      href={`/event/${event.slug}`}
      className={`group flex flex-col overflow-hidden rounded-2xl border shadow-xs transition duration-300 hover:-translate-y-1 hover:shadow-lg ${
        ended
          ? "border-slate-200/80 bg-slate-50/70 hover:border-slate-300 hover:shadow-slate-900/5"
          : "border-slate-200/80 bg-white hover:border-brand-200 hover:shadow-brand-900/5"
      } ${className}`}
      {...props}
    >
      {/* Poster acara */}
      <div className="relative aspect-video overflow-hidden bg-slate-100">
        {event.image ? (
          <Image
            src={event.image}
            alt={event.alt || event.title}
            fill
            sizes="(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 25vw"
            unoptimized={!isOptimizableImageSrc(event.image)}
            className={`object-cover transition duration-500 group-hover:scale-105 ${
              ended ? "grayscale opacity-75" : ""
            }`}
          />
        ) : (
          <div
            className={`flex h-full w-full items-center justify-center p-4 text-center text-xs font-extrabold text-white/90 ${
              ended
                ? "bg-linear-to-tr from-slate-600 via-slate-500 to-slate-400"
                : "bg-linear-to-tr from-brand-700 via-brand-600 to-indigo-500"
            }`}
          >
            <span className="line-clamp-2">{event.title}</span>
          </div>
        )}
        {ended && (
          <span className="absolute left-2.5 top-2.5 inline-flex items-center rounded-full bg-slate-900/80 px-2.5 py-0.5 text-[10px] font-bold tracking-wide text-white backdrop-blur-xs">
            Berakhir
          </span>
        )}
      </div>

      {/* Konten Kartu: Logo & Nama EO, Nama Acara, Lokasi & Tanggal, Harga */}
      <div className="flex flex-1 flex-col p-3.5">
        <div className="flex items-center gap-1.5 min-w-0">
          {showOrganizerLogo ? (
            <Image
              src={organizerLogo}
              alt={organizerName}
              width={20}
              height={20}
              unoptimized={!isOptimizableImageSrc(organizerLogo)}
              onError={() => setFailedLogoSrc(organizerLogo)}
              className={`h-5 w-5 shrink-0 rounded-full border border-slate-200 bg-white object-cover ${
                ended ? "grayscale opacity-75" : ""
              }`}
            />
          ) : (
            <span
              className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-full text-[10px] font-extrabold ring-1 ${
                ended
                  ? "bg-slate-200/80 text-slate-600 ring-slate-300/60"
                  : "bg-brand-50 text-brand-700 ring-brand-200/60"
              }`}
            >
              {organizerName.charAt(0).toUpperCase()}
            </span>
          )}
          <span className="truncate text-[11px] font-semibold text-slate-500">
            {organizerName}
          </span>
        </div>

        <h3
          className={`mt-2 line-clamp-2 text-sm font-extrabold leading-snug transition ${
            ended
              ? "text-slate-600 group-hover:text-slate-800"
              : "text-slate-900 group-hover:text-brand-700"
          }`}
        >
          {event.title}
        </h3>

        <div className="mt-2.5 mb-3 space-y-1 text-[11px] text-slate-500">
          <p className="flex items-center gap-1.5 truncate">
            <MapPin className="h-3.5 w-3.5 shrink-0 text-slate-400" aria-hidden="true" />
            <span className="truncate">{locationText}</span>
          </p>
          <p className="flex items-center gap-1.5 truncate">
            <Calendar className="h-3.5 w-3.5 shrink-0 text-slate-400" aria-hidden="true" />
            <span className="truncate">
              {formatEventDateRange(event, { short: true })}
            </span>
          </p>
        </div>

        <div className="mt-auto flex items-center justify-between gap-2 border-t border-slate-100 pt-2.5">
          <p
            className={`text-sm font-black tabular-nums ${
              ended ? "text-slate-500 line-through decoration-slate-400/70" : "text-brand-700"
            }`}
          >
            {isFree
              ? "Gratis"
              : `Rp ${Number(event.price || 0).toLocaleString("id-ID")}`}
          </p>
          {ended && (
            <span className="rounded-full bg-slate-200/80 px-2 py-0.5 text-[10px] font-bold text-slate-600">
              Selesai
            </span>
          )}
        </div>
      </div>
    </Link>
  );
}
