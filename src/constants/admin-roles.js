// Konfigurasi terpusat peran (RBAC) & matriks hak akses untuk Dashboard Super Admin LMI Event.

export const INTERNAL_ADMIN_ROLE_IDS = [
  "SUPER_ADMIN",
  "ADMIN_KEUANGAN",
  "ADMIN_OPERASIONAL",
];

export const PUBLIC_USER_ROLE_IDS = ["ADMIN_EVENT", "PEMBELI"];

export const ROLE_META = {
  SUPER_ADMIN: {
    id: "SUPER_ADMIN",
    label: "Super Admin",
    shortLabel: "Super Admin",
    description: "Akses penuh seluruh ekosistem, manajemen staf admin, pengaturan sistem, & log audit.",
    cls: "bg-purple-100 text-purple-800 ring-1 ring-purple-200",
    dot: "bg-purple-600",
    isInternal: true,
    allowedNavIds: [
      "overview",
      "eo",
      "eo-pendaftaran",
      "eo-verifikasi",
      "eo-rekening",
      "eo-semua",
      "events",
      "transaksi",
      "keuangan",
      "infaq",
      "berita",
      "pengguna",
      "pengaturan",
    ],
  },
  ADMIN_KEUANGAN: {
    id: "ADMIN_KEUANGAN",
    label: "Admin Keuangan",
    shortLabel: "Keuangan",
    description: "Mengelola pencairan dana EO, verifikasi rekening, persetujuan refund, & program infaq.",
    cls: "bg-emerald-100 text-emerald-800 ring-1 ring-emerald-200",
    dot: "bg-emerald-600",
    isInternal: true,
    allowedNavIds: [
      "overview",
      "eo",
      "eo-rekening",
      "transaksi",
      "keuangan",
      "infaq",
    ],
  },
  ADMIN_OPERASIONAL: {
    id: "ADMIN_OPERASIONAL",
    label: "Admin Operasional",
    shortLabel: "Operasional",
    description: "Meninjau pengajuan & dokumen EO, moderasi event masuk, serta pengelolaan berita.",
    cls: "bg-sky-100 text-sky-800 ring-1 ring-sky-200",
    dot: "bg-sky-600",
    isInternal: true,
    allowedNavIds: [
      "overview",
      "eo",
      "eo-pendaftaran",
      "eo-verifikasi",
      "eo-semua",
      "events",
      "berita",
    ],
  },
  ADMIN_EVENT: {
    id: "ADMIN_EVENT",
    label: "Admin EO",
    shortLabel: "Admin EO",
    description: "Penyelenggara mitra yang membuat dan mengelola acara di platform.",
    cls: "bg-brand-100 text-brand-700 ring-1 ring-brand-200",
    dot: "bg-brand-600",
    isInternal: false,
    allowedNavIds: [],
  },
  PEMBELI: {
    id: "PEMBELI",
    label: "Pembeli",
    shortLabel: "Pembeli",
    description: "Pengguna publik yang membeli tiket acara dan merchandise.",
    cls: "bg-slate-100 text-slate-700 ring-1 ring-slate-200",
    dot: "bg-slate-500",
    isInternal: false,
    allowedNavIds: [],
  },
};

