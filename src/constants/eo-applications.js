// Konstanta terpusat untuk halaman Pengajuan EO di Dashboard Super Admin.
// Selaras dengan enum Prisma StatusVerifikasi: MENUNGGU | DISETUJUI | DITOLAK.

// Target waktu penyelesaian tinjauan pengajuan EO (hari kerja, Senin–Jumat).
export const EO_REVIEW_TARGET_BUSINESS_DAYS = 2;

export const EO_APPLICATION_STATUS = {
  MENUNGGU: "MENUNGGU",
  MENUNGGU_TINJAUAN: "MENUNGGU",
  DISETUJUI: "DISETUJUI",
  DITOLAK: "DITOLAK",
};

export const EO_APPLICATION_STATUS_META = {
  MENUNGGU: {
    label: "Menunggu tinjauan",
    tooltip: "Pengajuan baru yang menunggu pemeriksaan Super Admin.",
    tone: "warning",
    badgeClass: "bg-amber-100 text-amber-950 border-amber-300/90",
    sortOrder: 1,
  },
  DISETUJUI: {
    label: "Disetujui",
    tooltip: "Pengajuan telah disetujui dan akun penyelenggara aktif.",
    tone: "success",
    badgeClass: "bg-emerald-100 text-emerald-950 border-emerald-300/90",
    sortOrder: 2,
  },
  DITOLAK: {
    label: "Ditolak",
    tooltip: "Pengajuan ditolak oleh Super Admin.",
    tone: "danger",
    badgeClass: "bg-rose-100 text-rose-950 border-rose-300/90",
    sortOrder: 3,
  },
};

export const EO_APPLICATION_STATUS_TABS = [
  { id: "MENUNGGU", label: "Menunggu tinjauan" },
  { id: "DISETUJUI", label: "Disetujui" },
  { id: "DITOLAK", label: "Ditolak" },
  { id: "SEMUA", label: "Semua" },
];

export const EO_JENIS_LABELS = {
  PERORANGAN: "Perorangan",
  KOMUNITAS: "Komunitas",
  PERUSAHAAN: "Perusahaan",
  PT: "Perusahaan (PT)",
};

export const EO_JENIS_FILTER_OPTIONS = [
  { value: "ALL", label: "Semua jenis" },
  { value: "PERORANGAN", label: "Perorangan" },
  { value: "KOMUNITAS", label: "Komunitas" },
  { value: "PERUSAHAAN", label: "Perusahaan" },
];

export const EO_REQUIRED_DOC_COUNT_BY_JENIS = {
  PERORANGAN: 3,
  KOMUNITAS: 3,
  PERUSAHAAN: 3,
};

export const EO_PAGE_SIZE_OPTIONS = [10, 25, 50];
export const EO_DEFAULT_PAGE_SIZE = 10;
export const EO_SKELETON_ROW_COUNT = 6;
