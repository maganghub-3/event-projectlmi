// Sumber konstanta tunggal untuk data tiruan lencana (badge) sidebar Super Admin.
// Ubah ACTIVE_SIDEBAR_COUNT_PRESET ke "default" | "zero" | "single" | "ninetyNine" | "overflow120"
// untuk menguji skenario 0, 1, 99, dan 120 ("99+") dengan cepat.

export const ACTIVE_SIDEBAR_COUNT_PRESET = "default";

export const SIDEBAR_COUNT_POLL_INTERVAL_MS = 60_000;

export const SIDEBAR_COUNT_PRESETS = {
  // Data tiruan bawaan sesuai spesifikasi:
  // Pendaftaran EO baru: 2 (1 terlambat), Verifikasi dokumen: 2 (0),
  // Rekening & ganti nama: 3 (0), Kelola event: 2 (0),
  // Transaksi & refund: 2 (0), Keuangan & pencairan: 2 (1 terlambat).
  default: {
    eoPendaftaran: { count: 2, overdue: 1 },
    eoDokumen: { count: 2, overdue: 0 },
    eoRekening: { count: 3, overdue: 0 },
    event: { count: 2, overdue: 0 },
    transaksi: { count: 2, overdue: 0 },
    keuangan: { count: 2, overdue: 1 },
  },
  zero: {
    eoPendaftaran: { count: 0, overdue: 0 },
    eoDokumen: { count: 0, overdue: 0 },
    eoRekening: { count: 0, overdue: 0 },
    event: { count: 0, overdue: 0 },
    transaksi: { count: 0, overdue: 0 },
    keuangan: { count: 0, overdue: 0 },
  },
  single: {
    eoPendaftaran: { count: 1, overdue: 1 },
    eoDokumen: { count: 1, overdue: 0 },
    eoRekening: { count: 1, overdue: 0 },
    event: { count: 1, overdue: 0 },
    transaksi: { count: 1, overdue: 0 },
    keuangan: { count: 1, overdue: 0 },
  },
  ninetyNine: {
    eoPendaftaran: { count: 40, overdue: 3 },
    eoDokumen: { count: 30, overdue: 0 },
    eoRekening: { count: 29, overdue: 0 },
    event: { count: 99, overdue: 0 },
    transaksi: { count: 99, overdue: 2 },
    keuangan: { count: 99, overdue: 1 },
  },
  overflow120: {
    eoPendaftaran: { count: 120, overdue: 5 },
    eoDokumen: { count: 12, overdue: 0 },
    eoRekening: { count: 8, overdue: 0 },
    event: { count: 120, overdue: 0 },
    transaksi: { count: 105, overdue: 0 },
    keuangan: { count: 120, overdue: 4 },
  },
};

export const MOCK_ADMIN_SIDEBAR_COUNTS =
  SIDEBAR_COUNT_PRESETS[ACTIVE_SIDEBAR_COUNT_PRESET] ||
  SIDEBAR_COUNT_PRESETS.default;

// Nilai target waktu tinjauan per antrean (untuk dokumentasi kontrak & tampilan).
export const MOCK_SIDEBAR_SLA_TARGETS = {
  eoPendaftaran: "2 hari kerja",
  eoDokumen: "2 hari kerja",
  eoRekening: "2 hari kerja",
  event: "1 hari kerja",
  transaksi: "2 hari kerja",
  keuangan: "1 hari kerja",
};
