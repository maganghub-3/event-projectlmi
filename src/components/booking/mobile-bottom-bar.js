"use client";

import Link from "next/link";
import Icon from "@/app/landing/Icon";
import BookingCountdown from "@/components/booking/booking-countdown";

/**
 * Floating bottom dock khusus mobile (< lg) bergaya LMI Event:
 * - Kartu melayang rounded-2xl dengan jarak tipis dari tepi layar
 * - Strip opsional progress & batas waktu tersisa di bagian atas kartu
 * - Harga / Total Bayar di kiri sejajar langsung dengan tombol aksi utama bg-brand-700 di kanan
 */
export default function MobileBottomBar({
  priceLabel = "Total Bayar",
  priceValue,
  ctaLabel,
  href,
  onClick,
  formId,
  disabled = false,
  expiresAt,
  onExpire,
  secondaryAction = null,
}) {
  const ctaClass = `inline-flex h-10 sm:h-11 shrink-0 items-center justify-center gap-1.5 rounded-xl bg-brand-700 px-3 sm:px-5 text-xs sm:text-sm font-extrabold text-white shadow-md shadow-brand-700/25 transition hover:bg-brand-800 active:scale-[0.98] whitespace-nowrap ${
    disabled ? "pointer-events-none cursor-not-allowed opacity-50" : "cursor-pointer"
  }`;
  const secondaryClass =
    "inline-flex h-10 sm:h-11 shrink-0 items-center justify-center rounded-xl border border-slate-200 bg-white px-2.5 sm:px-3.5 text-xs font-bold text-slate-700 transition hover:border-slate-300 hover:bg-slate-50 active:scale-[0.98] whitespace-nowrap cursor-pointer";

  return (
    <div className="pointer-events-none fixed inset-x-0 bottom-0 z-40 px-3 pb-[calc(0.75rem+env(safe-area-inset-bottom))] transform:[translate3d(0,0,0)] lg:hidden">
      <div className="pointer-events-auto mx-auto max-w-lg overflow-hidden rounded-2xl border border-slate-200/90 bg-white/95 shadow-[0_14px_34px_-10px_rgba(47,53,125,0.28)] ring-1 ring-slate-900/5 backdrop-blur-xl">
        {expiresAt && (
          <BookingCountdown
            variant="bar"
            expiresAt={expiresAt}
            onExpire={onExpire}
            label="Batas waktu tersisa"
          />
        )}

        <div className="flex items-center justify-between gap-2 px-3 sm:px-4 py-2.5 sm:py-3">
          <div className="min-w-0 flex-1">
            <p className="truncate text-[10px] font-bold uppercase tracking-wider text-slate-400">
              {priceLabel}
            </p>
            {priceValue && (
              <p className="truncate text-sm sm:text-base font-black text-slate-900 tabular-nums">
                {priceValue}
              </p>
            )}
          </div>

          <div className="flex shrink-0 items-center gap-1.5 sm:gap-2">
            {secondaryAction &&
              (secondaryAction.href ? (
                <Link href={secondaryAction.href} className={secondaryClass}>
                  {secondaryAction.label}
                </Link>
              ) : (
                <button
                  type="button"
                  onClick={secondaryAction.onClick}
                  className={secondaryClass}
                >
                  {secondaryAction.label}
                </button>
              ))}

            {href && !disabled ? (
              <Link href={href} className={ctaClass}>
                <span>{ctaLabel}</span>
                <Icon name="arrowRight" className="h-4 w-4" />
              </Link>
            ) : formId ? (
              <button
                type="submit"
                form={formId}
                disabled={disabled}
                className={ctaClass}
              >
                <span>{ctaLabel}</span>
                {!disabled && <Icon name="arrowRight" className="h-4 w-4" />}
              </button>
            ) : (
              <button
                type="button"
                onClick={onClick}
                disabled={disabled}
                className={ctaClass}
              >
                <span>{ctaLabel}</span>
                {!disabled && <Icon name="arrowRight" className="h-4 w-4" />}
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
