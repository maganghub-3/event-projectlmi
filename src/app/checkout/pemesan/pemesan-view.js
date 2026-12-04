"use client";

import { useEffect, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useForm, useFieldArray, useWatch } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import Navbar from "@/app/landing/Navbar";
import Icon from "@/app/landing/Icon";
import SiteFooter from "@/components/layout/site-footer";
import BookingSteps from "@/components/booking/booking-steps";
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
import { resolveLandingEventBySlug } from "@/lib/public-event-store";
import { getSession } from "@/lib/session";
import {
  EMPTY_ATTENDEE,
  EMPTY_BUYER,
  getLatestDraft,
  makeAttendees,
  saveAttendees,
} from "@/lib/booking-store";
import { getIdentityRule, identityLabel } from "@/constants/identity";
import {
  GENDER_OPTIONS,
  IDENTITY_OPTIONS,
  genderLabel,
  pemesanSchema,
} from "@/lib/schemas/pemesan";

const MONTH_NAMES = {
  JAN: "Januari", FEB: "Februari", MAR: "Maret", APR: "April",
  MEI: "Mei", JUN: "Juni", JUL: "Juli", AGU: "Agustus",
  SEP: "September", OKT: "Oktober", NOV: "November", DES: "Desember",
};

const FIELD_CLASS =
  "h-12 rounded-xl border-slate-200 bg-slate-50/60 focus-visible:ring-brand-200";

function formatRupiah(value) {
  return `Rp ${value.toLocaleString("id-ID")}`;
}

