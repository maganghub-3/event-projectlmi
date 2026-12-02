import { z } from "zod";
import { getIdentityRule } from "@/constants/identity";

export const IDENTITY_OPTIONS = [
  { value: "ktp", label: "KTP" },
  { value: "sim", label: "SIM" },
  { value: "paspor", label: "Paspor" },
  { value: "kartu-pelajar", label: "Kartu Pelajar" },
];

export const attendeeSchema = z
  .object({
    name: z.string().trim().min(2, "Nama minimal 2 karakter"),
    phone: z
      .string()
      .trim()
      .regex(/^08[\d\s-]{6,15}$/, "Nomor WhatsApp tidak valid"),
    email: z
      .string()
      .trim()
      .min(1, "Email wajib diisi")
      .email("Format email tidak valid"),
    identityType: z.enum(["ktp", "sim", "paspor", "kartu-pelajar"]),
    identityNumber: z.string().trim().min(1, "Nomor identitas wajib diisi"),
  })
  .superRefine((data, ctx) => {
    const rule = getIdentityRule(data.identityType);
    const cleaned = rule.sanitize(data.identityNumber);
    if (!rule.pattern.test(cleaned)) {
      ctx.addIssue({
        code: "custom",
        path: ["identityNumber"],
        message: rule.errorMessage,
      });
    }
  });

export const pemesanSchema = z.object({
  attendees: z.array(attendeeSchema).min(1, "Minimal satu tiket"),
});
