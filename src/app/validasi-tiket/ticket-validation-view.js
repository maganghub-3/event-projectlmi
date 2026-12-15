"use client";

import { useRef, useState } from "react";
import Link from "next/link";
import {
  AlertCircle,
  ArrowLeft,
  BadgeCheck,
  Calendar,
  CheckCircle2,
  Clock,
  Hash,
  Mail,
  MapPin,
  RotateCcw,
  SearchCheck,
  ShieldCheck,
  Ticket,
  User,
  XCircle,
} from "lucide-react";
import Navbar from "@/app/landing/Navbar";
import SiteFooter from "@/components/layout/site-footer";
import Button from "@/components/ui/button";
import { BRAND } from "@/constants/brand";
import { verifyTicketAuthenticity } from "@/features/tickets/validation-api";

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const STATUS_PRESENTATION = {
  VALID: {
    icon: CheckCircle2,
    badge: "Asli & Valid",
    title: "Tiket Asli & Terverifikasi",
    description:
      "Tiket ini terdaftar resmi di sistem LMI Event dan aktif untuk digunakan pada hari pelaksanaan acara.",
    containerClass: "border-emerald-200 bg-emerald-50/60",
    iconWrapClass: "bg-emerald-100 text-emerald-700",
    badgeClass: "border-emerald-200 bg-emerald-100 text-emerald-900",
    titleClass: "text-emerald-950",
  },
  TERPAKAI: {
    icon: BadgeCheck,
    badge: "Sudah Digunakan",
    title: "Tiket Asli — Sudah Digunakan",
    description:
      "Tiket ini terdaftar resmi di sistem LMI Event, namun sudah pernah dipindai / digunakan untuk masuk acara.",
    containerClass: "border-brand-200 bg-brand-50/60",
    iconWrapClass: "bg-brand-100 text-brand-700",
    badgeClass: "border-brand-200 bg-brand-100 text-brand-900",
    titleClass: "text-brand-950",
  },
  MENUNGGU_PEMBAYARAN: {
    icon: Clock,
    badge: "Menunggu Pembayaran",
    title: "Pesanan Ditemukan — Belum Lunas",
    description:
      "ID Pesanan ditemukan di sistem, namun pembayaran belum terselesaikan sehingga e-ticket belum aktif digunakan.",
    containerClass: "border-amber-200 bg-amber-50/70",
    iconWrapClass: "bg-amber-100 text-amber-700",
    badgeClass: "border-amber-200 bg-amber-100 text-amber-900",
    titleClass: "text-amber-950",
  },
  DIBATALKAN: {
    icon: XCircle,
    badge: "Tidak Berlaku",
    title: "Tiket Tidak Berlaku (Dibatalkan)",
    description:
      "Pesanan atau tiket ini telah dibatalkan atau kedaluwarsa dan tidak dapat digunakan untuk masuk acara.",
    containerClass: "border-rose-200 bg-rose-50/60",
    iconWrapClass: "bg-rose-100 text-rose-700",
    badgeClass: "border-rose-200 bg-rose-100 text-rose-900",
    titleClass: "text-rose-950",
  },
};



