"use client";

import { useEffect, useRef, useState } from "react";
import Icon from "@/app/landing/Icon";
import {
  BOOKING_SESSION_ENABLED,
  BOOKING_SESSION_MS,
} from "@/lib/booking-store";

function formatRemaining(ms) {
  const totalSeconds = Math.max(0, Math.ceil(ms / 1000));
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = totalSeconds % 60;
  return `${String(minutes).padStart(2, "0")}:${String(seconds).padStart(2, "0")}`;
}

export default function BookingCountdown({
  expiresAt,
  onExpire,
  label = "Batas waktu tersisa",
  variant = "pill",
  className = "",
}) {
  const [remainingMs, setRemainingMs] = useState(BOOKING_SESSION_MS);
  const expiredRef = useRef(false);
  const onExpireRef = useRef(onExpire);

  useEffect(() => {
    onExpireRef.current = onExpire;
  }, [onExpire]);

  useEffect(() => {
    if (!BOOKING_SESSION_ENABLED || !expiresAt) return undefined;
    const deadline = new Date(expiresAt).getTime();
    if (Number.isNaN(deadline)) return undefined;

    expiredRef.current = false;

    const tick = () => {
      const next = Math.max(0, deadline - Date.now());
      setRemainingMs(next);
      if (next <= 0 && !expiredRef.current) {
        expiredRef.current = true;
        onExpireRef.current?.();
      }
    };

    const initialTimer = setTimeout(tick, 0);
    const interval = setInterval(tick, 1000);
    return () => {
      clearTimeout(initialTimer);
      clearInterval(interval);
    };
  }, [expiresAt]);

  if (!BOOKING_SESSION_ENABLED || !expiresAt) return null;

  const pct = Math.min(100, Math.max(0, (remainingMs / BOOKING_SESSION_MS) * 100));
  const isCritical = remainingMs <= 60 * 1000;
  const isWarning = !isCritical && remainingMs <= 2 * 60 * 1000;

  // Varian strip atas untuk floating dock mobile khas LMI Event
  if (variant === "bar") {
    const tone = isCritical
      ? {
          bg: "bg-rose-50 text-rose-700 border-rose-100",
          badge: "bg-rose-600 text-white",
          track: "bg-rose-100",
          fill: "bg-rose-500",
        }
      : isWarning
        ? {
            bg: "bg-amber-50 text-amber-800 border-amber-100",
            badge: "bg-amber-600 text-white",
            track: "bg-amber-100",
            fill: "bg-amber-500",
          }
        : {
            bg: "bg-brand-50/90 text-brand-800 border-brand-100",
            badge: "bg-brand-700 text-white",
            track: "bg-brand-100",
            fill: "bg-brand-700",
          };

    return (
      <div role="status" aria-live="polite" className={className}>
        <div className={`h-1 w-full ${tone.track}`}>
          <div
            className={`h-full transition-all duration-1000 ease-linear ${tone.fill}`}
            style={{ width: `${pct}%` }}
          />
        </div>
        <div
          className={`flex items-center justify-between gap-2 border-b px-3.5 py-1.5 text-[11px] font-bold ${tone.bg}`}
        >
          <span className="inline-flex items-center gap-1.5">
            <Icon name="clock" className="h-3.5 w-3.5 shrink-0" />
            <span>{label}</span>
          </span>
          <span
            className={`inline-flex min-w-12 items-center justify-center rounded-md px-2 py-0.5 font-mono text-[11px] font-black tracking-wider ${tone.badge}`}
          >
            {formatRemaining(remainingMs)}
          </span>
        </div>
      </div>
    );
  }

  const tone = isCritical
    ? {
        wrapper: "border-rose-200 bg-rose-50 text-rose-700",
        pill: "bg-rose-600 text-white",
      }
    : isWarning
      ? {
          wrapper: "border-amber-200 bg-amber-50 text-amber-800",
          pill: "bg-amber-600 text-white",
        }
      : {
          wrapper: "border-brand-200 bg-brand-50 text-brand-800",
          pill: "bg-brand-700 text-white",
        };

  return (
    <div
      role="status"
      aria-live="polite"
      className={`inline-flex items-center gap-2 whitespace-nowrap rounded-xl border px-3 py-1.5 transition-colors ${tone.wrapper} ${className}`}
    >
      <Icon name="clock" className="h-3.5 w-3.5 shrink-0" />
      <span className="text-[11px] font-bold">{label}</span>
      <span
        className={`inline-flex min-w-13 items-center justify-center rounded-lg px-2 py-0.5 font-mono text-xs font-black tracking-wider ${tone.pill}`}
      >
        {formatRemaining(remainingMs)}
      </span>
    </div>
  );
}