export const PERMISSION_MATRIX = [
  {
    id: "overview",
    module: "Ringkasan Dashboard",
    detail: "Melihat statistik utama & antrean kerja sesuai bidang",
    roles: { SUPER_ADMIN: true, ADMIN_KEUANGAN: true, ADMIN_OPERASIONAL: true },
  },
  {
    id: "eo-onboarding",
    module: "Pengajuan & Verifikasi Dokumen EO",
    detail: "Menyetujui/menolak pendaftar EO baru dan verifikasi KTP/NPWP/SK",
    roles: { SUPER_ADMIN: true, ADMIN_KEUANGAN: false, ADMIN_OPERASIONAL: true },
  },
  {
    id: "eo-rekening",
    module: "Verifikasi Rekening & Ganti Nama EO",
    detail: "Validasi rekening bank pencairan dana milik penyelenggara",
    roles: { SUPER_ADMIN: true, ADMIN_KEUANGAN: true, ADMIN_OPERASIONAL: false },
  },
  {
    id: "events",
    module: "Moderasi & Kelola Event",
    detail: "Review publikasi event, status unggulan, dan penangguhan acara",
    roles: { SUPER_ADMIN: true, ADMIN_KEUANGAN: false, ADMIN_OPERASIONAL: true },
  },
  {
    id: "transaksi",
    module: "Transaksi & Persetujuan Refund",
    detail: "Memantau pembayaran tiket & memutuskan pengajuan pengembalian dana",
    roles: { SUPER_ADMIN: true, ADMIN_KEUANGAN: true, ADMIN_OPERASIONAL: false },
  },
  {
    id: "keuangan",
    module: "Keuangan & Pencairan Dana (Payout)",
    detail: "Memproses pencairan saldo EO & rekonsiliasi biaya layanan",
    roles: { SUPER_ADMIN: true, ADMIN_KEUANGAN: true, ADMIN_OPERASIONAL: false },
  },
  {
    id: "infaq",
    module: "Kelola Program Infaq",
    detail: "Mengatur program penyaluran, preset nominal, & pantau himpunan infaq",
    roles: { SUPER_ADMIN: true, ADMIN_KEUANGAN: true, ADMIN_OPERASIONAL: false },
  },
  {
    id: "berita",
    module: "Kelola Berita & Cerita Event",
    detail: "Publikasi & moderasi artikel cerita kegiatan",
    roles: { SUPER_ADMIN: true, ADMIN_KEUANGAN: false, ADMIN_OPERASIONAL: true },
  },
  {
    id: "pengguna",
    module: "Manajemen Staf Admin & Pengguna",
    detail: "Menambah staf internal, ubah peran akses, & blokir akun bermasalah",
    roles: { SUPER_ADMIN: true, ADMIN_KEUANGAN: false, ADMIN_OPERASIONAL: false },
  },
  {
    id: "pengaturan",
    module: "Pengaturan Platform & Log Audit",
    detail: "Mengatur tarif biaya layanan global & meninjau seluruh log audit",
    roles: { SUPER_ADMIN: true, ADMIN_KEUANGAN: false, ADMIN_OPERASIONAL: false },
  },
];

export function isInternalAdminRole(role) {
  return INTERNAL_ADMIN_ROLE_IDS.includes(role);
}

export function canAccessAdminNav(role, navId) {
  const meta = ROLE_META[role] || ROLE_META.SUPER_ADMIN;
  if (!meta.isInternal) return false;
  return meta.allowedNavIds.includes(navId);
}

/**
 * Menyaring daftar menu sidebar admin agar hanya menampilkan menu yang sesuai
 * dengan wewenang peran aktif (mis. Admin Keuangan hanya melihat menu keuangan).
 */
export function filterAdminNavByRole(navSections = [], role = "SUPER_ADMIN") {
  return navSections
    .map((section) => {
      const items = (section.items || [])
        .map((item) => {
          if (Array.isArray(item.children) && item.children.length > 0) {
            const allowedChildren = item.children.filter((child) =>
              canAccessAdminNav(role, child.id)
            );
            if (allowedChildren.length === 0) return null;
            return { ...item, children: allowedChildren };
          }
          return canAccessAdminNav(role, item.id) ? item : null;
        })
        .filter(Boolean);

      if (items.length === 0) return null;
      return { ...section, items };
    })
    .filter(Boolean);
}

/**
 * Menentukan peran internal admin aktif langsung dari sesi pengguna yang sedang login.
 */
export function resolveAdminRoleFromSession(session) {
  const peran = session?.peran;
  if (INTERNAL_ADMIN_ROLE_IDS.includes(peran)) return peran;
  return "SUPER_ADMIN";
}
