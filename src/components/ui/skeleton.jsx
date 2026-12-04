import { cn } from "@/lib/utils";

/**
 * Komponen Skeleton terpusat (shimmer halus, selaras tema LMI Event).
 */
export function Skeleton({ className, ...props }) {
  return (
    <div
      aria-hidden="true"
      className={cn(
        "relative overflow-hidden rounded-xl bg-slate-200/75 before:pointer-events-none before:absolute before:inset-0 before:-translate-x-full before:bg-linear-to-r before:from-transparent before:via-white/60 before:to-transparent before:animate-shimmer",
        className
      )}
      {...props}
    />
  );
}

/** Skeleton kartu event (selaras grid landing page). */
export function EventCardSkeleton() {
  return (
    <div className="overflow-hidden rounded-3xl border border-slate-200/80 bg-white shadow-sm">
      <Skeleton className="aspect-16/10 w-full rounded-none" />
      <div className="space-y-4 p-5">
        <div className="flex items-start gap-3">
          <Skeleton className="h-14 w-12 shrink-0 rounded-2xl" />
          <div className="flex-1 space-y-2">
            <Skeleton className="h-3 w-20 rounded-full" />
            <Skeleton className="h-4 w-full" />
            <Skeleton className="h-4 w-3/4" />
          </div>
        </div>
        <div className="space-y-2">
          <Skeleton className="h-3 w-2/3" />
          <Skeleton className="h-3 w-1/2" />
        </div>
        <div className="flex items-center justify-between border-t border-slate-100 pt-4">
          <div className="space-y-1.5">
            <Skeleton className="h-2.5 w-16" />
            <Skeleton className="h-5 w-24" />
          </div>
          <Skeleton className="h-9 w-28 rounded-full" />
        </div>
      </div>
    </div>
  );
}

/** Skeleton halaman detail event / kategori tiket. */
export function DetailPageSkeleton() {
  return (
    <div
      role="status"
      aria-live="polite"
      className="mx-auto w-full max-w-5xl px-4 py-8 sm:px-6"
    >
      <span className="sr-only">Memuat detail acara...</span>
      <Skeleton className="h-4 w-36 rounded-full" />
      <Skeleton className="mt-5 h-56 w-full rounded-3xl sm:h-72" />
      <div className="mt-6 grid gap-6 lg:grid-cols-12">
        <div className="space-y-4 lg:col-span-8">
          <div className="rounded-3xl border border-slate-200/80 bg-white p-6 space-y-3">
            <Skeleton className="h-3.5 w-24 rounded-full" />
            <Skeleton className="h-7 w-4/5" />
            <Skeleton className="h-4 w-2/3" />
          </div>
          <div className="rounded-3xl border border-slate-200/80 bg-white p-6 space-y-3">
            <Skeleton className="h-5 w-40" />
            <Skeleton className="h-4 w-full" />
            <Skeleton className="h-4 w-11/12" />
            <Skeleton className="h-4 w-4/5" />
          </div>
        </div>
        <div className="lg:col-span-4">
          <div className="rounded-3xl border border-slate-200/80 bg-white p-6 space-y-4">
            <Skeleton className="h-4 w-32" />
            <Skeleton className="h-20 w-full rounded-2xl" />
            <Skeleton className="h-12 w-full rounded-2xl" />
          </div>
        </div>
      </div>
    </div>
  );
}

