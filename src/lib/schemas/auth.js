import { z } from "zod";

export const loginSchema = z.object({
  email: z
    .string()
    .trim()
    .min(1, "Masukkan alamat email.")
    .email("Masukkan alamat email yang valid."),
  password: z
    .string()
    .min(1, "Masukkan kata sandi Anda.")
    .min(4, "Kata sandi minimal 4 karakter."),
  rememberMe: z.boolean().optional().default(false),
});

export const registerSchema = z
  .object({
    nama: z
      .string()
      .trim()
      .min(2, "Nama lengkap minimal 2 karakter.")
      .max(80, "Nama lengkap maksimal 80 karakter."),
    email: z
      .string()
      .trim()
      .min(1, "Masukkan alamat email.")
      .email("Masukkan alamat email yang valid."),
    noHp: z
      .union([
        z.literal(""),
        z
          .string()
          .trim()
          .regex(/^(?:08|\+?628)[\d\s-]{6,15}$/, "Nomor handphone tidak valid."),
      ])
      .optional()
      .default(""),
    password: z
      .string()
      .min(6, "Kata sandi minimal 6 karakter."),
    confirmPassword: z
      .string()
      .min(1, "Konfirmasi kata sandi wajib diisi."),
  })
  .refine((data) => data.password === data.confirmPassword, {
    path: ["confirmPassword"],
    message: "Konfirmasi kata sandi tidak cocok.",
  });
