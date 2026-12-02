export const IDENTITY_TYPES = [
  { id: "ktp", label: "KTP" },
  { id: "sim", label: "SIM" },
  { id: "paspor", label: "Paspor" },
  { id: "kartu-pelajar", label: "Kartu Pelajar" },
];

export const IDENTITY_RULES = {
  ktp: {
    label: "Nomor KTP (NIK)",
    placeholder: "Masukkan 16 digit NIK KTP",
    hint: "Wajib tepat 16 digit angka sesuai KTP",
    errorMessage: "Nomor KTP harus tepat 16 digit angka",
    inputMode: "numeric",
    maxLength: 16,
    exactLength: 16,
    pattern: /^\d{16}$/,
    sanitize: (value = "") => String(value).replace(/\D/g, "").slice(0, 16),
  },
  sim: {
    label: "Nomor SIM",
    placeholder: "Masukkan 16 digit nomor SIM (atau 12–14 digit SIM lama)",
    hint: "16 digit angka (format NIK) atau 12–14 digit untuk SIM lama",
    errorMessage: "Nomor SIM harus 12 sampai 16 digit angka",
    inputMode: "numeric",
    maxLength: 16,
    pattern: /^\d{12,16}$/,
    sanitize: (value = "") => String(value).replace(/\D/g, "").slice(0, 16),
  },
  paspor: {
    label: "Nomor Paspor",
    placeholder: "Contoh: C1234567",
    hint: "6–9 karakter huruf kapital dan angka",
    errorMessage: "Nomor paspor harus 6 sampai 9 karakter huruf/angka",
    inputMode: "text",
    maxLength: 9,
    pattern: /^[A-Z0-9]{6,9}$/,
    sanitize: (value = "") =>
      String(value).toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 9),
  },
  "kartu-pelajar": {
    label: "Nomor Kartu Pelajar / NISN",
    placeholder: "Contoh: 0081234567",
    hint: "6–20 karakter (NISN, NIM, atau nomor kartu pelajar)",
    errorMessage: "Nomor kartu pelajar harus 6 sampai 20 karakter (huruf, angka, atau -)",
    inputMode: "text",
    maxLength: 20,
    pattern: /^[A-Z0-9-]{6,20}$/,
    sanitize: (value = "") =>
      String(value).toUpperCase().replace(/[^A-Z0-9-]/g, "").slice(0, 20),
  },
};

export const IDENTITY_PLACEHOLDERS = {
  ktp: IDENTITY_RULES.ktp.placeholder,
  sim: IDENTITY_RULES.sim.placeholder,
  paspor: IDENTITY_RULES.paspor.placeholder,
  "kartu-pelajar": IDENTITY_RULES["kartu-pelajar"].placeholder,
};

export function getIdentityRule(id) {
  return IDENTITY_RULES[id] || IDENTITY_RULES.ktp;
}

export function identityLabel(id) {
  return IDENTITY_TYPES.find((type) => type.id === id)?.label || "-";
}
