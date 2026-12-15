"use client";

import { useEffect, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { ArrowLeft, ArrowRight, Eye, EyeOff } from "lucide-react";
import Button from "@/components/ui/button";
import {
  FormControl,
  FormField,
  FormItem,
  FormMessage,
} from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import { BRAND } from "@/constants/brand";

const COMPANY_PHOTO = "/images/example.jpg";

export const AUTH_INPUT_PILL_CLASS =
  "h-11 sm:h-12 rounded-full border-white/80 bg-white/80 pl-11 pr-4 text-base sm:text-sm text-slate-900 placeholder:text-slate-400 shadow-2xs backdrop-blur-md transition-all focus-visible:border-brand-500 focus-visible:bg-white focus-visible:ring-4 focus-visible:ring-brand-200/70";

const AUTH_ICON_CLASS =
  "pointer-events-none absolute left-4 top-1/2 z-10 h-4 w-4 -translate-y-1/2 text-slate-700 transition-colors group-focus-within:text-brand-700";

function LeftBrandShowcase({ slides = [] }) {
  const [activeSlide, setActiveSlide] = useState(0);
  const [paused, setPaused] = useState(false);

  useEffect(() => {
    if (paused || slides.length <= 1) return undefined;
    const timer = setInterval(() => {
      setActiveSlide((prev) => (prev + 1) % slides.length);
    }, 4500);
    return () => clearInterval(timer);
  }, [paused, slides.length]);

  const currentSlide = slides[activeSlide] || slides[0];
  if (!currentSlide) return null;
  const SlideIcon = currentSlide.icon;

  return (
    <aside
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
      className="hidden lg:flex lg:flex-col lg:items-center lg:justify-center lg:pr-6"
    >
      <div className="flex flex-col items-center text-center">
        <div className="relative flex h-72 w-72 items-center justify-center">
          <div className="pointer-events-none absolute h-52 w-52 rounded-full bg-brand-400/35 blur-3xl animate-pulse-glow" />
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 rounded-full border border-white/15 animate-orbit-slow"
          />
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-6 rounded-full border border-dashed border-white/25 animate-orbit-reverse"
          />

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
              width={256}
              height={124}
              loading="eager"
              className="relative z-10 h-auto w-full object-contain drop-shadow-[0_8px_20px_rgba(15,23,42,0.45)] transition-transform duration-500 group-hover:scale-105"
            />
          </Link>
        </div>

        <p className="mt-4 max-w-sm text-lg font-bold leading-snug tracking-tight text-white/95">
          {BRAND.tagline}
        </p>
        <div className="mt-3 h-1 w-14 rounded-full bg-linear-to-r from-brand-300 via-gold to-emerald-300 opacity-90" />
      </div>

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
          {slides.map((slide, index) => {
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

export function AuthPillField({
  control,
  name,
  icon: FieldIcon,
  type = "text",
  placeholder,
  ariaLabel,
  autoComplete,
  inputMode,
  autoFocus = false,
  onClearError,
  isPassword = false,
  showPassword = false,
  onTogglePassword,
  showLabel = "Lihat kata sandi",
  hideLabel = "Sembunyikan kata sandi",
}) {
  return (
    <FormField
      control={control}
      name={name}
      render={({ field }) => (
        <FormItem>
          <div className="group relative">
            <FieldIcon strokeWidth={2.25} className={AUTH_ICON_CLASS} />
            <FormControl>
              <Input
                type={isPassword ? (showPassword ? "text" : "password") : type}
                inputMode={inputMode}
                autoComplete={autoComplete}
                autoFocus={autoFocus}
                placeholder={placeholder}
                aria-label={ariaLabel || placeholder}
                className={
                  isPassword
                    ? `${AUTH_INPUT_PILL_CLASS} pr-11`
                    : AUTH_INPUT_PILL_CLASS
                }
                {...field}
                onChange={(e) => {
                  field.onChange(e);
                  onClearError?.();
                }}
              />
            </FormControl>
            {isPassword && (
              <button
                type="button"
                onClick={onTogglePassword}
                className="absolute right-3.5 top-1/2 z-10 -translate-y-1/2 rounded-full p-1.5 text-slate-700 transition hover:bg-slate-200/70 hover:text-slate-900 cursor-pointer"
                aria-label={showPassword ? hideLabel : showLabel}
              >
                {showPassword ? (
                  <EyeOff strokeWidth={2.25} className="h-4 w-4" />
                ) : (
                  <Eye strokeWidth={2.25} className="h-4 w-4" />
                )}
              </button>
            )}
          </div>
          <FormMessage className="pl-3" />
        </FormItem>
      )}
    />
  );
}

export function AuthSubmitButton({ isLoading, children }) {
  return (
    <Button
      type="submit"
      isLoading={isLoading}
      variant="primary"
      size="lg"
      rounded="full"
      fullWidth
      rightIcon={
        <ArrowRight className="h-4 w-4 transition-transform duration-200 group-hover:translate-x-0.5" />
      }
      className="group relative mt-1 h-12 overflow-hidden rounded-full bg-brand-700 hover:bg-brand-800 font-extrabold shadow-[0_14px_30px_-10px_rgba(37,99,235,0.65)] transition-all duration-200 hover:-translate-y-0.5 hover:shadow-[0_18px_36px_-10px_rgba(37,99,235,0.75)]"
    >
      <span
        aria-hidden="true"
        className="pointer-events-none absolute inset-y-0 left-0 w-1/3 -skew-x-12 bg-linear-to-r from-transparent via-white/25 to-transparent opacity-0 transition-opacity duration-300 group-hover:opacity-100 group-hover:animate-shimmer"
      />
      <span>{children}</span>
    </Button>
  );
}

export default function AuthShell({
  slides,
  title,
  subtitle,
  gridClassName = "lg:grid-cols-[1.05fr_440px]",
  cardClassName = "max-w-110",
  children,
  footer,
  extra,
}) {
  return (
    <div className="relative min-h-screen w-full overflow-hidden bg-slate-950">
      {/* Latar Showcase Biru Penuh */}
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
        <div
          className="absolute inset-0 opacity-20"
          style={{
            backgroundImage:
              "radial-gradient(circle at 1px 1px, rgba(255,255,255,0.45) 1px, transparent 0)",
            backgroundSize: "24px 24px",
          }}
        />
        <div className="absolute -top-24 -left-24 h-96 w-96 rounded-full bg-brand-500/35 blur-3xl animate-pulse-glow" />
        <div className="absolute -bottom-32 right-0 h-112 w-md rounded-full bg-indigo-400/25 blur-3xl animate-pulse-glow" />
        <div className="absolute top-1/3 right-1/3 h-64 w-64 rounded-full bg-gold/15 blur-3xl animate-pulse-glow" />
      </div>

      {/* Kontainer Utama */}
      <div className="relative z-10 mx-auto flex min-h-screen max-w-6xl flex-col px-4 py-6 sm:px-6 lg:px-10 lg:py-8">
        <div className="flex items-center justify-between gap-3">
          <Link
            href="/"
            className="group inline-flex items-center gap-2 rounded-full border border-white/20 bg-white/10 px-4 py-2 text-xs font-semibold text-white/90 backdrop-blur-md transition hover:border-white/35 hover:bg-white/18"
          >
            <ArrowLeft className="h-3.5 w-3.5 transition-transform duration-200 group-hover:-translate-x-0.5" />
            <span>Kembali ke beranda</span>
          </Link>
        </div>

        <div
          className={`my-auto grid grid-cols-1 items-center gap-8 py-6 lg:gap-10 ${gridClassName}`}
        >
          <LeftBrandShowcase slides={slides} />

          <main
            className={`mx-auto w-full rounded-[2.25rem] border border-white/45 bg-white/82 p-6 shadow-[0_32px_80px_-20px_rgba(2,6,23,0.65)] ring-1 ring-white/30 backdrop-blur-2xl sm:p-8 ${cardClassName}`}
          >
            <div className="text-center animate-fade-up">
              <div className="mx-auto mb-3 inline-flex items-center justify-center">
                <Image
                  src="/images/LMIbiru.png"
                  alt={BRAND.name}
                  width={256}
                  height={124}
                  loading="eager"
                  className="h-auto w-28"
                />
              </div>

              {title && (
                <h1 className="text-2xl font-black tracking-tight text-slate-900">
                  {title}
                </h1>
              )}
              {subtitle && (
                <p className="mt-1 text-xs sm:text-sm text-slate-600">
                  {subtitle}
                </p>
              )}
            </div>

            {children}
            {footer}
          </main>
        </div>
      </div>

      {extra}
    </div>
  );
}
