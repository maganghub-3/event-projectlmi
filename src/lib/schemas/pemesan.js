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

// Detail Pesanan / Pemegang Tiket (per tiket): sama dengan Data Pemesan + Jenis Kelamin
// + pilihan varian merchandise & jawaban pertanyaan tambahan (opsional per tiket).
export const attendeeSchema = z
  .object({
    ...basePersonFields,
    gender: z.enum(["laki-laki", "perempuan"], {
      error: "Jenis kelamin wajib dipilih",
    }),
    merchChoices: z.record(z.string(), z.string()).optional().default({}),
    customAnswers: z.record(z.string(), z.string()).optional().default({}),
  })
  .superRefine(refineIdentityNumber);

export const pemesanSchema = z.object({
  buyer: buyerSchema,
  attendees: z.array(attendeeSchema).min(1, "Minimal satu tiket"),
});

export const merchOnlyPemesanSchema = z.object({
  buyer: buyerSchema,
  attendees: z.array(attendeeSchema).default([]),
});

/**
 * Membangun skema validasi dinamis yang memvalidasi pilihan varian merchandise
 * (`includedItems`) dan pertanyaan wajib (`attendeeFields`) per pemegang tiket.
 * Untuk pesanan khusus merchandise (`requireAttendees: false`), cukup validasi Data Pemesan.
 */
export function buildPemesanSchema(
  includedItems = [],
  attendeeFields = [],
  { requireAttendees = true } = {}
) {
  if (!requireAttendees) {
    return merchOnlyPemesanSchema;
  }

  const safeMerch = Array.isArray(includedItems) ? includedItems : [];
  const safeFields = Array.isArray(attendeeFields) ? attendeeFields : [];

  if (safeMerch.length === 0 && safeFields.length === 0) {
    return pemesanSchema;
  }

  return pemesanSchema.superRefine((data, ctx) => {
    (data.attendees || []).forEach((person, idx) => {
      const choices = person?.merchChoices || {};
      safeMerch.forEach((item) => {
        if (item.required === false) return;
        const chosen = String(choices[item.id] || "").trim();
        if (!chosen) {
          ctx.addIssue({
            code: "custom",
            path: ["attendees", idx, "merchChoices", item.id],
            message: `${item.variantLabel || "Varian"} untuk ${item.name} wajib dipilih`,
          });
        }
      });

      const answers = person?.customAnswers || {};
      safeFields.forEach((field) => {
        if (!field.required) return;
        const val = String(answers[field.id] || "").trim();
        if (!val) {
          ctx.addIssue({
            code: "custom",
            path: ["attendees", idx, "customAnswers", field.id],
            message: `${field.label} wajib diisi`,
          });
        }
      });
    });
  });
}
