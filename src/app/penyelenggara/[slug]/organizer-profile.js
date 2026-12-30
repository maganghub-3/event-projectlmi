"use client";

/* eslint-disable @next/next/no-img-element */

import { useEffect, useState, useSyncExternalStore } from "react";
import Link from "next/link";
import Icon from "@/app/landing/Icon";
import Button from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import Navbar from "@/app/landing/Navbar";
import { INITIAL_EVENTS } from "@/app/landing/data";
import { organizerSlug } from "@/lib/slug";
import { isValidImageSrc } from "@/lib/image-utils";
import { VERIFICATION_BADGES } from "@/lib/organizer-profile-config";
import { CONTACT_ORGANIZER_CONFIG } from "@/constants/contact-organizer";
import { getPublicPenyelenggaraBySlug } from "@/features/organizers/api";
import {
  getPublicEvents,
  isEventEnded,
  sortActiveEventsFirst,
} from "@/features/events/api";
import { useClientNow } from "@/lib/use-client-now";
import { mapRemotePenyelenggaraToProfile } from "@/features/organizers/profile-mapper";
import {
  getPublicEventsServerSnapshot,
  getPublicEventsSnapshot,
  subscribePublicEvents,
} from "@/lib/public-event-store";
import {
  EO_EVENTS,
  formatRupiah,
  getOrganizationBySlug,
  getOrganizationServerSnapshotBySlug,
  subscribeProfiles,
  toPublicProfile,
} from "@/app/dashboard-eo/_data/eo-dashboard-data";

import {
  EVENT_CATEGORY_BY_LABEL,
  EVENT_CATEGORY_LABELS,
} from "@/constants/event-categories";

const CATEGORY_KEYS = EVENT_CATEGORY_BY_LABEL;
const CATEGORY_LABELS = EVENT_CATEGORY_LABELS;

// Profil dari katalog landing (event yang belum punya akun EO di dashboard).
function landingOrganizerBySlug(slug) {
  return (
    INITIAL_EVENTS.find(
      (event) => organizerSlug(event.organizer?.name || "") === slug
    )?.organizer || null
  );
}

function landingEventsFor(name) {
  return INITIAL_EVENTS.filter((event) => event.organizer?.name === name).map(
    (event) => ({
      id: `landing-${event.id}`,
      slug: event.slug,
      title: event.title,
      category: event.category,
      date: `${event.day} ${event.month} ${event.year}`,
      venue: event.venue,
      city: event.city,
      price: event.price,
      soldLabel: `${event.attendeesCount} tiket terjual`,
      startAt: event.startAt || "",
      endAt: event.endAt || "",
      status: event.status || "",
    })
  );
}

function socialLinksFromHandles(socials = {}) {
  return [
    {
      label: "instagram",
      icon: "instagram",
      url: socials.instagram
        ? `https://instagram.com/${String(socials.instagram).replace(/^@/, "")}`
        : "",
    },
    {
      label: "tiktok",
      icon: "tiktok",
      url: socials.tiktok
        ? `https://tiktok.com/${String(socials.tiktok).replace(/^@/, "")}`
        : "",
    },
    { label: "website", icon: "globe", url: socials.website || "" },
  ].filter((social) => social.url);
}

