import Image from "next/image";
import { BRAND } from "@/constants/brand";

/**
 * Branded centered loading indicator dengan cincin putar biru-gold & logo LMI Event.
 * - `mode="page"` (default): mengisi satu halaman penuh (`min-h-screen`).
 * - `mode="overlay"`: menimpa layar dengan backdrop blur (mis. saat proses pembayaran).
 * - `mode="inline"`: di dalam kotak konten (mis. wizard acara).
 */
export default function BrandedLoader({
  label = "Memuat halaman...",
  sublabel = "Mohon tunggu sebentar",
  mode = "page",
}) {
  const wrapperClass =
    mode === "overlay"
      ? "fixed inset-0 z-50 flex items-center justify-center bg-slate-950/35 px-4 backdrop-blur-sm animate-in fade-in duration-150"
      : mode === "inline"
        ? "flex min-h-[280px] w-full items-center justify-center px-4 py-12"
        : "min-h-screen w-full bg-[#F4F6F9] flex items-center justify-center px-4";

  return (
    <div role="status" aria-live="polite" className={wrapperClass}>
      <div className="flex flex-col items-center rounded-3xl border border-slate-200/80 bg-white/95 px-9 py-8 text-center shadow-2xl shadow-brand-900/10 backdrop-blur-md">
        {/* Cincin putar dua warna (brand-600 + gold) mengelilingi logo */}
        <div className="relative flex h-20 w-20 items-center justify-center">
          <span
            aria-hidden="true"
            className="absolute inset-0 rounded-full border-4 border-brand-100 border-t-brand-600 border-r-gold animate-spin"
          />
          <div className="relative flex h-14 w-14 items-center justify-center rounded-full bg-white shadow-xs">
            <Image
              src="/images/LMIbiru.png"
              alt={BRAND.name}
              width={256}
              height={124}
              loading="eager"
              className="h-auto w-11 object-contain"
            />
          </div>
        </div>

        <p className="mt-5 text-sm font-extrabold tracking-tight text-slate-900">
          {label}
        </p>
        {sublabel && (
          <p className="mt-1 text-xs font-medium text-slate-400">{sublabel}</p>
        )}
      </div>
    </div>
  );
}
