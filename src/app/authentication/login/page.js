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
    label: "Admin",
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
      "Validasi kehadiran peserta cepat di pintu masuk acara tanpa antrean panjang.",
    icon: QrCode,
  },
  {
    title: "Pantauan Penjualan Real-Time",
    description:
      "Kelola kuota tiket, transaksi pembayaran, dan laporan performa acara dalam satu panel.",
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

function LeftBrandShowcase() {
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
      className="hidden lg:flex lg:flex-col lg:items-center lg:justify-center lg:pr-6"
    >
      {/* Animated Brand Logo Showcase */}
      <div className="flex flex-col items-center text-center">
        <div className="relative flex h-72 w-72 items-center justify-center">
          <div className="pointer-events-none absolute h-52 w-52 rounded-full bg-brand-400/35 blur-3xl animate-pulse-glow" />

          {/* Outer rotating orbital ring */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 rounded-full border border-white/15 animate-orbit-slow"
          />

          {/* Inner counter-rotating dashed ring */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-6 rounded-full border border-dashed border-white/25 animate-orbit-reverse"
          />

          {/* Floating Glass Emblem with Logo + Light Sheen */}
          <Link
            href="/"
            aria-label={BRAND.name}
            className="group relative flex h-44 w-44 items-center justify-center overflow-hidden rounded-[2.25rem] border border-white/25 bg-white/12 p-6 shadow-2xl backdrop-blur-xl transition-transform duration-500 hover:scale-105 animate-float"
          >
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
        <div className="mt-3 h-1 w-14 rounded-full bg-linear-to-r from-brand-300 via-gold to-emerald-300 opacity-90" />
      </div>

      {/* Compact Auto-Rotating Feature Card */}
      <div className="mt-8 w-full max-w-md space-y-3">
        <div
          key={activeSlide}
          className="rounded-2xl border border-white/15 bg-white/10 p-4 backdrop-blur-md animate-fade-up"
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

        <div className="grid grid-cols-3 gap-2">
          {SHOWCASE_SLIDES.map((slide, index) => {
            const isActive = index === activeSlide;
            return (
              <button
                key={slide.title}
                type="button"
                onClick={() => setActiveSlide(index)}
                aria-label={slide.title}
                className="group py-1 text-left focus:outline-none"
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
        throw new Error(
          result.error || "Gagal memproses permintaan reset kata sandi."
        );
      }
      setForgotOpen(false);
      notify.success(
        result.message ||
          "Jika email terdaftar, instruksi reset kata sandi telah dikirim."
      );
    } catch (err) {
      notify.error(
        err?.message || "Gagal memproses permintaan reset kata sandi."
      );
    } finally {
      setForgotSubmitting(false);
    }
  };

  return (
    <div className="relative min-h-screen w-full overflow-hidden bg-slate-950">
      {/* FULL-SCREEN BLUE SHOWCASE BACKGROUND (dari section kiri sebelumnya) */}
      <div className="pointer-events-none absolute inset-0 overflow-hidden">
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
        {/* Dot Grid */}
        <div
          className="absolute inset-0 opacity-20"
          style={{
            backgroundImage:
              "radial-gradient(circle at 1px 1px, rgba(255,255,255,0.45) 1px, transparent 0)",
            backgroundSize: "24px 24px",
          }}
        />
        {/* Ambient Glowing Orbs */}
        <div className="absolute -top-24 -left-24 h-96 w-96 rounded-full bg-brand-500/35 blur-3xl animate-pulse-glow" />
        <div className="absolute -bottom-32 right-0 h-112 w-md rounded-full bg-indigo-400/25 blur-3xl animate-pulse-glow" />
        <div className="absolute top-1/3 right-1/3 h-64 w-64 rounded-full bg-gold/15 blur-3xl animate-pulse-glow" />
      </div>

      {/* FOREGROUND CONTAINER */}
      <div className="relative z-10 mx-auto flex min-h-screen max-w-6xl flex-col px-4 py-6 sm:px-6 lg:px-10 lg:py-8">
        {/* Top Bar Mengambang di atas Background Biru */}
        <div className="flex items-center justify-between gap-3">
          <Link
            href="/"
            className="group inline-flex items-center gap-2 rounded-full border border-white/20 bg-white/10 px-4 py-2 text-xs font-semibold text-white/90 backdrop-blur-md transition hover:border-white/35 hover:bg-white/18"
          >
            <ArrowLeft className="h-3.5 w-3.5 transition-transform duration-200 group-hover:-translate-x-0.5" />
            <span>Kembali ke beranda</span>
          </Link>

          
        </div>

        {/* 2 KOLOM: KIRI LOGO DI ATAS BACKGROUND BIRU, KANAN KARTU FORM TRANSPARAN TERPISAH */}
        <div className="my-auto grid grid-cols-1 items-center gap-8 py-6 lg:grid-cols-[1.05fr_440px] lg:gap-10">
          {/* Kiri: Logo & Fitur di atas background biru */}
          <LeftBrandShowcase />

          {/* Kanan: Kartu Form Transparan Mengambang (Glassmorphism) */}
          <main className="mx-auto w-full max-w-110 rounded-[2.25rem] border border-white/45 bg-white/82 p-6 shadow-[0_32px_80px_-20px_rgba(2,6,23,0.65)] ring-1 ring-white/30 backdrop-blur-2xl sm:p-8">
            {/* Header Centered */}
            <div className="text-center animate-fade-up">
              <div className="mx-auto mb-3 inline-flex items-center justify-center">
                <Image
                  src="/images/LMIbiru.png"
                  alt={BRAND.name}
                  width={120}
                  height={52}
                  priority
                  className="h-auto w-28"
                />
              </div>

              <h1 className="text-2xl font-black tracking-tight text-slate-900">
                Selamat Datang Kembali
              </h1>
              <p className="mt-1 text-xs sm:text-sm text-slate-600">
                Masuk ke akun {BRAND.name} Anda
              </p>
            </div>

            <Form {...form}>
              <form
                onSubmit={form.handleSubmit(onSubmit)}
                noValidate
                className="mt-6 space-y-3.5 animate-fade-up"
                style={{ animationDelay: "70ms" }}
              >
                {/* Input Email (Pill) */}
                <FormField
                  control={form.control}
                  name="email"
                  render={({ field }) => (
                    <FormItem>
                      <div className="group relative">
                        <Mail className="pointer-events-none absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-500 transition-colors group-focus-within:text-brand-600" />
                        <FormControl>
                          <Input
                            type="email"
                            inputMode="email"
                            autoComplete="email"
                            autoFocus
                            placeholder="Alamat Email"
                            aria-label="Alamat Email"
                            className="h-12 rounded-full border-white/80 bg-white/80 pl-11 pr-4 text-sm text-slate-900 placeholder:text-slate-400 shadow-2xs backdrop-blur-md transition-all focus-visible:border-brand-500 focus-visible:bg-white focus-visible:ring-4 focus-visible:ring-brand-200/70"
                            {...field}
                            onChange={(e) => {
                              field.onChange(e);
                              if (authError) setAuthError("");
                            }}
                          />
                        </FormControl>
                      </div>
                      <FormMessage className="pl-3" />
                    </FormItem>
                  )}
                />

                {/* Input Password (Pill) */}
                <FormField
                  control={form.control}
                  name="password"
                  render={({ field }) => (
                    <FormItem>
                      <div className="group relative">
                        <Lock className="pointer-events-none absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-500 transition-colors group-focus-within:text-brand-600" />
                        <FormControl>
                          <Input
                            type={showPassword ? "text" : "password"}
                            autoComplete="current-password"
                            placeholder="Kata Sandi"
                            aria-label="Kata Sandi"
                            className="h-12 rounded-full border-white/80 bg-white/80 pl-11 pr-11 text-sm text-slate-900 placeholder:text-slate-400 shadow-2xs backdrop-blur-md transition-all focus-visible:border-brand-500 focus-visible:bg-white focus-visible:ring-4 focus-visible:ring-brand-200/70"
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
                          className="absolute right-3.5 top-1/2 -translate-y-1/2 rounded-full p-1.5 text-slate-500 transition hover:bg-slate-200/70 hover:text-slate-800"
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
                      <FormMessage className="pl-3" />
                    </FormItem>
                  )}
                />

                {/* Remember Me + Forgot Password */}
                <div className="flex items-center justify-between px-1 pt-0.5">
                  <FormField
                    control={form.control}
                    name="rememberMe"
                    render={({ field }) => (
                      <FormItem className="flex items-center space-y-0">
                        <FormControl>
                          <label className="flex cursor-pointer items-center gap-2 text-xs font-medium text-slate-700 select-none">
                            <input
                              type="checkbox"
                              checked={field.value}
                              onChange={field.onChange}
                              className="h-4 w-4 cursor-pointer rounded border-slate-300 accent-brand-600 focus:ring-brand-500"
                            />
                            <span>Ingat saya</span>
                          </label>
                        </FormControl>
                      </FormItem>
                    )}
                  />

                  <button
                    type="button"
                    onClick={handleForgotPassword}
                    className="text-xs font-bold text-brand-700 transition hover:text-brand-800 hover:underline"
                  >
                    Lupa kata sandi?
                  </button>
                </div>

                {/* Pesan Error */}
                {authError && (
                  <div
                    id="form-error"
                    role="alert"
                    className="rounded-2xl border border-rose-200 bg-rose-50/95 px-4 py-2.5 text-xs font-semibold text-rose-700"
                  >
                    {authError}
                  </div>
                )}

                {/* Tombol Pill Masuk */}
                <Button
                  type="submit"
                  isLoading={form.formState.isSubmitting}
                  variant="primary"
                  size="lg"
                  rounded="full"
                  fullWidth
                  rightIcon={
                    <ArrowRight className="h-4 w-4 transition-transform duration-200 group-hover:translate-x-0.5" />
                  }
                  className="group relative mt-1 h-12 overflow-hidden rounded-full bg-linear-to-r from-brand-600 to-brand-500 font-extrabold shadow-[0_14px_30px_-10px_rgba(37,99,235,0.65)] transition-all duration-200 hover:-translate-y-0.5 hover:shadow-[0_18px_36px_-10px_rgba(37,99,235,0.75)]"
                >
                  <span
                    aria-hidden="true"
                    className="pointer-events-none absolute inset-y-0 left-0 w-1/3 -skew-x-12 bg-linear-to-r from-transparent via-white/25 to-transparent opacity-0 transition-opacity duration-300 group-hover:opacity-100 group-hover:animate-shimmer"
                  />
                  <span>Masuk ke Akun</span>
                </Button>
              </form>
            </Form>

            {/* Divider + 3 Tombol Akun Testing */}
            <div className="mt-6 animate-fade-up" style={{ animationDelay: "140ms" }}>
              <div className="relative flex items-center justify-center">
                <div className="h-px w-full bg-slate-300/80" />
                <span className="shrink-0 px-3 text-[11px] font-semibold text-slate-500">
                  Mode testing cepat
                </span>
                <div className="h-px w-full bg-slate-300/80" />
              </div>

              <div className="mt-3 grid grid-cols-3 gap-2.5">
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
                      className="flex flex-col items-center justify-center gap-1 rounded-2xl border border-white/80 bg-white/75 px-2 py-2.5 text-[11px] font-bold text-slate-700 shadow-2xs backdrop-blur-md transition-all hover:-translate-y-0.5 hover:border-brand-300 hover:bg-white hover:text-brand-700"
                    >
                      <AccIcon className="h-4 w-4 text-brand-600" />
                      <span className="truncate">{acc.label}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Footer Link */}
            <div className="mt-6 border-t border-slate-300/60 pt-4 text-center text-xs text-slate-600">
              <p>
                Ingin menyelenggarakan acara?{" "}
                <Link
                  href="/organizer/daftar"
                  className="font-bold text-brand-700 transition hover:text-brand-800 hover:underline"
                >
                  Daftar sebagai Penyelenggara
                </Link>
              </p>
            </div>
          </main>
        </div>
      </div>

      {/* Modal Lupa Kata Sandi -> POST /api/auth/forgot-password */}
      {forgotOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-xs"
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

            <form
              onSubmit={handleSubmitForgotPassword}
              className="mt-4 space-y-4"
            >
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
                  className="h-11 rounded-full border-slate-200 bg-slate-50/60 px-4 text-sm focus-visible:border-brand-500 focus-visible:bg-white"
                />
              </div>

              <div className="flex items-center justify-end gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => setForgotOpen(false)}
                  className="rounded-full px-4 py-2 text-xs font-bold text-slate-600 transition hover:bg-slate-100"
                >
                  Batal
                </button>
                <Button
                  type="submit"
                  size="sm"
                  rounded="full"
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
