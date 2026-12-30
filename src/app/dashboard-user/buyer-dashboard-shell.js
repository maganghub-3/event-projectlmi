"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { Compass, LogOut } from "lucide-react";
import Icon from "@/app/landing/Icon";
import {
  buildBuyerNavItems,
  resolveActiveNavId,
} from "@/constants/dashboard-nav";
import DashboardLoading from "@/components/layout/dashboard-loading";
import notify from "@/lib/sweetalert";
import { authFetch, clearToken, getToken } from "@/lib/authClient";
import { clearSession, userInitials } from "@/lib/session";
import { useRequireRole } from "@/lib/useRequireRole";
import { loadBuyerOrders, getOrderStatus } from "./_data/orders";

function formatRupiah(amount) {
  return new Intl.NumberFormat("id-ID", {
    style: "currency",
    currency: "IDR",
    maximumFractionDigits: 0,
  }).format(Number(amount || 0));
}

export default function BuyerDashboardShell({ children }) {
  const pathname = usePathname();
  const router = useRouter();
  const { user, loading } = useRequireRole("buyer");
  const [stats, setStats] = useState({
    pendingCount: 0,
    activeTickets: 0,
    totalInfaq: 0,
    totalOrders: 0,
  });

  useEffect(() => {
    if (!user) return undefined;
    let active = true;
    const refresh = () =>
      loadBuyerOrders(user?.email, { includeDetails: true })
        .then((orders) => {
          if (!active) return;
          const pendingCount = orders.filter(
            (order) => getOrderStatus(order) === "Menunggu pembayaran"
          ).length;
          const activeTickets = orders.reduce((sum, order) => {
            if (getOrderStatus(order) !== "Berhasil") return sum;
            const statuses = order.ticketStatuses || [];
            if (statuses.length > 0) {
              return sum + statuses.filter((s) => s === "Aktif").length;
            }
            return (
              sum +
              (order.tickets?.length ||
                order.ticketCount ||
                Number(order.qty || 0))
            );
          }, 0);
          const totalInfaq = orders.reduce((sum, order) => {
            if (getOrderStatus(order) !== "Berhasil") return sum;
            return (
              sum +
              Number(order.donation || order.infaq || order.infaqAmount || 0)
            );
          }, 0);
          setStats({
            pendingCount,
            activeTickets,
            totalInfaq,
            totalOrders: orders.length,
          });
        })
        .catch(() => {});
    refresh();
    window.addEventListener("storage", refresh);
    return () => {
      active = false;
      window.removeEventListener("storage", refresh);
    };
  }, [user, pathname]);

  if (loading) return <DashboardLoading label="Memuat akun pembeli..." />;

  const navSections = buildBuyerNavItems(stats.pendingCount);
  const flatNavItems = navSections.flatMap((section) => section.items || []);
  const activeNavId = resolveActiveNavId(navSections, pathname) || "overview";

  const displayName = user?.name || "Pembeli";
  const displayEmail = user?.email || "user@lmi.id";
  const avatar = userInitials(displayName, "PB");
  const avatarUrl = user?.avatarUrl || null;

  const handleLogout = async () => {
    const confirmed = await notify.confirm({
      title: "Keluar dari Akun?",
      text: "Anda akan keluar dari sesi ini dan diarahkan ke halaman login.",
      confirmText: "Ya, Keluar",
      cancelText: "Batal",
      danger: true,
    });
    if (!confirmed) return;

    if (getToken()) {
      await authFetch("/api/logout", { method: "POST" }).catch(() => null);
    }
    clearSession();
    clearToken();
    notify.toast("Berhasil keluar dari akun.");
    router.push("/authentication/login");
  };

  return (
    <div className="min-h-screen flex flex-col bg-[#F4F6F9] text-slate-800 font-sans selection:bg-brand-200 selection:text-brand-900 print:bg-white">
      {/* 1. PROFILE HERO BANNER */}
      <section className="relative overflow-hidden bg-linear-to-r from-brand-800 via-brand-700 to-brand-600 text-white print:hidden">
        {/* Dekorasi halus */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -top-20 -right-16 h-64 w-64 rounded-full bg-gold/25 blur-3xl"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -bottom-24 left-10 h-60 w-60 rounded-full bg-brand-400/30 blur-3xl"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 opacity-15"
          style={{
            backgroundImage:
              "radial-gradient(circle at 1px 1px, rgba(255,255,255,0.45) 1px, transparent 0)",
            backgroundSize: "24px 24px",
          }}
        />

        <div className="relative z-10 mx-auto max-w-5xl px-4 pt-5 pb-7 sm:px-6 sm:pt-6 sm:pb-9">
          {/* Baris aksi ringkas pengganti navbar publik */}
          <div className="mb-5 flex items-center justify-end gap-2 sm:gap-3 border-b border-white/10 pb-3.5 text-xs font-bold">
            <Link
              href="/explore"
              className="inline-flex items-center gap-1.5 rounded-full bg-white/10 px-3 py-1.5 text-white/90 transition hover:bg-white/20 hover:text-white"
            >
              <Compass className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Explore Event</span>
            </Link>
            <button
              type="button"
              onClick={handleLogout}
              className="inline-flex items-center gap-1.5 rounded-full bg-white/10 px-3 py-1.5 text-white/90 transition hover:bg-rose-500/80 hover:text-white cursor-pointer"
            >
              <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Keluar</span>
            </button>
          </div>
          <div className="flex flex-col gap-6 md:flex-row md:items-center md:justify-between">
            {/* Identitas Pembeli */}
            <div className="flex items-center gap-4 min-w-0">
              <Link
                href="/dashboard-user/profil"
                className="group relative shrink-0"
                title="Ganti foto profil"
              >
                <div className="flex h-16 w-16 sm:h-20 sm:w-20 items-center justify-center overflow-hidden rounded-full bg-white/15 text-xl sm:text-2xl font-black text-white shadow-lg ring-4 ring-white/25 transition group-hover:ring-gold/80">
                  {avatarUrl ? (
                    /* eslint-disable-next-line @next/next/no-img-element */
                    <img
                      src={avatarUrl}
                      alt={displayName}
                      className="h-full w-full object-cover"
                    />
                  ) : (
                    <span>{avatar}</span>
                  )}
                </div>
                <span className="absolute right-0 bottom-0 flex h-6 w-6 items-center justify-center rounded-full border-2 border-brand-700 bg-gold text-slate-950 shadow-sm">
                  <Icon name="camera" className="h-3 w-3" />
                </span>
              </Link>

              <div className="min-w-0">
                
                <h1 className="mt-1.5 truncate text-xl sm:text-2xl font-black tracking-tight text-white">
                  {displayName}
                </h1>
                <p className="truncate text-xs text-brand-100/90">
                  {displayEmail}
                </p>
              </div>
            </div>

            {/* Ringkasan Cepat Pembeli */}
            <div className="grid grid-cols-3 gap-2.5 sm:gap-3 shrink-0">
              <Link
                href="/dashboard-user/tiket"
                className="rounded-2xl border border-white/15 bg-white/10 px-3.5 py-3 backdrop-blur-md transition hover:bg-white/15"
              >
                <p className="text-[10px] font-bold uppercase tracking-wider text-brand-100">
                  Tiket Aktif
                </p>
                <p className="mt-1 text-lg sm:text-xl font-black text-white">
                  {stats.activeTickets}
                </p>
              </Link>

              <Link
                href="/dashboard-user/pesanan"
                className={`rounded-2xl border px-3.5 py-3 backdrop-blur-md transition ${
                  stats.pendingCount > 0
                    ? "border-gold/60 bg-gold/20 hover:bg-gold/30"
                    : "border-white/15 bg-white/10 hover:bg-white/15"
                }`}
              >
                <p className="text-[10px] font-bold uppercase tracking-wider text-brand-100">
                  Menunggu
                </p>
                <p className="mt-1 text-lg sm:text-xl font-black text-white">
                  {stats.pendingCount}
                </p>
              </Link>

              <div className="rounded-2xl border border-white/15 bg-white/10 px-3.5 py-3 backdrop-blur-md">
                <p className="text-[10px] font-bold uppercase tracking-wider text-brand-100">
                  {stats.totalInfaq > 0 ? "Infaq" : "Pesanan"}
                </p>
                <p className="mt-1 text-sm sm:text-base font-black text-gold truncate">
                  {stats.totalInfaq > 0
                    ? formatRupiah(stats.totalInfaq)
                    : stats.totalOrders}
                </p>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 2. HORIZONTAL TAB NAVIGATION BAR */}
      <div className="sticky top-0 z-30 border-b border-slate-200/80 bg-white/95 backdrop-blur-md shadow-2xs print:hidden">
        <div className="mx-auto max-w-5xl px-4 sm:px-6">
          <nav
            aria-label="Menu akun pembeli"
            className="flex items-center gap-1 overflow-x-auto scrollbar-none [&::-webkit-scrollbar]:hidden"
          >
            {flatNavItems.map((item) => {
              const isActive = activeNavId === item.id;
              return (
                <Link
                  key={item.id}
                  href={item.href}
                  className={`relative flex shrink-0 items-center gap-2 px-4 py-3.5 text-xs sm:text-sm font-bold transition-colors ${
                    isActive
                      ? "text-brand-700"
                      : "text-slate-500 hover:text-slate-900"
                  }`}
                >
                  <Icon
                    name={item.icon}
                    className={`h-4 w-4 ${
                      isActive ? "text-brand-600" : "text-slate-400"
                    }`}
                  />
                  <span>{item.label}</span>
                  {item.badge && (
                    <span
                      className={`rounded-full px-2 py-0.5 text-[10px] font-extrabold ${
                        item.badgeColor || "bg-amber-100 text-amber-800"
                      }`}
                    >
                      {item.badge}
                    </span>
                  )}
                  {isActive && (
                    <span
                      aria-hidden="true"
                      className="absolute right-3 bottom-0 left-3 h-0.5 rounded-full bg-brand-600"
                    />
                  )}
                </Link>
              );
            })}
          </nav>
        </div>
      </div>

      {/* 3. MAIN CENTERED CONTENT */}
      <main className="mx-auto w-full max-w-5xl flex-1 px-4 py-6 sm:px-6 sm:py-10 print:p-0">
        {user?.demo && (
          <p className="mb-6 rounded-2xl border border-amber-200 bg-amber-50 px-4 py-3 text-xs sm:text-sm font-medium text-amber-900">
            Mode contoh aktif. Pesanan dan tiket di halaman ini adalah data simulasi.
          </p>
        )}
        {children}
      </main>
    </div>
  );
}
