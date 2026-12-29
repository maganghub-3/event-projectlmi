"use client";

import { useState, useEffect, useSyncExternalStore } from "react";
import Image from "next/image";
import Link from "next/link";
import Icon from "@/app/landing/Icon";
import { isOptimizableImageSrc } from "@/lib/image-utils";
import {
  formatEventDateRange,
  isEventEnded,
  sortActiveEventsFirst,
} from "@/features/events/api";
import { availableTickets } from "@/lib/booking-store";
import { INITIAL_EVENTS } from "@/app/landing/data";
import { BRAND } from "@/constants/brand";
import { organizerSlug } from "@/lib/slug";
import OrganizerCard from "@/components/events/organizer-card";
import ContactOrganizerModal from "@/components/events/contact-organizer-modal";
import ReportEventModal from "@/components/events/report-event-modal";
import EventSecondaryActions from "@/components/events/event-secondary-actions";
import MobileBottomBar from "@/components/booking/mobile-bottom-bar";
import { useAdminStore } from "@/data/admin-dashboard-store";
import { CONTACT_ORGANIZER_CONFIG } from "@/constants/contact-organizer";
import { VERIFICATION_BADGES } from "@/lib/organizer-profile-config";
import {
  getOrganizationBySlug,
  getOrganizationServerSnapshotBySlug,
  getStoredOrganizationServerSnapshot,
  getStoredOrganizationSnapshot,
  getVerificationBadge,
  subscribeProfiles,
} from "@/app/dashboard-eo/_data/eo-dashboard-data";
import {
  getPublicEventsServerSnapshot,
  getPublicEventsSnapshot,
  subscribePublicEvents,
  toLandingEvent,
} from "@/lib/public-event-store";

const MONTH_NAMES = {
  JAN: "Januari",
  FEB: "Februari",
  MAR: "Maret",
  APR: "April",
  MEI: "Mei",
  JUN: "Juni",
  JUL: "Juli",
  AGU: "Agustus",
  SEP: "September",
  OKT: "Oktober",
  NOV: "November",
  DES: "Desember",
};

const TIMEZONE_LABELS = {
  "Asia/Jakarta": "WIB",
  "Asia/Makassar": "WITA",
  "Asia/Jayapura": "WIT",
  UTC: "UTC",
};

function formatEventTimeWithTimezone(time, timezone) {
  const raw = String(time || "").trim();
  if (!raw || raw === "-") return "-";
  if (/\b(WIB|WITA|WIT|UTC)\b/i.test(raw)) return raw;
  const tzLabel = TIMEZONE_LABELS[timezone] || "WIB";
  return `${raw} ${tzLabel}`;
}

function formatRupiah(value) {
  const num = Number(value || 0);
  if (num === 0) return "Gratis";
  return `Rp ${num.toLocaleString("id-ID")}`;
}

