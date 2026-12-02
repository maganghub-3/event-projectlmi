// Skema zod standar untuk dropdown (select).
import { z } from "zod";

// Pilihan wajib dari daftar nilai; `""` ditolak.
export function requiredOption(values, message = "Wajib diisi.") {
  const list = values.map(String);
  return z
    .string({ message })
    .trim()
    .refine((value) => list.includes(value), { message });
}

// Pilihan opsional; `""` / undefined → undefined.
export function optionalOption(values, message = "Pilihan tidak valid.") {
  const list = values.map(String);
  return z
    .string()
    .trim()
    .optional()
    .or(z.literal("").transform(() => undefined))
    .refine((value) => value === undefined || list.includes(value), { message });
}

// Dropdown multi-pilihan.
export function multiOption(values, message = "Pilihan tidak valid.") {
  const list = values.map(String);
  return z
    .array(z.string().trim().refine((value) => list.includes(value), { message }))
    .default([]);
}
