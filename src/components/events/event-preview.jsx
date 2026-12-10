"use client";

/* eslint-disable @next/next/no-img-element */

import { useMemo, useState } from "react";
import Icon from "@/app/landing/Icon";
import { Badge } from "@/components/ui/badge";
import { getSellableTickets } from "@/lib/event-tickets";
import { formatDateTimeId, formatRupiahId } from "@/lib/schemas/event-wizard";
import { toPublicEvent } from "@/app/dashboard-eo/_data/event-wizard-store";

import { EVENT_CATEGORY_LABELS } from "@/constants/event-categories";

const CATEGORY_LABELS = EVENT_CATEGORY_LABELS;

export default function EventPreview({ event, profile, mode = "desktop" }) {
  const [view, setView] = useState("card");
  const now = useMemo(() => new Date(), []);
  const publicEvent = toPublicEvent(event);

  if (!publicEvent) {
    return (
      <p className="rounded-xl border border-dashed border-slate-300 p-6 text-center text-xs text-slate-400">
        Pratinjau belum tersedia.
      </p>
    );
  }

  const sellable = getSellableTickets(publicEvent, now);
  const prices = sellable.map((ticket) => Number(ticket.price || 0));
  const minPrice = prices.length ? Math.min(...prices) : 0;
  const maxPrice = prices.length ? Math.max(...prices) : 0;
  const when = formatDateTimeId(publicEvent.startAt, publicEvent.timezone);
  const place =
    publicEvent.format === "ONLINE"
      ? "Acara online"
      : [publicEvent.venueName, publicEvent.city].filter(Boolean).join(", ") || "Tempat belum diisi";

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-2">
        <div>
          <p className="text-xs font-extrabold text-slate-900">Pratinjau halaman publik</p>
          <p className="text-[11px] text-slate-400">
            Tampilan ini memakai data yang sama dengan halaman pembeli.
          </p>
        </div>
        <div className="flex items-center gap-1 rounded-xl bg-slate-100 p-1">
          {["card", "detail"].map((item) => (
            <button
              key={item}
              type="button"
              onClick={() => setView(item)}
              aria-pressed={view === item}
              className={`min-h-10 rounded-lg px-3 text-[11px] font-bold transition ${
                view === item ? "bg-white text-brand-700 shadow-sm" : "text-slate-500"
              }`}
            >
              {item === "card" ? "Kartu acara" : "Detail acara"}
            </button>
          ))}
        </div>
      </div>

      <div
        className={`overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-sm ${
          mode === "mobile" ? "mx-auto max-w-93.75" : "max-w-3xl"
        }`}
      >
        <div className="relative aspect-video bg-slate-100">
          {publicEvent.posterUrl ? (
            <img
              src={publicEvent.posterUrl}
              alt={`Poster ${publicEvent.title}`}
              className="h-full w-full object-cover"
            />
          ) : (
            <div className="flex h-full items-center justify-center gap-2 text-slate-400">
              <Icon name="camera" className="h-8 w-8" />
              <span className="text-xs">Poster belum diunggah</span>
            </div>
          )}
          <div className="absolute left-3 top-3">
            <Badge variant="secondary" className="bg-white/90 text-brand-700">
              {CATEGORY_LABELS[publicEvent.categoryId] || "Acara"}
            </Badge>
          </div>
        </div>

        <div className="space-y-4 p-4 sm:p-6">
          <div>
            <h3 className="text-lg font-black tracking-tight text-slate-900">
              {publicEvent.title || "Acara tanpa judul"}
            </h3>
            <p className="mt-1 flex flex-wrap items-center gap-2 text-[11px] text-slate-500">
              <Icon name="calendar" className="h-3.5 w-3.5" /> {when}
              <span>•</span>
              <Icon name="mapPin" className="h-3.5 w-3.5" /> {place}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 text-xs">
            <span className="rounded-full bg-brand-50 px-3 py-1.5 font-bold text-brand-700">
              {profile?.name || "Penyelenggara"}
            </span>
            <span className="font-extrabold text-slate-900">
              {minPrice === maxPrice
                ? formatRupiahId(minPrice)
                : `${formatRupiahId(minPrice)} – ${formatRupiahId(maxPrice)}`}
            </span>
          </div>

          {view === "detail" ? (
            <>
              <section>
                <p className="text-xs font-extrabold text-slate-800">Tentang acara</p>
                <p className="mt-1 whitespace-pre-line text-xs leading-relaxed text-slate-600">
                  {publicEvent.description || "Deskripsi belum diisi."}
                </p>
              </section>

              <section>
                <p className="text-xs font-extrabold text-slate-800">Tiket yang tersedia</p>
                <div className="mt-2 space-y-2">
                  {sellable.length === 0 && (
                    <p className="rounded-xl bg-slate-50 p-3 text-[11px] text-slate-400">
                      Belum ada tiket yang sedang dijual.
                    </p>
                  )}
                  {sellable.map((ticket) => (
                    <div
                      key={ticket.id}
                      className="rounded-xl border border-slate-200 p-3 text-xs space-y-2"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="font-bold text-slate-800">{ticket.name}</span>
                        <span className="font-bold text-brand-700 tabular-nums">
                          {Number(ticket.price || 0) === 0
                            ? "Gratis"
                            : formatRupiahId(ticket.price)}
                          {Number(ticket.admits) > 1 && (
                            <span className="ml-1 font-normal text-[10px] text-slate-400">
                              / {ticket.admits} orang
                            </span>
                          )}
                        </span>
                      </div>
                      {Array.isArray(ticket.benefits) && ticket.benefits.length > 0 && (
                        <div className="flex flex-wrap gap-1.5 border-t border-slate-100 pt-2">
                          {ticket.benefits.map((benefit) => (
                            <span
                              key={benefit}
                              className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2 py-0.5 text-[10px] font-semibold text-emerald-800"
                            >
                              <Icon name="check" className="h-3 w-3 text-emerald-600" />
                              {benefit}
                            </span>
                          ))}
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              </section>

              {Array.isArray(publicEvent.addons) && publicEvent.addons.length > 0 && (
                <section>
                  <p className="text-xs font-extrabold text-slate-800">
                    Merchandise &amp; Add-On Opsional
                  </p>
                  <div className="mt-2 grid gap-2 sm:grid-cols-2">
                    {publicEvent.addons.map((addon) => (
                      <div
                        key={addon.id}
                        className="rounded-xl border border-slate-200 bg-slate-50/60 p-3 text-xs"
                      >
                        <div className="flex items-start justify-between gap-2">
                          <span className="font-bold text-slate-800">{addon.name}</span>
                          <span className="shrink-0 font-bold text-brand-700 tabular-nums">
                            {formatRupiahId(addon.price)}
                          </span>
                        </div>
                        {addon.description && (
                          <p className="mt-1 text-[11px] text-slate-500">{addon.description}</p>
                        )}
                        <div className="mt-1.5 flex flex-wrap gap-1">
                          <span className="rounded-full bg-white px-2 py-0.5 text-[10px] font-semibold text-slate-600 ring-1 ring-slate-200">
                            {addon.pickupMode === "DELIVERY" ? "Pengiriman" : "Ambil di Venue"}
                          </span>
                          {Array.isArray(addon.variants) && addon.variants.length > 0 && (
                            <span className="rounded-full bg-brand-50 px-2 py-0.5 text-[10px] font-semibold text-brand-700">
                              {addon.variantLabel || "Varian"}: {addon.variants.join(", ")}
                            </span>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                </section>
              )}

              <section>
                <p className="text-xs font-extrabold text-slate-800">Syarat & Ketentuan</p>
                <p className="mt-1 whitespace-pre-line text-[11px] leading-relaxed text-slate-600">
                  {publicEvent.terms || "S&K belum diisi."}
                </p>
              </section>
            </>
          ) : (
            <p className="line-clamp-3 whitespace-pre-line text-xs leading-relaxed text-slate-600">
              {publicEvent.description || "Deskripsi belum diisi."}
            </p>
          )}

          {publicEvent.format !== "OFFLINE" && (
            <p className="rounded-xl bg-amber-50 p-3 text-[11px] text-amber-700">
              Tautan acara online sengaja tidak ditampilkan di halaman publik.
            </p>
          )}
        </div>
      </div>
    </div>
  );
}
