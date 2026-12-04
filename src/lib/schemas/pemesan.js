import { z } from "zod";
import { getIdentityRule } from "@/constants/identity";

export const IDENTITY_OPTIONS = [
  { value: "ktp", label: "KTP" },
  { value: "sim", label: "SIM" },
  { value: "paspor", label: "Paspor" },
  { value: "kartu-pelajar", label: "Kartu Pelajar" },
];

export const GENDER_OPTIONS = [
  { value: "laki-laki", label: "Laki-laki" },
  { value: "perempuan", label: "Perempuan" },
];

export function genderLabel(value) {
  return GENDER_OPTIONS.find((item) => item.value === value)?.label || "-";
}

function refineIdentityNumber(data, ctx) {
  const rule = getIdentityRule(data.identityType);
  const cleaned = rule.sanitize(data.identityNumber);
  if (!rule.pattern.test(cleaned)) {
    ctx.addIssue({
      code: "custom",
      path: ["identityNumber"],
      message: rule.errorMessage,
    });
  }
}

const basePersonFields = {
  name: z.string().trim().min(2, "Nama minimal 2 karakter"),
  identityType: z.enum(["ktp", "sim", "paspor", "kartu-pelajar"]),
  identityNumber: z.string().trim().min(1, "Nomor identitas wajib diisi"),
  email: z
    .string()
    .trim()
    .min(1, "Email wajib diisi")
    .email("Format email tidak valid"),
  phone: z
    .string()
    .trim()
    .regex(/^(?:08|\+?628)[\d\s-]{6,15}$/, "Nomor WhatsApp tidak valid"),
};

// Data Pemesan (1 per transaksi): untuk pembayaran, invoice, konfirmasi, dan pengiriman e-tiket.
export const buyerSchema = z
  .object(basePersonFields)
  .superRefine(refineIdentityNumber);

// Detail Pesanan / Pemegang Tiket (per tiket): sama dengan Data Pemesan + Jenis Kelamin.
export const attendeeSchema = z
  .object({
    ...basePersonFields,
    gender: z.enum(["laki-laki", "perempuan"], {
      error: "Jenis kelamin wajib dipilih",
    }),
  })
  .superRefine(refineIdentityNumber);

export const pemesanSchema = z.object({
  buyer: buyerSchema,
  attendees: z.array(attendeeSchema).min(1, "Minimal satu tiket"),
});
