"use client";

import { cn } from "@/lib/utils";

/**
 * Menyusun teks bermakna untuk pembaca layar dan tooltip lencana sidebar.
 * Contoh: "2 pengajuan menunggu tinjauan, 1 melewati target waktu"
 */
export function buildSidebarBadgeDescription({
  count = 0,
  overdue = 0,
  label = "tugas menunggu tinjauan",
}) {
  const safeCount = Math.max(0, Number(count || 0));
  const safeOverdue = Math.max(0, Number(overdue || 0));
  if (safeCount <= 0) return "";

  const baseText = `${safeCount} ${label}`;
  if (safeOverdue > 0) {
    return `${baseText}, ${safeOverdue} melewati target waktu`;
  }
  return baseText;
}

/**
 * Komponen lencana tunggal untuk seluruh sidebar dashboard.
 *
 * Aturan tampilan:
 * - Jumlah <= 0: tidak dirender (null).
 * - Jumlah 1..99: tampil angka bertabel (tabular-nums) dengan lebar minimal tetap.
 * - Jumlah > 99: tampil "99+".
 * - Satu warna kuning seragam (amber-100 / amber-950, kontras > 13:1).
 * - Titik merah kecil statis (tanpa animasi) di sudut kanan atas hanya jika overdue > 0.
 * - Mendukung variant="pill" (default) dan variant="dot" (siap untuk mode ringkas ikon-saja).
 */
export function SidebarBadge({
  count = 0,
  overdue = 0,
  label = "tugas menunggu tinjauan",
  variant = "pill",
  className,
}) {
  const safeCount = Math.max(0, Number(count || 0));
  const safeOverdue = Math.max(0, Number(overdue || 0));

  if (safeCount <= 0) return null;

  const hasOverdue = safeOverdue > 0;
  const displayValue = safeCount > 99 ? "99+" : String(safeCount);
  const description = buildSidebarBadgeDescription({
    count: safeCount,
    overdue: safeOverdue,
    label,
  });

  if (variant === "dot") {
    return (
      <span
        className={cn(
          "inline-block h-2.5 w-2.5 shrink-0 rounded-full ring-2 ring-brand-700",
          hasOverdue ? "bg-rose-600" : "bg-amber-300",
          className
        )}
      >
        <span className="sr-only">{description}</span>
      </span>
    );
  }

  return (
    <span
      className={cn(
        "relative inline-flex h-5 min-w-7 shrink-0 items-center justify-center rounded-full bg-amber-100 px-1.5 text-[10px] font-extrabold leading-none text-amber-950 tabular-nums",
        className
      )}
    >
      <span aria-hidden="true">{displayValue}</span>
      <span className="sr-only">{description}</span>
      {hasOverdue && (
        <span
          aria-hidden="true"
          className="absolute -right-0.5 -top-0.5 h-2 w-2 rounded-full bg-rose-600 ring-2 ring-brand-700"
        />
      )}
    </span>
  );
}

export default SidebarBadge;
