"use client";

import { useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Check,
  Droplets,
  GraduationCap,
  HeartHandshake,
  ShieldCheck,
  Sparkles,
  Utensils,
  X,
} from "lucide-react";
import Navbar from "@/app/landing/Navbar";
import Icon from "@/app/landing/Icon";
import SiteFooter from "@/components/layout/site-footer";
import BookingCountdown from "@/components/booking/booking-countdown";
import MobileBottomBar from "@/components/booking/mobile-bottom-bar";
import Button from "@/components/ui/button";
import { CheckoutSkeleton } from "@/components/ui/skeleton";
import notify from "@/lib/sweetalert";
import { isOptimizableImageSrc } from "@/lib/image-utils";
import { getPublicEventBySlug } from "@/features/events/api";
import { resolveLandingEventBySlug } from "@/lib/public-event-store";
import {
  availableTickets,
  cancelOrder,
  consumeExpiredDraft,
  getLatestDraft,
  updateOrderInfaq,
} from "@/lib/booking-store";
import { getInfaqProgramById } from "@/constants/infaq-programs";
import {
  getInfaqCatalogServerSnapshot,
  getInfaqCatalogSnapshot,
  subscribeInfaqCatalog,
} from "@/lib/infaq-catalog-store";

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

const PROGRAM_ICONS = {
  heart: HeartHandshake,
  book: GraduationCap,
  utensils: Utensils,
  droplets: Droplets,
};

function formatRupiah(value) {
  return `Rp ${Math.max(0, Number(value || 0)).toLocaleString("id-ID")}`;
}

function formatDate(event) {
  return `${event.day} ${MONTH_NAMES[event.month] || event.month} ${event.year}`;
}

