import { EVENT_CATEGORIES } from "../constants/event-categories.js";

// Satu sumber konfigurasi untuk pengaturan profil penyelenggara (EO).
// Dipakai bersama oleh dashboard EO, halaman publik, dan kartu "Diselenggarakan oleh".

export const PROFILE_TABS = [
  { id: "profil", label: "Profil Publik" },
  { id: "verifikasi", label: "Verifikasi & Dokumen" },
  { id: "rekening", label: "Rekening Bank" },
  { id: "perubahan", label: "Pengajuan Perubahan" },
  { id: "keamanan", label: "Keamanan Akun" },
];

export const DEFAULT_PROFILE_TAB = "profil";

export function normalizeProfileTab(value) {
  return PROFILE_TABS.some((tab) => tab.id === value) ? value : DEFAULT_PROFILE_TAB;
}

export const ORGANIZER_LIMITS = {
  nameMin: 3,
  nameMax: 60,
  slugMin: 3,
  slugMax: 40,
  descriptionMax: 500,
  logoMaxBytes: 2 * 1024 * 1024,
  bannerMaxBytes: 3 * 1024 * 1024,
  documentMaxBytes: 5 * 1024 * 1024,
  socialHandleMax: 30,
};

export const IMAGE_TYPES = ["image/jpeg", "image/png", "image/webp"];
export const DOCUMENT_TYPES = ["application/pdf", "image/jpeg", "image/png"];

export const PUBLIC_BASE_URL = "https://event.lmizakat.id/penyelenggara";

// Kata yang dicadangkan sistem: tidak boleh dipakai sebagai slug publik EO.
export const RESERVED_ORGANIZER_SLUGS = [
  "admin",
  "api",
  "dashboard-eo",
  "dashboard-admin",
  "event",
  "authentication",
  "checkout",
  "penyelenggara",
  "daftar",
  "login",
  "register",
  "scan",
  "berita",
  "blog",
  "sub-kategori",
  "hubungi-kami",
  "tentang-kami",
  "checkout",
].filter((value, index, all) => all.indexOf(value) === index);

export const EO_TYPES = [
  { id: "perorangan", label: "Perorangan" },
  { id: "komunitas", label: "Komunitas" },
  { id: "perusahaan", label: "Perusahaan" },
];

// Daftar dokumen wajib per jenis EO — satu sumber konfigurasi.
export const REQUIRED_DOCUMENTS = {
  perorangan: [
    { id: "ktp", label: "KTP penyelenggara", hint: "Foto KTP yang masih berlaku." },
    { id: "npwp-pribadi", label: "NPWP pribadi", hint: "NPWP atau surat keterangan tidak punya NPWP." },
    { id: "surat-pernyataan", label: "Surat pernyataan penyelenggara", hint: "Bertanda tangan dan bermeterai." },
  ],
  komunitas: [
    { id: "surat-izin", label: "Surat izin penyelenggara", hint: "Surat izin dari pihak berwenang." },
    { id: "npwp-organisasi", label: "NPWP organisasi", hint: "NPWP komunitas/-organisasi." },
    { id: "profil-pengurus", label: "Data pengurus komunitas", hint: "Daftar pengurus beserta kontaknya." },
  ],
  perusahaan: [
    { id: "akta-pendirian", label: "Akta pendirian perusahaan", hint: "Akta notaris yang masih berlaku." },
    { id: "npwp-perusahaan", label: "NPWP perusahaan", hint: "NPWP badan usaha." },
    { id: "izin-usaha", label: "Izin usaha (NIB)", hint: "Nomor Induk Berusaha / izin operasional." },
  ],
};

export function requiredDocumentsFor(eoType) {
  return REQUIRED_DOCUMENTS[eoType] || REQUIRED_DOCUMENTS.komunitas;
}

export const DOCUMENT_STATUSES = [
  "Belum diunggah",
  "Menunggu verifikasi",
  "Terverifikasi",
  "Ditolak",
  "Kedaluwarsa",
];

export const VERIFICATION_STATUS = {
  TERVERIFIKASI: "TERVERIFIKASI",
  MENUNGGU: "MENUNGGU",
  DITANGGUHKAN: "DITANGGUHKAN",
  BELUM: "BELUM",
};

export const VERIFICATION_BADGES = {
  TERVERIFIKASI: "EO Terverifikasi",
  MENUNGGU: "Menunggu verifikasi",
  DITANGGUHKAN: "Ditangguhkan",
  BELUM: "Belum diverifikasi",
};

export const BANK_OPTIONS = [
  { id: "bca", label: "BCA", length: 10 },
  { id: "mandiri", label: "Mandiri", length: 12 },
  { id: "bni", label: "BNI", length: 10 },
  { id: "bri", label: "BRI", length: 11 },
  { id: "cimb", label: "CIMB Niaga", length: 12 },
  { id: "permata", label: "Permata", length: 10 },
];

export const BANK_VERIFICATION = {
  TERVERIFIKASI: "Terverifikasi",
  MENUNGGU: "Menunggu verifikasi",
};

// Dapat dipakai kembali oleh wizard acara bila ingin satu daftar kategori.
export const EVENT_CATEGORY_OPTIONS = EVENT_CATEGORIES.map(({ id, label }) => ({
  id,
  label,
}));

export function maskBankNumber(number = "") {
  const digits = String(number).replace(/\D/g, "");
  return digits.length > 4 ? `•••• ${digits.slice(-4)}` : digits || "-";
}
