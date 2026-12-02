"use client";

import Link from "next/link";
import { useMemo, useSyncExternalStore } from "react";
import { INITIAL_EVENTS } from "@/app/landing/data";
import {
  getPublicEventsServerSnapshot,
  getPublicEventsSnapshot,
  subscribePublicEvents,
  toLandingEvent,
} from "@/lib/public-event-store";
import EventDetailView from "./event-detail-view";

export default function EventResolver({ slug }) {
  const published = useSyncExternalStore(
    subscribePublicEvents,
    getPublicEventsSnapshot,
    getPublicEventsServerSnapshot
  );
  const event = useMemo(() => {
    const fromEO = published.find((item) => item.slug === slug);
    if (fromEO) return toLandingEvent(fromEO);
    return INITIAL_EVENTS.find((item) => item.slug === slug) || null;
  }, [published, slug]);

  if (!event) {
    return (
      <main className="mx-auto max-w-3xl px-4 py-20 text-center">
        <h1 className="text-2xl font-black text-slate-900">Event tidak ditemukan</h1>
        <p className="mt-2 text-sm text-slate-500">
          Event yang Anda cari belum tersedia atau sudah tidak dipublikasikan.
        </p>
        <Link
          href="/"
          className="mt-6 inline-flex min-h-[44px] items-center rounded-xl bg-brand-600 px-5 text-sm font-bold text-white"
        >
          Kembali ke beranda
        </Link>
      </main>
    );
  }

  return <EventDetailView event={event} />;
}
