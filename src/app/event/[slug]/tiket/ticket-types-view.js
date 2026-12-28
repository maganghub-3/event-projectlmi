"use client";

import { useEffect, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Package, ShoppingBag, Truck } from "lucide-react";
import Icon from "@/app/landing/Icon";
import notify from "@/lib/sweetalert";
import BookingSteps from "@/components/booking/booking-steps";
import MobileBottomBar from "@/components/booking/mobile-bottom-bar";
import SizeGuideModal, {
  SizeGuideInlineNote,
  SizeGuideTrigger,
} from "@/components/booking/size-guide-modal";
import { isOptimizableImageSrc } from "@/lib/image-utils";
import { formatEventDateRange, isEventEnded } from "@/features/events/api";
import { availableTickets, createDraft, soldAddonsCount } from "@/lib/booking-store";

const MONTH_NAMES = {
  JAN: "Januari", FEB: "Februari", MAR: "Maret", APR: "April",
  MEI: "Mei", JUN: "Juni", JUL: "Juli", AGU: "Agustus",
  SEP: "September", OKT: "Oktober", NOV: "November", DES: "Desember",
};

const MAX_PACKAGES = 5;

function formatRupiah(value) {
  return `Rp ${value.toLocaleString("id-ID")}`;
}

export default function TicketTypesView({ event }) {
  const router = useRouter();
  const [selectedTypeId, setSelectedTypeId] = useState("");
  const [qty, setQty] = useState(0);
  const [available, setAvailable] = useState(event.spotsLeft);
  const [nowMs, setNowMs] = useState(0);
  const [addonSoldMap, setAddonSoldMap] = useState({});
  // Key: `${addon.id}::${variant}` -> qty
  const [addonCart, setAddonCart] = useState({});
  // Active variant selected per addon id
  const [activeVariants, setActiveVariants] = useState({});
  const [sizeGuideState, setSizeGuideState] = useState(null);

  const eventAddons = Array.isArray(event.addons) ? event.addons : [];

  useEffect(() => {
    Promise.resolve().then(() => {
      setAvailable(availableTickets(event));
      setNowMs(Date.now());
      const nextMap = {};
      (event.addons || []).forEach((addon) => {
        nextMap[addon.id] = soldAddonsCount(event.slug, addon.id);
      });
      setAddonSoldMap(nextMap);
    });
  }, [event]);

  const eventEnded =
    nowMs > 0
      ? isEventEnded(event, nowMs)
      : String(event.status || "").toUpperCase() === "ENDED";

  const ticketTypes = event.ticketTypes || [];
  const selectedType =
    selectedTypeId
      ? ticketTypes.find((type) => type.id === selectedTypeId) || null
      : null;
  const maxQty = selectedType
    ? Math.max(0, Math.min(MAX_PACKAGES, Math.floor(available / selectedType.ticketCount)))
    : 0;

  const getAddonRemaining = (addon) => {
    const sold = Number(addon.sold || 0) + Number(addonSoldMap[addon.id] || 0);
    return Math.max(0, Number(addon.quota || 0) - sold);
  };

  const getAddonTotalSelected = (addonId) =>
    Object.entries(addonCart).reduce(
      (sum, [key, count]) => (key.startsWith(`${addonId}::`) ? sum + Number(count || 0) : sum),
      0
    );

  const selectedAddonsList = eventAddons.flatMap((addon) => {
    const entries = Object.entries(addonCart).filter(
      ([key, count]) => key.startsWith(`${addon.id}::`) && Number(count || 0) > 0
    );
    return entries.map(([key, count]) => {
      const variant = key.slice(`${addon.id}::`.length);
      return {
        addonId: addon.id,
        name: addon.name,
        variantLabel: addon.variantLabel || "",
        variant,
        price: Number(addon.price || 0),
        qty: Number(count || 0),
        pickupMode: addon.pickupMode === "DELIVERY" ? "DELIVERY" : "VENUE",
      };
    });
  });

  const addonsSubtotal = selectedAddonsList.reduce(
    (sum, item) => sum + item.price * item.qty,
    0
  );
  const totalAddonQty = selectedAddonsList.reduce((sum, item) => sum + item.qty, 0);

  const updateAddonQty = (addon, variant, delta) => {
    const key = `${addon.id}::${variant}`;
    const current = Number(addonCart[key] || 0);
    const totalForAddon = getAddonTotalSelected(addon.id);
    const maxAllowed = Math.min(
      Number(addon.maxPerOrder || 3),
      getAddonRemaining(addon)
    );
    if (delta > 0 && totalForAddon >= maxAllowed) {
      notify.info(`Maksimal ${maxAllowed} item untuk "${addon.name}".`);
      return;
    }
    const next = Math.max(0, current + delta);
    setAddonCart((prev) => {
      const copy = { ...prev };
      if (next <= 0) delete copy[key];
      else copy[key] = next;
      return copy;
    });
  };

  const ticketSubtotal = selectedType && qty > 0 ? selectedType.price * qty : 0;
  const total = ticketSubtotal + addonsSubtotal;
  const totalTickets = selectedType && qty > 0 ? selectedType.ticketCount * qty : 0;
  const canContinue = (qty > 0 && qty <= maxQty && Boolean(selectedType)) || totalAddonQty > 0;
  const formattedDate = `${event.day} ${MONTH_NAMES[event.month] || event.month} ${event.year}`;

  // Acara sudah berakhir: kunci pemesanan tiket dan merchandise.
  if (eventEnded) {
    return (
      <main className="max-w-3xl mx-auto w-full px-4 sm:px-6 py-10 pb-16">
        <Link
          href={`/event/${event.slug}`}
          className="inline-flex items-center gap-1.5 text-xs font-bold text-brand-700 hover:underline"
        >
          <Icon name="arrowLeft" className="h-4 w-4" />
          Kembali ke Detail Event
        </Link>

        <div className="mt-6 rounded-3xl border border-slate-200 bg-slate-50/80 p-8 text-center">
          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-slate-200 text-slate-600">
            <Icon name="calendar" className="h-7 w-7" />
          </div>
          <span className="mt-4 inline-flex items-center gap-1.5 rounded-full bg-slate-900 px-3 py-1 text-[11px] font-bold text-white">
            Acara Telah Berakhir
          </span>
          <h1 className="mt-3 text-xl font-extrabold text-slate-800">
            Pemesanan tiket sudah ditutup
          </h1>
          <p className="mx-auto mt-1.5 max-w-md text-sm text-slate-500">
            <span className="font-semibold text-slate-700">{event.title}</span> sudah selesai
            dilaksanakan ({formatEventDateRange(event)}). Anda masih dapat melihat detail
            acara atau menjelajahi acara aktif lainnya.
          </p>
          <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
            <Link
              href={`/event/${event.slug}`}
              className="inline-flex items-center justify-center rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-xs font-bold text-slate-700 transition hover:bg-slate-100"
            >
              Lihat Detail Acara
            </Link>
            <Link
              href="/explore"
              className="inline-flex items-center justify-center rounded-xl bg-brand-700 px-4 py-2.5 text-xs font-bold text-white transition hover:bg-brand-800"
            >
              Jelajahi Acara Lain
            </Link>
          </div>
        </div>
      </main>
    );
  }

  // Tidak ada tiket DAN tidak ada merchandise yang bisa dibeli.
  if (ticketTypes.length === 0 && eventAddons.length === 0) {
    return (
      <main className="max-w-3xl mx-auto w-full px-4 sm:px-6 py-10 pb-16">
        <Link
          href={`/event/${event.slug}`}
          className="inline-flex items-center gap-1.5 text-xs font-bold text-brand-700 hover:underline"
        >
          <Icon name="arrowLeft" className="h-4 w-4" />
          Kembali ke Detail Event
        </Link>
        <div className="mt-5">
          <BookingSteps current={1} />
        </div>
        <div className="mt-6 rounded-3xl border border-dashed border-slate-300 bg-white p-8 text-center">
          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-brand-50 text-brand-600">
            <Icon name="ticket" className="h-7 w-7" />
          </div>
          <h1 className="mt-4 text-lg font-extrabold text-slate-900">
            Belum ada tiket yang tersedia
          </h1>
          <p className="mx-auto mt-1 max-w-md text-sm text-slate-500">
            Periode jual mungkin belum dimulai, sudah berakhir, atau kuotanya habis.
            Silakan cek kembali nanti.
          </p>
        </div>
      </main>
    );
  }

  const handleContinue = () => {
    if (isEventEnded(event)) {
      notify.error("Acara ini telah berakhir. Pemesanan tiket sudah ditutup.");
      return;
    }
    if (qty > 0 && qty > maxQty) {
      notify.error("Maaf, jumlah tiket yang dipilih melebihi ketersediaan saat ini.");
      return;
    }
    if (!canContinue) {
      notify.error("Pilih minimal 1 paket tiket atau 1 item merchandise.");
      return;
    }
    createDraft(
      event,
      qty,
      qty > 0 ? selectedType : null,
      0,
      null,
      selectedAddonsList
    );
    router.push("/checkout/pemesan");
  };

  return (
    <main className="max-w-5xl mx-auto w-full px-4 sm:px-6 py-5 sm:py-8 pb-36 lg:pb-16">
      {/* Back & tahap */}
      <Link
        href={`/event/${event.slug}`}
        className="inline-flex items-center gap-1.5 text-xs font-bold text-brand-700 hover:underline"
      >
        <Icon name="arrowLeft" className="h-4 w-4" />
        Kembali ke Detail Event
      </Link>

      <div className="mt-4">
        <BookingSteps current={1} />
      </div>

      {/* Ringkasan event */}
      <div className="mt-6 flex items-center gap-4 rounded-3xl border border-slate-200/80 bg-white p-4 sm:p-5">
        <div className="relative flex h-20 w-28 shrink-0 items-center justify-center overflow-hidden rounded-2xl bg-linear-to-tr from-brand-800 via-brand-600 to-indigo-500 text-white/80">
          {event.image ? (
            <Image
              src={event.image}
              alt={event.alt || event.title}
              fill
              sizes="112px"
              unoptimized={!isOptimizableImageSrc(event.image)}
              className="object-cover"
            />
          ) : (
            <Icon name="ticket" className="h-7 w-7" />
          )}
        </div>
        <div className="min-w-0">
          <p className="text-[11px] font-bold uppercase tracking-wider text-brand-600">
            Pilih kategori tiketmu
          </p>
          <h1 className="mt-0.5 truncate text-lg font-black text-slate-900 sm:text-xl">
            {event.title}
          </h1>
          <p className="mt-1 text-xs text-slate-500">
            {formatEventDateRange(event)} • {event.time} • {event.venue}
          </p>
        </div>
      </div>

      <div className="mt-6 grid gap-6 lg:grid-cols-12 lg:items-start">
        {/* Daftar kategori tiket */}
        <section className="space-y-3 lg:col-span-8">
          <div className="flex flex-wrap items-end justify-between gap-3">
            <div>
              <h2 className="text-lg font-extrabold text-slate-900">Kategori Tiket</h2>
              {eventAddons.length > 0 && (
                <p className="text-xs text-slate-500">
                  Pilih tiket, merchandise, atau keduanya sesuai kebutuhan.
                </p>
              )}
            </div>
            {available > 0 ? (
              <span className="inline-flex shrink-0 items-center gap-1.5 rounded-full bg-emerald-50 px-3 py-1 text-[11px] font-extrabold text-emerald-700 ring-1 ring-emerald-200">
                <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" aria-hidden="true" />
                On Sale
              </span>
            ) : (
              <span className="shrink-0 rounded-full bg-slate-100 px-3 py-1 text-[11px] font-extrabold text-slate-500 ring-1 ring-slate-200">
                Tiket Habis
              </span>
            )}
          </div>

          {ticketTypes.map((type) => {
            const isSelected = qty > 0 && type.id === selectedTypeId;
            const soldOut = available < type.ticketCount;

            return (
              <button
                key={type.id}
                type="button"
                disabled={soldOut}
                aria-pressed={isSelected}
                onClick={() => {
                  if (soldOut) return;
                  if (isSelected) {
                    setSelectedTypeId("");
                    setQty(0);
                  } else {
                    setSelectedTypeId(type.id);
                    setQty(1);
                  }
                }}
                className={`block w-full text-left cursor-pointer rounded-3xl border bg-white p-5 transition sm:p-6 ${
                  isSelected
                    ? "border-brand-400 ring-2 ring-brand-100 shadow-md"
                    : "border-slate-200/80 hover:border-brand-200"
                } ${soldOut ? "cursor-not-allowed opacity-60" : ""}`}
              >

                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="flex items-center gap-3">
                    <span
                      className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-full border-2 ${
                        isSelected ? "border-brand-600 bg-brand-600 text-white" : "border-slate-300"
                      }`}
                    >
                      {isSelected && <Icon name="check" className="h-3 w-3" />}
                    </span>
                    <div className="flex flex-wrap items-center gap-2">
                      <h3 className="text-base font-extrabold text-slate-900">{type.name}</h3>
                      {soldOut ? (
                        <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-[10px] font-extrabold text-slate-500 ring-1 ring-slate-200">
                          Habis
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2.5 py-0.5 text-[10px] font-extrabold text-emerald-700 ring-1 ring-emerald-200">
                          <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" aria-hidden="true" />
                          On Sale
                        </span>
                      )}
                    </div>
                  </div>

                  <div className="text-right">
                    <p className="text-xl font-black text-brand-700 tabular-nums">
                      {Number(type.price || 0) === 0 ? "Gratis" : formatRupiah(type.price)}
                    </p>
                    <p className="text-[10px] text-slate-400">
                      {type.ticketCount > 1 ? `untuk ${type.ticketCount} orang` : "per orang"}
                    </p>
                  </div>
                </div>

                {Array.isArray(type.perks) && type.perks.length > 0 && (
                  <div className="mt-3.5 flex flex-wrap gap-x-4 gap-y-1.5 border-t border-slate-100 pt-3">
                    {type.perks.map((perk) => (
                      <span
                        key={perk}
                        className="inline-flex items-center gap-1.5 text-[11px] font-medium text-slate-500"
                      >
                        <Icon name="check" className="h-3.5 w-3.5 text-emerald-500" />
                        {perk}
                      </span>
                    ))}
                  </div>
                )}
              </button>
            );
          })}

          {/* Katalog Merchandise Add-On Berbayar (Opsional) */}
          {eventAddons.length > 0 && (
            <div id="section-merch-addons" className="pt-4 space-y-3 scroll-mt-24">
              <div className="flex flex-wrap items-end justify-between gap-2">
                <div>
                  <div className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-brand-600">
                    <ShoppingBag className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Bisa dibeli bersama tiket atau terpisah</span>
                  </div>
                  <h2 className="mt-0.5 text-lg font-extrabold text-slate-900">
                    Merchandise &amp; Add-On
                  </h2>
                  <p className="text-xs text-slate-500">
                    Tambahkan merchandise resmi bersama tiket, atau pesan merchandise saja tanpa membeli tiket.
                  </p>
                </div>
                {totalAddonQty > 0 && (
                  <span className="shrink-0 rounded-full bg-emerald-50 px-3 py-1 text-[11px] font-bold text-emerald-700 ring-1 ring-emerald-200">
                    {totalAddonQty} item dipilih
                  </span>
                )}
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                {eventAddons.map((addon) => {
                  const variants = Array.isArray(addon.variants) ? addon.variants : [];
                  const hasVariants = variants.length > 0;
                  const chosenVariant = hasVariants
                    ? activeVariants[addon.id] || variants[0]
                    : "";
                  const remaining = getAddonRemaining(addon);
                  const outOfStock = remaining <= 0;
                  const totalSelected = getAddonTotalSelected(addon.id);
                  const currentVariantQty = Number(
                    addonCart[`${addon.id}::${chosenVariant}`] || 0
                  );
                  const maxAllowed = Math.min(
                    Number(addon.maxPerOrder || 3),
                    remaining
                  );
                  const variantSummary = selectedAddonsList.filter(
                    (item) => item.addonId === addon.id
                  );

                  return (
                    <div
                      key={addon.id}
                      className={`flex flex-col justify-between rounded-3xl border bg-white p-4 sm:p-5 transition ${
                        totalSelected > 0
                          ? "border-brand-400 ring-2 ring-brand-100 shadow-xs"
                          : "border-slate-200/80"
                      } ${outOfStock ? "opacity-60" : ""}`}
                    >
                      <div>
                        <div className="flex items-start justify-between gap-2">
                          <div className="min-w-0">
                            <h3 className="text-sm font-extrabold text-slate-900">
                              {addon.name}
                            </h3>
                            <div className="mt-1 flex flex-wrap items-center gap-1.5">
                              <span className="inline-flex items-center gap-1 rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-bold text-slate-600">
                                {addon.pickupMode === "DELIVERY" ? (
                                  <>
                                    <Truck className="h-3 w-3" aria-hidden="true" />
                                    Pengiriman
                                  </>
                                ) : (
                                  <>
                                    <Package className="h-3 w-3" aria-hidden="true" />
                                    Ambil di Venue
                                  </>
                                )}
                              </span>
                              {outOfStock ? (
                                <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-bold text-slate-500">
                                  Habis
                                </span>
                              ) : (
                                <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2 py-0.5 text-[10px] font-bold text-emerald-700">
                                  <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" aria-hidden="true" />
                                  On Sale
                                </span>
                              )}
                            </div>
                          </div>
                          <p className="shrink-0 text-sm font-black text-brand-700 tabular-nums">
                            {formatRupiah(Number(addon.price || 0))}
                          </p>
                        </div>

                        {addon.description && (
                          <p className="mt-2 text-xs leading-relaxed text-slate-500">
                            {addon.description}
                          </p>
                        )}

                        {hasVariants && (
                          <div className="mt-3">
                            <div className="flex flex-wrap items-center justify-between gap-2">
                              <p className="text-[11px] font-bold text-slate-600">
                                {addon.variantLabel || "Pilih varian"}
                              </p>
                              {addon.sizeGuide && (
                                <SizeGuideTrigger
                                  onClick={() =>
                                    setSizeGuideState({
                                      title: addon.name,
                                      sizeGuide: addon.sizeGuide,
                                      selectedSize: chosenVariant,
                                    })
                                  }
                                />
                              )}
                            </div>
                            <div className="mt-1.5 flex flex-wrap gap-1.5">
                              {variants.map((variant) => {
                                const isActive = chosenVariant === variant;
                                const vQty = Number(
                                  addonCart[`${addon.id}::${variant}`] || 0
                                );
                                return (
                                  <button
                                    key={variant}
                                    type="button"
                                    disabled={outOfStock}
                                    onClick={() =>
                                      setActiveVariants((prev) => ({
                                        ...prev,
                                        [addon.id]: variant,
                                      }))
                                    }
                                    className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1 text-[11px] font-bold transition cursor-pointer ${
                                      isActive
                                        ? "border-brand-600 bg-brand-600 text-white"
                                        : vQty > 0
                                          ? "border-brand-300 bg-brand-50 text-brand-700"
                                          : "border-slate-200 bg-white text-slate-600 hover:border-brand-300"
                                    }`}
                                  >
                                    <span>{variant}</span>
                                    {vQty > 0 && (
                                      <span
                                        className={`rounded-full px-1 text-[9px] font-black ${
                                          isActive
                                            ? "bg-white/25 text-white"
                                            : "bg-brand-600 text-white"
                                        }`}
                                      >
                                        {vQty}
                                      </span>
                                    )}
                                  </button>
                                );
                              })}
                            </div>
                            {addon.sizeGuide && (
                              <SizeGuideInlineNote
                                sizeGuide={addon.sizeGuide}
                                selectedSize={chosenVariant}
                              />
                            )}
                          </div>
                        )}
                      </div>

                      <div className="mt-4 border-t border-slate-100 pt-3">
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-[11px] font-semibold text-slate-500">
                            {hasVariants
                              ? `Jumlah (${chosenVariant})`
                              : `Maks. ${maxAllowed}`}
                          </span>
                          <div className="flex items-center gap-2.5">
                            <button
                              type="button"
                              disabled={outOfStock || currentVariantQty <= 0}
                              onClick={() => updateAddonQty(addon, chosenVariant, -1)}
                              aria-label={`Kurangi ${addon.name}`}
                              className="flex h-8 w-8 items-center justify-center rounded-full border border-slate-300 bg-white font-bold text-slate-700 transition hover:bg-slate-100 disabled:cursor-not-allowed disabled:opacity-40 cursor-pointer"
                            >
                              -
                            </button>
                            <span className="w-5 text-center text-sm font-extrabold text-slate-900 tabular-nums">
                              {currentVariantQty}
                            </span>
                            <button
                              type="button"
                              disabled={outOfStock || totalSelected >= maxAllowed}
                              onClick={() => updateAddonQty(addon, chosenVariant, 1)}
                              aria-label={`Tambah ${addon.name}`}
                              className="flex h-8 w-8 items-center justify-center rounded-full border border-slate-300 bg-white font-bold text-slate-700 transition hover:bg-slate-100 disabled:cursor-not-allowed disabled:opacity-40 cursor-pointer"
                            >
                              +
                            </button>
                          </div>
                        </div>

                        {hasVariants && variantSummary.length > 0 && (
                          <p className="mt-2 text-[10px] font-semibold text-brand-700">
                            Dipilih:{" "}
                            {variantSummary
                              .map((item) => `${item.variant} ×${item.qty}`)
                              .join(", ")}
                          </p>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </section>

        {/* Ringkasan & lanjut */}
        <aside className="lg:col-span-4">
          <div className="lg:sticky lg:top-24 rounded-3xl border border-slate-200/80 bg-white p-6 shadow-sm">
            <h2 className="text-sm font-extrabold text-slate-900">Ringkasan Pesanan</h2>

            <div className="mt-4 rounded-2xl bg-brand-50/60 p-4">
              <p className="text-[11px] font-bold uppercase tracking-wider text-brand-600">
                {selectedType && qty > 0
                  ? "Kategori dipilih"
                  : totalAddonQty > 0
                    ? "Item dipilih"
                    : "Belum ada pilihan"}
              </p>
              <p className="mt-0.5 text-sm font-extrabold text-slate-900">
                {selectedType && qty > 0
                  ? selectedType.name
                  : totalAddonQty > 0
                    ? `Merchandise (${totalAddonQty} item)`
                    : "Pilih tiket atau merchandise"}
              </p>
              <p className="mt-0.5 text-xs text-slate-500">
                {selectedType && qty > 0
                  ? selectedType.ticketCount > 1
                    ? `${selectedType.ticketCount} tiket per paket`
                    : "1 tiket per paket"
                  : totalAddonQty > 0
                    ? "Tanpa tiket masuk acara"
                    : "Kamu bebas memilih tiket, merchandise, atau keduanya."}
              </p>
            </div>

            {selectedType && qty > 0 && (
              <div className="mt-4 flex items-center justify-between rounded-2xl border border-slate-200 p-3.5">
                <div>
                  <span className="block text-xs font-bold text-slate-800">Jumlah Paket Tiket</span>
                  <span className="text-[11px] text-slate-500">
                    Maksimal {MAX_PACKAGES} paket
                  </span>
                </div>
                <div className="flex items-center gap-3">
                  <button
                    type="button"
                    onClick={() => {
                      const next = Math.max(0, qty - 1);
                      setQty(next);
                      if (next === 0) setSelectedTypeId("");
                    }}
                    aria-label="Kurangi jumlah paket"
                    className="flex h-8 w-8 items-center justify-center rounded-full border border-slate-300 bg-white font-bold text-slate-700 transition hover:bg-slate-100 cursor-pointer"
                  >
                    -
                  </button>
                  <span className="w-4 text-center text-base font-extrabold text-slate-900 tabular-nums">
                    {qty}
                  </span>
                  <button
                    type="button"
                    onClick={() => setQty((value) => Math.min(maxQty, value + 1))}
                    disabled={qty >= maxQty}
                    aria-label="Tambah jumlah paket"
                    className="flex h-8 w-8 items-center justify-center rounded-full border border-slate-300 bg-white font-bold text-slate-700 transition hover:bg-slate-100 disabled:cursor-not-allowed disabled:opacity-40 cursor-pointer"
                  >
                    +
                  </button>
                </div>
              </div>
            )}

            <div className="mt-4 space-y-2 border-t border-slate-100 pt-4 text-xs">
              {qty > 0 && (
                <div className="flex justify-between text-slate-500">
                  <span>Tiket ({totalTickets} tiket)</span>
                  <span className="font-semibold text-slate-700">
                    {formatRupiah(ticketSubtotal)}
                  </span>
                </div>
              )}
              {selectedAddonsList.length > 0 && (
                <div className={`space-y-1 ${qty > 0 ? "border-t border-slate-100 pt-2" : ""}`}>
                  <div className="flex justify-between text-slate-500">
                    <span>Merchandise Add-On ({totalAddonQty} item)</span>
                    <span className="font-semibold text-slate-700">
                      {formatRupiah(addonsSubtotal)}
                    </span>
                  </div>
                  <ul className="space-y-0.5 text-[11px] text-slate-400">
                    {selectedAddonsList.map((item) => (
                      <li key={`${item.addonId}-${item.variant}`}>
                        • {item.name}
                        {item.variant ? ` (${item.variant})` : ""} ×{item.qty}
                      </li>
                    ))}
                  </ul>
                </div>
              )}
              {!canContinue && (
                <p className="text-[11px] text-slate-400">
                  Pilih tiket atau minimal 1 item merchandise untuk melanjutkan.
                </p>
              )}
            </div>

            <div className="mt-3 flex items-end justify-between border-t border-slate-100 pt-3">
              <div>
                <span className="text-xs text-slate-400">Total Pembayaran</span>
                <p className="text-xl font-black text-brand-700">{formatRupiah(total)}</p>
              </div>
              <span className="rounded-md border border-emerald-200 bg-emerald-50 px-2 py-1 text-[10px] font-bold text-emerald-600">
                Bebas biaya admin
              </span>
            </div>

            <button
              type="button"
              onClick={handleContinue}
              disabled={!canContinue}
              className={`mt-4 hidden lg:block w-full rounded-2xl bg-brand-700 py-3.5 text-sm font-bold text-white shadow-lg shadow-brand-700/20 transition hover:bg-brand-800 active:scale-95 cursor-pointer ${
                !canContinue ? "cursor-not-allowed opacity-50" : ""
              }`}
            >
              {!canContinue
                ? maxQty === 0 && eventAddons.length === 0
                  ? "Tiket Habis"
                  : "Pilih Tiket / Merchandise"
                : "Lanjut Isi Detail Pemesan"}
            </button>

            <Link
              href={`/event/${event.slug}`}
              className="mt-3 hidden lg:flex items-center justify-center gap-1.5 text-xs font-bold text-slate-500 hover:text-brand-700"
            >
              <Icon name="arrowLeft" className="h-3.5 w-3.5" />
              Kembali ke detail event
            </Link>
          </div>
        </aside>
      </div>

      {/* Sticky Bottom CTA Bar (khusus mobile) */}
      <MobileBottomBar
        priceLabel="Total Bayar"
        priceValue={formatRupiah(total)}
        ctaLabel={!canContinue ? "Pilih Item" : "Lanjutkan"}
        onClick={handleContinue}
        backHref={`/event/${event.slug}`}
        disabled={!canContinue}
      />

      <SizeGuideModal
        open={Boolean(sizeGuideState)}
        onClose={() => setSizeGuideState(null)}
        title={sizeGuideState?.title}
        sizeGuide={sizeGuideState?.sizeGuide}
        selectedSize={sizeGuideState?.selectedSize}
      />
    </main>
  );
}
