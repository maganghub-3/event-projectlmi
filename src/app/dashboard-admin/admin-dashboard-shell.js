"use client";

import { useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { ChevronRight, ShieldAlert } from "lucide-react";
import Icon from "@/app/landing/Icon";
import Button from "@/components/ui/button";
import Sidebar, {
  SidebarCollapseButton,
  useSidebarCollapsed,
} from "@/components/layout/sidebar";
import {
  buildAdminNavItems,
  resolveActiveNavId,
} from "@/constants/dashboard-nav";
import {
  ROLE_META,
  canAccessAdminNav,
  filterAdminNavByRole,
  resolveAdminRoleFromSession,
} from "@/constants/admin-roles";
import DashboardLoading from "@/components/layout/dashboard-loading";
import notify from "@/lib/sweetalert";
import { userInitials } from "@/lib/session";
import { useRequireRole } from "@/lib/useRequireRole";
import {
  SidebarCountsProvider,
  useSidebarCounts,
} from "@/features/admin/sidebar-counts-context";

const ROUTE_META = {
  overview: {
    title: "Panel Super Admin",
    subtitle: "Kendali penuh ekosistem event, tiket, infaq, dan penyelenggara",
  },
  eo: {
    title: "Pengajuan EO",
    subtitle: "Tinjau permohonan penyelenggara baru dan kelengkapan berkas awal",
    breadcrumbs: [
      { label: "Penyelenggara", href: "/dashboard-admin/eo/semua" },
      { label: "Pengajuan EO" },
    ],
  },
  "eo-pendaftaran": {
    title: "Pengajuan EO",
    subtitle: "Tinjau permohonan penyelenggara baru dan kelengkapan berkas awal",
    breadcrumbs: [
      { label: "Penyelenggara", href: "/dashboard-admin/eo/semua" },
      { label: "Pengajuan EO" },
    ],
  },
  "eo-verifikasi": {
    title: "Verifikasi Dokumen",
    subtitle: "Periksa berkas KTP, NPWP, NIB/SIUP, atau SK Komunitas untuk lencana terverifikasi",
    breadcrumbs: [
      { label: "Penyelenggara", href: "/dashboard-admin/eo/semua" },
      { label: "Verifikasi Dokumen" },
    ],
  },
  "eo-rekening": {
    title: "Rekening & Ganti Nama",
    subtitle: "Verifikasi rekening pencairan dana, riwayat perubahan rekening, dan ubah nama EO",
    breadcrumbs: [
      { label: "Penyelenggara", href: "/dashboard-admin/eo/semua" },
      { label: "Rekening & Ganti Nama" },
    ],
  },
  "eo-semua": {
    title: "Semua Penyelenggara",
    subtitle: "Direktori seluruh penyelenggara aktif, menunggu, maupun ditangguhkan",
    breadcrumbs: [
      { label: "Penyelenggara" },
      { label: "Semua Penyelenggara" },
    ],
  },
  events: {
    title: "Kelola & Moderasi Event",
    subtitle: "Review event masuk, pantau performa kuota, dan atur event unggulan",
  },
  transaksi: {
    title: "Transaksi & Refund",
    subtitle: "Pantau arus pembayaran tiket, infaq kebaikan, dan pengajuan refund pembeli",
  },
  keuangan: {
    title: "Keuangan & Pencairan Dana",
    subtitle: "Proses pencairan dana EO, rekap biaya platform, dan laporan infaq",
  },
  infaq: {
    title: "Kelola Program Infaq",
    subtitle: "Atur katalog program penyaluran, preset nominal checkout, dan pantau penghimpunan infaq",
  },
  berita: {
    title: "Kelola Berita & Cerita Event",
    subtitle: "Moderasi dan publikasi artikel cerita event untuk pengunjung",
  },
  pengguna: {
    title: "Data Pengguna",
    subtitle: "Kelola akun pembeli, admin EO, peran akses, dan status blokir",
  },
  pengaturan: {
    title: "Pengaturan Platform & Log Audit",
    subtitle: "Atur biaya layanan, nominal infaq kebaikan, dan pantau rekam aktivitas",
  },
};

function AdminDashboardShellInner({ children }) {
  const pathname = usePathname();
  const { user, loading } = useRequireRole("super_admin");
  const { queues } = useSidebarCounts();
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const { collapsed: sidebarCollapsed, toggleCollapsed: toggleSidebarCollapsed } =
    useSidebarCollapsed();
  const activeRole = resolveAdminRoleFromSession(user);
  const roleMeta = ROLE_META[activeRole] || ROLE_META.SUPER_ADMIN;

  const fullNavItems = buildAdminNavItems();
  const navItems = filterAdminNavByRole(fullNavItems, activeRole);
  const pendingEo =
    (queues.eoPendaftaran?.count || 0) +
    (queues.eoDokumen?.count || 0) +
    (queues.eoRekening?.count || 0);
  const pendingEvents = queues.event?.count || 0;
  const pendingRefunds = queues.transaksi?.count || 0;
  const pendingPayouts = queues.keuangan?.count || 0;
  const totalActionable =
    pendingEo + pendingEvents + pendingRefunds + pendingPayouts;
  const activeItem = resolveActiveNavId(fullNavItems, pathname) || "overview";
  const hasRouteAccess = canAccessAdminNav(activeRole, activeItem);
  const baseMeta = ROUTE_META[activeItem] || ROUTE_META.overview;
  const isEoAppDetail = pathname?.startsWith("/dashboard-admin/eo/pendaftaran/");
  const isEoOrgDetail = pathname?.startsWith("/dashboard-admin/eo/semua/");
  const meta = isEoAppDetail
    ? {
        title: "Tinjau Pengajuan EO",
        subtitle: baseMeta.subtitle,
        breadcrumbs: [
          { label: "Penyelenggara", href: "/dashboard-admin/eo/semua" },
          { label: "Pengajuan EO", href: "/dashboard-admin/eo/pendaftaran" },
          { label: "Tinjau Pengajuan" },
        ],
      }
    : isEoOrgDetail
    ? {
        title: "Detail Penyelenggara",
        subtitle: baseMeta.subtitle,
        breadcrumbs: [
          { label: "Penyelenggara", href: "/dashboard-admin/eo/semua" },
          { label: "Semua Penyelenggara", href: "/dashboard-admin/eo/semua" },
          { label: "Detail Penyelenggara" },
        ],
      }
    : baseMeta;

  const handleNotificationClick = () => {
    notify.alert({
      title: "Ringkasan Antrean Super Admin",
      html: `
        <div style="text-align: left; font-size: 13px; line-height: 1.7;">
          <p style="margin-bottom: 6px;"><strong>Verifikasi EO & Rekening:</strong> ${pendingEo} butuh tinjauan</p>
          <p style="margin-bottom: 6px;"><strong>Moderasi Event Baru:</strong> ${pendingEvents} menunggu review</p>
          <p style="margin-bottom: 6px;"><strong>Pencairan Dana EO:</strong> ${pendingPayouts} antrean menunggu</p>
          <p style="margin-bottom: 8px;"><strong>Pengajuan Refund:</strong> ${pendingRefunds} permintaan baru</p>
          <hr style="margin: 8px 0; border: 0; border-top: 1px solid #e2e8f0;"/>
          <p style="color: #64748b;">Semua layanan tiket dan pembayaran online berjalan normal.</p>
        </div>
      `,
      icon: "info",
    });
  };

  if (loading) {
    return <DashboardLoading label="Memuat panel admin..." />;
  }

  const displayName = user?.name || "Super Administrator";
  const displayEmail = user?.email || "admin@lmi.id";
  const avatar = userInitials(displayName, "SA");
  const parentBreadcrumbs = Array.isArray(meta.breadcrumbs)
    ? meta.breadcrumbs.filter((crumb, idx) => {
        const isLast = idx === meta.breadcrumbs.length - 1;
        return !(isLast && (!crumb.href || crumb.label === meta.title));
      })
    : [];

  return (
    <div className="relative min-h-screen w-full overflow-x-clip bg-[#F4F6F9] text-slate-800 flex font-sans selection:bg-brand-200 selection:text-brand-900">
      <Sidebar
        sidebarOpen={sidebarOpen}
        setSidebarOpen={setSidebarOpen}
        collapsed={sidebarCollapsed}
        onToggleCollapse={toggleSidebarCollapsed}
        navItems={navItems}
        countMap={queues}
        homeHref="/dashboard-admin"
        user={{
          name: displayName,
          email: displayEmail,
          caption: roleMeta.label,
          role: roleMeta.label,
          avatar,
        }}
      />

      <div
        className={`flex-1 flex flex-col min-w-0 w-full max-w-full transition-[padding] duration-200 ease-out motion-reduce:transition-none ${
          sidebarCollapsed ? "lg:pl-20" : "lg:pl-72"
        }`}
      >
        <header className="sticky top-0 z-30 h-20 bg-white/90 backdrop-blur-md border-b border-slate-200/80 px-4 sm:px-8 flex items-center justify-between gap-4">
          <div className="flex min-w-0 flex-1 items-center gap-3">
            <button
              type="button"
              onClick={() => setSidebarOpen(true)}
              className="lg:hidden p-2 rounded-xl bg-slate-100 text-slate-700 hover:bg-slate-200 transition"
              aria-label="Buka menu navigasi"
            >
              <Icon name="menu" className="w-5 h-5" />
            </button>

            <SidebarCollapseButton
              collapsed={sidebarCollapsed}
              onToggle={toggleSidebarCollapsed}
            />

            <div className="min-w-0 flex-1">
              {parentBreadcrumbs.length > 0 && (
                <nav
                  aria-label="Breadcrumb"
                  className="mb-0.5 flex items-center gap-1 overflow-hidden whitespace-nowrap text-[11px] font-semibold leading-none text-slate-400"
                >
                  {parentBreadcrumbs.map((crumb, idx) => (
                    <span
                      key={crumb.label}
                      className="inline-flex min-w-0 items-center gap-1"
                    >
                      {idx > 0 && (
                        <ChevronRight
                          aria-hidden="true"
                          className="h-3 w-3 shrink-0 text-slate-300"
                        />
                      )}
                      {crumb.href ? (
                        <Link
                          href={crumb.href}
                          className="truncate rounded transition hover:text-brand-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-600"
                        >
                          {crumb.label}
                        </Link>
                      ) : (
                        <span className="truncate">{crumb.label}</span>
                      )}
                    </span>
                  ))}
                </nav>
              )}
              <h1 className="truncate text-base sm:text-lg font-extrabold leading-tight text-slate-900 tracking-tight">
                {meta.title}
              </h1>
              {parentBreadcrumbs.length === 0 && (
                <p className="mt-0.5 hidden sm:block truncate text-xs text-slate-500">
                  {meta.subtitle}
                </p>
              )}
            </div>
          </div>

          <div className="flex shrink-0 items-center gap-2 sm:gap-3">
            <div className="hidden md:flex items-center gap-2 px-3 py-1.5 rounded-full bg-emerald-50 border border-emerald-200/80 text-[11px] font-bold text-emerald-700">
              <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
              <span>Sistem Normal</span>
            </div>

            <button
              type="button"
              onClick={handleNotificationClick}
              className="relative p-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 hover:text-slate-900 transition"
              aria-label="Notifikasi sistem"
            >
              <Icon name="bell" className="w-5 h-5" />
              {totalActionable > 0 && (
                <span className="absolute top-1.5 right-1.5 w-2.5 h-2.5 rounded-full bg-rose-600 ring-2 ring-white" />
              )}
            </button>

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

        <main className="flex-1 min-w-0 w-full max-w-7xl mx-auto p-4 sm:p-8">
          {hasRouteAccess ? (
            children
          ) : (
            <section className="mx-auto max-w-lg rounded-3xl border border-rose-200/90 bg-white p-8 text-center shadow-sm">
              <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-rose-50 text-rose-600 ring-1 ring-rose-200">
                <ShieldAlert className="h-6 w-6" aria-hidden="true" />
              </div>
              <h2 className="mt-4 text-lg font-extrabold text-slate-900">
                Akses Terbatas untuk {roleMeta.label}
              </h2>
              <p className="mt-1.5 text-xs leading-relaxed text-slate-500">
                Halaman <strong>{meta.title}</strong> berada di luar kewenangan peran{" "}
                <strong>{roleMeta.label}</strong> sesuai kebijakan pemisahan tugas (RBAC) LMI Event.
              </p>
              <div className="mt-5 flex flex-wrap items-center justify-center gap-2">
                <Button href="/dashboard-admin" variant="primary" size="sm" rounded="xl">
                  Kembali ke Ringkasan
                </Button>
              </div>
            </section>
          )}
        </main>
      </div>
    </div>
  );
}

export default function AdminDashboardLayout({ children }) {
  return (
    <SidebarCountsProvider>
      <AdminDashboardShellInner>{children}</AdminDashboardShellInner>
    </SidebarCountsProvider>
  );
}
