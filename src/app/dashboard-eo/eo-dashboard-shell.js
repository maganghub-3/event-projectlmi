"use client";

import { useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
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
import {
  getPengajuanPerubahanList,
  getPenyelenggaraById,
} from "@/features/organizers/api";
import {
  mapPengajuanToEoNotifications,
  readSeenEoNotificationIds,
  saveSeenEoNotificationIds,
} from "@/features/organizers/eo-notifications";
import { mapRemotePenyelenggaraToProfile } from "@/features/organizers/profile-mapper";
import {
  getEventById,
  getOrganizationServerSnapshot,
  getOrganizationSnapshot,
  saveOrganization,
  subscribeProfiles,
} from "@/app/dashboard-eo/_data/eo-dashboard-data";

const SECTION_TITLES = {
  overview: "Dashboard",
  events: "Acara Saya",
  promo: "Kode Promo",
  transaksi: "Pesanan",
  payout: "Keuangan",
  laporan: "Laporan",
  berita: "Cerita Event",
  profil: "Profil Organisasi",
  bantuan: "Bantuan",
  panduan: "Panduan EO",
};

const NOTIF_TONE_STYLES = {
  success: "bg-emerald-50 text-emerald-700",
  danger: "bg-rose-50 text-rose-700",
  warning: "bg-amber-50 text-amber-700",
};

export default function EODashboardLayout({ children }) {
  const pathname = usePathname();
  const router = useRouter();
  const { user, loading } = useRequireRole("organizer");
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const { collapsed: sidebarCollapsed, toggleCollapsed: toggleSidebarCollapsed } =
    useSidebarCollapsed();
  const [notifOpen, setNotifOpen] = useState(false);
  const [notifRefreshTick, setNotifRefreshTick] = useState(0);
  const [notifications, setNotifications] = useState([]);
  const [seenIds, setSeenIds] = useState([]);
  const notifContainerRef = useRef(null);
  const orgProfile = useSyncExternalStore(
    subscribeProfiles,
    () => getOrganizationSnapshot(user?.penyelenggaraId),
    () => getOrganizationServerSnapshot(user?.penyelenggaraId)
  );

  // Sinkronkan identitas EO dari GET /api/penyelenggara/[id] agar nama & status
  // profil langsung terisi sejak EO masuk dashboard.
  useEffect(() => {
    const numericId = Number(user?.penyelenggaraId);
    if (!Number.isInteger(numericId) || numericId <= 0) return undefined;

    let active = true;
    getPenyelenggaraById(numericId)
      .then((remote) => {
        if (!active || !remote) return;
        const localSnapshot = getOrganizationSnapshot(user.penyelenggaraId);
        const merged = mapRemotePenyelenggaraToProfile(remote, localSnapshot);
        saveOrganization(user.penyelenggaraId, merged);
      })
      .catch(() => null);

    return () => {
      active = false;
    };
  }, [user?.penyelenggaraId]);

  // Ambil notifikasi riil dari GET /api/penyelenggara/pengajuan (disetujui / ditolak / menunggu).
  useEffect(() => {
    const ownerId = user?.penyelenggaraId;
    if (!ownerId) return undefined;

    let active = true;
    const storedSeen = readSeenEoNotificationIds(ownerId);
    getPengajuanPerubahanList()
      .then((list) => {
        if (!active) return;
        setSeenIds(storedSeen);
        setNotifications(mapPengajuanToEoNotifications(list));
      })
      .catch(() => {
        if (!active) return;
        setSeenIds(storedSeen);
        setNotifications([]);
      });

    return () => {
      active = false;
    };
  }, [user?.penyelenggaraId, pathname, notifRefreshTick]);

  // Tutup dropdown notifikasi saat klik di luar atau tekan Escape.
  useEffect(() => {
    if (!notifOpen) return undefined;
    const handlePointerDown = (event) => {
      if (
        notifContainerRef.current &&
        !notifContainerRef.current.contains(event.target)
      ) {
        setNotifOpen(false);
      }
    };
    const handleKeyDown = (event) => {
      if (event.key === "Escape") setNotifOpen(false);
    };
    document.addEventListener("mousedown", handlePointerDown);
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("mousedown", handlePointerDown);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [notifOpen]);

  const seenSet = useMemo(() => new Set(seenIds), [seenIds]);
  const unreadCount = useMemo(
    () => notifications.filter((item) => !seenSet.has(item.id)).length,
    [notifications, seenSet]
  );

  const markRead = (idsToMark) => {
    const ownerId = user?.penyelenggaraId;
    if (!ownerId || !idsToMark.length) return;
    const next = Array.from(new Set([...seenIds, ...idsToMark]));
    setSeenIds(next);
    saveSeenEoNotificationIds(ownerId, next);
  };

  const handleToggleNotif = () => {
    setNotifOpen((prev) => {
      const opening = !prev;
      if (opening) setNotifRefreshTick((n) => n + 1);
      return opening;
    });
  };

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
  const pageTitle = inEvent
    ? getEventById(eventId)?.title ?? "Detail Acara"
    : SECTION_TITLES[sectionActiveItem] ?? "Dashboard";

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
            {/* Notification Dropdown */}
            <div ref={notifContainerRef} className="relative">
              <button
                type="button"
                onClick={handleToggleNotif}
                aria-expanded={notifOpen}
                aria-label={
                  unreadCount > 0
                    ? `Notifikasi penyelenggara (${unreadCount} belum dibaca)`
                    : "Notifikasi penyelenggara"
                }
                title="Notifikasi"
                className="relative p-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 hover:text-slate-900 transition cursor-pointer"
              >
                <Icon name="bell" className="w-5 h-5" />
                {unreadCount > 0 && (
                  <span
                    aria-hidden="true"
                    className="absolute -top-1 -right-1 flex h-4.5 min-w-4.5 items-center justify-center rounded-full bg-rose-500 px-1 text-[10px] font-extrabold text-white ring-2 ring-white tabular-nums"
                  >
                    {unreadCount > 9 ? "9+" : unreadCount}
                  </span>
                )}
              </button>

              {notifOpen && (
                <div className="absolute right-0 top-12 z-40 w-80 sm:w-96 rounded-2xl border border-slate-200 bg-white p-2 shadow-xl">
                  <div className="flex items-center justify-between gap-2 border-b border-slate-100 px-2.5 py-2">
                    <div className="flex items-center gap-2">
                      <p className="text-xs font-extrabold text-slate-900">Notifikasi</p>
                      {unreadCount > 0 && (
                        <span className="rounded-full bg-brand-50 px-2 py-0.5 text-[10px] font-extrabold text-brand-700">
                          {unreadCount} baru
                        </span>
                      )}
                    </div>
                    <div className="flex items-center gap-1">
                      {unreadCount > 0 && (
                        <button
                          type="button"
                          onClick={() =>
                            markRead(notifications.map((item) => item.id))
                          }
                          className="rounded-lg px-2 py-1 text-[11px] font-bold text-brand-700 hover:bg-brand-50 transition cursor-pointer"
                        >
                          Tandai dibaca
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => setNotifOpen(false)}
                        aria-label="Tutup notifikasi"
                        className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 cursor-pointer"
                      >
                        <Icon name="close" className="h-4 w-4" />
                      </button>
                    </div>
                  </div>

                  {notifications.length === 0 ? (
                    <div className="px-4 py-8 text-center">
                      <div className="mx-auto flex h-10 w-10 items-center justify-center rounded-full bg-slate-100 text-slate-400">
                        <Icon name="bell" className="h-5 w-5" />
                      </div>
                      <p className="mt-2.5 text-xs font-bold text-slate-800">
                        Belum ada notifikasi baru
                      </p>
                      <p className="mt-1 text-[11px] leading-relaxed text-slate-500">
                        Informasi pengajuan perubahan yang disetujui atau ditolak
                        Super Admin akan tampil di sini.
                      </p>
                    </div>
                  ) : (
                    <div className="max-h-96 divide-y divide-slate-100 overflow-y-auto">
                      {notifications.map((item) => {
                        const isUnread = !seenSet.has(item.id);
                        const toneCls =
                          NOTIF_TONE_STYLES[item.tone] ||
                          "bg-brand-50 text-brand-700";
                        return (
                          <button
                            key={item.id}
                            type="button"
                            onClick={() => {
                              markRead([item.id]);
                              setNotifOpen(false);
                              router.push(item.href);
                            }}
                            className={`flex w-full items-start gap-3 rounded-xl px-2.5 py-3 text-left transition hover:bg-slate-50 cursor-pointer ${
                              isUnread ? "bg-brand-50/35" : ""
                            }`}
                          >
                            <span className={`shrink-0 rounded-xl p-2 ${toneCls}`}>
                              <Icon name={item.icon} className="h-4 w-4" />
                            </span>
                            <span className="min-w-0 flex-1">
                              <span className="flex items-start justify-between gap-2">
                                <span className="block text-xs font-bold leading-snug text-slate-900">
                                  {item.title}
                                </span>
                                {isUnread && (
                                  <span
                                    aria-label="Belum dibaca"
                                    className="mt-1 h-2 w-2 shrink-0 rounded-full bg-brand-600"
                                  />
                                )}
                              </span>
                              {item.description && (
                                <span className="mt-0.5 block text-[11px] leading-relaxed text-slate-600 line-clamp-2">
                                  {item.description}
                                </span>
                              )}
                              {item.time && (
                                <span className="mt-1 block text-[10px] font-semibold text-slate-400">
                                  {item.time}
                                </span>
                              )}
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  )}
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



