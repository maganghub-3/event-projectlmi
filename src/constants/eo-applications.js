// Konstanta terpusat untuk halaman Pengajuan EO di Dashboard Super Admin.
// Selaras dengan enum Prisma StatusVerifikasi: MENUNGGU | DISETUJUI | DITOLAK.

// Target waktu penyelesaian tinjauan pengajuan EO (hari kerja, Senin–Jumat).
export const EO_REVIEW_TARGET_BUSINESS_DAYS = 2;

export const EO_APPLICATION_STATUS = {
  MENUNGGU: "MENUNGGU",
  MENUNGGU_TINJAUAN: "MENUNGGU",
  MENUNGGU_EO: "MENUNGGU_EO",
  DISETUJUI: "DISETUJUI",
  DITOLAK: "DITOLAK",
  DICABUT: "DICABUT",
};

export const EO_APPLICATION_STATUS_META = {
  MENUNGGU: {
    label: "Menunggu tinjauan",
    tooltip: "Pengajuan baru yang menunggu pemeriksaan admin.",
    tone: "warning",
    badgeClass: "bg-amber-100 text-amber-950 border-amber-300/90",
    sortOrder: 1,
  },
  MENUNGGU_EO: {
    label: "Menunggu perbaikan EO",
    tooltip: "Admin sudah meminta perbaikan data atau dokumen dari pendaftar.",
    tone: "brand",
    badgeClass: "bg-brand-50 text-brand-900 border-brand-300/90",
    sortOrder: 2,
  },
  DISETUJUI: {
    label: "Disetujui",
    tooltip: "Pengajuan telah disetujui dan akun menunggu aktivasi EO.",
    tone: "success",
    badgeClass: "bg-emerald-100 text-emerald-950 border-emerald-300/90",
    sortOrder: 3,
  },
  DITOLAK: {
    label: "Ditolak",
    tooltip: "Pengajuan ditolak oleh admin.",
    tone: "danger",
    badgeClass: "bg-rose-100 text-rose-950 border-rose-300/90",
    sortOrder: 4,
  },
  DICABUT: {
    label: "Persetujuan dicabut",
    tooltip: "Persetujuan sebelumnya telah dicabut oleh admin.",
    tone: "danger",
    badgeClass: "bg-rose-100 text-rose-950 border-rose-300/90",
    sortOrder: 5,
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

// Masa berlaku default tautan undangan aktivasi akun penyelenggara (jam).
export const ACTIVATION_INVITE_TTL_HOURS = 72;

// Pilihan alasan terstruktur untuk aksi Minta Perbaikan & Tolak Pengajuan EO.
export const EO_DECISION_REASON_OPTIONS = [
  {
    id: "ktp-buram",
    label: "Foto KTP buram, terpotong, atau tidak terbaca jelas",
  },
  {
    id: "nama-tidak-sesuai",
    label: "Nama penanggung jawab tidak sesuai dengan dokumen identitas",
  },
  {
    id: "dokumen-kedaluwarsa",
    label: "Dokumen legalitas atau identitas sudah kedaluwarsa",
  },
  {
    id: "info-tidak-terverifikasi",
    label: "Informasi organisasi tidak dapat diverifikasi",
  },
  {
    id: "rekening-tidak-sesuai",
    label: "Data rekening pencairan tidak sesuai identitas penyelenggara",
  },
  {
    id: "lainnya",
    label: "Lainnya (jelaskan di catatan)",
  },
];

// Pilihan alasan terstruktur untuk aksi Cabut Persetujuan EO.
export const EO_REVOKE_REASON_OPTIONS = [
  {
    id: "dokumen-palsu",
    label: "Ditemukan ketidaksesuaian atau kejanggalan pada dokumen legalitas",
  },
  {
    id: "pelanggaran-kebijakan",
    label: "Pelanggaran ketentuan penyelenggara LMI Event",
  },
  {
    id: "permintaan-eo",
    label: "Permintaan pembatalan dari pihak penyelenggara",
  },
  {
    id: "kesalahan-persetujuan",
    label: "Kesalahan administratif saat persetujuan",
  },
  {
    id: "lainnya",
    label: "Lainnya (jelaskan di catatan)",
  },
];
