"use client";

import Link from "next/link";
import { useEffect, useMemo, useState, useSyncExternalStore } from "react";
import { getPublicEventBySlug } from "@/features/events/api";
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
  const localEvent = useMemo(() => {
    const fromEO = published.find((item) => item.slug === slug);
    return fromEO ? toLandingEvent(fromEO) : null;
  }, [published, slug]);

  const [remoteState, setRemoteState] = useState({
    slug: "",
    data: null,
    done: false,
  });

  useEffect(() => {
    let active = true;
    getPublicEventBySlug(slug)
      .then((found) => {
        if (active) setRemoteState({ slug, data: found || null, done: true });
      })
      .catch(() => {
        if (active) setRemoteState({ slug, data: null, done: true });
      });
    return () => {
      active = false;
    };
  }, [slug]);

  const remoteEvent = remoteState.slug === slug ? remoteState.data : null;
  const loading = !localEvent && (remoteState.slug !== slug || !remoteState.done);
  const event = remoteEvent
    ? !remoteEvent.image && localEvent?.image
      ? { ...remoteEvent, image: localEvent.image }
      : remoteEvent
    : localEvent;

  if (loading) {
    return (
      <main
        role="status"
        aria-live="polite"
        className="max-w-6xl mx-auto w-full px-4 sm:px-6 py-8 pb-16 animate-pulse"
      >
        <div className="h-3 w-48 rounded-full bg-slate-200" />
        <div className="mt-4 aspect-video sm:aspect-21/8 rounded-3xl bg-slate-200" />
        <div className="mt-8 grid gap-8 lg:grid-cols-12">
          <div className="lg:col-span-8 space-y-4">
            <div className="h-8 w-3/4 rounded-xl bg-slate-200" />
            <div className="h-4 w-1/2 rounded-lg bg-slate-200" />
            <div className="h-40 rounded-3xl bg-slate-200" />
          </div>
          <div className="lg:col-span-4">
            <div className="h-64 rounded-3xl bg-slate-200" />
          </div>
        </div>
        <span className="sr-only">Memuat detail event</span>
      </main>
    );
  }

  if (!event) {
    return (
      <main className="mx-auto max-w-3xl px-4 py-20 text-center">
        <h1 className="text-2xl font-black text-slate-900">Event tidak ditemukan</h1>
        <p className="mt-2 text-sm text-slate-600">
          Event yang Anda cari belum tersedia atau sudah tidak dipublikasikan.
        </p>
        <Link
          href="/"
          className="mt-6 inline-flex min-h-11 items-center rounded-xl bg-brand-600 px-5 text-sm font-bold text-white hover:bg-brand-700 transition"
        >
          Kembali ke beranda
        </Link>
      </main>
    );
  }

  return <EventDetailView event={event} />;
}