export default function TicketValidationView() {
  const [orderId, setOrderId] = useState("");
  const [email, setEmail] = useState("");
  const [fieldErrors, setFieldErrors] = useState({ orderId: "", email: "" });
  const [submitError, setSubmitError] = useState("");
  const [checking, setChecking] = useState(false);
  const [result, setResult] = useState(null);
  const busyRef = useRef(false);

  const handleReset = () => {
    setOrderId("");
    setEmail("");
    setFieldErrors({ orderId: "", email: "" });
    setSubmitError("");
    setResult(null);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (busyRef.current) return;

    const cleanOrderId = orderId.trim();
    const cleanEmail = email.trim().toLowerCase();

    const nextErrors = { orderId: "", email: "" };
    if (!cleanOrderId) {
      nextErrors.orderId = "ID Pesanan wajib diisi.";
    } else if (cleanOrderId.length < 3) {
      nextErrors.orderId = "ID Pesanan terlalu pendek.";
    }

    if (!cleanEmail) {
      nextErrors.email = "Alamat email pemesan wajib diisi.";
    } else if (!EMAIL_PATTERN.test(cleanEmail)) {
      nextErrors.email = "Format alamat email tidak valid.";
    }

    setFieldErrors(nextErrors);
    setSubmitError("");

    if (nextErrors.orderId || nextErrors.email) {
      return;
    }

    busyRef.current = true;
    setChecking(true);
    setResult(null);

    try {
      const verification = await verifyTicketAuthenticity({
        orderId: cleanOrderId,
        email: cleanEmail,
      });
      setResult(verification);
    } catch (err) {
      setSubmitError(
        err?.message || "Gagal memeriksa keaslian tiket. Silakan coba lagi."
      );
    } finally {
      busyRef.current = false;
      setChecking(false);
    }
  };

  const statusUI = result?.found
    ? STATUS_PRESENTATION[result.statusTiket] || STATUS_PRESENTATION.VALID
    : null;
  const StatusIcon = statusUI?.icon || CheckCircle2;

  return (
    <div className="min-h-screen bg-white text-slate-800 flex flex-col font-sans overflow-x-clip">
      <Navbar />

      <main className="flex-1 min-w-0">
        {/* 1. HERO HEADER */}
        <section className="bg-white border-b border-slate-200/80 py-12 sm:py-16">
          <div className="max-w-3xl mx-auto px-4 sm:px-6 space-y-5">
            <Link
              href="/landing"
              className="inline-flex items-center gap-1.5 text-xs font-bold text-brand-700 hover:text-brand-800 hover:underline"
            >
              <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Kembali ke Beranda</span>
            </Link>

            <div className="space-y-3 text-center">
              

              <h1 className="text-2xl sm:text-4xl font-black tracking-tight text-slate-900">
                Validasi Keaslian Tiket
              </h1>
              <p className="mx-auto max-w-2xl text-xs sm:text-sm leading-relaxed text-slate-600">
                Pastikan e-ticket yang kamu miliki terdaftar resmi di sistem{" "}
                <strong>{BRAND.name}</strong> dengan memasukkan ID Pesanan dan
                alamat email yang digunakan saat pemesanan.
              </p>
            </div>
          </div>
        </section>

        {/* 2. FORM VALIDASI & HASIL */}
        <section className="max-w-3xl mx-auto px-4 sm:px-6 py-10 sm:py-12 space-y-6">
          <form
            onSubmit={handleSubmit}
            noValidate
            className="rounded-3xl border border-slate-200/90 bg-white p-5 sm:p-7 shadow-xs space-y-5"
          >
            <div className="flex items-center gap-2.5 border-b border-slate-100 pb-4">
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-brand-50 text-brand-700 border border-brand-100">
                <Ticket className="h-5 w-5" aria-hidden="true" />
              </span>
              <div>
                <h2 className="text-base font-extrabold text-slate-900">
                  Cek Keaslian E-Ticket
                </h2>
                <p className="text-xs text-slate-500">
                  Masukkan ID Pesanan dan email pemesan yang sesuai.
                </p>
              </div>
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              {/* Input ID Pesanan */}
              <div className="space-y-1.5">
                <label
                  htmlFor="validasi-order-id"
                  className="block text-xs font-bold text-slate-700"
                >
                  ID Pesanan <span className="text-rose-600">*</span>
                </label>
                <div className="relative">
                  <Hash
                    aria-hidden="true"
                    className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400"
                  />
                  <input
                    id="validasi-order-id"
                    name="orderId"
                    type="text"
                    autoComplete="off"
                    value={orderId}
                    disabled={checking}
                    onChange={(e) => {
                      setOrderId(e.target.value);
                      if (fieldErrors.orderId) {
                        setFieldErrors((prev) => ({ ...prev, orderId: "" }));
                      }
                    }}
                    placeholder="Contoh: ORD-20260412-001"
                    aria-invalid={Boolean(fieldErrors.orderId)}
                    className={`h-11 w-full rounded-xl border bg-white pl-10 pr-3.5 text-base sm:text-sm font-semibold text-slate-900 placeholder:font-normal placeholder:text-slate-400 outline-none transition focus:ring-2 ${
                      fieldErrors.orderId
                        ? "border-rose-400 focus:border-rose-500 focus:ring-rose-500/20"
                        : "border-slate-300 focus:border-brand-600 focus:ring-brand-600/20"
                    } disabled:bg-slate-50 disabled:text-slate-500`}
                  />
                </div>
                {fieldErrors.orderId && (
                  <p className="text-[11px] font-semibold text-rose-600">
                    {fieldErrors.orderId}
                  </p>
                )}
              </div>

              {/* Input Email Pemesan */}
              <div className="space-y-1.5">
                <label
                  htmlFor="validasi-email"
                  className="block text-xs font-bold text-slate-700"
                >
                  Email Pemesan <span className="text-rose-600">*</span>
                </label>
                <div className="relative">
                  <Mail
                    aria-hidden="true"
                    className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400"
                  />
                  <input
                    id="validasi-email"
                    name="email"
                    type="email"
                    inputMode="email"
                    autoComplete="email"
                    value={email}
                    disabled={checking}
                    onChange={(e) => {
                      setEmail(e.target.value);
                      if (fieldErrors.email) {
                        setFieldErrors((prev) => ({ ...prev, email: "" }));
                      }
                    }}
                    placeholder="Contoh: nama@email.com"
                    aria-invalid={Boolean(fieldErrors.email)}
                    className={`h-11 w-full rounded-xl border bg-white pl-10 pr-3.5 text-base sm:text-sm font-medium text-slate-900 placeholder:text-slate-400 outline-none transition focus:ring-2 ${
                      fieldErrors.email
                        ? "border-rose-400 focus:border-rose-500 focus:ring-rose-500/20"
                        : "border-slate-300 focus:border-brand-600 focus:ring-brand-600/20"
                    } disabled:bg-slate-50 disabled:text-slate-500`}
                  />
                </div>
                {fieldErrors.email && (
                  <p className="text-[11px] font-semibold text-rose-600">
                    {fieldErrors.email}
                  </p>
                )}
              </div>
            </div>

            {submitError && (
              <div
                role="alert"
                className="flex items-start gap-2 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs font-semibold text-rose-700"
              >
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
                <span>{submitError}</span>
              </div>
            )}

            <div className="flex flex-col gap-2.5 pt-1 sm:flex-row sm:items-center sm:justify-end">
              {(result || orderId || email) && (
                <Button
                  type="button"
                  variant="outline"
                  size="md"
                  rounded="xl"
                  disabled={checking}
                  onClick={handleReset}
                  leftIcon={<RotateCcw className="h-4 w-4" aria-hidden="true" />}
                  className="w-full justify-center hover:translate-y-0 sm:w-auto"
                >
                  Reset
                </Button>
              )}
              <Button
                type="submit"
                variant="primary"
                size="md"
                rounded="xl"
                isLoading={checking}
                disabled={checking}
                leftIcon={<SearchCheck className="h-4 w-4" aria-hidden="true" />}
                className="w-full justify-center hover:translate-y-0 sm:w-auto"
              >
                {checking ? "Memeriksa Tiket..." : "Cek Keaslian Tiket"}
              </Button>
            </div>
          </form>

          {/* 3. HASIL VALIDASI */}
          {result && (
            <div aria-live="polite">
              {result.found && statusUI ? (
                <div
                  className={`rounded-3xl border p-5 sm:p-6 space-y-5 ${statusUI.containerClass}`}
                >
                  <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                    <div className="flex items-start gap-3">
                      <span
                        className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl ${statusUI.iconWrapClass}`}
                      >
                        <StatusIcon className="h-6 w-6" aria-hidden="true" />
                      </span>
                      <div className="space-y-1">
                        <h3
                          className={`text-base sm:text-lg font-extrabold ${statusUI.titleClass}`}
                        >
                          {statusUI.title}
                        </h3>
                        <p className="text-xs leading-relaxed text-slate-700">
                          {statusUI.description}
                        </p>
                      </div>
                    </div>
                    <span
                      className={`inline-flex w-fit shrink-0 items-center rounded-full border px-3 py-1 text-xs font-extrabold ${statusUI.badgeClass}`}
                    >
                      {statusUI.badge}
                    </span>
                  </div>

                  {/* Detail Tiket Terverifikasi */}
                  <div className="rounded-2xl border border-slate-200/80 bg-white p-4 sm:p-5 space-y-4">
                    <dl className="grid grid-cols-1 gap-4 text-xs sm:grid-cols-2">
                      <div>
                        <dt className="font-semibold text-slate-500">ID Pesanan</dt>
                        <dd className="mt-0.5 font-mono font-extrabold text-slate-900 break-all">
                          {result.nomorPesanan}
                        </dd>
                      </div>
                      <div>
                        <dt className="font-semibold text-slate-500">Nama Event</dt>
                        <dd className="mt-0.5 font-extrabold text-slate-900">
                          {result.namaEvent}
                        </dd>
                      </div>
                      <div>
                        <dt className="font-semibold text-slate-500">
                          Kategori &amp; Jumlah Tiket
                        </dt>
                        <dd className="mt-0.5 font-bold text-slate-900">
                          {result.kategoriTiket} · {result.jumlahTiket} tiket
                        </dd>
                      </div>
                      <div>
                        <dt className="font-semibold text-slate-500">Nama Pemesan</dt>
                        <dd className="mt-0.5 inline-flex items-center gap-1.5 font-bold text-slate-900">
                          <User className="h-3.5 w-3.5 text-brand-600" aria-hidden="true" />
                          <span>{result.namaPemesan}</span>
                        </dd>
                      </div>
                      <div>
                        <dt className="font-semibold text-slate-500">Tanggal Acara</dt>
                        <dd className="mt-0.5 inline-flex items-center gap-1.5 font-bold text-slate-900">
                          <Calendar className="h-3.5 w-3.5 text-brand-600" aria-hidden="true" />
                          <span>{result.tanggalEvent}</span>
                        </dd>
                      </div>
                      <div>
                        <dt className="font-semibold text-slate-500">Lokasi Acara</dt>
                        <dd className="mt-0.5 inline-flex items-start gap-1.5 font-bold text-slate-900">
                          <MapPin className="mt-0.5 h-3.5 w-3.5 shrink-0 text-brand-600" aria-hidden="true" />
                          <span>{result.lokasiEvent}</span>
                        </dd>
                      </div>
                    </dl>

                    {Array.isArray(result.tiketList) && result.tiketList.length > 0 && (
                      <div className="border-t border-slate-100 pt-3.5 space-y-2">
                        <p className="text-[11px] font-extrabold uppercase tracking-wider text-slate-500">
                          Daftar Tiket dalam Pesanan
                        </p>
                        <div className="space-y-2">
                          {result.tiketList.map((item) => {
                            const itemMeta =
                              STATUS_PRESENTATION[item.status] ||
                              STATUS_PRESENTATION.VALID;
                            return (
                              <div
                                key={item.kode}
                                className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-200/80 bg-slate-50/70 px-3.5 py-2.5 text-xs"
                              >
                                <div className="min-w-0">
                                  <p className="font-mono font-bold text-slate-900 break-all">
                                    {item.kode}
                                  </p>
                                  <p className="text-[11px] text-slate-600">
                                    Pemegang: {item.namaPemegang}
                                  </p>
                                </div>
                                <span
                                  className={`rounded-full border px-2.5 py-0.5 text-[10px] font-extrabold ${itemMeta.badgeClass}`}
                                >
                                  {itemMeta.badge}
                                </span>
                              </div>
                            );
                          })}
                        </div>
                      </div>
                    )}
                  </div>
                </div>
              ) : (
                <div className="rounded-3xl border border-rose-200 bg-rose-50/60 p-5 sm:p-6 space-y-4">
                  <div className="flex items-start gap-3">
                    <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-rose-100 text-rose-700">
                      <AlertCircle className="h-6 w-6" aria-hidden="true" />
                    </span>
                    <div className="space-y-1">
                      <h3 className="text-base sm:text-lg font-extrabold text-rose-950">
                        Tiket Tidak Ditemukan
                      </h3>
                      <p className="text-xs leading-relaxed text-rose-900/90">
                        {result.message}
                      </p>
                    </div>
                  </div>

                  <div className="rounded-2xl border border-rose-200/80 bg-white p-4 text-xs text-slate-600 space-y-1.5">
                    <p className="font-bold text-slate-900">Tips pengecekan:</p>
                    <ul className="list-disc pl-4 space-y-1">
                      <li>
                        Periksa kembali penulisan ID Pesanan (termasuk tanda hubung
                        atau angka) agar tidak ada spasi tambahan.
                      </li>
                      <li>
                        Pastikan email yang dimasukkan sama dengan email penerima
                        e-ticket saat transaksi.
                      </li>
                      <li>
                        Jika kamu yakin tiket sudah lunas namun belum terbaca,
                        hubungi tim dukungan kami.
                      </li>
                    </ul>
                    <div className="pt-2">
                      <Button
                        href="/hubungi-kami"
                        variant="outline"
                        size="sm"
                        rounded="xl"
                      >
                        Hubungi Tim Bantuan
                      </Button>
                    </div>
                  </div>
                </div>
              )}
            </div>
          )}

        </section>
      </main>

      <SiteFooter />
    </div>
  );
}
