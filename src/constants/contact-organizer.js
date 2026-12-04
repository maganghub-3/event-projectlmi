// Konfigurasi terpusat fitur "Hubungi panitia", perlindungan anti-spam, dan laporan acara.

export const CONTACT_ORGANIZER_CONFIG = {
  // Batas kiriman pesan: 5 kiriman per jam per alamat IP dan per alamat email.
  rateLimitMaxPerHour: 5,
  rateLimitWindowMs: 60 * 60 * 1000,

  // Batas panjang isian formulir pesan pembeli.
  nameMinLength: 2,
  nameMaxLength: 80,
  emailMaxLength: 191,
  messageMinLength: 10,
  messageMaxLength: 1500,

  // Masa berlaku tantangan captcha server (15 menit).
  captchaTtlMs: 15 * 60 * 1000,

  // Nama tampilan bawaan panitia (jabatan, bukan nama pribadi).
  defaultDisplayRole: "Panitia",

  // Tooltip lencana Terverifikasi.
  verifiedTooltip:
    "Identitas dan dokumen penyelenggara telah diperiksa LMI Event.",
};

export const REPORT_EVENT_REASONS = [
  { id: "penipuan", label: "Indikasi penipuan atau tiket palsu" },
  { id: "informasi_salah", label: "Informasi acara menyesatkan / tidak akurat" },
  { id: "konten_melanggar", label: "Konten melanggar ketentuan atau tidak pantas" },
  { id: "duplikat", label: "Acara duplikat atau penyalahgunaan nama pihak lain" },
  { id: "lainnya", label: "Alasan lainnya" },
];