export default function EventDetailView({ event }) {
  const [activeTab, setActiveTab] = useState("deskripsi");
  const [available, setAvailable] = useState(event.spotsLeft);
  const [nowMs, setNowMs] = useState(0);
  const [contactModalOpen, setContactModalOpen] = useState(false);
  const [reportModalOpen, setReportModalOpen] = useState(false);
  const { data: adminData } = useAdminStore();

  useEffect(() => {
    Promise.resolve().then(() => {
      setAvailable(availableTickets(event));
      setNowMs(Date.now());
    });
  }, [event]);

  const lat = Number(event.location?.lat);
  const lng = Number(event.location?.lng);
  const hasCoordinates =
    event.location != null && Number.isFinite(lat) && Number.isFinite(lng);
  const mapQuery =
    [event.venue, event.city].filter(Boolean).join(", ") || "Indonesia";
  const googleMapsEmbedUrl = hasCoordinates
    ? `https://www.google.com/maps?q=${lat}%2C${lng}&z=16&output=embed&hl=id`
    : `https://www.google.com/maps?q=${encodeURIComponent(mapQuery)}&z=15&output=embed&hl=id`;
  const externalMapUrl = event.mapsUrl || event.mapUrl || "";

  // Rekomendasi event lain: gabungkan katalog landing + event EO yang terbit,
  // buang event saat ini, tampilkan maksimal 3.
  const publishedAll = useSyncExternalStore(
    subscribePublicEvents,
    getPublicEventsSnapshot,
    getPublicEventsServerSnapshot
  );
  const relatedEvents = (() => {
    const pool = [
      ...INITIAL_EVENTS,
      ...publishedAll.map((record) => toLandingEvent(record)).filter(Boolean),
    ];
    const seen = new Set();
    const filtered = pool.filter((item) => {
      if (String(item.id) === String(event.id)) return false;
      if (item.slug && item.slug === event.slug) return false;
      if (item.slug && seen.has(item.slug)) return false;
      if (item.slug) seen.add(item.slug);
      return true;
    });
    return sortActiveEventsFirst(filtered, nowMs).slice(0, 3);
  })();
  const formattedDate = formatEventDateRange(event, { short: false });
  const formattedTime = formatEventTimeWithTimezone(event.time, event.timezone);

  // Logo penyelenggara di kartu "Diselenggarakan oleh" mengutamakan data resmi server,
  // lalu melengkapi dari profil EO lokal bila ada (tanpa menimpa dengan placeholder kosong).
  const organizerKey = organizerSlug(event.organizer?.name || "");
  const readEoProfile = () =>
    event.penyelenggaraId
      ? getStoredOrganizationSnapshot(event.penyelenggaraId)
      : getOrganizationBySlug(organizerKey)?.profile || null;
  const readEoServerProfile = () =>
    event.penyelenggaraId
      ? getStoredOrganizationServerSnapshot()
      : getOrganizationServerSnapshotBySlug();
  const eoMatch = useSyncExternalStore(
    subscribeProfiles,
    readEoProfile,
    readEoServerProfile
  );
  const eoHasSocials =
    eoMatch?.socials &&
    Object.values(eoMatch.socials).some((val) => Boolean(String(val || "").trim()));
  const eoNameIsValid =
    Boolean(eoMatch?.name) && eoMatch.name !== "Penyelenggara Event";
  const serverLogo = String(event.organizer?.logo || "").trim();
  const localLogo = String(eoMatch?.logoData || eoMatch?.logo || "").trim();
  // Hanya data identitas publik organisasi yang dikirim ke komponen klien
  // (alamat email & nomor telepon panitia tidak pernah dikirim ke props OrganizerCard).
  const organizer = eoMatch
    ? {
        name:
          event.organizer?.name ||
          (eoNameIsValid ? eoMatch.name : "Penyelenggara"),
        logo: serverLogo || localLogo,
        slug: eoMatch.slug || event.organizer?.slug || organizerKey,
        tagline: event.organizer?.tagline || eoMatch.description || "",
        description: event.organizer?.description || eoMatch.description || "",
        verification: event.organizer?.verified
          ? VERIFICATION_BADGES.TERVERIFIKASI
          : getVerificationBadge(eoMatch),
        verified: Boolean(event.organizer?.verified),
        kota: event.organizer?.kota || eoMatch.kota || "",
        socials: eoHasSocials ? eoMatch.socials : event.organizer?.socials || [],
      }
    : {
        name: event.organizer?.name,
        logo: serverLogo,
        slug: event.organizer?.slug || organizerKey,
        tagline: event.organizer?.tagline || "",
        description: event.organizer?.description || "",
        verification: event.organizer?.verification || "",
        verified: Boolean(event.organizer?.verified),
        kota: event.organizer?.kota || "",
        socials: event.organizer?.socials || [],
      };

  // Sembunyikan kontak publik otomatis setelah acara selesai atau jika disembunyikan admin.
  const adminEventMatch = (adminData?.events || []).find(
    (item) => item.slug === event.slug || String(item.id) === String(event.id)
  );
  const eventEnded =
    adminEventMatch?.status === "ENDED" ||
    adminEventMatch?.status === "CANCELLED" ||
    (nowMs > 0
      ? isEventEnded(event, nowMs)
      : String(event.status || "").toUpperCase() === "ENDED");
  const adminHidContact =
    Boolean(event.contactHiddenByAdmin) || Boolean(adminEventMatch?.contactHidden);
  const contactHidden = eventEnded || adminHidContact;
  const contactHiddenReason = adminHidContact
    ? "Kontak publik acara disembunyikan oleh administrator."
    : eventEnded
      ? "Acara telah selesai. Kontak panitia otomatis ditutup."
      : "";

  const publicContact = event.publicContact || {};
  const displayRole =
    publicContact.displayRole || CONTACT_ORGANIZER_CONFIG.defaultDisplayRole;
  const displayPersonName = publicContact.allowPublicPersonName
    ? publicContact.personName || ""
    : "";
  const effectiveWhatsappDigits = publicContact.enableWhatsapp
    ? String(publicContact.whatsapp || eoMatch?.whatsapp || "").replace(/\D/g, "")
    : "";
  const contactChannels = {
    displayRole,
    whatsappUrl: effectiveWhatsappDigits ? `https://wa.me/${effectiveWhatsappDigits}` : "",
    emailEnabled: Boolean(publicContact.enableEmail),
  };
  const ticketTypes = event.ticketTypes || [];
  const startingPrice = ticketTypes.length
    ? Math.min(...ticketTypes.map((type) => Number(type.price || 0)))
    : Number(event.price || 0);

  return (
    <main className="max-w-6xl mx-auto w-full px-4 sm:px-6 py-6 sm:py-8 pb-32 lg:pb-16">
      {/* Breadcrumb */}
      <nav
        aria-label="Breadcrumb"
        className="flex min-w-0 items-center gap-1.5 overflow-hidden whitespace-nowrap text-xs font-semibold text-slate-500"
      >
        <Link href="/" className="shrink-0 hover:text-brand-700 transition">
          Beranda
        </Link>
        <span className="shrink-0 text-slate-300">/</span>
        <Link
          href={`/sub-kategori?c=${event.categoryKey}`}
          className="shrink-0 hover:text-brand-700 transition"
        >
          {event.category}
        </Link>
        <span className="shrink-0 text-slate-300">/</span>
        <span className="min-w-0 truncate text-slate-700">{event.title}</span>
      </nav>

      {/* Hero image */}
      <div
        className={`relative mt-4 aspect-video sm:aspect-21/8 overflow-hidden rounded-3xl ${
          eventEnded
            ? "bg-linear-to-tr from-slate-700 via-slate-600 to-slate-500"
            : "bg-linear-to-tr from-brand-800 via-brand-600 to-indigo-500"
        }`}
      >
        {event.image && (
          <Image
            src={event.image}
            alt={event.alt || event.title}
            fill
            loading="eager"
            fetchPriority="high"
            sizes="(max-width: 1024px) 100vw, 1152px"
            unoptimized={!isOptimizableImageSrc(event.image)}
            className={`object-cover ${eventEnded ? "grayscale opacity-75" : ""}`}
          />
        )}
        <div className="pointer-events-none absolute inset-0 bg-linear-to-t from-slate-950/75 via-slate-950/10 to-transparent" />

        <div className="absolute left-4 top-4 flex flex-wrap gap-2">
          {eventEnded ? (
            <span className="inline-flex items-center gap-1.5 rounded-full bg-slate-900/85 px-3 py-1 text-[11px] font-bold text-white shadow-sm backdrop-blur">
              <span className="h-1.5 w-1.5 rounded-full bg-slate-300" aria-hidden="true" />
              Acara Telah Berakhir
            </span>
          ) : (
            <span
              className={`rounded-full border px-3 py-1 text-[11px] font-bold shadow-sm ${event.categoryColor}`}
            >
              {event.category}
            </span>
          )}
          <span
            className={`rounded-full px-3 py-1 text-[11px] font-bold shadow-sm backdrop-blur ${
              eventEnded
                ? "bg-slate-100/90 text-slate-600"
                : "bg-white/90 text-brand-700"
            }`}
          >
            {eventEnded ? event.category : event.badge}
          </span>
        </div>

        <div className="absolute bottom-4 left-4 right-4 flex flex-wrap items-center gap-x-5 gap-y-2 text-xs font-semibold text-white">
          <span className="inline-flex items-center gap-1.5">
            <Icon name="calendar" className="h-4 w-4" />
            {formattedDate}
          </span>
          <span className="inline-flex items-center gap-1.5">
            <Icon name="clock" className="h-4 w-4" />
            {formattedTime}
          </span>
          <span className="inline-flex items-center gap-1.5">
            <Icon name="mapPin" className="h-4 w-4" />
            {event.venue}, {event.city}
          </span>
        </div>
      </div>

      <header className="mt-8">
        <p className="text-xs font-bold uppercase tracking-wider text-brand-600 wrap-break-word">
          {event.category} • oleh {event.host}
        </p>
        <h1 className="mt-1.5 text-2xl sm:text-3xl lg:text-4xl font-black tracking-tight text-slate-900 leading-tight wrap-anywhere">
          {event.title}
        </h1>
      </header>

      <div className="mt-5 grid grid-cols-1 gap-8 lg:grid-cols-12 lg:items-start">
        {/* Kolom utama */}
        <div className="min-w-0 lg:col-span-8 space-y-6">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              <div className="flex min-w-0 items-start gap-3 rounded-2xl border border-slate-200/80 bg-white p-4">
                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-brand-50 text-brand-600">
                  <Icon name="calendar" className="h-4.5 w-4.5" />
                </span>
                <div className="min-w-0 flex-1">
                  <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                    Tanggal
                  </p>
                  <p className="mt-0.5 text-sm font-extrabold text-slate-900">{formattedDate}</p>
                </div>
              </div>

              <div className="flex min-w-0 items-start gap-3 rounded-2xl border border-slate-200/80 bg-white p-4">
                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-brand-50 text-brand-600">
                  <Icon name="clock" className="h-4.5 w-4.5" />
                </span>
                <div className="min-w-0 flex-1">
                  <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                    Waktu
                  </p>
                  <p className="mt-0.5 text-sm font-extrabold text-slate-900">{formattedTime}</p>
                </div>
              </div>

              <a
                href="#lokasi"
                className="group flex min-w-0 items-start gap-3 rounded-2xl border border-slate-200/80 bg-white p-4 transition hover:border-brand-300"
              >
                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-brand-50 text-brand-600">
                  <Icon name="mapPin" className="h-4.5 w-4.5" />
                </span>
                <div className="min-w-0 flex-1">
                  <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                    Lokasi
                  </p>
                  <p className="mt-0.5 line-clamp-2 sm:truncate text-sm font-extrabold text-slate-900 group-hover:text-brand-700">
                    {event.venue}
                  </p>
                  <p className="truncate text-xs text-slate-500">{event.city}</p>
                </div>
              </a>
            </div>

          {/* Tentang event */}
          {/* Deskripsi & Syarat Ketentuan (tab) */}
          <section className="overflow-hidden rounded-3xl border border-slate-200/80 bg-white p-6 sm:p-7">
            <div className="border-b border-slate-200">
              <div className="flex gap-6">
                {[
                  { id: "deskripsi", label: "Deskripsi" },
                  { id: "syarat", label: "Syarat & Ketentuan" },
                ].map((tab) => (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setActiveTab(tab.id)}
                    className={`relative pb-3 text-sm font-bold transition ${
                      activeTab === tab.id
                        ? "text-brand-700"
                        : "text-slate-400 hover:text-slate-700"
                    }`}
                  >
                    {tab.label}
                    {activeTab === tab.id && (
                      <span className="absolute inset-x-0 bottom-0 h-0.5 rounded-full bg-brand-600" />
                    )}
                  </button>
                ))}
              </div>
            </div>

            {activeTab === "deskripsi" ? (
              <div className="min-w-0 pt-5">
                <h2 className="text-lg font-extrabold text-slate-900">Deskripsi</h2>
                <div className="mt-2 space-y-4 text-sm leading-relaxed text-slate-600 wrap-anywhere">
                  {event.description.map((paragraph, idx) => (
                    <p key={`${idx}-${paragraph}`} className="wrap-anywhere whitespace-pre-line">
                      {paragraph}
                    </p>
                  ))}
                </div>

                {Array.isArray(event.highlights) && event.highlights.length > 0 && (
                  <>
                    <h3 className="mt-6 text-sm font-extrabold text-slate-900">
                      Yang kamu dapatkan
                    </h3>
                    <div className="mt-3 grid gap-3 sm:grid-cols-2">
                      {event.highlights.map((highlight, idx) => (
                        <div
                          key={`${highlight}-${idx}`}
                          className="flex min-w-0 items-start gap-2.5 rounded-2xl border border-brand-100 bg-brand-50/60 px-3.5 py-3"
                        >
                          <span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-brand-600 text-white">
                            <Icon name="check" className="h-3 w-3" />
                          </span>
                          <span className="min-w-0 flex-1 text-xs sm:text-sm font-semibold text-slate-700 leading-relaxed wrap-anywhere">
                            {highlight}
                          </span>
                        </div>
                      ))}
                    </div>
                  </>
                )}
              </div>
            ) : (
              <div className="min-w-0 pt-5">
                <h2 className="text-lg font-extrabold text-slate-900">
                  Syarat &amp; Ketentuan
                </h2>
                <p className="mt-1 text-xs text-slate-500">
                  Harap dibaca sebelum membeli tiket.
                </p>
                {(() => {
                  const cleanedTerms = (Array.isArray(event.terms) ? event.terms : [])
                    .map((item) => String(item || "").trim())
                    .filter(
                      (line) =>
                        line &&
                        !/^syarat\s*(?:&|dan)\s*ketentuan(?:\s+umum(?:\s+lmi\s+event)?)?:?$/i.test(
                          line
                        )
                    )
                    .map((line) => line.replace(/^\s*(?:\d+[.)]\s+|[-•*]\s+)/, "").trim())
                    .filter(Boolean);
                  return cleanedTerms.length > 0 ? (
                    <ol className="mt-4 list-decimal space-y-3 pl-5 text-sm leading-relaxed text-slate-600 marker:font-bold marker:text-brand-700 wrap-anywhere">
                      {cleanedTerms.map((term, idx) => (
                        <li key={`${term}-${idx}`} className="pl-1 wrap-anywhere">
                          {term}
                        </li>
                      ))}
                    </ol>
                  ) : (
                    <p className="mt-4 text-sm text-slate-500">
                      Syarat &amp; ketentuan belum ditambahkan oleh penyelenggara.
                    </p>
                  );
                })()}
              </div>
            )}
          </section>

          {/* Lokasi & peta */}
          <section
            id="lokasi"
            className="overflow-hidden rounded-3xl border border-slate-200/80 bg-white p-6 sm:p-7 scroll-mt-24"
          >
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div className="min-w-0 flex-1">
                <h2 className="text-lg font-extrabold text-slate-900">Lokasi &amp; Peta</h2>
                <p className="mt-1 text-sm font-bold text-slate-800 wrap-anywhere">{event.venue}</p>
                <p className="mt-0.5 text-xs text-slate-500 leading-relaxed wrap-anywhere">{event.address}</p>
              </div>
              {externalMapUrl && (
                <a
                  href={externalMapUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 rounded-xl border border-brand-200 bg-brand-50 px-3 py-1.5 text-xs font-bold text-brand-700 transition hover:bg-brand-100"
                >
                  <Icon name="mapPin" className="h-3.5 w-3.5" />
                  <span>Buka di Google Maps</span>
                </a>
              )}
            </div>

            <div className="relative mt-4 h-64 sm:h-80 w-full overflow-hidden rounded-2xl border border-slate-200 bg-slate-100">
              <iframe
                title={`Peta lokasi ${event.venue} di Google Maps`}
                src={googleMapsEmbedUrl}
                width="100%"
                height="100%"
                className="absolute inset-0 block h-full w-full border-0"
                loading="lazy"
                referrerPolicy="no-referrer-when-downgrade"
                allowFullScreen
              />
            </div>
          </section>

        </div>

        {/* Kolom pemesanan */}
        <aside className="min-w-0 lg:col-span-4 lg:sticky lg:top-24">
          <div className="space-y-4">
            <div className="rounded-3xl border border-slate-200/80 bg-white p-6 shadow-lg shadow-slate-900/5">
              <div className="flex items-center justify-between gap-2">
                <span className="block text-[11px] font-bold uppercase tracking-wider text-slate-400">
                  Harga mulai dari
                </span>
                {eventEnded ? (
                  <span className="inline-flex items-center gap-1.5 rounded-full bg-slate-100 px-2.5 py-0.5 text-[11px] font-extrabold text-slate-600 ring-1 ring-slate-200">
                    <span className="h-1.5 w-1.5 rounded-full bg-slate-400" aria-hidden="true" />
                    Berakhir
                  </span>
                ) : available > 0 ? (
                  <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-50 px-2.5 py-0.5 text-[11px] font-extrabold text-emerald-700 ring-1 ring-emerald-200">
                    <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" aria-hidden="true" />
                    On Sale
                  </span>
                ) : (
                  <span className="inline-flex items-center rounded-full bg-slate-100 px-2.5 py-0.5 text-[11px] font-extrabold text-slate-500 ring-1 ring-slate-200">
                    Tiket Habis
                  </span>
                )}
              </div>
              <p
                className={`mt-1 text-3xl font-black ${
                  eventEnded ? "text-slate-400 line-through" : "text-slate-900"
                }`}
              >
                {formatRupiah(startingPrice)}
              </p>

              {eventEnded ? (
                <>
                  <p className="mt-2 text-xs leading-relaxed text-slate-500">
                    Acara ini sudah selesai dilaksanakan. Pemesanan tiket telah ditutup.
                  </p>
                  <button
                    type="button"
                    disabled
                    className="mt-4 hidden lg:flex w-full cursor-not-allowed items-center justify-center gap-2 rounded-2xl bg-slate-200 py-3.5 text-sm font-bold text-slate-500"
                  >
                    Acara Telah Berakhir
                  </button>
                </>
              ) : available <= 0 ? (
                <button
                  type="button"
                  disabled
                  className="mt-4 hidden lg:flex w-full cursor-not-allowed items-center justify-center gap-2 rounded-2xl bg-slate-200 py-3.5 text-sm font-bold text-slate-500"
                >
                  Tiket Habis
                </button>
              ) : (
                <Link
                  href={`/event/${event.slug}/tiket`}
                  className="mt-4 hidden lg:flex w-full items-center justify-center gap-2 rounded-2xl bg-brand-700 py-3.5 text-sm font-bold text-white shadow-lg shadow-brand-600/25 transition hover:bg-brand-800 active:scale-95"
                >
                  Pesan sekarang
                  <Icon name="arrowRight" className="h-4 w-4" />
                </Link>
              )}

              <EventSecondaryActions
                event={event}
                formattedDate={formattedDate}
                formattedTime={formattedTime}
              />
            </div>

            {/* Penyelenggara (hanya identitas organisasi + tombol kontak aman) */}
            <OrganizerCard
              organizer={organizer}
              contactChannels={contactChannels}
              contactHidden={contactHidden}
              contactHiddenReason={contactHiddenReason}
              onContactClick={() => setContactModalOpen(true)}
            />

            <div className="rounded-2xl border border-slate-200/80 bg-white p-5">
              <p className="text-sm font-bold text-slate-900">Ada pertanyaan soal event ini?</p>
              <p className="mt-1 text-xs text-slate-500">
                Tim {BRAND.name} siap membantu sebelum kamu membeli tiket.
              </p>
              <Link
                href="/hubungi-kami"
                className="mt-3 inline-flex items-center gap-1.5 text-xs font-extrabold text-brand-700 hover:underline"
              >
                Hubungi Kami
                <Icon name="arrowRight" className="h-3.5 w-3.5" />
              </Link>
            </div>
          </div>
        </aside>
      </div>

      {/* Event terkait */}
      <section className="mt-12">
        <div className="flex items-end justify-between gap-4">
          <h2 className="text-xl sm:text-2xl font-extrabold text-slate-900">
            Event Lain yang Mungkin Kamu Suka
          </h2>
          <Link
            href="/#event"
            className="shrink-0 text-xs font-bold text-brand-700 hover:underline"
          >
            Lihat semua
          </Link>
        </div>

        <div className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {relatedEvents.map((item) => {
            const itemEnded =
              nowMs > 0
                ? isEventEnded(item, nowMs)
                : String(item.status || "").toUpperCase() === "ENDED";
            return (
              <Link
                key={item.id}
                href={`/event/${item.slug}`}
                className={`group overflow-hidden rounded-2xl border transition hover:shadow-lg ${
                  itemEnded
                    ? "border-slate-200 bg-slate-50/70 hover:border-slate-300"
                    : "border-slate-200/80 bg-white hover:border-brand-300"
                }`}
              >
                <div
                  className={`relative aspect-16/10 overflow-hidden ${
                    itemEnded
                      ? "bg-linear-to-tr from-slate-600 via-slate-500 to-slate-400"
                      : "bg-linear-to-tr from-brand-700 via-brand-500 to-indigo-500"
                  }`}
                >
                  {item.image && (
                    <Image
                      src={item.image}
                      alt={item.alt || item.title}
                      fill
                      sizes="(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 360px"
                      unoptimized={!isOptimizableImageSrc(item.image)}
                      className={`object-cover transition-transform duration-500 group-hover:scale-105 ${
                        itemEnded ? "grayscale opacity-75" : ""
                      }`}
                    />
                  )}
                  {itemEnded ? (
                    <span className="absolute left-3 top-3 rounded-full bg-slate-900/85 px-2.5 py-0.5 text-[10px] font-bold text-white backdrop-blur">
                      Berakhir
                    </span>
                  ) : (
                    <span
                      className={`absolute left-3 top-3 rounded-full border px-2.5 py-0.5 text-[10px] font-bold ${item.categoryColor}`}
                    >
                      {item.category}
                    </span>
                  )}
                </div>
                <div className="p-4">
                  <p
                    className={`text-[11px] font-bold ${
                      itemEnded ? "text-slate-400" : "text-brand-600"
                    }`}
                  >
                    {item.day} {MONTH_NAMES[item.month] || item.month} {item.year} • {item.city}
                  </p>
                  <h3
                    className={`mt-1 text-sm font-extrabold leading-snug ${
                      itemEnded
                        ? "text-slate-600 group-hover:text-slate-800"
                        : "text-slate-900 group-hover:text-brand-700"
                    }`}
                  >
                    {item.title}
                  </h3>
                  <p className="mt-1 flex items-center gap-1.5 text-xs text-slate-500">
                    <Icon name="mapPin" className="h-3.5 w-3.5 shrink-0 text-slate-400" />
                    <span className="truncate">{item.venue}</span>
                  </p>
                  <div className="mt-2 flex items-center justify-between gap-2">
                    <p
                      className={`text-sm font-black ${
                        itemEnded ? "text-slate-400 line-through" : "text-slate-900"
                      }`}
                    >
                      {formatRupiah(item.price)}
                    </p>
                    {itemEnded && (
                      <span className="rounded-full bg-slate-200/80 px-2 py-0.5 text-[10px] font-bold text-slate-600">
                        Selesai
                      </span>
                    )}
                  </div>
                </div>
              </Link>
            );
          })}
        </div>
      </section>
      {/* Tombol kecil Laporkan Acara di bagian bawah halaman */}
      <div className="mt-10 flex justify-center border-t border-slate-200/80 pt-6">
        <button
          type="button"
          onClick={() => setReportModalOpen(true)}
          className="inline-flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-semibold text-slate-400 transition hover:bg-rose-50 hover:text-rose-600 cursor-pointer"
        >
          <Icon name="alert" className="h-3.5 w-3.5" />
          <span>Laporkan acara</span>
        </button>
      </div>

      {/* Modal Formulir Pesan ke Panitia */}
      <ContactOrganizerModal
        open={contactModalOpen}
        onClose={() => setContactModalOpen(false)}
        eventSlug={event.slug}
        eventTitle={event.title}
        organizerName={organizer.name}
        displayRole={displayRole}
        displayPersonName={displayPersonName}
      />

      {/* Modal Laporan Acara */}
      <ReportEventModal
        open={reportModalOpen}
        onClose={() => setReportModalOpen(false)}
        eventSlug={event.slug}
        eventTitle={event.title}
      />

      {/* Sticky Bottom CTA Bar (khusus mobile) */}
      <MobileBottomBar
        priceLabel="Harga mulai dari"
        priceValue={formatRupiah(startingPrice)}
        ctaLabel={
          eventEnded
            ? "Acara Berakhir"
            : available <= 0
              ? "Tiket Habis"
              : "Pesan sekarang"
        }
        href={`/event/${event.slug}/tiket`}
        disabled={eventEnded || available <= 0}
      />
    </main>
  );
}
