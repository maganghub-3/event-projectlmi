"use client";

import Link from "next/link";
import Button from "@/components/ui/button";
import Icon from "@/app/landing/Icon";
import { cn } from "@/lib/utils";

export const WIZARD_STEPS = [
  { id: 1, label: "Info dasar", hint: "Judul, kategori, poster" },
  { id: 2, label: "Waktu & lokasi", hint: "Jadwal, venue, kapasitas" },
  { id: 3, label: "Tiket", hint: "Jenis, harga, kuota" },
  { id: 4, label: "Kebijakan & kontak", hint: "Refund, pembeli, kontak" },
  { id: 5, label: "Pratinjau & publikasi", hint: "Periksa dan terbitkan" },
];

function SaveIndicator({ state }) {
  const config = {
    saving: { text: "Menyimpan…", icon: "clock", className: "text-amber-600" },
    saved: { text: "Tersimpan", icon: "check", className: "text-emerald-600" },
    error: {
      text: "Gagal menyimpan, coba lagi",
      icon: "alert",
      className: "text-rose-600",
    },
    unsaved: {
      text: "Perubahan belum disimpan",
      icon: "edit",
      className: "text-amber-600",
    },
    idle: { text: "Belum ada perubahan", icon: "edit", className: "text-slate-400" },
  }[state || "idle"];

  return (
    <span
      className={cn("inline-flex items-center gap-1.5 text-[11px] font-bold", config.className)}
      aria-live="polite"
    >
      <Icon name={config.icon === "alert" ? "alert" : config.icon} className="h-3.5 w-3.5" />
      {config.text}
      {state === "saved" && <span className="font-medium text-slate-400">(otomatis)</span>}
    </span>
  );
}

export default function WizardShell({
  step,
  onStepChange,
  children,
  title = "Buat Acara Baru",
  saveState = "idle",
  savedAt = "",
  onSaveDraft,
  saveLabel = "Simpan draft",
  saveLoading = false,
  onNext,
  onPreview,
  nextDisabled = false,
  nextLabel = "Lanjut",
  completedSteps = {},
  maxUnlocked = 5,
}) {
  const current = Number(step) || 1;

  return (
    <div className="space-y-6">
      <section className="rounded-3xl border border-slate-200/90 bg-white p-5 shadow-sm sm:p-7">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="min-w-0">
            <span className="text-[11px] font-extrabold uppercase tracking-wider text-brand-700">
              Wizard Acara
            </span>
            <h2 className="mt-1 truncate text-xl font-black tracking-tight text-slate-900 sm:text-2xl">
              {title}
            </h2>
          </div>
          <div className="flex items-center gap-3">
            <SaveIndicator state={saveState} />
            {savedAt && (
              <span className="hidden text-[11px] text-slate-400 sm:inline">
                pukul {savedAt}
              </span>
            )}
          </div>
        </div>

        {/* Stepper — horizontal di desktop, ringkas di HP */}
        <nav aria-label="Langkah pembuatan acara" className="mt-6">
          <ol className="flex flex-wrap items-center gap-2 sm:gap-3">
            {WIZARD_STEPS.map((item) => {
              const active = item.id === current;
              const done = Boolean(completedSteps[item.id]);
              const locked = item.id > maxUnlocked;
              return (
                <li key={item.id}>
                  <button
                    type="button"
                    onClick={() => onStepChange?.(item.id)}
                    aria-current={active ? "step" : undefined}
                    aria-disabled={locked}
                    title={
                      locked
                        ? `Selesaikan langkah ${maxUnlocked} terlebih dahulu.`
                        : done
                          ? "Langkah selesai"
                          : item.label
                    }
                    className={cn(
                      "flex min-h-11 items-center gap-2 rounded-xl px-3 py-2 text-left text-[11px] font-bold transition sm:px-4",
                      active
                        ? "bg-brand-600 text-white shadow-md shadow-brand-600/20"
                        : done
                          ? "bg-brand-50 text-brand-700 hover:bg-brand-100"
                          : locked
                            ? "cursor-not-allowed bg-slate-100 text-slate-300"
                            : "bg-slate-100 text-slate-500 hover:bg-slate-200"
                    )}
                  >
                    <span
                      className={cn(
                        "flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-[10px]",
                        active
                          ? "bg-white/20 text-white"
                          : done
                            ? "bg-brand-600 text-white"
                            : locked
                              ? "bg-white text-slate-300"
                              : "bg-white text-slate-400"
                      )}
                    >
                      {done && !active ? "✓" : locked ? "•" : item.id}
                    </span>
                    <span className="hidden sm:inline">{item.label}</span>
                    <span className="sm:hidden">L{item.id}</span>
                  </button>
                </li>
              );
            })}
          </ol>
          <p className="mt-2 text-[11px] text-slate-500">
            Langkah {current} dari 5 — {WIZARD_STEPS[current - 1]?.hint}.{" "}
            {maxUnlocked < 5
              ? "Selesaikan langkah sebelumnya untuk membuka langkah berikutnya."
              : "Anda dapat langsung berpindah atau melewati langkah mana pun; kelengkapan tetap diperiksa sebelum publikasi."}
          </p>
        </nav>
      </section>

      <section className="rounded-3xl border border-slate-200/90 bg-white p-5 shadow-sm sm:p-7">
        {children}
      </section>

      {/* Bar aksi menempel sejajar dengan kartu */}
      <div className="sticky bottom-3 z-20 rounded-2xl border border-slate-200/90 bg-white/95 px-4 py-3 shadow-lg shadow-slate-900/5 backdrop-blur-md sm:bottom-4 sm:px-5 sm:py-3.5">
        <div className="flex flex-wrap items-center justify-between gap-2.5">
          <Button
            variant="outline"
            rounded="xl"
            className="min-h-10.5"
            leftIcon={<Icon name="arrowLeft" className="h-4 w-4" />}
            onClick={() => onStepChange?.(Math.max(1, current - 1))}
            disabled={current === 1}
          >
            Kembali
          </Button>

          <p className="hidden text-xs font-semibold text-slate-400 md:block">
            Langkah <span className="font-extrabold text-slate-700">{current}</span> dari 5 ·{" "}
            {WIZARD_STEPS[current - 1]?.label}
          </p>

          <div className="flex items-center gap-2">
            <Button
              variant="outline"
              rounded="xl"
              className="min-h-10.5"
              onClick={onSaveDraft}
              isLoading={saveLoading}
            >
              {saveLabel}
            </Button>
            {current < 5 ? (
              <Button
                variant="primary"
                rounded="xl"
                className="min-h-10.5"
                onClick={onNext}
                disabled={nextDisabled}
                rightIcon={<Icon name="arrowRight" className="h-4 w-4" />}
              >
                {nextLabel}
              </Button>
            ) : (
              <Button
                variant="primary"
                rounded="xl"
                className="min-h-10.5"
                onClick={onPreview}
                leftIcon={<Icon name="eye" className="h-4 w-4" />}
              >
                <span className="hidden sm:inline">Lihat pratinjau</span>
                <span className="sm:hidden">Pratinjau</span>
              </Button>
            )}
          </div>
        </div>
      </div>

      <div className="flex justify-center pb-2">
        <Link
          href="/dashboard-eo/events"
          className="inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold text-slate-500 transition hover:bg-white hover:text-brand-700"
        >
          <Icon name="arrowLeft" className="h-3.5 w-3.5" />
          <span>Kembali ke Acara Saya</span>
        </Link>
      </div>
    </div>
  );
}
