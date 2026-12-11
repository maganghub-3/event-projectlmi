"use client";

import { useState, useSyncExternalStore } from "react";
import Image from "next/image";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import Icon from "@/app/landing/Icon";
import Sidebar, {
  SidebarCollapseButton,
  useSidebarCollapsed,
} from "@/components/layout/sidebar";
import {
  EO_NAV_ITEMS,
  buildEoEventNavItems,
  resolveActiveNavId,
} from "@/constants/dashboard-nav";
import DashboardLoading from "@/components/layout/dashboard-loading";
import { userInitials } from "@/lib/session";
import { useRequireRole } from "@/lib/useRequireRole";
import { VERIFICATION_BADGES } from "@/lib/organizer-profile-config";
import {
  getEventById,
  getOrganizationServerSnapshot,
  getOrganizationSnapshot,
  getVerificationBadge,
  subscribeProfiles,
} from "@/app/dashboard-eo/_data/eo-dashboard-data";

const SECTION_TITLES = {
  overview: "Dashboard",
  events: "Acara Saya",
  transaksi: "Pesanan",
  payout: "Keuangan",
  laporan: "Laporan",
  berita: "Cerita Event",
  profil: "Profil Organisasi",
  bantuan: "Bantuan",
  panduan: "Panduan EO",
};

const NOTIFICATIONS = [
  { id: "n1", icon: "ticket", title: "12 tiket baru terjual hari ini", time: "5 menit lalu", href: "/dashboard-eo/transaksi" },
  { id: "n2", icon: "checkBadge", title: "Dokumen verifikasi disetujui", time: "1 jam lalu", href: "/dashboard-eo/profil" },
  { id: "n3", icon: "wallet", title: "Payout Rp 12.500.000 dicairkan", time: "Kemarin", href: "/dashboard-eo/pencairan" },
];

