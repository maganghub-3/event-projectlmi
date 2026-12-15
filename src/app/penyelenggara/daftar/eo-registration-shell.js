"use client";

import Image from "next/image";
import Link from "next/link";
import { Building2, Check } from "lucide-react";

const STEPS = [
  {
    step: 1,
    title: "Informasi EO & PIC",
    subtitle: "Profil organisasi & kontak penanggung jawab",
    href: "/penyelenggara/daftar",
  },
  {
    step: 2,
    title: "Unggah Dokumen & Rekening",
    subtitle: "Berkas legalitas (KTP, SK/NIB) & bank pencairan",
    href: "/penyelenggara/daftar/dokumen",
  },
];

export function EoNextStepsCard({ items, title = "Setelah ini" }) {
  return (
    <div className="rounded-3xl border border-slate-200/90 bg-white p-6 shadow-xs">
      <h3 className="text-sm font-extrabold text-slate-900">{title}</h3>
      <ol className="mt-4 space-y-4">
        {items.map((item, idx) => (
          <li key={item.bold} className="flex items-start gap-3.5">
            <span className="mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full border border-slate-200 bg-slate-50 text-xs font-bold text-slate-700">
              {idx + 1}
            </span>
            <p className="text-xs sm:text-[13px] leading-relaxed text-slate-600">
              <strong className="font-bold text-slate-900">{item.bold}</strong>{" "}
              {item.desc}
            </p>
          </li>
        ))}
      </ol>
    </div>
  );
}

export default function EoRegistrationShell({
  currentStep = 1,
  canNavigateStep1 = false,
  children,
}) {
  return (
    <div className="min-h-screen bg-[#F4F6F9] text-slate-800">
      {/* Header Ringkas */}
      <header className="sticky top-0 z-30 border-b border-slate-200/80 bg-white/90 backdrop-blur-md">
        <div className="mx-auto flex h-18 max-w-6xl items-center justify-between px-4 sm:px-6">
          <Link href="/" className="inline-flex items-center gap-2.5">
            <Image
              src="/images/LMIbiru.png"
              alt="LMI Event"
              width={256}
              height={124}
              loading="eager"
              className="h-auto w-24 sm:w-28"
            />
          </Link>

          <div className="flex items-center gap-2">
            <Link
              href="/"
              className="rounded-full px-3.5 py-2 text-xs font-bold bg-brand-700 text-white transition hover:bg-brand-600 hover:text-slate-100"
            >
              Beranda
            </Link>
            <Link
              href="/authentication/login"
              className="rounded-full bg-gold px-4 py-2 text-xs font-bold text-white shadow-xs transition hover:bg-gold-600"
            >
              Masuk
            </Link>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-6xl px-4 py-8 sm:px-6 sm:py-10">
        {/* Heading & Stepper 2 Tahap */}
        <div className="mb-8 space-y-5">
          <div className="max-w-2xl">
            <span className="inline-flex items-center gap-1.5 rounded-full border border-brand-200 bg-brand-50 px-3 py-1 text-[11px] font-extrabold uppercase tracking-wider text-brand-700">
              <Building2 className="h-3.5 w-3.5" />
              Pengajuan Mitra Penyelenggara (EO)
            </span>
            <h1 className="mt-3 text-2xl font-black tracking-tight text-slate-950 sm:text-3xl">
              Daftar sebagai Penyelenggara Event
            </h1>
            <p className="mt-1.5 text-sm leading-relaxed text-slate-600">
              Lengkapi 2 tahap pengajuan di bawah ini. Seluruh informasi dan
              berkas akan diverifikasi oleh Super Admin sebelum akun EO dikirim
              melalui email Anda.
            </p>
          </div>

          {currentStep > 0 && (
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              {STEPS.map((s) => {
                const isActive = currentStep === s.step;
                const isDone = currentStep > s.step;
                const cardContent = (
                  <div
                    className={`flex items-center gap-3.5 rounded-2xl border p-4 transition ${
                      isActive
                        ? "border-brand-300 bg-white shadow-xs ring-2 ring-brand-100"
                        : isDone
                        ? "border-emerald-200 bg-emerald-50/70 hover:bg-emerald-50"
                        : "border-slate-200/80 bg-white/70 opacity-75"
                    }`}
                  >
                    <span
                      className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl text-xs font-extrabold ${
                        isActive
                          ? "bg-brand-700 text-white"
                          : isDone
                          ? "bg-emerald-600 text-white"
                          : "bg-slate-100 text-slate-500"
                      }`}
                    >
                      {isDone ? <Check className="h-4 w-4 stroke-[2.5]" /> : s.step}
                    </span>
                    <div className="min-w-0">
                      <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                        Tahap {s.step} dari 2
                      </p>
                      <p
                        className={`truncate text-sm font-extrabold ${
                          isActive
                            ? "text-brand-800"
                            : isDone
                            ? "text-emerald-900"
                            : "text-slate-700"
                        }`}
                      >
                        {s.title}
                      </p>
                      <p className="truncate text-xs text-slate-500">
                        {s.subtitle}
                      </p>
                    </div>
                  </div>
                );

                if (isDone && canNavigateStep1 && s.step === 1) {
                  return (
                    <Link key={s.step} href={s.href} className="block">
                      {cardContent}
                    </Link>
                  );
                }

                return <div key={s.step}>{cardContent}</div>;
              })}
            </div>
          )}
        </div>

        {children}
      </main>
    </div>
  );
}
