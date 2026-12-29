"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useForm, useFieldArray, useWatch } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { ClipboardList, Shirt } from "lucide-react";
import Navbar from "@/app/landing/Navbar";
import Icon from "@/app/landing/Icon";
import SiteFooter from "@/components/layout/site-footer";
import BookingSteps from "@/components/booking/booking-steps";
import BookingCountdown from "@/components/booking/booking-countdown";
import MobileBottomBar from "@/components/booking/mobile-bottom-bar";
import SizeGuideModal, {
  SizeGuideInlineNote,
  SizeGuideTrigger,
} from "@/components/booking/size-guide-modal";
import { CheckoutSkeleton } from "@/components/ui/skeleton";
import { Input } from "@/components/ui/input";
import {
  Form,
  FormField,
  FormItem,
  FormLabel,
  FormControl,
  FormMessage,
} from "@/components/ui/form";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import notify from "@/lib/sweetalert";
import { isOptimizableImageSrc } from "@/lib/image-utils";
import { formatEventDateRange, getPublicEventBySlug } from "@/features/events/api";
import { resolveLandingEventBySlug } from "@/lib/public-event-store";
import { getSession, saveSession } from "@/lib/session";
import { authFetch, getToken } from "@/lib/authClient";
import {
  EMPTY_ATTENDEE,
  EMPTY_BUYER,
  cancelOrder,
  consumeExpiredDraft,
  getLatestDraft,
  makeAttendees,
  saveAttendees,
} from "@/lib/booking-store";
import { getInfaqCatalogSnapshot } from "@/lib/infaq-catalog-store";
import { getIdentityRule, identityLabel } from "@/constants/identity";
import {
  GENDER_OPTIONS,
  IDENTITY_OPTIONS,
  buildPemesanSchema,
  genderLabel,
} from "@/lib/schemas/pemesan";

const MONTH_NAMES = {
  JAN: "Januari", FEB: "Februari", MAR: "Maret", APR: "April",
  MEI: "Mei", JUN: "Juni", JUL: "Juli", AGU: "Agustus",
  SEP: "September", OKT: "Oktober", NOV: "November", DES: "Desember",
};

const FIELD_CLASS =
  "h-12 rounded-xl border-slate-200 bg-white shadow-none focus-visible:border-brand-500 focus-visible:ring-2 focus-visible:ring-brand-100";
const LABEL_CLASS = "gap-1 leading-none";

function formatRupiah(value) {
  return `Rp ${value.toLocaleString("id-ID")}`;
}