export default function InfaqView() {
  const router = useRouter();
  const catalog = useSyncExternalStore(
    subscribeInfaqCatalog,
    getInfaqCatalogSnapshot,
    getInfaqCatalogServerSnapshot
  );

  const activePrograms = useMemo(
    () => catalog.programs.filter((program) => program.active),
    [catalog.programs]
  );
  const presetOptions = useMemo(
    () =>
      catalog.presets.map((value) => ({
        value,
        label: formatRupiah(value),
      })),
    [catalog.presets]
  );
  const presetValueSet = useMemo(() => new Set(catalog.presets), [catalog.presets]);
  const defaultProgram = useMemo(
    () =>
      activePrograms.find((program) => program.isDefault) ||
      activePrograms[0] ||
      null,
    [activePrograms]
  );

  const [order, setOrder] = useState(null);
  const [event, setEvent] = useState(null);
  const [loading, setLoading] = useState(true);
  const [invalid, setInvalid] = useState(false);

  // Default Rp 0 dan tidak ada pilihan yang dipaksa; jika pengguna kembali dari
  // halaman pembayaran untuk mengubah, state dipulihkan dari draft pesanan.
  const [selectedProgramId, setSelectedProgramId] = useState("");
  const [infaqAmount, setInfaqAmount] = useState(0);
  const [customFocused, setCustomFocused] = useState(false);
  const expiredHandledRef = useRef(false);

  useEffect(() => {
    let active = true;
    (async () => {
      if (!active) return;
      const latestCatalog = getInfaqCatalogSnapshot();
      const latestActivePrograms = latestCatalog.programs.filter(
        (program) => program.active
      );
      if (!latestCatalog.enabled || latestActivePrograms.length === 0) {
        router.replace("/checkout");
        return;
      }

      const draft = getLatestDraft();
      if (!draft) {
        const expired = consumeExpiredDraft();
        if (expired?.eventSlug) {
          notify.warning(
            "Waktu sesi pemesanan 10 menit telah habis. Silakan pesan ulang."
          );
          router.replace(`/event/${expired.eventSlug}`);
          return;
        }
        setLoading(false);
        return;
      }

      const foundEvent =
        resolveLandingEventBySlug(draft.eventSlug) ||
        (await getPublicEventBySlug(draft.eventSlug).catch(() => null));
      if (!active) return;
      const ticketCount = Math.max(0, Number(draft.qty || 0)) * Number(draft.ticketCount || 1);
      const hasAddons = Array.isArray(draft.addons) && draft.addons.length > 0;
      if (
        !foundEvent ||
        (ticketCount > 0 && ticketCount > availableTickets(foundEvent)) ||
        (ticketCount === 0 && !hasAddons)
      ) {
        setInvalid(true);
        setLoading(false);
        return;
      }

      const buyerFilled = Boolean(draft.buyer?.name && draft.buyer?.email);
      if (!buyerFilled) {
        router.replace("/checkout/pemesan");
        return;
      }

      const latestDefault =
        latestActivePrograms.find((program) => program.isDefault) ||
        latestActivePrograms[0];
      const savedAmount = Math.max(0, Math.round(Number(draft.infaq || 0)));
      const savedExists = latestActivePrograms.some(
        (program) => program.id === draft.infaqProgram?.id
      );
      const savedProgramId =
        savedAmount > 0
          ? savedExists
            ? draft.infaqProgram.id
            : latestDefault.id
          : "";

      setOrder(draft);
      setEvent(foundEvent);
      setInfaqAmount(savedAmount);
      setSelectedProgramId(savedProgramId);
      setLoading(false);
    })();

    return () => {
      active = false;
    };
  }, [router]);

  const handleSessionExpire = () => {
    if (!order || !event || expiredHandledRef.current) return;
    expiredHandledRef.current = true;
    cancelOrder(order.id);
    notify.warning(
      "Waktu sesi pemesanan 10 menit telah habis. Silakan pesan ulang."
    );
    router.replace(`/event/${event.slug}`);
  };

  const selectedProgram = selectedProgramId
    ? getInfaqProgramById(selectedProgramId, activePrograms)
    : null;
  const activeProgram =
    infaqAmount > 0 ? selectedProgram || defaultProgram : selectedProgram;

  const isCustomValue = infaqAmount > 0 && !presetValueSet.has(infaqAmount);
  const showCustomText = isCustomValue || customFocused;
  const displayCustom =
    isCustomValue || (customFocused && infaqAmount > 0)
      ? infaqAmount.toLocaleString("id-ID")
      : "";

  const ticketSubtotal = order
    ? order.subtotal ?? Number(order.unitPrice || 0) * Number(order.qty || 1)
    : 0;
  const addonsSubtotal = order
    ? order.addonsSubtotal ??
      (order.addons || []).reduce(
        (sum, item) => sum + Number(item.price || 0) * Number(item.qty || 0),
        0
      )
    : 0;
  const liveTotal = ticketSubtotal + addonsSubtotal + infaqAmount;
  const totalTickets = order ? order.qty * (order.ticketCount || 1) : 0;

  const handleSelectProgram = (programId) => {
    if (selectedProgramId === programId && infaqAmount === 0) {
      setSelectedProgramId("");
      return;
    }
    setSelectedProgramId(programId);
  };

  const handleSelectPreset = (presetValue) => {
    setCustomFocused(false);
    const isTogglingOff = infaqAmount === presetValue && !isCustomValue;
    if (isTogglingOff) {
      setInfaqAmount(0);
      return;
    }
    if (!selectedProgramId && defaultProgram) {
      setSelectedProgramId(defaultProgram.id);
    }
    setInfaqAmount(presetValue);
  };

  const handleCustomChange = (raw) => {
    const digits = raw.replace(/\D/g, "");
    const nextValue = digits ? Number(digits) : 0;
    setCustomFocused(true);
    if (nextValue > 0 && !selectedProgramId && defaultProgram) {
      setSelectedProgramId(defaultProgram.id);
    }
    setInfaqAmount(nextValue);
  };

  const handleClearInfaq = () => {
    setCustomFocused(false);
    setInfaqAmount(0);
    setSelectedProgramId("");
  };

  const handleContinue = () => {
    if (!order) return;
    if (infaqAmount > 0 && activeProgram) {
      updateOrderInfaq(order.id, infaqAmount, {
        id: activeProgram.id,
        title: activeProgram.title,
        category: activeProgram.category,
      });
      notify.toast(
        `Infaq ${formatRupiah(infaqAmount)} (${activeProgram.title}) ditambahkan.`
      );
    } else {
      updateOrderInfaq(order.id, 0, null);
    }
    router.push("/checkout");
  };

  const handleSkip = () => {
    if (!order) return;
    updateOrderInfaq(order.id, 0, null);
    router.push("/checkout");
  };

  return (
    <div className="min-h-screen bg-[#F7F8FC] text-slate-800 flex flex-col font-sans overflow-x-clip selection:bg-brand-200 selection:text-brand-900">
      <Navbar />

      <main className="max-w-5xl mx-auto w-full min-w-0 px-4 sm:px-6 py-5 sm:py-8 pb-36 lg:pb-16">
        {loading ? (
          <CheckoutSkeleton />
        ) : invalid ? (
          <div className="mt-8 rounded-3xl border border-amber-200 bg-amber-50 p-8 text-center">
            <Icon name="alert" className="mx-auto h-10 w-10 text-amber-600" />
            <h1 className="mt-3 text-lg font-extrabold text-slate-900">
              Pesanan tidak valid
            </h1>
            <p className="mt-1 text-sm text-slate-600">
              Sisa tiket berubah atau event tidak ditemukan. Silakan pesan ulang.
            </p>
            <Link
              href="/#event"
              className="mt-4 inline-flex rounded-xl bg-brand-700 px-5 py-2.5 text-xs font-bold text-white transition hover:bg-brand-800"
            >
              Lihat Event
            </Link>
          </div>
        ) : !order || !event ? (
          <div className="mt-8 rounded-3xl border border-dashed border-slate-300 bg-white p-10 text-center">
            <Icon name="ticket" className="mx-auto h-12 w-12 text-slate-300" />
            <h1 className="mt-3 text-lg font-extrabold text-slate-900">
              Belum ada pesanan
            </h1>
            <p className="mt-1 text-sm text-slate-500">
              Pilih kategori tiket event terlebih dahulu.
            </p>
            <Link
              href="/#event"
              className="mt-4 inline-flex rounded-xl bg-brand-700 px-5 py-2.5 text-xs font-bold text-white transition hover:bg-brand-800"
            >
              Jelajahi Event
            </Link>
          </div>
        ) : (
          <>
            {/* Bar atas: kembali + lewati cepat + timer */}
            <div className="flex flex-wrap items-center justify-between gap-2">
              <Link
                href="/checkout/pemesan"
                className="inline-flex items-center gap-1.5 text-xs font-bold text-brand-700 hover:underline shrink-0"
              >
                <Icon name="arrowLeft" className="h-4 w-4 shrink-0" />
                <span className="sm:hidden">Kembali</span>
                <span className="hidden sm:inline">Kembali ke Detail Pemesan</span>
              </Link>

              <div className="flex items-center gap-3">
                <div className="hidden lg:block">
                  <BookingCountdown
                    expiresAt={order.expiresAt}
                    onExpire={handleSessionExpire}
                  />
                </div>
                <button
                  type="button"
                  onClick={handleSkip}
                  className="inline-flex items-center gap-1 rounded-full border border-slate-200 bg-white px-3.5 py-1.5 text-xs font-bold text-slate-600 transition hover:border-brand-200 hover:bg-brand-50/60 hover:text-brand-700 cursor-pointer"
                >
                  <span>Lewati</span>
                  <Icon name="arrowRight" className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>

            {/* Header halaman ala langkah add-on opsional sebelum pembayaran */}
            <div className="mt-5 flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
              <div>
                <div className="inline-flex items-center gap-1.5 rounded-full bg-emerald-50 px-3 py-1 text-[11px] font-bold text-emerald-700 ring-1 ring-emerald-200/80">
                  <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Opsional sebelum pembayaran</span>
                </div>
                <h1 className="mt-2 text-xl font-black tracking-tight text-slate-900 sm:text-3xl">
                  Sertakan Infaq Kebaikan
                </h1>
                <p className="mt-1 max-w-2xl text-xs leading-relaxed text-slate-500 sm:text-sm">
                  Pilih program sosial Lembaga Manajemen Infaq dan nominal terbaikmu,
                  atau lewati jika ingin langsung menyelesaikan pembayaran tiket.
                </p>
              </div>
            </div>

            <div className="mt-5 grid grid-cols-1 gap-6 lg:grid-cols-12 lg:items-start">
              {/* KOLOM KIRI: Pilihan Program + Preset Nominal */}
              <div className="min-w-0 space-y-5 lg:col-span-8">
                {/* 1. PILIH PROGRAM KEBAIKAN */}
                <section
                  aria-labelledby="heading-pilih-program"
                  className="rounded-2xl sm:rounded-3xl border border-slate-200/80 bg-white p-4 sm:p-6 shadow-xs"
                >
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div>
                      <p className="text-[11px] font-bold uppercase tracking-wider text-brand-600">
                        Langkah 1
                      </p>
                      <h2
                        id="heading-pilih-program"
                        className="mt-0.5 text-base font-extrabold text-slate-900"
                      >
                        Pilih Program Kebaikan
                      </h2>
                      <p className="mt-0.5 text-xs text-slate-500">
                        Tentukan penyaluran infaq yang paling sesuai dengan niat baikmu.
                      </p>
                    </div>
                    {(selectedProgramId || infaqAmount > 0) && (
                      <button
                        type="button"
                        onClick={handleClearInfaq}
                        className="inline-flex items-center gap-1 rounded-lg px-2 py-1 text-xs font-semibold text-slate-500 transition hover:bg-rose-50 hover:text-rose-600 cursor-pointer"
                      >
                        <X className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>Batal infaq</span>
                      </button>
                    )}
                  </div>

                  <div
                    role="radiogroup"
                    aria-label="Daftar program infaq kebaikan"
                    className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2"
                  >
                    {activePrograms.map((program) => {
                      const ProgramIcon =
                        PROGRAM_ICONS[program.iconKey] || HeartHandshake;
                      const isSelected = activeProgram?.id === program.id;

                      return (
                        <button
                          key={program.id}
                          type="button"
                          role="radio"
                          aria-checked={isSelected}
                          onClick={() => handleSelectProgram(program.id)}
                          className={`group relative flex w-full min-w-0 flex-col justify-between rounded-2xl border p-4 text-left transition-all cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-600 focus-visible:ring-offset-1 ${
                            isSelected
                              ? "border-brand-600 bg-brand-50/45 ring-2 ring-brand-200/80 shadow-xs"
                              : "border-slate-200/90 bg-white hover:border-brand-300 hover:bg-slate-50/60"
                          }`}
                        >
                          <div className="min-w-0">
                            <div className="flex items-start justify-between gap-2.5">
                              <span
                                className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ring-1 ${program.accentBg} ${program.accentText} ${program.accentRing}`}
                              >
                                <ProgramIcon
                                  className="h-5 w-5"
                                  aria-hidden="true"
                                />
                              </span>

                              <div className="flex min-w-0 flex-wrap items-center justify-end gap-1.5">
                                {program.badge && (
                                  <span className="rounded-full bg-amber-50 px-2 py-0.5 text-[10px] font-bold text-amber-800 ring-1 ring-amber-200/80">
                                    {program.badge}
                                  </span>
                                )}
                                <span
                                  aria-hidden="true"
                                  className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-full border-2 transition-colors ${
                                    isSelected
                                      ? "border-brand-700 bg-brand-700 text-white"
                                      : "border-slate-300 bg-white group-hover:border-brand-400"
                                  }`}
                                >
                                  {isSelected && <Check className="h-3 w-3" />}
                                </span>
                              </div>
                            </div>

                            <p className="mt-3 text-[10px] font-bold uppercase tracking-wider text-slate-500">
                              {program.category}
                            </p>
                            <h3 className="mt-0.5 text-sm font-extrabold leading-snug text-slate-900">
                              {program.title}
                            </h3>
                            <p className="mt-1.5 text-xs leading-relaxed text-slate-600">
                              {program.description}
                            </p>
                          </div>

                          <p className="mt-3 border-t border-slate-100 pt-2.5 text-[11px] font-semibold text-emerald-700">
                            {program.impact}
                          </p>
                        </button>
                      );
                    })}
                  </div>
                </section>

                {/* 2. PILIH NOMINAL PRESET & NOMINAL BEBAS */}
                <section
                  aria-labelledby="heading-pilih-nominal"
                  className="rounded-2xl sm:rounded-3xl border border-slate-200/80 bg-white p-4 sm:p-6 shadow-xs"
                >
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div>
                      <p className="text-[11px] font-bold uppercase tracking-wider text-brand-600">
                        Langkah 2
                      </p>
                      <h2
                        id="heading-pilih-nominal"
                        className="mt-0.5 text-base font-extrabold text-slate-900"
                      >
                        Pilih Nominal Infaq
                      </h2>
                      <p className="mt-0.5 text-xs text-slate-500">
                        {activeProgram
                          ? `Disalurkan ke: ${activeProgram.title}`
                          : "Pilih nominal di bawah atau tentukan nominal sendiri sesuai keikhlasan."}
                      </p>
                    </div>
                    {infaqAmount > 0 && (
                      <span className="rounded-full bg-emerald-50 px-3 py-1 text-xs font-extrabold text-emerald-700 ring-1 ring-emerald-200 tabular-nums">
                        +{formatRupiah(infaqAmount)}
                      </span>
                    )}
                  </div>

                  {/* Preset Nominal */}
                  <div
                    role="group"
                    aria-label="Pilihan nominal preset infaq"
                    className="mt-4 grid grid-cols-2 gap-2.5 sm:grid-cols-3"
                  >
                    {presetOptions.map((preset) => {
                      const isSelected =
                        !showCustomText && infaqAmount === preset.value;
                      return (
                        <button
                          key={preset.value}
                          type="button"
                          aria-pressed={isSelected}
                          onClick={() => handleSelectPreset(preset.value)}
                          className={`inline-flex h-11 items-center justify-center gap-1.5 rounded-xl border px-3 text-sm font-bold tabular-nums transition-all cursor-pointer active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-600 focus-visible:ring-offset-1 ${
                            isSelected
                              ? "border-brand-700 bg-brand-700 text-white shadow-xs hover:bg-brand-800"
                              : "border-slate-200 bg-white text-slate-800 hover:border-brand-300 hover:bg-brand-50/70 hover:text-brand-700"
                          }`}
                        >
                          <span>{preset.label}</span>
                          {isSelected && (
                            <X className="h-3.5 w-3.5" aria-hidden="true" />
                          )}
                        </button>
                      );
                    })}
                  </div>

                  {/* Nominal Bebas */}
                  <div className="mt-4">
                    <label
                      htmlFor="infaq-custom-nominal"
                      className="block text-xs font-bold text-slate-700"
                    >
                      Atur nominal sendiri (opsional)
                    </label>
                    <div className="mt-1.5 flex items-center gap-2 rounded-2xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 transition-all focus-within:border-brand-500 focus-within:bg-white focus-within:ring-2 focus-within:ring-brand-100">
                      <span className="text-sm font-bold text-slate-500">Rp</span>
                      <input
                        id="infaq-custom-nominal"
                        type="text"
                        inputMode="numeric"
                        value={displayCustom}
                        onFocus={() => setCustomFocused(true)}
                        onBlur={() => {
                          if (!isCustomValue) setCustomFocused(false);
                        }}
                        onChange={(e) => handleCustomChange(e.target.value)}
                        placeholder="Contoh: 20.000"
                        className="w-full bg-transparent text-base sm:text-sm font-bold text-slate-900 placeholder-slate-400 outline-none tabular-nums"
                      />
                      {displayCustom && (
                        <button
                          type="button"
                          onClick={() => {
                            setCustomFocused(false);
                            setInfaqAmount(0);
                          }}
                          aria-label="Hapus nominal sendiri"
                          className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-slate-400 hover:bg-slate-200/70 hover:text-slate-700 cursor-pointer"
                        >
                          <X className="h-3.5 w-3.5" />
                        </button>
                      )}
                    </div>
                  </div>

                  {selectedProgramId && infaqAmount === 0 && (
                    <p className="mt-3 rounded-xl border border-amber-200/80 bg-amber-50/70 px-3.5 py-2 text-[11px] font-medium text-amber-800">
                      Program <strong>{selectedProgram?.title}</strong> sudah dipilih.
                      Pilih salah satu nominal di atas agar infaq ikut masuk ke total pembayaran,
                      atau langsung lanjut tanpa infaq.
                    </p>
                  )}
                </section>

                {/* Jaminan transparansi */}
                <div className="flex items-start gap-3 rounded-2xl border border-emerald-200/70 bg-emerald-50/60 p-4 text-xs text-emerald-900">
                  <ShieldCheck
                    className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600"
                    aria-hidden="true"
                  />
                  <p className="leading-relaxed">
                    Infaq bersifat <strong>100% sukarela</strong>, tercatat terpisah di rincian
                    pesananmu, dan disalurkan langsung melalui program sosial Lembaga Manajemen Infaq (LMI).
                  </p>
                </div>
              </div>

              {/* KOLOM KANAN (DESKTOP): Ringkasan Pesanan + CTA Lanjut / Lewati */}
              <aside className="min-w-0 lg:col-span-4">
                <div className="lg:sticky lg:top-24 rounded-2xl sm:rounded-3xl border border-slate-200/80 bg-white p-4 sm:p-6 shadow-xs">
                  <h2 className="text-sm font-extrabold text-slate-900">
                    Ringkasan Pesanan
                  </h2>
                  <p className="mt-0.5 break-all font-mono text-[11px] text-slate-400">
                    {order.id}
                  </p>

                  <div className="mt-4 flex gap-3">
                    <div className="relative flex h-16 w-20 shrink-0 items-center justify-center overflow-hidden rounded-xl bg-linear-to-tr from-brand-800 via-brand-600 to-indigo-500 text-white/80">
                      {event.image ? (
                        <Image
                          src={event.image}
                          alt={event.alt || event.title}
                          fill
                          sizes="80px"
                          unoptimized={!isOptimizableImageSrc(event.image)}
                          className="object-cover"
                        />
                      ) : (
                        <Icon name="ticket" className="h-5 w-5" />
                      )}
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-xs font-extrabold text-slate-900">
                        {event.title}
                      </p>
                      <p className="mt-0.5 text-[11px] text-slate-500">
                        {formatDate(event)}
                      </p>
                      <p className="mt-1 inline-flex max-w-full truncate rounded-full bg-brand-50 px-2 py-0.5 text-[10px] font-bold text-brand-700">
                        {totalTickets > 0
                          ? `${order.ticketTypeName} • ${totalTickets} tiket`
                          : "Merchandise Saja"}
                      </p>
                    </div>
                  </div>

                  <div className="mt-4 space-y-2.5 border-t border-slate-100 pt-4 text-xs">
                    {Number(order.qty || 0) > 0 && (
                      <div className="flex justify-between gap-2 text-slate-600">
                        <span className="min-w-0 break-words">
                          {order.ticketTypeName} × {order.qty} paket
                        </span>
                        <span className="shrink-0 font-semibold text-slate-800 tabular-nums">
                          {formatRupiah(ticketSubtotal)}
                        </span>
                      </div>
                    )}

                    {Array.isArray(order.addons) && order.addons.length > 0 && (
                      <div className={`space-y-1 ${Number(order.qty || 0) > 0 ? "border-t border-slate-100 pt-2" : ""}`}>
                        <div className="flex justify-between gap-2 text-slate-600">
                          <span className="min-w-0">Merchandise Add-On</span>
                          <span className="shrink-0 font-semibold text-slate-800 tabular-nums">
                            {formatRupiah(addonsSubtotal)}
                          </span>
                        </div>
                        <ul className="space-y-0.5 text-[11px] text-slate-400">
                          {order.addons.map((item, idx) => (
                            <li key={`${item.addonId || idx}-${item.variant || ""}`} className="break-words">
                              • {item.name}
                              {item.variant ? ` (${item.variant})` : ""} ×{item.qty}
                            </li>
                          ))}
                        </ul>
                      </div>
                    )}

                    {infaqAmount > 0 ? (
                      <div className="rounded-xl border border-emerald-200/80 bg-emerald-50/70 p-2.5">
                        <div className="flex items-start justify-between gap-2 text-emerald-800">
                          <span className="font-bold">Infaq Kebaikan</span>
                          <span className="shrink-0 font-extrabold tabular-nums">
                            +{formatRupiah(infaqAmount)}
                          </span>
                        </div>
                        {activeProgram && (
                          <p className="mt-0.5 break-words text-[11px] text-emerald-700">
                            {activeProgram.title}
                          </p>
                        )}
                      </div>
                    ) : (
                      <div className="flex justify-between gap-2 text-slate-400">
                        <span>Infaq kebaikan</span>
                        <span className="shrink-0 italic">Belum dipilih</span>
                      </div>
                    )}

                    <div className="flex justify-between gap-2 text-slate-600">
                      <span>Biaya layanan</span>
                      <span className="shrink-0 font-bold text-emerald-600">Gratis</span>
                    </div>
                  </div>

                  <div className="mt-4 flex items-end justify-between gap-2 border-t border-slate-100 pt-4">
                    <span className="text-xs font-bold text-slate-500">
                      Total Pembayaran
                    </span>
                    <span className="shrink-0 text-lg sm:text-xl font-black text-brand-700 tabular-nums">
                      {formatRupiah(liveTotal)}
                    </span>
                  </div>

                  <div className="mt-5 hidden space-y-2.5 lg:block">
                    <Button
                      type="button"
                      variant="primary"
                      size="lg"
                      rounded="2xl"
                      fullWidth
                      onClick={handleContinue}
                      rightIcon={<Icon name="arrowRight" className="h-4 w-4" />}
                      className="py-3.5 text-sm font-extrabold"
                    >
                      {infaqAmount > 0
                        ? "Lanjut Bayar dengan Infaq"
                        : "Lanjut ke Pembayaran"}
                    </Button>

                    {infaqAmount > 0 && (
                      <button
                        type="button"
                        onClick={handleSkip}
                        className="w-full rounded-xl py-2 text-center text-xs font-bold text-slate-500 transition hover:bg-slate-100 hover:text-slate-800 cursor-pointer"
                      >
                        Lewati infaq, bayar tiket saja
                      </button>
                    )}
                  </div>
                </div>
              </aside>
            </div>

            {/* Sticky Bottom Bar Mobile: Total + Tombol Lewati & Lanjut Bayar */}
            <MobileBottomBar
              priceLabel={infaqAmount > 0 ? "Total + Infaq" : "Total Bayar"}
              priceValue={formatRupiah(liveTotal)}
              ctaLabel="Lanjut Bayar"
              onClick={handleContinue}
              secondaryAction={{
                label: "Lewati",
                onClick: handleSkip,
              }}
              expiresAt={order.expiresAt}
              onExpire={handleSessionExpire}
            />
          </>
        )}
      </main>

      <SiteFooter />
    </div>
  );
}