/** Skeleton halaman pemesan & pembayaran checkout. */
export function CheckoutSkeleton() {
  return (
    <div role="status" aria-live="polite" className="mt-6 space-y-5">
      <span className="sr-only">Memuat halaman checkout...</span>
      <Skeleton className="h-12 w-full rounded-2xl" />
      <div className="grid gap-6 lg:grid-cols-12">
        <div className="space-y-4 lg:col-span-7">
          <div className="rounded-3xl border border-slate-200/80 bg-white p-6 space-y-4">
            <Skeleton className="h-5 w-44" />
            <div className="grid gap-3 sm:grid-cols-2">
              <Skeleton className="h-12 w-full rounded-xl" />
              <Skeleton className="h-12 w-full rounded-xl" />
              <Skeleton className="h-12 w-full rounded-xl" />
              <Skeleton className="h-12 w-full rounded-xl" />
            </div>
          </div>
          <Skeleton className="h-14 w-full rounded-2xl" />
        </div>
        <div className="lg:col-span-5">
          <div className="rounded-3xl border border-slate-200/80 bg-white p-6 space-y-4">
            <Skeleton className="h-4 w-36" />
            <div className="flex gap-3">
              <Skeleton className="h-20 w-24 shrink-0 rounded-xl" />
              <div className="flex-1 space-y-2">
                <Skeleton className="h-4 w-full" />
                <Skeleton className="h-3 w-3/4" />
                <Skeleton className="h-3 w-1/2" />
              </div>
            </div>
            <div className="space-y-2 border-t border-slate-100 pt-4">
              <Skeleton className="h-3.5 w-full" />
              <Skeleton className="h-3.5 w-full" />
              <Skeleton className="h-6 w-2/3" />
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

/** Skeleton panel dashboard (User, EO, Super Admin). */
export function DashboardSkeleton({ label = "Memuat dashboard..." }) {
  return (
    <div
      role="status"
      aria-live="polite"
      className="min-h-screen bg-[#F4F6F9] flex font-sans"
    >
      <span className="sr-only">{label}</span>

      {/* Sidebar Skeleton (Desktop) */}
      <aside className="hidden lg:flex fixed inset-y-0 left-0 w-72 flex-col justify-between bg-slate-900 border-r border-slate-800 p-5">
        <div className="space-y-6">
          <div className="h-12 flex items-center">
            <div className="h-8 w-28 rounded-xl bg-slate-800 animate-pulse" />
          </div>
          <div className="space-y-2.5">
            <div className="h-3 w-20 rounded bg-slate-800" />
            {Array.from({ length: 5 }).map((_, i) => (
              <div key={i} className="h-10 w-full rounded-xl bg-slate-800/80 animate-pulse" />
            ))}
          </div>
        </div>
        <div className="flex items-center gap-3 border-t border-slate-800 pt-4">
          <div className="h-9 w-9 rounded-xl bg-slate-800 animate-pulse" />
          <div className="flex-1 space-y-1.5">
            <div className="h-3 w-24 rounded bg-slate-800" />
            <div className="h-2.5 w-32 rounded bg-slate-800/70" />
          </div>
        </div>
      </aside>

      {/* Main Content Skeleton */}
      <div className="flex-1 flex flex-col min-w-0 lg:pl-72">
        <header className="h-20 bg-white/90 border-b border-slate-200/80 px-4 sm:px-8 flex items-center justify-between gap-4">
          <div className="space-y-2">
            <Skeleton className="h-3 w-28" />
            <Skeleton className="h-5 w-44" />
          </div>
          <div className="flex items-center gap-3">
            <Skeleton className="hidden sm:block h-8 w-32 rounded-full" />
            <Skeleton className="h-9 w-9 rounded-full" />
          </div>
        </header>

        <main className="flex-1 p-4 sm:p-8 max-w-7xl w-full mx-auto space-y-6">
          <div className="flex items-center gap-2.5 text-xs font-semibold text-slate-500">
            <span className="h-4 w-4 animate-spin rounded-full border-2 border-slate-200 border-t-brand-600" />
            <span>{label}</span>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {Array.from({ length: 4 }).map((_, i) => (
              <div key={i} className="rounded-3xl border border-slate-200/80 bg-white p-5 space-y-3">
                <Skeleton className="h-3.5 w-24" />
                <Skeleton className="h-7 w-28" />
                <Skeleton className="h-3 w-36" />
              </div>
            ))}
          </div>

          <div className="rounded-3xl border border-slate-200/80 bg-white p-6 space-y-4">
            <Skeleton className="h-5 w-48" />
            <Skeleton className="h-44 w-full rounded-2xl" />
          </div>
        </main>
      </div>
    </div>
  );
}

export default Skeleton;
