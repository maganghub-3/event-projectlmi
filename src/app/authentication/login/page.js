"use client";

import { useEffect, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import {
  ArrowLeft,
  ArrowRight,
  BarChart3,
  Building2,
  Eye,
  EyeOff,
  Lock,
  Mail,
  QrCode,
  Shield,
  ShieldCheck,
  User,
} from "lucide-react";
import Button from "@/components/ui/button";
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import notify from "@/lib/sweetalert";
import { getHomePath, safeRedirect } from "@/lib/auth-utils";
import { saveSession } from "@/lib/session";
import { clearToken, setToken } from "@/lib/authClient";
import { loginSchema } from "@/lib/schemas/auth";
import { BRAND } from "@/constants/brand";

const COMPANY_PHOTO = "/images/example.jpg";

const EXAMPLE_ACCOUNTS = [
  {
    email: "user@lmi.id",
    password: "pembeli123",
    name: "Pembeli Contoh",
    label: "Pembeli",
    role: "buyer",
    icon: User,
  },
  {
    email: "eo@lmi.id",
    password: "eo12345",
    name: "EO Contoh LMI",
    label: "EO Mitra",
    role: "organizer",
    penyelenggaraId: "pen-1",
    organizer: { status: "approved" },
    icon: Building2,
  },
  {
    email: "admin@lmi.id",
    password: "admin123",
    name: "Super Admin Contoh",
    label: "Super Admin",
    role: "super_admin",
    icon: Shield,
  },
];

const SHOWCASE_SLIDES = [
  {
    title: "Tiket Resmi Terenkripsi",
    description:
      "Setiap e-ticket dilengkapi kode QR unik anti-duplikasi yang langsung terhubung ke akun pembeli.",
    icon: ShieldCheck,
  },
  {
    title: "Gate Check-in Instan",
    description:
      "Validasi kehadiran peserta cepat di pintu masuk acara tanpa antrean panjang yang menghambat jalannya event.",
    icon: QrCode,
  },
  {
    title: "Pantauan Penjualan Real-Time",
    description:
      "Kelola kuota tiket, transaksi pembayaran, dan laporan performa acara secara transparan dalam satu panel.",
    icon: BarChart3,
  },
];

function getExampleLogin(email, password) {
  const account = EXAMPLE_ACCOUNTS.find(
    (item) => item.email === email && item.password === password
  );
  if (!account) return null;
  return {
    user: {
      id: `contoh-${account.role}`,
      name: account.name,
      email: account.email,
      roles: [account.role],
      ...(account.penyelenggaraId
        ? { penyelenggaraId: account.penyelenggaraId }
        : {}),
      ...(account.organizer ? { organizer: account.organizer } : {}),
      demo: true,
    },
    token: null,
  };
}

function mapPeranToRole(peran) {
  if (peran === "SUPER_ADMIN") return "super_admin";
  if (peran === "ADMIN_EVENT") return "organizer";
  return "buyer";
}

async function loginWithPassword(email, password) {
  let response;
  try {
    response = await fetch("/api/login", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      credentials: "include",
      body: JSON.stringify({ email, password }),
    });
  } catch {
    const fallback = getExampleLogin(email, password);
    if (fallback) return fallback;
    throw new Error(
      "Tidak dapat terhubung ke server login. Periksa koneksi atau coba lagi."
    );
  }

  let result = {};
  try {
    result = await response.json();
  } catch {
    /* Respons tanpa JSON: gunakan pesan umum. */
  }

  // Jika database belum terhubung (503), izinkan fallback akun contoh untuk testing UI.
  if (response.status === 503) {
    const fallback = getExampleLogin(email, password);
    if (fallback) return fallback;
    throw new Error(
      result.error ||
        "Database belum tersambung. Gunakan salah satu akun testing di bawah untuk mencoba UI."
    );
  }

  if (!response.ok) {
    throw new Error(
      result.error || "Email atau kata sandi tidak cocok. Silakan periksa kembali."
    );
  }

  const role = mapPeranToRole(result.peran);
  return {
    token: result.token || null,
    user: {
      id: result.id,
      name: result.nama,
      email: result.email,
      penyelenggaraId: result.penyelenggaraId ?? null,
      peran: result.peran,
      roles: [role],
    },
  };
}