function IdentityFields({ control, form, prefix, currentIdentityType, onManualEdit }) {
  const rule = getIdentityRule(currentIdentityType || "ktp");

  return (
    <>
      <FormField
        control={control}
        name={`${prefix}.identityType`}
        render={({ field: input }) => (
          <FormItem className="sm:col-span-4">
            <div className="flex h-4 items-center justify-between gap-2">
              <FormLabel className={LABEL_CLASS}>
                Tipe Identitas <span className="text-rose-500">*</span>
              </FormLabel>
            </div>
            <Select
              onValueChange={(nextType) => {
                onManualEdit?.();
                input.onChange(nextType);
                const nextRule = getIdentityRule(nextType);
                const currentNum = form.getValues(`${prefix}.identityNumber`) || "";
                const sanitized = nextRule.sanitize(currentNum);
                form.setValue(`${prefix}.identityNumber`, sanitized, {
                  shouldValidate: Boolean(currentNum),
                });
              }}
              value={input.value}
              defaultValue={input.value}
            >
              <FormControl>
                <SelectTrigger className={`${FIELD_CLASS} w-full`}>
                  <SelectValue placeholder="Pilih identitas" />
                </SelectTrigger>
              </FormControl>
              <SelectContent>
                {IDENTITY_OPTIONS.map((option) => (
                  <SelectItem key={option.value} value={option.value}>
                    {option.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <FormMessage />
          </FormItem>
        )}
      />

      <FormField
        control={control}
        name={`${prefix}.identityNumber`}
        render={({ field: input }) => {
          const currentLen = String(input.value || "").length;
          const isComplete = rule.pattern.test(String(input.value || ""));
          return (
            <FormItem className="sm:col-span-8">
              <div className="flex h-4 items-center justify-between gap-2 leading-none">
                <FormLabel className={LABEL_CLASS}>
                  {rule.label} <span className="text-rose-500">*</span>
                </FormLabel>
                {rule.exactLength ? (
                  <span
                    className={`text-[11px] leading-none font-semibold ${
                      isComplete ? "text-emerald-600" : "text-slate-400"
                    }`}
                  >
                    {currentLen}/{rule.exactLength} digit
                  </span>
                ) : (
                  <span className="text-[11px] leading-none text-slate-400">
                    maks. {rule.maxLength} karakter
                  </span>
                )}
              </div>
              <FormControl>
                <Input
                  {...input}
                  inputMode={rule.inputMode}
                  maxLength={rule.maxLength}
                  placeholder={rule.placeholder}
                  onChange={(e) => {
                    onManualEdit?.();
                    input.onChange(rule.sanitize(e.target.value));
                  }}
                  className={`${FIELD_CLASS} font-mono`}
                />
              </FormControl>
              <p className="text-[11px] text-slate-400">{rule.hint}</p>
              <FormMessage />
            </FormItem>
          );
        }}
      />
    </>
  );
}

export default function PemesanView() {
  const router = useRouter();
  const [order, setOrder] = useState(null);
  const [event, setEvent] = useState(null);
  const [loading, setLoading] = useState(true);
  const [invalid, setInvalid] = useState(false);
  const [sameAsBuyer, setSameAsBuyer] = useState({});
  const [sizeGuideState, setSizeGuideState] = useState(null);
  const expiredHandledRef = useRef(false);

  const orderIncludedItems = useMemo(
    () => (Array.isArray(order?.includedItems) ? order.includedItems : []),
    [order]
  );
  const orderAttendeeFields = useMemo(
    () => (Array.isArray(order?.attendeeFields) ? order.attendeeFields : []),
    [order]
  );
  const isMerchOnly = Boolean(order && Number(order.qty || 0) === 0);
  const dynamicResolver = useMemo(
    () =>
      zodResolver(
        buildPemesanSchema(orderIncludedItems, orderAttendeeFields, {
          requireAttendees: !isMerchOnly,
        })
      ),
    [orderIncludedItems, orderAttendeeFields, isMerchOnly]
  );

  const form = useForm({
    resolver: dynamicResolver,
    defaultValues: {
      buyer: { ...EMPTY_BUYER },
      attendees: [],
    },
    mode: "onBlur",
  });
  const { control, reset, handleSubmit, formState } = form;
  const { fields } = useFieldArray({ control, name: "attendees" });
  const watchedBuyer = useWatch({ control, name: "buyer" });
  const watchedAttendees = useWatch({ control, name: "attendees" });

  useEffect(() => {
    let active = true;
    (async () => {
      const draft = getLatestDraft();
      if (!draft) {
        const expired = consumeExpiredDraft();
        if (expired?.eventSlug) {
          notify.warning("Waktu sesi pemesanan 10 menit telah habis. Silakan pesan ulang.");
          router.replace(`/event/${expired.eventSlug}`);
          return;
        }
        if (active) setLoading(false);
        return;
      }

      const session = getSession();
      const cachedPhone =
        draft.buyer?.phone ||
        session?.phone ||
        session?.whatsapp ||
        session?.noHp ||
        "";

      const [foundEvent, meProfile] = await Promise.all([
        Promise.resolve(resolveLandingEventBySlug(draft.eventSlug)).then(
          (local) => local || getPublicEventBySlug(draft.eventSlug).catch(() => null)
        ),
        !cachedPhone && getToken()
          ? authFetch("/api/me", { cache: "no-store" })
              .then((res) => (res.ok ? res.json().catch(() => null) : null))
              .catch(() => null)
          : Promise.resolve(null),
      ]);
      if (!active) return;

      if (meProfile?.noHp && session) {
        saveSession({
          ...session,
          phone: meProfile.noHp,
          whatsapp: meProfile.noHp,
        });
      }

      const ticketCount = Math.max(0, Number(draft.qty || 0)) * Number(draft.ticketCount || 1);
      const hasAddons = Array.isArray(draft.addons) && draft.addons.length > 0;
      if (
        !foundEvent ||
        (ticketCount > 0 && ticketCount > Math.max(0, foundEvent.spotsLeft)) ||
        (ticketCount === 0 && !hasAddons)
      ) {
        setInvalid(true);
        setLoading(false);
        return;
      }

      const initialAttendees =
        draft.attendees?.length === ticketCount
          ? draft.attendees.map((person) => ({
              ...EMPTY_ATTENDEE,
              ...person,
              merchChoices: { ...(person?.merchChoices || {}) },
              customAnswers: { ...(person?.customAnswers || {}) },
            }))
          : makeAttendees(ticketCount);

      const initialBuyer = {
        ...EMPTY_BUYER,
        ...(draft.buyer || {}),
        name: draft.buyer?.name || session?.name || meProfile?.nama || "",
        email: draft.buyer?.email || session?.email || meProfile?.email || "",
        phone: cachedPhone || meProfile?.noHp || "",
      };

      reset({ buyer: initialBuyer, attendees: initialAttendees });
      setOrder(draft);
      setEvent(foundEvent);
      setLoading(false);
    })();
    return () => {
      active = false;
    };
  }, [reset, router]);

  const handleSessionExpire = () => {
    if (!order || !event || expiredHandledRef.current) return;
    expiredHandledRef.current = true;
    cancelOrder(order.id);
    notify.warning("Waktu sesi pemesanan 10 menit telah habis. Silakan pesan ulang.");
    router.replace(`/event/${event.slug}`);
  };

  // Sinkronkan otomatis data pemegang tiket yang switch-nya sedang ON saat Data Pemesan diubah.
  useEffect(() => {
    if (!watchedBuyer) return;
    const syncedKeys = ["name", "identityType", "identityNumber", "email", "phone"];
    Object.entries(sameAsBuyer).forEach(([idxKey, active]) => {
      if (!active) return;
      const index = Number(idxKey);
      syncedKeys.forEach((key) => {
        const buyerVal = watchedBuyer[key] ?? (key === "identityType" ? "ktp" : "");
        const currentVal = form.getValues(`attendees.${index}.${key}`);
        if (currentVal !== buyerVal) {
          form.setValue(`attendees.${index}.${key}`, buyerVal, {
            shouldValidate: Boolean(buyerVal),
          });
        }
      });
    });
  }, [watchedBuyer, sameAsBuyer, form]);

  const handleToggleSameAsBuyer = (index) => {
    const nextOn = !sameAsBuyer[index];
    setSameAsBuyer((prev) => ({ ...prev, [index]: nextOn }));

    if (nextOn) {
      const buyer = form.getValues("buyer") || EMPTY_BUYER;
      form.setValue(`attendees.${index}.name`, buyer.name || "", { shouldValidate: Boolean(buyer.name) });
      form.setValue(`attendees.${index}.identityType`, buyer.identityType || "ktp", { shouldValidate: true });
      form.setValue(`attendees.${index}.identityNumber`, buyer.identityNumber || "", { shouldValidate: Boolean(buyer.identityNumber) });
      form.setValue(`attendees.${index}.email`, buyer.email || "", { shouldValidate: Boolean(buyer.email) });
      form.setValue(`attendees.${index}.phone`, buyer.phone || "", { shouldValidate: Boolean(buyer.phone) });
      return;
    }

    form.setValue(`attendees.${index}.name`, "", { shouldValidate: false });
    form.setValue(`attendees.${index}.identityType`, "ktp", { shouldValidate: false });
    form.setValue(`attendees.${index}.identityNumber`, "", { shouldValidate: false });
    form.setValue(`attendees.${index}.email`, "", { shouldValidate: false });
    form.setValue(`attendees.${index}.phone`, "", { shouldValidate: false });
  };

  const turnOffSameAsBuyer = (index) => {
    if (!sameAsBuyer[index]) return;
    setSameAsBuyer((prev) => ({ ...prev, [index]: false }));
  };

  const onSubmit = (data) => {
    if (!order) return;
    saveAttendees(order.id, data.attendees, data.buyer);
    const infaqCatalog = getInfaqCatalogSnapshot();
    const showInfaqStep =
      infaqCatalog.enabled &&
      infaqCatalog.programs.some((program) => program.active);
    notify.success("Data pemesan dan detail pesanan tersimpan.");
    router.push(showInfaqStep ? "/checkout/infaq" : "/checkout");
  };

  return (
    <div className="min-h-screen bg-[#F7F8FC] text-slate-800 flex flex-col font-sans">
      <Navbar />

      <main className="max-w-5xl mx-auto w-full px-4 sm:px-6 py-5 sm:py-8 pb-36 lg:pb-16">
        {loading ? (
          <CheckoutSkeleton />
        ) : invalid ? (
          <div className="mt-8 rounded-3xl border border-amber-200 bg-amber-50 p-8 text-center">
            <Icon name="alert" className="mx-auto h-10 w-10 text-amber-600" />
            <h1 className="mt-3 text-lg font-extrabold text-slate-900">Pesanan tidak valid</h1>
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
            <h1 className="mt-3 text-lg font-extrabold text-slate-900">Belum ada pesanan</h1>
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
            <div className="flex items-center justify-between gap-2">
              <Link
                href={`/event/${event.slug}/tiket`}
                className="inline-flex items-center gap-1.5 text-xs font-bold text-brand-700 hover:underline shrink-0"
              >
                <Icon name="arrowLeft" className="h-4 w-4 shrink-0" />
                <span className="sm:hidden">Kembali</span>
                <span className="hidden sm:inline">Kembali ke Kategori Tiket</span>
              </Link>

              <div className="hidden lg:block">
                <BookingCountdown
                  expiresAt={order.expiresAt}
                  onExpire={handleSessionExpire}
                />
              </div>
            </div>

            <div className="mt-3.5">
              <BookingSteps current={2} />
            </div>

            <div className="mt-5">
              <h1 className="text-xl font-black tracking-tight text-slate-900 sm:text-3xl">
                Biodata Pesanan Tiket
              </h1>
              <p className="mt-1 text-xs leading-relaxed text-slate-500 sm:text-sm">
                Lengkapi data pemesan untuk pembayaran &amp; e-tiket, lalu isi detail pemegang tiket.
              </p>
            </div>

            <div className="mt-4 flex items-center gap-3.5 rounded-2xl sm:rounded-3xl border border-slate-200/80 bg-white p-3.5 sm:p-5">
              <div className="relative flex h-16 w-20 sm:h-20 sm:w-28 shrink-0 items-center justify-center overflow-hidden rounded-xl sm:rounded-2xl bg-linear-to-tr from-brand-800 via-brand-600 to-indigo-500 text-white/80">
                {event.image ? (
                  <Image
                    src={event.image}
                    alt={event.alt || event.title}
                    fill
                    sizes="(max-width: 640px) 80px, 112px"
                    unoptimized={!isOptimizableImageSrc(event.image)}
                    className="object-cover"
                  />
                ) : (
                  <Icon name="ticket" className="h-6 w-6" />
                )}
              </div>
              <div className="min-w-0">
                <p className="text-[10px] sm:text-[11px] font-bold uppercase tracking-wider text-brand-600">
                  {order.ticketTypeName} • {fields.length} tiket
                </p>
                <h2 className="mt-0.5 truncate text-sm sm:text-lg font-extrabold text-slate-900">
                  {event.title}
                </h2>
                <p className="mt-0.5 truncate text-[11px] sm:text-xs text-slate-500">
                  {formatEventDateRange(event)} • {event.venue}
                </p>
              </div>
            </div>

            <Form {...form}>
              <form
                id="pemesan-form"
                onSubmit={handleSubmit(onSubmit)}
                noValidate
                className="mt-5 grid gap-6 lg:grid-cols-12 lg:items-start"
              >
                <section className="space-y-6 lg:col-span-8">
                  {/* ==================== 1. DATA PEMESAN (1 PER TRANSAKSI) ==================== */}
                  <div className="rounded-2xl sm:rounded-3xl border border-brand-200/80 bg-white p-4 sm:p-6 shadow-xs">
                    <div className="space-y-1">
                      <div className="flex items-center justify-between gap-2">
                        <h2 className="text-base font-extrabold text-slate-900">
                          Data Pemesan
                        </h2>
                        <span className="shrink-0 rounded-full bg-brand-50 px-2.5 py-0.5 text-[10px] font-bold text-brand-700 ring-1 ring-brand-200/70">
                          1 per transaksi
                        </span>
                      </div>
                      <p className="text-xs leading-relaxed text-slate-500">
                        Invoice, konfirmasi pesanan, dan e-tiket dikirim ke email &amp; WhatsApp ini.
                      </p>
                    </div>

                    <div className="mt-5 grid grid-cols-1 gap-4 sm:grid-cols-12">
                      <FormField
                        control={control}
                        name="buyer.name"
                        render={({ field: input }) => (
                          <FormItem className="sm:col-span-12">
                            <FormLabel className={LABEL_CLASS}>
                              Nama Lengkap <span className="text-rose-500">*</span>
                            </FormLabel>
                            <FormControl>
                              <Input {...input} placeholder="Nama lengkap pemesan sesuai identitas" className={FIELD_CLASS} />
                            </FormControl>
                            <FormMessage />
                          </FormItem>
                        )}
                      />

                      <IdentityFields
                        control={control}
                        form={form}
                        prefix="buyer"
                        currentIdentityType={watchedBuyer?.identityType}
                      />

                      <FormField
                        control={control}
                        name="buyer.email"
                        render={({ field: input }) => (
                          <FormItem className="sm:col-span-12">
                            <FormLabel className={LABEL_CLASS}>
                              Email <span className="text-rose-500">*</span>
                            </FormLabel>
                            <FormControl>
                              <Input {...input} type="email" placeholder="nama@email.com" className={FIELD_CLASS} />
                            </FormControl>
                            <FormMessage />
                          </FormItem>
                        )}
                      />

                      <FormField
                        control={control}
                        name="buyer.phone"
                        render={({ field: input }) => (
                          <FormItem className="sm:col-span-12">
                            <FormLabel className={LABEL_CLASS}>
                              No. WhatsApp <span className="text-rose-500">*</span>
                            </FormLabel>
                            <FormControl>
                              <Input {...input} inputMode="tel" placeholder="08xx-xxxx-xxxx" className={FIELD_CLASS} />
                            </FormControl>
                            <FormMessage />
                          </FormItem>
                        )}
                      />
                    </div>
                  </div>

                  {/* ==================== 2. DETAIL PESANAN (PEMEGANG TIKET) ==================== */}
                  {fields.length > 0 ? (
                  <div className="space-y-4">
                    <div className="px-1">
                      <h2 className="text-base font-extrabold text-slate-900">
                        Detail Pesanan (Pemegang Tiket)
                      </h2>
                      <p className="mt-0.5 text-xs text-slate-500">
                        Data orang yang benar-benar memegang dan menggunakan tiket saat masuk ke lokasi acara.
                      </p>
                    </div>

                    {fields.map((field, index) => (
                      <div
                        key={field.id}
                        className="rounded-2xl sm:rounded-3xl border border-slate-200/80 bg-white p-4 sm:p-6"
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3">
                          <div className="flex items-center gap-2">
                            <span className="rounded-full bg-brand-50 px-2.5 py-0.5 text-[10px] font-bold text-brand-700">
                              Tiket {index + 1}
                            </span>
                            <h3 className="text-sm font-extrabold text-slate-900">
                              Pemegang Tiket
                            </h3>
                          </div>

                          <label className="inline-flex items-center gap-2 cursor-pointer select-none">
                            <span className="text-[11px] sm:text-xs font-semibold text-slate-600">
                              Sama dengan Pemesan
                            </span>
                            <button
                              type="button"
                              role="switch"
                              aria-checked={Boolean(sameAsBuyer[index])}
                              aria-label={`Samakan Pemegang Tiket ${index + 1} dengan Data Pemesan`}
                              onClick={() => handleToggleSameAsBuyer(index)}
                              className={`relative inline-flex h-6 w-11 shrink-0 items-center rounded-full p-0.5 transition-colors duration-200 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-400 focus-visible:ring-offset-1 ${
                                sameAsBuyer[index] ? "bg-brand-700" : "bg-slate-200"
                              }`}
                            >
                              <span
                                className={`pointer-events-none inline-block h-5 w-5 rounded-full bg-white shadow-sm transition-transform duration-200 ${
                                  sameAsBuyer[index] ? "translate-x-5" : "translate-x-0"
                                }`}
                              />
                            </button>
                          </label>
                        </div>

                        <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-12">
                          <FormField
                            control={control}
                            name={`attendees.${index}.name`}
                            render={({ field: input }) => (
                              <FormItem className="sm:col-span-12">
                                <FormLabel className={LABEL_CLASS}>
                                  Nama Lengkap <span className="text-rose-500">*</span>
                                </FormLabel>
                                <FormControl>
                                  <Input
                                    {...input}
                                    onChange={(e) => {
                                      turnOffSameAsBuyer(index);
                                      input.onChange(e);
                                    }}
                                    placeholder="Nama lengkap pemegang tiket sesuai identitas"
                                    className={FIELD_CLASS}
                                  />
                                </FormControl>
                                <FormMessage />
                              </FormItem>
                            )}
                          />

                          <IdentityFields
                            control={control}
                            form={form}
                            prefix={`attendees.${index}`}
                            currentIdentityType={watchedAttendees?.[index]?.identityType}
                            onManualEdit={() => turnOffSameAsBuyer(index)}
                          />

                          <FormField
                            control={control}
                            name={`attendees.${index}.email`}
                            render={({ field: input }) => (
                              <FormItem className="sm:col-span-12">
                                <FormLabel className={LABEL_CLASS}>
                                  Email <span className="text-rose-500">*</span>
                                </FormLabel>
                                <FormControl>
                                  <Input
                                    {...input}
                                    type="email"
                                    onChange={(e) => {
                                      turnOffSameAsBuyer(index);
                                      input.onChange(e);
                                    }}
                                    placeholder="nama@email.com"
                                    className={FIELD_CLASS}
                                  />
                                </FormControl>
                                <FormMessage />
                              </FormItem>
                            )}
                          />

                          <FormField
                            control={control}
                            name={`attendees.${index}.phone`}
                            render={({ field: input }) => (
                              <FormItem className="sm:col-span-12">
                                <FormLabel className={LABEL_CLASS}>
                                  No. WhatsApp <span className="text-rose-500">*</span>
                                </FormLabel>
                                <FormControl>
                                  <Input
                                    {...input}
                                    inputMode="tel"
                                    onChange={(e) => {
                                      turnOffSameAsBuyer(index);
                                      input.onChange(e);
                                    }}
                                    placeholder="08xx-xxxx-xxxx"
                                    className={FIELD_CLASS}
                                  />
                                </FormControl>
                                <FormMessage />
                              </FormItem>
                            )}
                          />

                          <FormField
                            control={control}
                            name={`attendees.${index}.gender`}
                            render={({ field: input }) => (
                              <FormItem className="sm:col-span-12">
                                <p className="text-xs font-bold text-slate-700">
                                  Jenis Kelamin <span className="text-rose-500">*</span>
                                </p>
                                <div
                                  role="group"
                                  aria-label={`Jenis Kelamin Pemegang Tiket ${index + 1}`}
                                  className="grid grid-cols-2 gap-3"
                                >
                                  {GENDER_OPTIONS.map((option) => {
                                    const selected = input.value === option.value;
                                    return (
                                      <button
                                        key={option.value}
                                        type="button"
                                        aria-pressed={selected}
                                        onClick={() => input.onChange(option.value)}
                                        className={`flex h-11 sm:h-12 items-center justify-center gap-2 rounded-xl border text-xs font-bold transition cursor-pointer ${
                                          selected
                                            ? "border-brand-600 bg-brand-50 text-brand-700 ring-2 ring-brand-200/70"
                                            : "border-slate-200 bg-slate-50/60 text-slate-600 hover:border-brand-200 hover:bg-white"
                                        }`}
                                      >
                                        <span
                                          className={`h-3.5 w-3.5 rounded-full border-2 flex items-center justify-center ${
                                            selected ? "border-brand-700" : "border-slate-300"
                                          }`}
                                        >
                                          {selected && (
                                            <span className="h-1.5 w-1.5 rounded-full bg-brand-700" />
                                          )}
                                        </span>
                                        <span>{option.label}</span>
                                      </button>
                                    );
                                  })}
                                </div>
                                <FormMessage />
                              </FormItem>
                            )}
                          />

                          {/* PILIHAN MERCHANDISE TERMASUK DI TIKET (MIS. UKURAN JERSEY/KAOS) */}
                          {orderIncludedItems.length > 0 && (
                            <div className="sm:col-span-12 space-y-3 rounded-2xl border border-brand-100 bg-brand-50/40 p-3.5 sm:p-4">
                              <div className="flex items-center gap-2">
                                <Shirt
                                  className="h-4 w-4 text-brand-700 shrink-0"
                                  aria-hidden="true"
                                />
                                <p className="text-xs font-extrabold text-slate-900">
                                  Pilihan Merchandise (Termasuk di Tiket)
                                </p>
                              </div>

                              {orderIncludedItems.map((merch) => (
                                <FormField
                                  key={merch.id}
                                  control={control}
                                  name={`attendees.${index}.merchChoices.${merch.id}`}
                                  render={({ field: input }) => (
                                    <FormItem>
                                      <div className="flex flex-wrap items-center justify-between gap-2">
                                        <p className="text-xs font-bold text-slate-700">
                                          {merch.name} — {merch.variantLabel || "Varian"}
                                          {merch.required !== false && (
                                            <span className="text-rose-500"> *</span>
                                          )}
                                        </p>
                                        {merch.sizeGuide && (
                                          <SizeGuideTrigger
                                            onClick={() =>
                                              setSizeGuideState({
                                                title: merch.name,
                                                sizeGuide: merch.sizeGuide,
                                                selectedSize: input.value || "",
                                              })
                                            }
                                          />
                                        )}
                                      </div>
                                      <div
                                        role="group"
                                        aria-label={`${merch.variantLabel || "Varian"} ${merch.name} untuk Tiket ${index + 1}`}
                                        className="flex flex-wrap gap-2"
                                      >
                                        {(merch.variants || []).map((variant) => {
                                          const selected = input.value === variant;
                                          return (
                                            <button
                                              key={variant}
                                              type="button"
                                              aria-pressed={selected}
                                              onClick={() => input.onChange(variant)}
                                              className={`min-w-12 rounded-xl border px-3 py-2 text-xs font-bold transition cursor-pointer ${
                                                selected
                                                  ? "border-brand-700 bg-brand-700 text-white shadow-2xs"
                                                  : "border-slate-200 bg-white text-slate-700 hover:border-brand-300 hover:bg-brand-50 hover:text-brand-700"
                                              }`}
                                            >
                                              {variant}
                                            </button>
                                          );
                                        })}
                                      </div>
                                      {merch.sizeGuide && (
                                        <SizeGuideInlineNote
                                          sizeGuide={merch.sizeGuide}
                                          selectedSize={input.value || ""}
                                        />
                                      )}
                                      <FormMessage />
                                    </FormItem>
                                  )}
                                />
                              ))}
                            </div>
                          )}

                          {/* PERTANYAAN TAMBAHAN PESERTA (KONTAK DARURAT, INSTANSI, TIM, DLL.) */}
                          {orderAttendeeFields.length > 0 && (
                            <div className="sm:col-span-12 space-y-3 rounded-2xl border border-slate-200/80 bg-slate-50/70 p-3.5 sm:p-4">
                              <div className="flex items-center gap-2">
                                <ClipboardList
                                  className="h-4 w-4 text-brand-700 shrink-0"
                                  aria-hidden="true"
                                />
                                <p className="text-xs font-extrabold text-slate-900">
                                  Informasi Tambahan Peserta
                                </p>
                              </div>

                              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                                {orderAttendeeFields.map((customField) => (
                                  <FormField
                                    key={customField.id}
                                    control={control}
                                    name={`attendees.${index}.customAnswers.${customField.id}`}
                                    render={({ field: input }) => (
                                      <FormItem
                                        className={
                                          orderAttendeeFields.length === 1
                                            ? "sm:col-span-2"
                                            : ""
                                        }
                                      >
                                        <FormLabel className={LABEL_CLASS}>
                                          {customField.label}
                                          {customField.required && (
                                            <span className="text-rose-500"> *</span>
                                          )}
                                        </FormLabel>
                                        {customField.type === "select" &&
                                        customField.options?.length > 0 ? (
                                          <Select
                                            value={input.value || ""}
                                            onValueChange={input.onChange}
                                          >
                                            <FormControl>
                                              <SelectTrigger
                                                className={`${FIELD_CLASS} w-full`}
                                              >
                                                <SelectValue
                                                  placeholder={
                                                    customField.placeholder ||
                                                    `Pilih ${customField.label.toLowerCase()}`
                                                  }
                                                />
                                              </SelectTrigger>
                                            </FormControl>
                                            <SelectContent>
                                              {customField.options.map((opt) => (
                                                <SelectItem key={opt} value={opt}>
                                                  {opt}
                                                </SelectItem>
                                              ))}
                                            </SelectContent>
                                          </Select>
                                        ) : (
                                          <FormControl>
                                            <Input
                                              {...input}
                                              value={input.value || ""}
                                              placeholder={
                                                customField.placeholder ||
                                                `Masukkan ${customField.label.toLowerCase()}`
                                              }
                                              className={FIELD_CLASS}
                                            />
                                          </FormControl>
                                        )}
                                        <FormMessage />
                                      </FormItem>
                                    )}
                                  />
                                ))}
                              </div>
                            </div>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                  ) : (
                    <div className="rounded-2xl border border-brand-200/80 bg-brand-50/40 p-4 text-xs leading-relaxed text-brand-900">
                      <p className="font-extrabold">Pesanan Khusus Merchandise (Tanpa Tiket)</p>
                      <p className="mt-1 text-slate-600">
                        Kamu hanya memesan merchandise tanpa tiket masuk acara. Cukup lengkapi{" "}
                        <strong>Data Pemesan</strong> di atas untuk menerima invoice &amp; kode
                        pengambilan merchandise.
                      </p>
                    </div>
                  )}

                  <p className="rounded-xl bg-slate-100 px-3.5 py-2.5 text-[11px] leading-relaxed text-slate-500">
                    {fields.length > 0
                      ? "Identitas pemegang tiket digunakan untuk verifikasi saat check-in di lokasi acara. Pastikan data sesuai kartu identitas resmi."
                      : "Data pemesan digunakan untuk pengiriman invoice dan verifikasi pengambilan merchandise di booth atau pengiriman kurir."}
                  </p>
                </section>

                <aside className="lg:col-span-4">
                  <div className="lg:sticky lg:top-24 rounded-3xl border border-slate-200/80 bg-white p-6">
                    <h2 className="text-sm font-extrabold text-slate-900">Ringkasan Pesanan</h2>
                    <p className="mt-0.5 font-mono text-[11px] text-slate-400">{order.id}</p>

                    <div className="mt-4 space-y-2 border-t border-slate-100 pt-4 text-xs">
                      {Number(order.qty || 0) > 0 && (
                        <>
                          <div className="flex justify-between text-slate-500">
                            <span>{order.ticketTypeName} × {order.qty} paket</span>
                            <span className="font-semibold text-slate-700">
                              {formatRupiah(
                                order.subtotal ??
                                  order.total -
                                    Number(order.infaq || 0) -
                                    Number(order.addonsSubtotal || 0)
                              )}
                            </span>
                          </div>
                          <div className="flex justify-between text-slate-500">
                            <span>Total tiket</span>
                            <span className="font-semibold text-slate-700">{fields.length} tiket</span>
                          </div>
                        </>
                      )}
                      {Array.isArray(order.addons) && order.addons.length > 0 && (
                        <div className={`space-y-1 ${Number(order.qty || 0) > 0 ? "border-t border-slate-100 pt-2" : ""}`}>
                          <div className="flex justify-between text-slate-500">
                            <span>Merchandise Add-On</span>
                            <span className="font-semibold text-slate-700">
                              {formatRupiah(
                                order.addonsSubtotal ??
                                  order.addons.reduce(
                                    (sum, item) => sum + Number(item.price || 0) * Number(item.qty || 0),
                                    0
                                  )
                              )}
                            </span>
                          </div>
                          <ul className="space-y-0.5 text-[11px] text-slate-400">
                            {order.addons.map((item, idx) => (
                              <li key={`${item.addonId || idx}-${item.variant || ""}`}>
                                • {item.name}
                                {item.variant ? ` (${item.variant})` : ""} ×{item.qty}
                              </li>
                            ))}
                          </ul>
                        </div>
                      )}
                      {Number(order.infaq) > 0 && (
                        <div className="flex justify-between text-emerald-700">
                          <span>Infaq kebaikan</span>
                          <span className="font-bold">+{formatRupiah(order.infaq)}</span>
                        </div>
                      )}
                      <div className="flex justify-between text-slate-500">
                        <span>Biaya layanan</span>
                        <span className="font-bold text-emerald-600">Gratis</span>
                      </div>
                    </div>

                    <div className="mt-4 flex items-end justify-between border-t border-slate-100 pt-4">
                      <span className="text-xs font-bold text-slate-500">Total Pembayaran</span>
                      <span className="text-xl font-black text-brand-700">{formatRupiah(order.total)}</span>
                    </div>

                    {/* Ringkasan Data Pemesan */}
                    <div className="mt-4 space-y-1 rounded-xl border border-brand-100 bg-brand-50/50 p-3">
                      <p className="text-[11px] font-bold uppercase tracking-wider text-brand-700">
                        Data Pemesan (Invoice &amp; E-Tiket)
                      </p>
                      <p className="text-xs font-bold text-slate-800 truncate">
                        {watchedBuyer?.name || "-"}
                      </p>
                      <p className="text-[11px] text-slate-500 truncate">
                        {watchedBuyer?.email || "-"} • {watchedBuyer?.phone || "-"}
                      </p>
                    </div>

                    {/* Ringkasan Pemegang Tiket */}
                    {fields.length > 0 && (
                    <div className="mt-3 space-y-1.5 rounded-xl bg-slate-50 p-3 border border-slate-200/70">
                      <p className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
                        Pemegang Tiket
                      </p>
                      {watchedAttendees?.map((person, index) => {
                        const merchSummary = orderIncludedItems
                          .map((merch) => {
                            const val = person?.merchChoices?.[merch.id];
                            return val ? `${merch.name}: ${val}` : null;
                          })
                          .filter(Boolean);
                        return (
                          <div key={index} className="text-[11px] text-slate-600">
                            <p>
                              Tiket {index + 1}:{" "}
                              <span className="font-semibold text-slate-800">
                                {person?.name || "-"}
                              </span>
                              {" • "}
                              <span>
                                {person?.identityNumber ? identityLabel(person.identityType) : "-"}
                              </span>
                              {person?.gender ? ` • ${genderLabel(person.gender)}` : ""}
                            </p>
                            {merchSummary.length > 0 && (
                              <p className="mt-0.5 text-[10px] font-semibold text-brand-700">
                                {merchSummary.join(" • ")}
                              </p>
                            )}
                          </div>
                        );
                      })}
                    </div>
                    )}

                    <button
                      type="submit"
                      disabled={formState.isSubmitting}
                      className="mt-4 hidden lg:flex w-full items-center justify-center gap-2 rounded-2xl bg-brand-700 py-3.5 text-sm font-extrabold text-white shadow-lg shadow-brand-700/20 transition hover:bg-brand-800 active:scale-95 disabled:opacity-60 cursor-pointer"
                    >
                      <span>
                        {formState.isSubmitting
                          ? "Menyimpan..."
                          : "Lanjut ke Pembayaran"}
                      </span>
                      <Icon name="arrowRight" className="h-4 w-4" />
                    </button>

                    <Link
                      href={`/event/${event.slug}/tiket`}
                      className="mt-3 block text-center text-xs font-bold text-brand-700 hover:underline"
                    >
                      Ubah kategori tiket
                    </Link>
                  </div>
                </aside>
              </form>
            </Form>

            {/* Sticky Bottom Bar Mobile: Batas Waktu + Total Bayar + Tombol Kembali & Lanjutkan */}
            <MobileBottomBar
              priceLabel="Total Bayar"
              priceValue={formatRupiah(order.total)}
              ctaLabel={formState.isSubmitting ? "Menyimpan..." : "Lanjutkan"}
              formId="pemesan-form"
              backHref={`/event/${event.slug}/tiket`}
              disabled={formState.isSubmitting}
              expiresAt={order.expiresAt}
              onExpire={handleSessionExpire}
            />
          </>
        )}
      </main>

      <SizeGuideModal
        open={Boolean(sizeGuideState)}
        onClose={() => setSizeGuideState(null)}
        title={sizeGuideState?.title}
        sizeGuide={sizeGuideState?.sizeGuide}
        selectedSize={sizeGuideState?.selectedSize}
      />

      <SiteFooter />
    </div>
  );
}
