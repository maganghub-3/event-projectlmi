"use client";

import {
  AlertCircle,
  CheckCircle2,
  Clock,
  Info,
  XCircle,
} from "lucide-react";
import { cn } from "@/lib/utils";

const TONE_CONFIG = {
  warning: {
    classes: "bg-amber-100 text-amber-950 border-amber-300/90",
    Icon: Clock,
  },
  brand: {
    classes: "bg-brand-50 text-brand-900 border-brand-300/90",
    Icon: AlertCircle,
  },
  success: {
    classes: "bg-emerald-100 text-emerald-950 border-emerald-300/90",
    Icon: CheckCircle2,
  },
  danger: {
    classes: "bg-rose-100 text-rose-950 border-rose-300/90",
    Icon: XCircle,
  },
  neutral: {
    classes: "bg-slate-100 text-slate-800 border-slate-300/90",
    Icon: Info,
  },
};

/**
 * Lencana status umum yang tidak hanya mengandalkan warna:
 * selalu menampilkan ikon semantik + teks label dengan kontras >= 4,5:1.
 */
export function StatusBadge({
  label,
  tone = "neutral",
  icon: CustomIcon,
  tooltip,
  className,
}) {
  const preset = TONE_CONFIG[tone] || TONE_CONFIG.neutral;
  const BadgeIcon = CustomIcon || preset.Icon;

  return (
    <span
      title={tooltip || undefined}
      className={cn(
        "inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[11px] font-bold leading-5 whitespace-nowrap",
        preset.classes,
        className
      )}
    >
      <BadgeIcon aria-hidden="true" className="h-3.5 w-3.5 shrink-0" />
      <span>{label}</span>
    </span>
  );
}

export default StatusBadge;
