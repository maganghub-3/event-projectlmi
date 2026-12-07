// Konstanta terpusat untuk halaman Pengajuan EO di Dashboard Super Admin.

// Target waktu penyelesaian tinjauan pengajuan EO (hari kerja, Senin–Jumat).
export const EO_REVIEW_TARGET_BUSINESS_DAYS = 2;

export const EO_APPLICATION_STATUS = {
  MENUNGGU_TINJAUAN: "MENUNGGU_TINJAUAN",
  MENUNGGU_EO: "MENUNGGU_EO",
  DISETUJUI: "DISETUJUI",
  DITOLAK: "DITOLAK",
};

export const EO_APPLICATION_STATUS_META = {
  MENUNGGU_TINJAUAN: {
    label: "Menunggu tinjauan",
    tooltip: "Pengajuan baru yang menunggu pemeriksaan Super Admin.",
    tone: "warning",
    badgeClass: "bg-amber-100 text-amber-950 border-amber-300/90",
    sortOrder: 1,
  },
  MENUNGGU_EO: {
    label: "Menunggu EO",
    tooltip: "Admin sudah meminta perbaikan, menunggu pendaftar.",
    tone: "brand",
    badgeClass: "bg-brand-50 text-brand-900 border-brand-300/90",
    sortOrder: 2,
  },
  DISETUJUI: {
    label: "Disetujui",
    tooltip: "Pengajuan telah disetujui dan akun penyelenggara aktif.",
    tone: "success",
    badgeClass: "bg-emerald-100 text-emerald-950 border-emerald-300/90",
    sortOrder: 3,
  },
  DITOLAK: {
    label: "Ditolak",
    tooltip: "Pengajuan ditolak oleh Super Admin.",
    tone: "danger",
    badgeClass: "bg-rose-100 text-rose-950 border-rose-300/90",
    sortOrder: 4,
  },
};

export const EO_APPLICATION_STATUS_TABS = [
  { id: "MENUNGGU_TINJAUAN", label: "Menunggu tinjauan" },
  { id: "MENUNGGU_EO", label: "Menunggu EO" },
  { id: "DISETUJUI", label: "Disetujui" },
  { id: "DITOLAK", label: "Ditolak" },
  { id: "SEMUA", label: "Semua" },
];

export const EO_JENIS_LABELS = {
  PERORANGAN: "Perorangan",
  KOMUNITAS: "Komunitas",
  PERUSAHAAN: "Perusahaan",
};

export const EO_JENIS_FILTER_OPTIONS = [
  { value: "ALL", label: "Semua jenis" },
  { value: "PERORANGAN", label: "Perorangan" },
  { value: "KOMUNITAS", label: "Komunitas" },
  { value: "PERUSAHAAN", label: "Perusahaan" },
];

export const EO_REQUIRED_DOC_COUNT_BY_JENIS = {
  PERORANGAN: 2,
  KOMUNITAS: 2,
  PERUSAHAAN: 3,
};

export const EO_PAGE_SIZE_OPTIONS = [10, 25, 50];
export const EO_DEFAULT_PAGE_SIZE = 10;
export const EO_SKELETON_ROW_COUNT = 6;