function BrandShowcasePanel() {
  const [activeSlide, setActiveSlide] = useState(0);
  const [paused, setPaused] = useState(false);

  useEffect(() => {
    if (paused) return;
    const timer = setInterval(() => {
      setActiveSlide((prev) => (prev + 1) % SHOWCASE_SLIDES.length);
    }, 4500);
    return () => clearInterval(timer);
  }, [paused]);

  const currentSlide = SHOWCASE_SLIDES[activeSlide];
  const SlideIcon = currentSlide.icon;

  return (
    <aside
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
      className="relative hidden overflow-hidden bg-slate-950 lg:flex lg:flex-col lg:justify-between lg:p-12 xl:p-14"
    >
      {/* Background Photo + Ken Burns Slow Motion */}
      <div className="absolute inset-0 overflow-hidden">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={COMPANY_PHOTO}
          alt="Suasana event kolaborasi"
          className="h-full w-full object-cover opacity-35 animate-ken-burns"
          onError={(e) => {
            e.currentTarget.style.display = "none";
          }}
        />
        <div className="absolute inset-0 bg-linear-to-br from-slate-950/95 via-brand-900/90 to-brand-700/80" />
        {/* Subtle geometric dot grid */}
        <div
          className="absolute inset-0 opacity-20"
          style={{
            backgroundImage:
              "radial-gradient(circle at 1px 1px, rgba(255,255,255,0.45) 1px, transparent 0)",
            backgroundSize: "24px 24px",
          }}
        />
        {/* Ambient glowing orbs */}
        <div className="pointer-events-none absolute -top-24 -left-24 h-80 w-80 rounded-full bg-brand-500/30 blur-3xl animate-pulse-glow" />
        <div className="pointer-events-none absolute -bottom-28 -right-20 h-96 w-96 rounded-full bg-indigo-400/20 blur-3xl animate-pulse-glow" />
      </div>

     

      {/* Center Animated Brand Logo Showcase */}
      <div className="relative z-10 my-auto flex flex-col items-center py-10 text-center">
        <div className="relative flex h-72 w-72 items-center justify-center">
          {/* Ambient radial glow behind logo */}
          <div className="pointer-events-none absolute h-52 w-52 rounded-full bg-brand-400/35 blur-3xl animate-pulse-glow" />

          {/* Outer rotating orbital ring */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 rounded-full border border-white/15 animate-orbit-slow"
          >
            <span className="absolute -top-1.5 left-1/2 h-3 w-3 -translate-x-1/2 rounded-full bg-white shadow-[0_0_14px_rgba(255,255,255,0.9)]" />
            <span className="absolute bottom-5 right-5 h-2 w-2 rounded-full bg-brand-300/90" />
          </div>

          {/* Inner counter-rotating dashed ring */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-6 rounded-full border border-dashed border-white/25 animate-orbit-reverse"
          >
            <span className="absolute top-1/2 -left-1.5 h-2.5 w-2.5 -translate-y-1/2 rounded-full bg-emerald-300 shadow-[0_0_12px_rgba(110,231,183,0.85)]" />
          </div>

          {/* Floating Glass Emblem with Logo + Light Sheen */}
          <Link
            href="/"
            aria-label={BRAND.name}
            className="group relative flex h-44 w-44 items-center justify-center overflow-hidden rounded-[2.25rem] border border-white/25 bg-white/12 p-6 shadow-2xl backdrop-blur-xl transition-transform duration-500 hover:scale-105 animate-float"
          >
            {/* Periodic diagonal light sweep */}
            <span
              aria-hidden="true"
              className="pointer-events-none absolute inset-y-0 w-16 bg-linear-to-r from-transparent via-white/30 to-transparent animate-logo-sheen"
            />
            <Image
              src="/images/lmi-logo.png"
              alt={BRAND.name}
              width={180}
              height={88}
              priority
              className="relative z-10 h-auto w-full object-contain drop-shadow-[0_8px_20px_rgba(15,23,42,0.45)] transition-transform duration-500 group-hover:scale-105"
            />
          </Link>
        </div>

        <p className="mt-4 max-w-sm text-lg font-bold leading-snug tracking-tight text-white/95">
          {BRAND.tagline}
        </p>
        <div className="mt-3 h-1 w-12 rounded-full bg-linear-to-r from-brand-300 to-emerald-300 opacity-80" />
      </div>

      {/* Bottom Auto-Rotating Feature Highlights */}
      <div className="relative z-10 space-y-4">
        <div
          key={activeSlide}
          className="rounded-2xl border border-white/15 bg-white/8 p-4 backdrop-blur-md animate-fade-up"
        >
          <div className="flex items-start gap-3.5">
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-white/15 text-white">
              <SlideIcon className="h-5 w-5" />
            </span>
            <div className="min-w-0">
              <h3 className="text-sm font-bold text-white">
                {currentSlide.title}
              </h3>
              <p className="mt-1 text-xs leading-relaxed text-white/75">
                {currentSlide.description}
              </p>
            </div>
          </div>
        </div>

        {/* Slide Selector + Animated Progress Bars */}
        <div className="grid grid-cols-3 gap-2">
          {SHOWCASE_SLIDES.map((slide, index) => {
            const isActive = index === activeSlide;
            return (
              <button
                key={slide.title}
                type="button"
                onClick={() => setActiveSlide(index)}
                aria-label={slide.title}
                className="group py-1.5 text-left focus:outline-none"
              >
                <div className="h-1 w-full overflow-hidden rounded-full bg-white/20">
                  {isActive && !paused && (
                    <div
                      key={`bar-${activeSlide}`}
                      className="h-full w-full rounded-full bg-white animate-slide-progress"
                    />
                  )}
                  {isActive && paused && (
                    <div className="h-full w-full rounded-full bg-white" />
                  )}
                </div>
                <span
                  className={`mt-1.5 block truncate text-[11px] font-semibold transition-colors ${
                    isActive
                      ? "text-white"
                      : "text-white/50 group-hover:text-white/80"
                  }`}
                >
                  {slide.title}
                </span>
              </button>
            );
          })}
        </div>
      </div>
    </aside>
  );
}

export default function LoginPage() {
  const router = useRouter();
  const [showPassword, setShowPassword] = useState(false);
  const [authError, setAuthError] = useState("");
  const [forgotOpen, setForgotOpen] = useState(false);
  const [forgotEmail, setForgotEmail] = useState("");
  const [forgotSubmitting, setForgotSubmitting] = useState(false);

  const form = useForm({
    resolver: zodResolver(loginSchema),
    defaultValues: {
      email: "",
      password: "",
      rememberMe: false,
    },
  });

  const onSubmit = async (values) => {
    setAuthError("");
    const cleanEmail = values.email.trim().toLowerCase();

    try {
      const { user, token } = await loginWithPassword(
        cleanEmail,
        values.password
      );
      saveSession(user, { remember: values.rememberMe });
      if (token) setToken(token, { remember: values.rememberMe });
      else clearToken();
      notify.toast("Login berhasil!");
      const redirect = new URLSearchParams(window.location.search).get(
        "redirect"
      );
      router.push(safeRedirect(redirect, getHomePath(user)));
    } catch (err) {
      setAuthError(
        err?.message ||
          "Email atau kata sandi tidak cocok. Silakan periksa kembali."
      );
    }
  };

  const handleForgotPassword = () => {
    setForgotEmail(form.getValues("email")?.trim() || "");
    setForgotOpen(true);
  };

  const handleSubmitForgotPassword = async (e) => {
    e.preventDefault();
    const cleanEmail = forgotEmail.trim().toLowerCase();
    if (!cleanEmail) {
      notify.error("Masukkan alamat email akun Anda terlebih dahulu.");
      return;
    }

    setForgotSubmitting(true);
    try {
      const response = await fetch("/api/auth/forgot-password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: cleanEmail }),
      });
      const result = await response.json().catch(() => ({}));
      if (!response.ok) {
        throw new Error(result.error || "Gagal memproses permintaan reset kata sandi.");
      }
      setForgotOpen(false);
      notify.success(
        result.message || "Jika email terdaftar, instruksi reset kata sandi telah dikirim."
      );
    } catch (err) {
      notify.error(err?.message || "Gagal memproses permintaan reset kata sandi.");
    } finally {
      setForgotSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-white lg:grid lg:grid-cols-[1.08fr_1fr]">
      {/* Panel Kiri: Animated Brand Logo Showcase (Desktop) */}
      <BrandShowcasePanel />

      {/* Panel Kanan: Form Login */}
      <main className="relative flex min-h-screen flex-col overflow-hidden bg-white">
        {/* Subtle ambient tint di sudut kanan atas */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -top-28 -right-28 h-72 w-72 rounded-full bg-brand-100/60 blur-3xl"
        />

        {/* Banner ringkas khusus layar mobile */}
        <div className="relative flex items-center justify-between bg-linear-to-r from-slate-950 via-brand-900 to-brand-700 px-6 py-4 text-white lg:hidden">
          <Link href="/" className="inline-flex items-center gap-2">
            <Image
              src="/images/lmi-logo.png"
              alt={BRAND.name}
              width={112}
              height={52}
              className="h-auto w-28"
            />
          </Link>
          <span className="inline-flex items-center gap-1.5 rounded-full bg-white/15 px-3 py-1 text-[11px] font-semibold backdrop-blur-sm">
            <ShieldCheck className="h-3.5 w-3.5 text-emerald-300" />
            Tiket Resmi
          </span>
        </div>

        {/* Top Navigation Back Link */}
        <div className="relative z-10 px-6 pt-6 sm:px-12">
          <Link
            href="/"
            className="group inline-flex items-center gap-2 text-xs sm:text-sm font-semibold text-slate-500 transition hover:text-brand-700"
          >
            <ArrowLeft className="h-4 w-4 transition-transform duration-200 group-hover:-translate-x-1" />
            <span>Kembali ke beranda</span>
          </Link>
        </div>

        {/* Form Container */}
        <div className="relative z-10 mx-auto my-auto w-full max-w-md px-6 py-8 sm:px-8">
          {/* Header dengan Staggered Entrance */}
          <div className="animate-fade-up" style={{ animationDelay: "0ms" }}>
            <div className="mb-6 hidden lg:block">
              <Image
                src="/images/LMIbiru.png"
                alt={BRAND.name}
                width={132}
                height={56}
                className="h-auto w-32"
              />
            </div>

            <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-slate-900">
              Selamat datang kembali
            </h1>
            <p className="mt-2 text-sm leading-relaxed text-slate-500">
              Masuk ke akun {BRAND.name} untuk mengelola tiket, pesanan, atau acara Anda.
            </p>
          </div>

          <Form {...form}>
            <form
              onSubmit={form.handleSubmit(onSubmit)}
              noValidate
              className="mt-7 space-y-4 animate-fade-up"
              style={{ animationDelay: "90ms" }}
            >
              {/* Input Email */}
              <FormField
                control={form.control}
                name="email"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel className="text-xs font-bold uppercase tracking-wider text-slate-600">
                      Alamat Email
                    </FormLabel>
                    <div className="group relative">
                      <Mail className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400 transition-colors group-focus-within:text-brand-600" />
                      <FormControl>
                        <Input
                          type="email"
                          inputMode="email"
                          autoComplete="email"
                          autoFocus
                          placeholder="nama@email.com"
                          className="h-12 rounded-xl border-slate-200 bg-slate-50/50 pl-10 pr-4 text-sm shadow-none transition-all focus-visible:border-brand-500 focus-visible:bg-white focus-visible:ring-4 focus-visible:ring-brand-100"
                          {...field}
                          onChange={(e) => {
                            field.onChange(e);
                            if (authError) setAuthError("");
                          }}
                        />
                      </FormControl>
                    </div>
                    <FormMessage />
                  </FormItem>
                )}
              />

              {/* Input Password */}
              <FormField
                control={form.control}
                name="password"
                render={({ field }) => (
                  <FormItem>
                    <div className="flex items-center justify-between">
                      <FormLabel className="text-xs font-bold uppercase tracking-wider text-slate-600">
                        Kata Sandi
                      </FormLabel>
                      <button
                        type="button"
                        onClick={handleForgotPassword}
                        className="text-xs font-bold text-brand-600 transition hover:text-brand-700"
                      >
                        Lupa kata sandi?
                      </button>
                    </div>
                    <div className="group relative">
                      <Lock className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400 transition-colors group-focus-within:text-brand-600" />
                      <FormControl>
                        <Input
                          type={showPassword ? "text" : "password"}
                          autoComplete="current-password"
                          placeholder="Masukkan kata sandi"
                          className="h-12 rounded-xl border-slate-200 bg-slate-50/50 pl-10 pr-11 text-sm shadow-none transition-all focus-visible:border-brand-500 focus-visible:bg-white focus-visible:ring-4 focus-visible:ring-brand-100"
                          {...field}
                          onChange={(e) => {
                            field.onChange(e);
                            if (authError) setAuthError("");
                          }}
                        />
                      </FormControl>
                      <button
                        type="button"
                        onClick={() => setShowPassword(!showPassword)}
                        className="absolute right-3.5 top-1/2 -translate-y-1/2 rounded-lg p-1 text-slate-400 transition hover:bg-slate-100 hover:text-slate-700"
                        aria-label={
                          showPassword
                            ? "Sembunyikan kata sandi"
                            : "Lihat kata sandi"
                        }
                      >
                        {showPassword ? (
                          <EyeOff className="h-4 w-4" />
                        ) : (
                          <Eye className="h-4 w-4" />
                        )}
                      </button>
                    </div>
                    <FormMessage />
                  </FormItem>
                )}
              />

              {/* Checkbox Ingat Saya */}
              <FormField
                control={form.control}
                name="rememberMe"
                render={({ field }) => (
                  <FormItem className="flex items-center pt-1 space-y-0">
                    <FormControl>
                      <label className="flex cursor-pointer items-center gap-2.5 text-xs font-medium text-slate-600 select-none">
                        <input
                          type="checkbox"
                          checked={field.value}
                          onChange={field.onChange}
                          className="h-4 w-4 cursor-pointer rounded border-slate-300 accent-brand-600 focus:ring-brand-500"
                        />
                        <span>Ingat saya di perangkat ini</span>
                      </label>
                    </FormControl>
                  </FormItem>
                )}
              />

              {/* Pesan Error */}
              {authError && (
                <div
                  id="form-error"
                  role="alert"
                  className="rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs font-semibold text-rose-700"
                >
                  {authError}
                </div>
              )}

              {/* Tombol Masuk dengan Hover Shimmer & Slide Arrow */}
              <Button
                type="submit"
                isLoading={form.formState.isSubmitting}
                variant="primary"
                size="lg"
                rounded="xl"
                fullWidth
                rightIcon={
                  <ArrowRight className="h-4 w-4 transition-transform duration-200 group-hover:translate-x-0.5" />
                }
                className="group relative mt-2 h-12 overflow-hidden shadow-md shadow-brand-600/20 transition-all duration-200 hover:-translate-y-0.5 hover:shadow-lg hover:shadow-brand-600/30"
              >
                <span
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-y-0 left-0 w-1/3 -skew-x-12 bg-linear-to-r from-transparent via-white/20 to-transparent opacity-0 transition-opacity duration-300 group-hover:opacity-100 group-hover:animate-shimmer"
                />
                <span>Masuk ke Akun</span>
              </Button>
            </form>
          </Form>

          {/* Pintasan Akun Testing UI */}
          <div
            className="mt-6 rounded-2xl border border-slate-200/90 bg-slate-50/80 p-4 animate-fade-up"
            style={{ animationDelay: "180ms" }}
          >
            <div className="flex items-center justify-between gap-2">
              <p className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
                Mode Testing Cepat
              </p>
              <span className="text-[11px] text-slate-400">
                Klik untuk isi otomatis
              </span>
            </div>
            <div className="mt-2.5 grid grid-cols-3 gap-2">
              {EXAMPLE_ACCOUNTS.map((acc) => {
                const AccIcon = acc.icon;
                return (
                  <button
                    key={acc.email}
                    type="button"
                    onClick={() => {
                      setAuthError("");
                      form.setValue("email", acc.email, {
                        shouldValidate: true,
                      });
                      form.setValue("password", acc.password, {
                        shouldValidate: true,
                      });
                    }}
                    className="flex items-center justify-center gap-1.5 rounded-xl border border-slate-200 bg-white px-2.5 py-2 text-xs font-bold text-slate-700 shadow-2xs transition-all hover:-translate-y-0.5 hover:border-brand-300 hover:bg-brand-50 hover:text-brand-700"
                  >
                    <AccIcon className="h-3.5 w-3.5 shrink-0 text-brand-600" />
                    <span className="truncate">{acc.label}</span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Footer Links */}
          <div
            className="mt-6 space-y-3 border-t border-slate-100 pt-5 text-center text-xs text-slate-500 animate-fade-up"
            style={{ animationDelay: "250ms" }}
          >
            <p>
              Ingin menyelenggarakan acara bersama kami?{" "}
              <Link
                href="/organizer/daftar"
                className="font-bold text-brand-600 transition hover:text-brand-700 hover:underline"
              >
                Daftar sebagai Penyelenggara
              </Link>
            </p>
            <p className="text-[11px] leading-relaxed text-slate-400">
              Dengan masuk, Anda menyetujui Syarat &amp; Ketentuan serta Kebijakan Privasi {BRAND.name}.
            </p>
          </div>
        </div>
      </main>

      {/* Modal Lupa Kata Sandi -> POST /api/auth/forgot-password */}
      {forgotOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4 backdrop-blur-xs"
          onClick={() => setForgotOpen(false)}
        >
          <div
            className="w-full max-w-md rounded-3xl border border-slate-200 bg-white p-6 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <h2 className="text-lg font-extrabold text-slate-900">
              Reset Kata Sandi
            </h2>
            <p className="mt-1 text-xs leading-relaxed text-slate-500">
              Masukkan email akun Anda. Sistem akan membuat token reset kata sandi jika email terdaftar.
            </p>

            <form onSubmit={handleSubmitForgotPassword} className="mt-4 space-y-4">
              <div>
                <label
                  htmlFor="forgot-email"
                  className="mb-1.5 block text-xs font-bold uppercase tracking-wider text-slate-600"
                >
                  Alamat Email
                </label>
                <Input
                  id="forgot-email"
                  type="email"
                  required
                  value={forgotEmail}
                  onChange={(e) => setForgotEmail(e.target.value)}
                  placeholder="nama@email.com"
                  className="h-11 rounded-xl border-slate-200 bg-slate-50/50 text-sm focus-visible:border-brand-500 focus-visible:bg-white"
                />
              </div>

              <div className="flex items-center justify-end gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => setForgotOpen(false)}
                  className="rounded-xl px-4 py-2 text-xs font-bold text-slate-600 transition hover:bg-slate-100"
                >
                  Batal
                </button>
                <Button
                  type="submit"
                  size="sm"
                  rounded="xl"
                  isLoading={forgotSubmitting}
                >
                  Kirim Permintaan Reset
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