export default function EODashboardLayout({ children }) {
  const pathname = usePathname();
  const router = useRouter();
  const { user, loading } = useRequireRole("organizer");
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const { collapsed: sidebarCollapsed, toggleCollapsed: toggleSidebarCollapsed } =
    useSidebarCollapsed();
  const [notifOpen, setNotifOpen] = useState(false);
  const orgProfile = useSyncExternalStore(
    subscribeProfiles,
    () => getOrganizationSnapshot(user?.penyelenggaraId),
    () => getOrganizationServerSnapshot(user?.penyelenggaraId)
  );

  const eventMatch = pathname.match(/^\/dashboard-eo\/event\/([^/]+)/);
  const inEvent = Boolean(eventMatch);
  const eventId = eventMatch?.[1];

  const sidebarNavItems = inEvent ? buildEoEventNavItems(eventId) : EO_NAV_ITEMS;
  const sectionActiveItem = pathname.startsWith("/dashboard-eo/panduan")
    ? "panduan"
    : resolveActiveNavId(EO_NAV_ITEMS, pathname) || "overview";

  if (loading) {
    return <DashboardLoading label="Memuat panel EO..." />;
  }

  const displayName = user?.name || "Event Organizer";
  const displayEmail = user?.email || "eo@lmi.id";

  const orgName = orgProfile.name || displayName;
  const avatar = userInitials(orgName, "EO");
  const avatarUrl = user?.avatarUrl || orgProfile.logoData || orgProfile.logo || null;
  const verificationStatus = getVerificationBadge(orgProfile);
  const pageTitle = inEvent
    ? getEventById(eventId)?.title ?? "Detail Acara"
    : SECTION_TITLES[sectionActiveItem] ?? "Dashboard";

  const isVerifiedBadge = verificationStatus === VERIFICATION_BADGES.TERVERIFIKASI;
  const isSuspendedBadge = verificationStatus === VERIFICATION_BADGES.DITANGGUHKAN;
  const statusStyle =
    isVerifiedBadge
      ? "bg-emerald-50 border-emerald-200 text-emerald-700"
      : isSuspendedBadge
        ? "bg-rose-50 border-rose-200 text-rose-700"
        : "bg-amber-50 border-amber-200 text-amber-700";
  const statusDot =
    isVerifiedBadge ? "bg-emerald-500" : isSuspendedBadge ? "bg-rose-500" : "bg-amber-500";

  return (
    <div className="min-h-screen bg-[#F4F6F9] text-slate-800 flex font-sans selection:bg-brand-200 selection:text-brand-900">
      {/* 1. SIDEBAR (src/components/layout/sidebar.jsx) */}
      <Sidebar
        sidebarOpen={sidebarOpen}
        setSidebarOpen={setSidebarOpen}
        collapsed={sidebarCollapsed}
        onToggleCollapse={toggleSidebarCollapsed}
        navItems={sidebarNavItems}
        homeHref="/dashboard-eo"
        user={{
          name: orgName,
          caption: `PIC: ${orgProfile.picName || displayName}`,
          email: displayEmail,
          role: "EO Mitra",
          avatar,
          avatarUrl,
        }}
      />

      {/* 2. MAIN VIEWPORT WRAPPER */}
      <div
        className={`flex-1 flex flex-col min-w-0 transition-[padding] duration-200 ease-out motion-reduce:transition-none ${
          sidebarCollapsed ? "lg:pl-20" : "lg:pl-72"
        }`}
      >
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

            {/* Desktop Collapse Toggle Button */}
            <SidebarCollapseButton
              collapsed={sidebarCollapsed}
              onToggle={toggleSidebarCollapsed}
            />

            <div className="min-w-0 flex-1">
              {sectionActiveItem === "dashboard" && !inEvent ? (
                <p className="mb-0.5 truncate text-[11px] font-semibold leading-none text-slate-400">
                  Panel Event Organizer
                </p>
              ) : (
                <nav
                  aria-label="Breadcrumb"
                  className="mb-0.5 flex items-center gap-1 overflow-hidden whitespace-nowrap text-[11px] font-semibold leading-none text-slate-400"
                >
                  <Link
                    href="/dashboard-eo"
                    className="truncate transition hover:text-brand-700"
                  >
                    Dashboard
                  </Link>
                  {inEvent && (
                    <>
                      <span aria-hidden="true" className="text-slate-300">
                        /
                      </span>
                      <Link
                        href="/dashboard-eo/events"
                        className="truncate transition hover:text-brand-700"
                      >
                        Acara Saya
                      </Link>
                    </>
                  )}
                </nav>
              )}
              <h1 className="truncate text-base sm:text-lg font-extrabold leading-tight text-slate-900 tracking-tight">
                {pageTitle}
              </h1>
            </div>
          </div>

          {/* Topbar Actions */}
          <div className="flex shrink-0 items-center gap-2 sm:gap-3">
            {/* Status Akun Pill - klik menuju dokumen verifikasi */}
            <Link
              href="/dashboard-eo/profil?tab=verifikasi"
              className={`hidden md:flex items-center gap-2 rounded-full border px-3 py-1.5 text-[11px] font-bold transition ${statusStyle}`}
              title="Lihat dokumen verifikasi"
            >
              <span className={`h-2 w-2 rounded-full ${statusDot}`} />
              {verificationStatus}
            </Link>

            {/* Notification Dropdown */}
            <div className="relative">
              <button
                type="button"
                onClick={() => setNotifOpen((prev) => !prev)}
                aria-expanded={notifOpen}
                aria-label="Notifikasi penyelenggara"
                title="Notifikasi"
                className="relative p-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 hover:text-slate-900 transition"
              >
                <Icon name="bell" className="w-5 h-5" />
                <span className="absolute top-1.5 right-1.5 w-2.5 h-2.5 rounded-full bg-rose-500 ring-2 ring-white" />
              </button>

              {notifOpen && (
                <div className="absolute right-0 top-12 z-40 w-80 rounded-2xl border border-slate-200 bg-white p-2 shadow-xl">
                  <div className="flex items-center justify-between px-2 py-1.5">
                    <p className="text-xs font-extrabold text-slate-900">Notifikasi</p>
                    <button
                      type="button"
                      onClick={() => setNotifOpen(false)}
                      aria-label="Tutup notifikasi"
                      className="rounded-lg p-1 text-slate-400 hover:bg-slate-100"
                    >
                      <Icon name="close" className="h-4 w-4" />
                    </button>
                  </div>
                  <div className="divide-y divide-slate-100">
                    {NOTIFICATIONS.map((item) => (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => {
                          setNotifOpen(false);
                          router.push(item.href);
                        }}
                        className="flex w-full items-start gap-3 px-2 py-3 text-left transition hover:bg-slate-50"
                      >
                        <span className="rounded-lg bg-brand-50 p-2 text-brand-700">
                          <Icon name={item.icon} className="h-4 w-4" />
                        </span>
                        <span className="min-w-0">
                          <span className="block text-xs font-bold text-slate-800">
                            {item.title}
                          </span>
                          <span className="block text-[11px] text-slate-400">{item.time}</span>
                        </span>
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </div>

            {/* Profile Avatar Badge */}
            <Link
              href="/dashboard-eo/profil"
              prefetch={false}
              className="flex items-center gap-2 pl-2 border-l border-slate-200 group"
              title="Kelola profil & logo organisasi"
            >
              {avatarUrl ? (
                String(avatarUrl).startsWith("/") ? (
                  <Image
                    src={avatarUrl}
                    alt={orgName}
                    width={32}
                    height={32}
                    className="w-8 h-8 rounded-full object-cover shadow-sm ring-2 ring-brand-100 group-hover:ring-brand-300 transition-colors"
                  />
                ) : (
                  /* eslint-disable-next-line @next/next/no-img-element */
                  <img
                    src={avatarUrl}
                    alt={orgName}
                    className="w-8 h-8 rounded-full object-cover shadow-sm ring-2 ring-brand-100 group-hover:ring-brand-300 transition-colors"
                  />
                )
              ) : (
                <div className="w-8 h-8 rounded-full bg-brand-600 text-white font-bold text-xs flex items-center justify-center shadow-sm">
                  {avatar}
                </div>
              )}
              <span className="text-xs font-bold text-slate-800 group-hover:text-brand-700 hidden sm:inline truncate max-w-40 transition">
                {orgName}
              </span>
            </Link>
          </div>
        </header>

        {/* Page Children Content */}
        <main className="flex-1 p-4 sm:p-8 max-w-7xl w-full mx-auto">
          {user?.mustChangePassword && !pathname.startsWith("/dashboard-eo/profil") && (
            <div className="mb-6 flex flex-col gap-3 rounded-2xl border border-amber-200 bg-amber-50/90 px-4 py-3.5 text-xs text-amber-950 shadow-2xs sm:flex-row sm:items-center sm:justify-between">
              <div className="flex items-start gap-2.5">
                <Icon name="alert" className="mt-0.5 h-4 w-4 shrink-0 text-amber-700" />
                <div>
                  <p className="font-extrabold text-amber-950">
                    Segera ubah kata sandi sementara Anda
                  </p>
                  <p className="mt-0.5 text-[11px] text-amber-900/90">
                    Anda masuk menggunakan kata sandi sementara dari email aktivasi. Ganti kata sandi Anda di menu Keamanan Akun demi keamanan dashboard EO.
                  </p>
                </div>
              </div>
              <Link
                href="/dashboard-eo/profil?tab=keamanan"
                className="inline-flex shrink-0 items-center justify-center rounded-xl bg-amber-600 px-3.5 py-2 text-xs font-bold text-white transition hover:bg-amber-700"
              >
                Ubah Kata Sandi
              </Link>
            </div>
          )}
          {children}
        </main>
      </div>
    </div>
  );
}