function IdentityFields({ control, form, prefix, currentIdentityType }) {
  const rule = getIdentityRule(currentIdentityType || "ktp");

  return (
    <>
      <FormField
        control={control}
        name={`${prefix}.identityType`}
        render={({ field: input }) => (
          <FormItem>
            <FormLabel>Tipe Identitas</FormLabel>
            <Select
              onValueChange={(nextType) => {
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
            <FormItem>
              <div className="flex items-center justify-between gap-2">
                <FormLabel>{rule.label}</FormLabel>
                {rule.exactLength ? (
                  <span
                    className={`text-[11px] font-semibold ${
                      isComplete ? "text-emerald-600" : "text-slate-400"
                    }`}
                  >
                    {currentLen}/{rule.exactLength} digit
                  </span>
                ) : (
                  <span className="text-[11px] text-slate-400">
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

  const form = useForm({
    resolver: zodResolver(pemesanSchema),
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
    Promise.resolve().then(() => {
      const draft = getLatestDraft();
      if (!draft) {
        setLoading(false);
        return;
      }

      const foundEvent = resolveLandingEventBySlug(draft.eventSlug);
      const ticketCount = draft.qty * (draft.ticketCount || 1);
      if (!foundEvent || ticketCount > Math.max(0, foundEvent.spotsLeft)) {
        setInvalid(true);
        setLoading(false);
        return;
      }

      const initialAttendees =
        draft.attendees?.length === ticketCount
          ? draft.attendees.map((person) => ({ ...EMPTY_ATTENDEE, ...person }))
          : makeAttendees(ticketCount);

      const session = getSession();
      const initialBuyer = {
        ...EMPTY_BUYER,
        ...(draft.buyer || {}),
        name: draft.buyer?.name || session?.name || "",
        email: draft.buyer?.email || session?.email || "",
      };

      reset({ buyer: initialBuyer, attendees: initialAttendees });
      setOrder(draft);
      setEvent(foundEvent);
      setLoading(false);
    });
  }, [reset]);

  const handleCopyBuyerToAttendee = (index) => {
    const buyer = form.getValues("buyer") || EMPTY_BUYER;
    form.setValue(`attendees.${index}.name`, buyer.name || "", { shouldValidate: true });
    form.setValue(`attendees.${index}.identityType`, buyer.identityType || "ktp", { shouldValidate: true });
    form.setValue(`attendees.${index}.identityNumber`, buyer.identityNumber || "", { shouldValidate: true });
    form.setValue(`attendees.${index}.email`, buyer.email || "", { shouldValidate: true });
    form.setValue(`attendees.${index}.phone`, buyer.phone || "", { shouldValidate: true });
    notify.toast(`Data pemesan disalin ke Pemegang Tiket ${index + 1}. Pilih jenis kelamin untuk melengkapi.`);
  };

  const onSubmit = (data) => {
    if (!order) return;
    saveAttendees(order.id, data.attendees, data.buyer);
    notify.success("Data pemesan dan detail pesanan tersimpan. Lanjut ke pembayaran.");
    router.push("/checkout");
  };

  return (
    <div className="min-h-screen bg-[#F7F8FC] text-slate-800 flex flex-col font-sans">
      <Navbar />

      <main className="max-w-5xl mx-auto w-full px-4 sm:px-6 py-8 pb-16">
        <nav aria-label="Breadcrumb" className="flex items-center gap-2 text-xs font-semibold text-slate-500">
          <Link href="/" className="hover:text-brand-700 transition">Beranda</Link>
          <span className="text-slate-300">/</span>
          <span className="text-slate-700">Biodata Pesanan</span>
        </nav>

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
            <Link
              href={`/event/${event.slug}/tiket`}
              className="mt-6 inline-flex items-center gap-1.5 text-xs font-bold text-brand-700 hover:underline"
            >
              <Icon name="arrowLeft" className="h-4 w-4" />
              Kembali ke Kategori Tiket
            </Link>

            <div className="mt-4">
              <BookingSteps current={2} />
            </div>

            <h1 className="mt-6 text-2xl font-black tracking-tight text-slate-900 sm:text-3xl">
              Biodata Pesanan Tiket
            </h1>
            <p className="mt-1 text-sm text-slate-500">
              Lengkapi data pemesan untuk keperluan pembayaran &amp; pengiriman e-tiket, lalu isi detail pemegang untuk setiap tiket.
            </p>

            <div className="mt-5 flex items-center gap-4 rounded-3xl border border-slate-200/80 bg-white p-4 sm:p-5">
              <div className="relative h-20 w-28 shrink-0 overflow-hidden rounded-2xl bg-slate-100">
                <Image src={event.image} alt={event.alt} fill sizes="112px" className="object-cover" />
              </div>
              <div className="min-w-0">
                <p className="text-[11px] font-bold uppercase tracking-wider text-brand-600">
                  {order.ticketTypeName} • {fields.length} tiket
                </p>
                <h2 className="mt-0.5 truncate text-base font-extrabold text-slate-900 sm:text-lg">
                  {event.title}
                </h2>
                <p className="mt-1 text-xs text-slate-500">
                  {event.day} {MONTH_NAMES[event.month] || event.month} {event.year} • {event.venue}
                </p>
              </div>
            </div>

            <Form {...form}>
              <form
                onSubmit={handleSubmit(onSubmit)}
                noValidate
                className="mt-5 grid gap-6 lg:grid-cols-12 lg:items-start"
              >
                <section className="space-y-6 lg:col-span-8">
                  {/* ==================== 1. DATA PEMESAN (1 PER TRANSAKSI) ==================== */}
                  <div className="rounded-3xl border border-brand-200/80 bg-white p-5 sm:p-6 shadow-xs">
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div>
                        <h2 className="text-base font-extrabold text-slate-900">
                          Data Pemesan
                        </h2>
                        <p className="mt-0.5 text-xs text-slate-500">
                          Data pembeli yang melakukan transaksi. Invoice, konfirmasi pesanan, dan e-tiket akan dikirim ke email &amp; WhatsApp ini.
                        </p>
                      </div>
                      <span className="shrink-0 rounded-full bg-brand-50 px-2.5 py-1 text-[10px] font-bold text-brand-700 ring-1 ring-brand-200/70">
                        1 per transaksi
                      </span>
                    </div>

                    <div className="mt-5 grid gap-4 sm:grid-cols-2">
                      <FormField
                        control={control}
                        name="buyer.name"
                        render={({ field: input }) => (
                          <FormItem className="sm:col-span-2">
                            <FormLabel>Nama Lengkap</FormLabel>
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
                          <FormItem>
                            <FormLabel>Email</FormLabel>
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
                          <FormItem>
                            <FormLabel>Nomor WhatsApp</FormLabel>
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
                        className="rounded-3xl border border-slate-200/80 bg-white p-5 sm:p-6"
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div className="flex items-center gap-2">
                            <span className="rounded-full bg-brand-50 px-2.5 py-1 text-[10px] font-bold text-brand-700">
                              Tiket {index + 1}
                            </span>
                            <h3 className="text-sm font-extrabold text-slate-900">
                              Pemegang Tiket {index + 1}
                            </h3>
                          </div>

                          <button
                            type="button"
                            onClick={() => handleCopyBuyerToAttendee(index)}
                            className="inline-flex items-center gap-1.5 rounded-xl border border-brand-200 bg-brand-50/60 px-3 py-1.5 text-[11px] font-bold text-brand-700 transition hover:bg-brand-100 cursor-pointer"
                          >
                            <Icon name="check" className="h-3.5 w-3.5" />
                            <span>Samakan dengan Data Pemesan</span>
                          </button>
                        </div>

                        <div className="mt-4 grid gap-4 sm:grid-cols-2">
                          <FormField
                            control={control}
                            name={`attendees.${index}.name`}
                            render={({ field: input }) => (
                              <FormItem className="sm:col-span-2">
                                <FormLabel>Nama Lengkap</FormLabel>
                                <FormControl>
                                  <Input {...input} placeholder="Nama lengkap pemegang tiket sesuai identitas" className={FIELD_CLASS} />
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
                          />

                          <FormField
                            control={control}
                            name={`attendees.${index}.email`}
                            render={({ field: input }) => (
                              <FormItem>
                                <FormLabel>Email</FormLabel>
                                <FormControl>
                                  <Input {...input} type="email" placeholder="nama@email.com" className={FIELD_CLASS} />
                                </FormControl>
                                <FormMessage />
                              </FormItem>
                            )}
                          />

                          <FormField
                            control={control}
                            name={`attendees.${index}.phone`}
                            render={({ field: input }) => (
                              <FormItem>
                                <FormLabel>Nomor WhatsApp</FormLabel>
                                <FormControl>
                                  <Input {...input} inputMode="tel" placeholder="08xx-xxxx-xxxx" className={FIELD_CLASS} />
                                </FormControl>
                                <FormMessage />
                              </FormItem>
                            )}
                          />

                          <FormField
                            control={control}
                            name={`attendees.${index}.gender`}
                            render={({ field: input }) => (
                              <FormItem className="sm:col-span-2">
                                <FormLabel>Jenis Kelamin</FormLabel>
                                <FormControl>
                                  <div className="grid grid-cols-2 gap-3">
                                    {GENDER_OPTIONS.map((option) => {
                                      const selected = input.value === option.value;
                                      return (
                                        <button
                                          key={option.value}
                                          type="button"
                                          aria-pressed={selected}
                                          onClick={() => input.onChange(option.value)}
                                          className={`flex h-12 items-center justify-center gap-2 rounded-xl border text-xs font-bold transition cursor-pointer ${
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
                                </FormControl>
                                <FormMessage />
                              </FormItem>
                            )}
                          />
                        </div>
                      </div>
                    ))}
                  </div>

                  <p className="rounded-xl bg-slate-100 px-3.5 py-2.5 text-[11px] leading-relaxed text-slate-500">
                    Identitas pemegang tiket digunakan untuk verifikasi saat check-in di lokasi acara. Pastikan data sesuai kartu identitas resmi.
                  </p>

                  <button
                    type="submit"
                    disabled={formState.isSubmitting}
                    className="w-full rounded-2xl bg-brand-700 py-4 text-sm font-extrabold text-white shadow-lg shadow-brand-700/20 transition hover:bg-brand-800 active:scale-95 disabled:opacity-60 cursor-pointer"
                  >
                    {formState.isSubmitting
                      ? "Menyimpan..."
                      : "Lanjut ke Pembayaran"}
                  </button>
                </section>

                <aside className="lg:col-span-4">
                  <div className="lg:sticky lg:top-24 rounded-3xl border border-slate-200/80 bg-white p-6">
                    <h2 className="text-sm font-extrabold text-slate-900">Ringkasan Pesanan</h2>
                    <p className="mt-0.5 font-mono text-[11px] text-slate-400">{order.id}</p>

                    <div className="mt-4 space-y-2 border-t border-slate-100 pt-4 text-xs">
                      <div className="flex justify-between text-slate-500">
                        <span>{order.ticketTypeName} × {order.qty} paket</span>
                        <span className="font-semibold text-slate-700">
                          {formatRupiah(order.subtotal ?? (order.total - Number(order.infaq || 0)))}
                        </span>
                      </div>
                      <div className="flex justify-between text-slate-500">
                        <span>Total tiket</span>
                        <span className="font-semibold text-slate-700">{fields.length} tiket</span>
                      </div>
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
                    <div className="mt-3 space-y-1.5 rounded-xl bg-slate-50 p-3 border border-slate-200/70">
                      <p className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
                        Pemegang Tiket
                      </p>
                      {watchedAttendees?.map((person, index) => (
                        <p key={index} className="text-[11px] text-slate-600">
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
                      ))}
                    </div>

                    <Link
                      href={`/event/${event.slug}/tiket`}
                      className="mt-4 block text-center text-xs font-bold text-brand-700 hover:underline"
                    >
                      Ubah kategori tiket
                    </Link>
                  </div>
                </aside>
              </form>
            </Form>
          </>
        )}
      </main>

      <SiteFooter />
    </div>
  );
}
