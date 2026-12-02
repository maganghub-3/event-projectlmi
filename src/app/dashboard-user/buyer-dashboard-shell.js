"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import Icon from "@/app/landing/Icon";
import Sidebar, { buildBuyerNavItems } from "@/components/layout/sidebar";
import DashboardLoading from "@/components/layout/dashboard-loading";
import { userInitials } from "@/lib/session";
import { useRequireRole } from "@/lib/useRequireRole";
import { loadBuyerOrders, getOrderStatus } from "./_data/orders";

const SECTION_TITLES = {
  overview: "Beranda Akun",
  tiket: "Tiket Saya",
  pesanan: "Pesanan",
  profil: "Profil & Keamanan",
  bantuan: "Refund & Bantuan",
};

export default function BuyerDashboardShell({ children }) {
  const pathname = usePathname();
  const router = useRouter();
  const { user, loading } = useRequireRole("buyer");
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const [, setActiveItem] = useState("overview");
  const [pendingCount, setPendingCount] = useState(0);
  const notifRef = useRef(null);

  useEffect(() => {
    let active = true;
    const refresh = () =>
      loadBuyerOrders(user?.email)
        .then((orders) => {
          if (active) {
            setPendingCount(
              orders.filter(
                (order) => getOrderStatus(order) === "Menunggu pembayaran"
              ).length
            );
          }
        })
        .catch(() => {});
    refresh();
    window.addEventListener("storage", refresh);
    return () => {
      active = false;
      window.removeEventListener("storage", refresh);
    };
  }, [user]);

  useEffect(() => {
    if (!notifOpen) return;
    const onDocClick = (event) => {
      if (notifRef.current && !notifRef.current.contains(event.target)) {
        setNotifOpen(false);
      }
    };
    const onKeyDown = (event) => {
      if (event.key === "Escape") setNotifOpen(false);
    };
    document.addEventListener("mousedown", onDocClick);
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("mousedown", onDocClick);
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [notifOpen]);

  if (loading) return <DashboardLoading label="Memuat akun pembeli..." />;

  const sectionActiveItem = pathname.startsWith("/dashboard-user/tiket")
    ? "tiket"
    : pathname.startsWith("/dashboard-user/pesanan")
      ? "pesanan"
      : pathname.startsWith("/dashboard-user/profil")
        ? "profil"
        : pathname.startsWith("/dashboard-user/bantuan")
          ? "bantuan"
          : "overview";

  const pageTitle = SECTION_TITLES[sectionActiveItem] ?? "Beranda Akun";
  const displayName = user?.name || "Pembeli";
  const displayEmail = user?.email || "user@lmi.id";
  const avatar = userInitials(displayName, "PB");
  const navItems = buildBuyerNavItems(pendingCount);

  return (
    <div className="min-h-screen bg-[#F4F6F9] text-slate-800 flex font-sans selection:bg-brand-200 selection:text-brand-900">
      {/* 1. SIDEBAR TERPUSAT (sama dengan EO & Super Admin) */}
      <Sidebar
        sidebarOpen={sidebarOpen}
        setSidebarOpen={setSidebarOpen}
        activeItem={sectionActiveItem}
        setActiveItem={setActiveItem}
        navItems={navItems}
        homeHref="/dashboard-user"
        user={{
          name: displayName,
          caption: "Akun Pembeli",
          email: displayEmail,
          role: "Pembeli",
          avatar,
        }}
      />

      {/* 2. MAIN VIEWPORT WRAPPER */}
      <div className="flex-1 flex flex-col min-w-0 lg:pl-72 transition-all">
        {/* Topbar Header */}
        <header className="sticky top-0 z-30 h-20 bg-white/90 backdrop-blur-md border-b border-slate-200/80 px-4 sm:px-8 flex items-center justify-between gap-4">
          <div className="flex min-w-0 flex-1 items-center gap-3">
            {/* Mobile Hamburger Button */}
            <button
              type="button"
              onClick={() => setSidebarOpen(true)}
              className="lg:hidden p-2 rounded-xl bg-slate-100 text-slate-700 hover:bg-slate-200 transition"
              aria-label="Buka menu navigasi"
            >
              <Icon name="menu" className="w-5 h-5" />
            </button>

            <div className="min-w-0">
              <div className="flex items-center gap-1.5 text-[11px] text-slate-400">
                <Link href="/dashboard-user" className="hover:text-brand-700">
                  Dashboard
                </Link>
                <span>/</span>
                <span className="truncate font-semibold text-slate-600">
                  {pageTitle}
                </span>
              </div>
              <h1 className="truncate text-base sm:text-lg font-extrabold text-slate-900 tracking-tight">
                {pageTitle}
              </h1>
              <p className="text-xs text-slate-500 hidden sm:block">
                Panel Akun Pembeli
              </p>
            </div>
          </div>

          {/* Topbar Actions */}
          <div className="flex shrink-0 items-center gap-2 sm:gap-3">
            {pendingCount > 0 ? (
              <Link
                href="/dashboard-user/pesanan"
                className="hidden md:flex items-center gap-2 rounded-full border border-amber-200 bg-amber-50 px-3 py-1.5 text-[11px] font-bold text-amber-800 transition hover:bg-amber-100"
              >
                <span className="h-2 w-2 rounded-full bg-amber-500 animate-pulse" />
                {pendingCount} Menunggu Pembayaran
              </Link>
            ) : (
              <Link
                href="/#event"
                className="hidden md:flex items-center gap-2 rounded-full border border-brand-200 bg-brand-50 px-3 py-1.5 text-[11px] font-bold text-brand-700 transition hover:bg-brand-100"
              >
                <Icon name="ticket" className="h-3.5 w-3.5" />
                Jelajahi Acara
              </Link>
            )}

            {/* Notification Dropdown */}
            <div ref={notifRef} className="relative">
              <button
                type="button"
                onClick={() => setNotifOpen((prev) => !prev)}
                aria-expanded={notifOpen}
                aria-label="Notifikasi pembeli"
                title="Notifikasi"
                className="relative p-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 hover:text-slate-900 transition"
              >
                <Icon name="bell" className="w-5 h-5" />
                {pendingCount > 0 && (
                  <span className="absolute top-1.5 right-1.5 w-2.5 h-2.5 rounded-full bg-rose-500 ring-2 ring-white" />
                )}
              </button>

              {notifOpen && (
                <div className="absolute right-0 top-12 z-40 w-80 rounded-2xl border border-slate-200 bg-white p-2 shadow-xl">
                  <div className="flex items-center justify-between px-2 py-1.5">
                    <p className="text-xs font-extrabold text-slate-900">
                      Notifikasi
                    </p>
                    <button
                      type="button"
                      onClick={() => setNotifOpen(false)}
                      aria-label="Tutup notifikasi"
                      className="rounded-lg p-1 text-slate-400 hover:bg-slate-100"
                    >
                      <Icon name="close" className="h-4 w-4" />
                    </button>
                  </div>
                  {pendingCount > 0 ? (
                    <button
                      type="button"
                      onClick={() => {
                        setNotifOpen(false);
                        router.push("/dashboard-user/pesanan");
                      }}
                      className="flex w-full items-start gap-3 rounded-xl px-2 py-3 text-left transition hover:bg-slate-50"
                    >
                      <span className="rounded-lg bg-amber-50 p-2 text-amber-700">
                        <Icon name="creditCard" className="h-4 w-4" />
                      </span>
                      <span className="min-w-0">
                        <span className="block text-xs font-bold text-slate-800">
                          {pendingCount} pesanan menunggu pembayaran
                        </span>
                        <span className="block text-[11px] text-slate-400">
                          Selesaikan pembayaran sebelum batas waktu habis.
                        </span>
                      </span>
                    </button>
                  ) : (
                    <p className="px-2 py-4 text-center text-xs text-slate-400">
                      Belum ada notifikasi baru.
                    </p>
                  )}
                </div>
              )}
            </div>

            {/* Profile Avatar Badge */}
            <div className="flex items-center gap-2 pl-2 border-l border-slate-200">
              <div className="w-8 h-8 rounded-full bg-brand-600 text-white font-bold text-xs flex items-center justify-center shadow-sm">
                {avatar}
              </div>
              <span className="text-xs font-bold text-slate-800 hidden sm:inline truncate max-w-[160px]">
                {displayName}
              </span>
            </div>
          </div>
        </header>

        {/* Page Children Content */}
        <main className="flex-1 p-4 sm:p-8 max-w-7xl w-full mx-auto">
          {user?.demo && (
            <p className="mb-6 rounded-2xl border border-amber-200 bg-amber-50 px-4 py-3 text-xs sm:text-sm font-medium text-amber-900">
              Mode contoh aktif. Pesanan dan tiket di halaman ini adalah data simulasi.
            </p>
          )}
          {children}
        </main>
      </div>
    </div>
  );
}