export default function OrganizerProfile({ slug }) {
  const nowMs = useClientNow();
  const [failedLogoSrc, setFailedLogoSrc] = useState("");
  const [failedBannerSrc, setFailedBannerSrc] = useState("");
  const matched = useSyncExternalStore(
    subscribeProfiles,
    () => getOrganizationBySlug(slug),
    () => getOrganizationServerSnapshotBySlug(slug)
  );
  const published = useSyncExternalStore(
    subscribePublicEvents,
    getPublicEventsSnapshot,
    getPublicEventsServerSnapshot
  );
  const [remoteState, setRemoteState] = useState({
    slug: "",
    data: null,
    events: [],
    done: false,
  });

  useEffect(() => {
    let active = true;
    Promise.all([
      getPublicPenyelenggaraBySlug(slug).catch(() => null),
      getPublicEvents().catch(() => []),
    ]).then(([found, remoteEvents]) => {
      if (active) {
        setRemoteState({
          slug,
          data: found || null,
          events: Array.isArray(remoteEvents) ? remoteEvents : [],
          done: true,
        });
      }
    });
    return () => {
      active = false;
    };
  }, [slug]);

  const remoteOrg = remoteState.slug === slug ? remoteState.data : null;
  const remoteCatalogEvents = remoteState.slug === slug ? remoteState.events : [];
  const remoteLoading = remoteState.slug !== slug || !remoteState.done;

  const landingOrganizer = matched || remoteOrg ? null : landingOrganizerBySlug(slug);

  if (!matched && !remoteOrg && !landingOrganizer && remoteLoading) {
    return (
      <div className="min-h-screen bg-[#F7F8FC] flex flex-col">
        <Navbar />
        <main className="mx-auto w-full max-w-5xl px-4 py-10 sm:px-6 sm:py-14">
          <div className="mb-6 h-32 w-full animate-pulse rounded-3xl bg-slate-200 sm:h-44" />
          <div className="flex flex-col gap-6 rounded-3xl border border-slate-200 bg-white p-6 sm:flex-row sm:items-center sm:p-8">
            <div className="h-28 w-28 shrink-0 animate-pulse rounded-2xl bg-slate-200 sm:h-36 sm:w-36" />
            <div className="flex-1 space-y-3">
              <div className="h-7 w-56 animate-pulse rounded-lg bg-slate-200" />
              <div className="h-4 w-full max-w-md animate-pulse rounded-lg bg-slate-100" />
              <div className="h-4 w-40 animate-pulse rounded-lg bg-slate-100" />
            </div>
          </div>
        </main>
      </div>
    );
  }

  if (!matched && !remoteOrg && !landingOrganizer) {
    return (
      <div className="min-h-screen bg-[#F7F8FC] flex flex-col">
        <Navbar />
        <main className="mx-auto w-full max-w-3xl px-4 py-20 text-center">
          <h1 className="text-2xl font-black text-slate-900">Penyelenggara tidak ditemukan</h1>
          <p className="mt-2 text-sm text-slate-500">
            Profil penyelenggara yang Anda cari belum tersedia.
          </p>
          <Button href="/" variant="primary" rounded="xl" className="mt-6">
            Kembali ke beranda
          </Button>
        </main>
      </div>
    );
  }

  // Paket data publik aman — tidak pernah memuat PIC, email akun, rekening, dokumen.
  const mergedOrganizer = remoteOrg
    ? mapRemotePenyelenggaraToProfile(remoteOrg, matched?.profile || {})
    : matched?.profile || null;
  const resolvedOwnerId = matched?.ownerId ?? (remoteOrg?.id != null ? String(remoteOrg.id) : null);

  const profile = mergedOrganizer
    ? toPublicProfile(mergedOrganizer)
    : {
        name: landingOrganizer.name,
        slug: organizerSlug(landingOrganizer.name || ""),
        description: landingOrganizer.tagline || "",
        logo: landingOrganizer.logo || "",
        banner: "",
        kota: "",
        kategori: [],
        publicEmail: "",
        whatsapp: "",
        socials: {},
        verification: VERIFICATION_BADGES.TERVERIFIKASI,
      };

  const socialLinks = mergedOrganizer
    ? socialLinksFromHandles(profile.socials)
    : (landingOrganizer.socials || []).map((social) => ({
        label: social.name,
        icon: social.icon,
        url: social.href,
      }));

  const organizerName = profile.name;
  const organizerKey = organizerSlug(organizerName);

  const publishedEvents = published
    .filter(
      (item) =>
        organizerSlug(item.organizerName || "") === organizerKey ||
        item.organizerSlug === profile.slug ||
        (resolvedOwnerId != null && String(item.penyelenggaraId) === String(resolvedOwnerId))
    )
    .map((item) => {
      const prices = (item.tickets || []).map((ticket) => Number(ticket.price || 0));
      const sold = (item.tickets || []).reduce((sum, ticket) => sum + Number(ticket.sold || 0), 0);
      return {
        id: item.id,
        slug: item.slug,
        title: item.title,
        category: item.category,
        date: `${item.day} ${item.month} ${item.year}`,
        venue: item.venueName,
        city: item.city,
        price: prices.length ? Math.min(...prices) : 0,
        soldLabel: `${sold} tiket terjual`,
        startAt: item.startAt || "",
        endAt: item.endAt || "",
        status: item.status || "",
      };
    });

  const remoteMatchedEvents = remoteCatalogEvents
    .filter(
      (event) =>
        (resolvedOwnerId != null &&
          event.penyelenggaraId != null &&
          String(event.penyelenggaraId) === String(resolvedOwnerId)) ||
        organizerSlug(event.organizer?.name || "") === organizerKey
    )
    .map((event) => ({
      id: `api-${event.id}`,
      slug: event.slug,
      title: event.title,
      category: event.category,
      date: `${event.day} ${event.month} ${event.year}`.trim(),
      venue: event.venue,
      city: event.city,
      price: event.price,
      soldLabel: `${event.attendeesCount || 0} tiket terjual`,
      startAt: event.startAt || "",
      endAt: event.endAt || "",
      status: event.status || "",
    }));

  const seenSlugs = new Set();
  const events = sortActiveEventsFirst(
    [
      ...remoteMatchedEvents,
      ...publishedEvents,
      ...(mergedOrganizer
        ? EO_EVENTS.filter(
            (event) =>
              resolvedOwnerId != null && String(event.penyelenggaraId) === String(resolvedOwnerId)
          ).map((event) => ({
            id: event.id,
            slug: event.slug,
            title: event.title,
            category: event.category,
            date: event.date,
            venue: event.venue,
            city: event.city,
            price: event.price,
            soldLabel: `${event.sold} tiket terjual`,
            startAt: event.startAt || "",
            endAt: event.endAt || "",
            status: event.status || "",
          }))
        : landingEventsFor(landingOrganizer.name)),
    ].filter((item) => {
      const key = item.slug || String(item.id);
      if (seenSlugs.has(key)) return false;
      seenSlugs.add(key);
      return true;
    }),
    nowMs
  );

  const showBanner = Boolean(
    profile.banner &&
      isValidImageSrc(profile.banner) &&
      failedBannerSrc !== profile.banner
  );
  const showLogo = Boolean(
    profile.logo &&
      isValidImageSrc(profile.logo) &&
      failedLogoSrc !== profile.logo
  );

  return (
    <div className="min-h-screen bg-[#F7F8FC] text-slate-800 flex flex-col font-sans">
      <Navbar />

      <main className="mx-auto w-full max-w-5xl px-4 py-10 sm:px-6 sm:py-14">
        {/* Banner */}
        <div className="mb-6 h-32 w-full overflow-hidden rounded-3xl border border-slate-200 bg-gradient-to-br from-brand-600 to-brand-400 sm:h-44">
          {showBanner ? (
            <img
              src={profile.banner}
              alt={`Banner ${profile.name}`}
              onError={() => setFailedBannerSrc(profile.banner)}
              className="h-full w-full object-cover"
            />
          ) : null}
        </div>

        <section className="flex flex-col gap-6 rounded-3xl border border-slate-200 bg-white p-6 shadow-sm sm:flex-row sm:items-center sm:p-8">
          <div className="relative h-28 w-28 shrink-0 overflow-hidden rounded-2xl border border-slate-200 bg-slate-100 sm:h-36 sm:w-36">
            {showLogo ? (
              <img
                src={profile.logo}
                alt={`Logo ${profile.name}`}
                onError={() => setFailedLogoSrc(profile.logo)}
                className="h-full w-full object-cover"
              />
            ) : (
              <div className="flex h-full w-full items-center justify-center text-slate-400">
                <Icon name="building" className="h-10 w-10" />
              </div>
            )}
          </div>

          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="text-2xl font-black tracking-tight text-slate-900 sm:text-3xl">
                {profile.name}
              </h1>
              <span
                title={
                  profile.verification === VERIFICATION_BADGES.TERVERIFIKASI
                    ? CONTACT_ORGANIZER_CONFIG.verifiedTooltip
                    : undefined
                }
              >
                <Badge variant={profile.verification === VERIFICATION_BADGES.TERVERIFIKASI ? "success" : "warning"}>
                  {profile.verification}
                </Badge>
              </span>
            </div>
            <p className="mt-2 text-sm leading-relaxed text-slate-500 wrap-anywhere">
              {profile.description || "Penyelenggara event mitra LMI Event."}
            </p>
            <div className="mt-3 flex flex-wrap items-center gap-3 text-xs text-slate-500">
              {profile.kota && (
                <span className="inline-flex items-center gap-1.5">
                  <Icon name="mapPin" className="h-3.5 w-3.5" /> {profile.kota}
                </span>
              )}
              {profile.kategori?.length > 0 && (
                <span className="flex flex-wrap items-center gap-1.5">
                  {profile.kategori.map((id) => (
                    <span key={id} className="rounded-full bg-slate-100 px-2.5 py-0.5 font-semibold text-slate-600">
                      {CATEGORY_LABELS[id] || id}
                    </span>
                  ))}
                </span>
              )}
            </div>

            {/* Email dan nomor telepon tidak dicetak sebagai teks di halaman publik untuk mencegah spam. */}

            <div className="mt-4 flex flex-wrap items-center gap-3 text-xs text-slate-500">
              {socialLinks.map((social) => (
                <a
                  key={social.label}
                  href={social.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 rounded-full bg-slate-100 px-3 py-1.5 font-bold capitalize transition hover:bg-brand-50 hover:text-brand-700"
                >
                  <Icon name={social.icon} className="h-3.5 w-3.5" />
                  {social.label}
                </a>
              ))}
            </div>
          </div>
        </section>

        <section className="mt-10">
          <div className="mb-5 flex items-end justify-between gap-4">
            <div>
              <span className="text-xs font-extrabold uppercase tracking-wider text-brand-700">
                Katalog Penyelenggara
              </span>
              <h2 className="mt-1 text-2xl font-black tracking-tight text-slate-900">
                Acara dari {profile.name}
              </h2>
            </div>
            <span className="text-xs text-slate-500">{events.length} acara</span>
          </div>

          {events.length === 0 ? (
            <p className="rounded-2xl border border-dashed border-slate-300 bg-white p-6 text-sm text-slate-500">
              Penyelenggara ini belum memiliki acara publik.
            </p>
          ) : (
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              {events.map((event) => {
                const href = event.slug
                  ? `/event/${event.slug}`
                  : `/sub-kategori?c=${CATEGORY_KEYS[event.category] || "all"}`;
                const ended = isEventEnded(event, nowMs);

                return (
                  <Link
                    key={event.id}
                    href={href}
                    className={`group rounded-2xl border p-5 shadow-sm transition hover:shadow-md ${
                      ended
                        ? "border-slate-200 bg-slate-50/75 opacity-85 hover:border-slate-300"
                        : "border-slate-200 bg-white hover:border-brand-300"
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span
                        className={`text-[11px] font-bold uppercase tracking-wider ${
                          ended ? "text-slate-400" : "text-brand-700"
                        }`}
                      >
                        {event.category}
                      </span>
                      {ended && (
                        <span className="rounded-full bg-slate-200/90 px-2.5 py-0.5 text-[10px] font-bold text-slate-600">
                          Berakhir
                        </span>
                      )}
                    </div>
                    <h3
                      className={`mt-1 text-base font-extrabold ${
                        ended ? "text-slate-600" : "text-slate-900"
                      }`}
                    >
                      {event.title}
                    </h3>
                    <p className="mt-1 text-xs text-slate-500">
                      {event.date} • {event.venue}, {event.city}
                    </p>
                    <div className="mt-4 flex items-center justify-between border-t border-slate-100 pt-3 text-xs">
                      <span
                        className={`font-bold ${
                          ended ? "text-slate-400 line-through" : "text-brand-700"
                        }`}
                      >
                        {formatRupiah(event.price)}
                      </span>
                      <span className="text-slate-400">{event.soldLabel || `${event.sold} tiket terjual`}</span>
                    </div>
                  </Link>
                );
              })}
            </div>
          )}
        </section>
      </main>

      <footer className="mt-auto border-t border-slate-200 bg-white py-8 text-center text-xs text-slate-400">
        Profil penyelenggara ini ditampilkan dari data penyelenggara di LMI Event.
      </footer>
    </div>
  );
}
