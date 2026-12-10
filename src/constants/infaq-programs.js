/**
 * Katalog program & preset nominal Infaq Kebaikan LMI Event (data awal / tiruan).
 *
 * TODO (Backend):
 * - Ganti data awal ini dengan endpoint backend:
 *   - GET    /api/admin/infaq/programs         (daftar seluruh program + ringkasan penghimpunan)
 *   - POST   /api/admin/infaq/programs         (tambah program baru)
 *   - PATCH  /api/admin/infaq/programs/:id     (ubah program / status aktif / default / urutan)
 *   - DELETE /api/admin/infaq/programs/:id     (hapus program tanpa transaksi aktif)
 *   - PATCH  /api/admin/infaq/settings         (ubah toggle aktif checkout & preset nominal)
 *   - GET    /api/infaq/programs               (katalog publik untuk halaman /checkout/infaq)
 */

export const INFAQ_CATEGORIES = [
  "Sosial & Dakwah",
  "Pendidikan",
  "Kemanusiaan",
  "Kesehatan",
  "Bencana & Darurat",
];

export const INFAQ_ICON_THEMES = {
  heart: {
    label: "Sosial & Dakwah (Hijau)",
    accentBg: "bg-emerald-50",
    accentText: "text-emerald-700",
    accentRing: "ring-emerald-200/80",
  },
  book: {
    label: "Pendidikan (Biru Brand)",
    accentBg: "bg-brand-50",
    accentText: "text-brand-700",
    accentRing: "ring-brand-200/80",
  },
  utensils: {
    label: "Pangan & Kemanusiaan (Kuning)",
    accentBg: "bg-amber-50",
    accentText: "text-amber-800",
    accentRing: "ring-amber-200/80",
  },
  droplets: {
    label: "Air Bersih & Kesehatan (Biru Langit)",
    accentBg: "bg-sky-50",
    accentText: "text-sky-700",
    accentRing: "ring-sky-200/80",
  },
};

export const DEFAULT_INFAQ_PRESET_VALUES = [
  5000, 10000, 15000, 25000, 50000, 100000,
];

export const INFAQ_NOMINAL_PRESETS = DEFAULT_INFAQ_PRESET_VALUES.map((value) => ({
  value,
  label: `Rp ${value.toLocaleString("id-ID")}`,
}));

export const INFAQ_PROGRAMS = [
  {
    id: "infaq-umum",
    title: "Infaq Umum Kebaikan LMI",
    category: "Sosial & Dakwah",
    badge: "Paling Dipilih",
    description:
      "Disalurkan secara fleksibel ke program sosial, kemanusiaan, dan dakwah yang paling mendesak bersama Lembaga Manajemen Infaq.",
    impact: "Membantu kebutuhan darurat & operasional layanan sosial LMI.",
    iconKey: "heart",
    accentBg: "bg-emerald-50",
    accentText: "text-emerald-700",
    accentRing: "ring-emerald-200/80",
    active: true,
    isDefault: true,
    targetAmount: 50000000,
    collectedAmount: 34250000,
    donorCount: 1284,
    updatedAt: "2026-12-05T09:00:00.000Z",
  },
  {
    id: "beasiswa-yatim",
    title: "Beasiswa Yatim & Pelajar Dhuafa",
    category: "Pendidikan",
    badge: "Program Unggulan",
    description:
      "Mendukung biaya sekolah, seragam, dan perlengkapan belajar anak-anak yatim serta pelajar dari keluarga prasejahtera.",
    impact: "Menjaga keberlanjutan pendidikan anak yatim binaan LMI.",
    iconKey: "book",
    accentBg: "bg-brand-50",
    accentText: "text-brand-700",
    accentRing: "ring-brand-200/80",
    active: true,
    isDefault: false,
    targetAmount: 40000000,
    collectedAmount: 26800000,
    donorCount: 842,
    updatedAt: "2026-12-04T14:20:00.000Z",
  },
  {
    id: "pangan-dhuafa",
    title: "Paket Pangan & Gizi Keluarga",
    category: "Kemanusiaan",
    badge: null,
    description:
      "Penyediaan paket sembako dan makanan bergizi bagi keluarga prasejahtera, lansia dhuafa, serta warga terdampak musibah.",
    impact: "Meringankan kebutuhan pangan harian keluarga membutuhkan.",
    iconKey: "utensils",
    accentBg: "bg-amber-50",
    accentText: "text-amber-800",
    accentRing: "ring-amber-200/80",
    active: true,
    isDefault: false,
    targetAmount: 30000000,
    collectedAmount: 18450000,
    donorCount: 615,
    updatedAt: "2026-12-03T11:10:00.000Z",
  },
  {
    id: "air-kesehatan",
    title: "Sedekah Air Bersih & Kesehatan",
    category: "Kesehatan",
    badge: null,
    description:
      "Pembangunan sumber air bersih dan dukungan layanan pemeriksaan kesehatan gratis untuk masyarakat di wilayah pelosok.",
    impact: "Menghadirkan akses air layak minum dan layanan medis dasar.",
    iconKey: "droplets",
    accentBg: "bg-sky-50",
    accentText: "text-sky-700",
    accentRing: "ring-sky-200/80",
    active: true,
    isDefault: false,
    targetAmount: 35000000,
    collectedAmount: 14900000,
    donorCount: 412,
    updatedAt: "2026-12-02T16:45:00.000Z",
  },
];

export const DEFAULT_INFAQ_PROGRAM_ID = INFAQ_PROGRAMS[0].id;

export function getInfaqProgramById(id, list = INFAQ_PROGRAMS) {
  return list.find((program) => program.id === id) || null;
}

export function resolveIconTheme(iconKey) {
  return INFAQ_ICON_THEMES[iconKey] || INFAQ_ICON_THEMES.heart;
}
