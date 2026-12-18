import { z } from "zod";
import { organizerSlug as slugify } from "@/lib/slug";
import { isEmail, normalizePhone } from "@/lib/auth-utils";
import {
  EVENT_CATEGORIES,
  EVENT_SUB_CATEGORIES,
} from "@/constants/event-categories";

/* --------------------------- Opsi baku --------------------------- */

export const CATEGORIES = EVENT_CATEGORIES.map(({ id, label }) => ({
  id,
  label,
}));

export const SUB_CATEGORIES = EVENT_SUB_CATEGORIES;

export const FORMATS = [
  { id: "OFFLINE", label: "Offline" },
  { id: "ONLINE", label: "Online" },
  { id: "HYBRID", label: "Hybrid" },
];

export const TIMEZONES = [
  { id: "Asia/Jakarta", label: "WIB (UTC+7)" },
  { id: "Asia/Makassar", label: "WITA (UTC+8)" },
  { id: "Asia/Jayapura", label: "WIT (UTC+9)" },
  { id: "UTC", label: "UTC" },
];

export const REFUND_POLICIES = [
  { id: "TANPA_REFUND", label: "Tanpa refund" },
  { id: "REFUND_PENGAJUAN", label: "Refund berdasarkan pengajuan" },
  { id: "REFUND_SEBELUM_HARI_H", label: "Refund penuh sebelum H-7" },
  { id: "REFUND_FULL", label: "Refund penuh kapan saja" },
];

export const FEE_PAYERS = [
  { id: "PEMBELI", label: "Ditanggung pembeli" },
  { id: "EO", label: "Ditanggung penyelenggara" },
];

/* ---------------------- Templat S&K bawaan LMI ---------------------- */

export const DEFAULT_TERMS = `Tiket resmi hanya dijual melalui LMI Event dan mitra resmi penyelenggara.
Satu tiket berlaku untuk satu orang dan tidak dapat dipakai bergantian.
Peserta wajib menunjukkan bukti pembelian/tiket elektronik saat masuk venue.
Datang 30 menit sebelum jadwal mulai untuk proses check-in.
Penyelenggara berhak menolak masuk peserta yang melanggar ketentuan acara.
Perubahan jadwal atau line-up akan diumumkan melalui kanal resmi penyelenggara.`;

/* --------------------------- Helper zona --------------------------- */

export function formatRupiahId(value) {
  return new Intl.NumberFormat("id-ID", {
    style: "currency",
    currency: "IDR",
    maximumFractionDigits: 0,
  }).format(Number(value || 0));
}

export function formatDateTimeId(iso, timeZone = "Asia/Jakarta") {
  if (!iso) return "-";
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return String(iso);
  return new Intl.DateTimeFormat("id-ID", {
    timeZone,
    dateStyle: "medium",
    timeStyle: "short",
  }).format(date);
}

// Ubah "2026-12-14T17:00" di zona tertentu menjadi ISO UTC.
export function localInputToUtc(value, timeZone = "Asia/Jakarta") {
  if (!value) return "";
  const [datePart, timePart = "00:00"] = String(value).split("T");
  const [year, month, day] = datePart.split("-").map(Number);
  const [hour, minute] = timePart.split(":").map(Number);
  const wallClockUtc = Date.UTC(year, month - 1, day, hour || 0, minute || 0);

  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hourCycle: "h23",
  }).formatToParts(new Date(wallClockUtc));
  const pick = (type) => Number(parts.find((p) => p.type === type)?.value || 0);
  const shifted = Date.UTC(
    pick("year"),
    pick("month") - 1,
    pick("day"),
    pick("hour") % 24,
    pick("minute"),
    pick("second")
  );

  return new Date(wallClockUtc - (shifted - wallClockUtc)).toISOString();
}

// Kebalikan dari localInputToUtc, untuk mengisi input datetime-local.
export function utcToLocalInput(iso, timeZone = "Asia/Jakarta") {
  if (!iso) return "";
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  }).formatToParts(new Date(iso));
  const pick = (type) => parts.find((p) => p.type === type)?.value || "";
  return `${pick("year")}-${pick("month")}-${pick("day")}T${pick("hour")}:${pick("minute")}`;
}

/* --------------------------- Skema Zod --------------------------- */

const title = z
  .string({ error: "Judul acara wajib diisi." })
  .trim()
  .min(5, "Judul acara minimal 5 karakter.")
  .max(100, "Judul acara maksimal 100 karakter.");

const slug = z
  .string()
  .trim()
  .refine(
    (value) => !value || /^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(value),
    "Slug hanya huruf kecil, angka, dan tanda hubung."
  )
  .optional();

const categoryId = z
  .string({ error: "Kategori wajib dipilih." })
  .min(1, "Kategori wajib dipilih.");

const format = z.enum(["OFFLINE", "ONLINE", "HYBRID"], {
  error: "Format acara wajib dipilih.",
});

const dateTime = z
  .string({ error: "Waktu wajib diisi." })
  .min(1, "Waktu wajib diisi.");

export const step1Schema = z
  .object({
    title,
    slug,
    categoryId,
    subCategoryId: z.string().optional(),
    format,
    posterData: z.string().optional(),
    posterUrl: z.string().optional(),
    description: z
      .string()
      .trim()
      .max(5000, "Deskripsi maksimal 5000 karakter.")
      .optional(),
    terms: z.string().trim().optional(),
    tags: z.array(z.string()).optional(),
    ageLimit: z.string().optional(),
  })
  .superRefine((data, ctx) => {
    if (data.description && data.description.length < 50) {
      ctx.addIssue({
        code: "custom",
        path: ["description"],
        message: "Deskripsi minimal 50 karakter.",
      });
    }
    if (data.terms && data.terms.length < 30) {
      ctx.addIssue({
        code: "custom",
        path: ["terms"],
        message: "Syarat & Ketentuan minimal 30 karakter.",
      });
    }
  });

export const step2Schema = z
  .object({
    startAt: dateTime,
    endAt: dateTime,
    // Diambil dari langkah 1; diulang di sini supaya skema langkah 2
    // bisa memvalidasi kolom venue/tautan online secara mandiri.
    format: z.enum(["OFFLINE", "ONLINE", "HYBRID"]).optional(),
    timezone: z.string().min(1, "Zona waktu wajib dipilih."),
    venueName: z.string().trim().optional(),
    address: z.string().trim().optional(),
    city: z.string().trim().optional(),
    mapUrl: z.string().trim().optional(),
    onlineUrl: z.string().trim().optional(),
    capacity: z.coerce
      .number({ error: "Kapasitas wajib berupa angka." })
      .int("Kapasitas harus bilangan bulat.")
      .min(1, "Kapasitas minimal 1."),
  })
  .superRefine((data, ctx) => {
    if (data.format !== "ONLINE") {
      for (const [field, label] of [
        ["venueName", "Nama venue"],
        ["address", "Alamat"],
        ["city", "Kota"],
      ]) {
        if (!data[field]) {
          ctx.addIssue({
            code: "custom",
            path: [field],
            message: `${label} wajib diisi untuk acara offline/hybrid.`,
          });
        }
      }
    }
    if (data.format !== "OFFLINE" && !data.onlineUrl) {
      ctx.addIssue({
        code: "custom",
        path: ["onlineUrl"],
        message: "Tautan acara wajib diisi untuk acara online/hybrid.",
      });
    }
    if (data.startAt && data.endAt && new Date(data.endAt) <= new Date(data.startAt)) {
      ctx.addIssue({
        code: "custom",
        path: ["endAt"],
        message: "Waktu selesai harus setelah waktu mulai.",
      });
    }
  });

export function normalizeSeriesKey(value) {
  return String(value || "").trim().toLowerCase().replace(/\s+/g, "");
}

export const includedItemSchema = z.object({
  id: z.string(),
  name: z.string().trim().min(2, "Nama merchandise minimal 2 karakter.").max(80),
  variantLabel: z.string().trim().min(2, "Label varian wajib diisi.").max(40),
  variants: z
    .array(z.string().trim().min(1).max(32))
    .min(1, "Minimal 1 pilihan varian."),
  required: z.boolean().optional().default(true),
});

export const attendeeFieldSchema = z.object({
  id: z.string(),
  label: z.string().trim().min(2, "Label pertanyaan minimal 2 karakter.").max(80),
  type: z.enum(["text", "select"]).optional().default("text"),
  placeholder: z.string().trim().max(100).optional().default(""),
  options: z.array(z.string().trim().min(1).max(60)).optional().default([]),
  required: z.boolean().optional().default(false),
});

export const ticketSchema = z.object({
  id: z.string(),
  name: z.string().trim().min(3, "Nama tiket minimal 3 karakter.").max(100),
  description: z.string().optional(),
  benefits: z.array(z.string().trim().min(1).max(80)).max(12).optional().default([]),
  includedItems: z.array(includedItemSchema).max(6).optional().default([]),
  attendeeFields: z.array(attendeeFieldSchema).max(8).optional().default([]),
  price: z.coerce
    .number({ error: "Harga wajib berupa angka." })
    .int("Harga harus bilangan bulat rupiah.")
    .min(0, "Harga tidak boleh negatif."),
  quota: z.coerce
    .number({ error: "Kuota wajib berupa angka." })
    .int("Kuota harus bilangan bulat.")
    .min(1, "Kuota minimal 1."),
  sold: z.number().int().default(0),
  paused: z.boolean().optional().default(false),
  admits: z.coerce
    .number({ error: "Berlaku untuk wajib berupa angka." })
    .int("Berlaku untuk harus bilangan bulat.")
    .min(1, "Berlaku untuk minimal 1 orang.")
    .max(50, "Berlaku untuk maksimal 50 orang.")
    .default(1),
  stageGroup: z.string().trim().optional(),
  saleStart: z.string().min(1, "Mulai jual wajib diisi."),
  saleEnd: z.string().min(1, "Akhir jual wajib diisi."),
  maxPerOrder: z.coerce
    .number({ error: "Batas beli wajib berupa angka." })
    .int("Batas beli harus bilangan bulat.")
    .min(1, "Batas beli minimal 1."),
  sortOrder: z.number().int().default(0),
});

export const addonSchema = z.object({
  id: z.string(),
  name: z.string().trim().min(2, "Nama add-on minimal 2 karakter.").max(100),
  description: z.string().trim().max(240).optional().default(""),
  price: z.coerce
    .number({ error: "Harga add-on wajib berupa angka." })
    .int("Harga add-on harus bilangan bulat rupiah.")
    .min(0, "Harga add-on tidak boleh negatif."),
  quota: z.coerce
    .number({ error: "Stok add-on wajib berupa angka." })
    .int("Stok add-on harus bilangan bulat.")
    .min(1, "Stok add-on minimal 1."),
  sold: z.number().int().min(0).optional().default(0),
  maxPerOrder: z.coerce
    .number({ error: "Batas beli add-on wajib berupa angka." })
    .int("Batas beli add-on harus bilangan bulat.")
    .min(1, "Batas beli add-on minimal 1."),
  active: z.boolean().optional().default(true),
  pickupMode: z.enum(["VENUE", "DELIVERY"]).optional().default("VENUE"),
  variantLabel: z.string().trim().max(40).optional().default(""),
  variants: z.array(z.string().trim().min(1).max(40)).max(12).optional().default([]),
});

export const step3Schema = z
  .object({
    tickets: z.array(ticketSchema).min(1, "Minimal tambahkan satu jenis tiket."),
    addons: z.array(addonSchema).max(12).optional().default([]),
    feePayer: z.enum(["PEMBELI", "EO"]),
    // Diisi dari langkah 2 supaya aturan kapasitas & periode bisa dicek
    // langsung saat pengguna menekan "Lanjut".
    capacity: z.coerce.number().optional(),
    endAt: z.string().optional(),
    timezone: z.string().optional(),
  })
  .superRefine((data, ctx) => {
    const fmt = (value) => Number(value || 0).toLocaleString("id-ID");
    const totalPeople = data.tickets.reduce(
      (sum, ticket) => sum + Number(ticket.quota || 0) * Number(ticket.admits || 1),
      0
    );
    if (data.capacity && totalPeople > Number(data.capacity)) {
      ctx.addIssue({
        code: "custom",
        path: ["tickets"],
        message: `Total ${fmt(totalPeople)} orang melebihi kapasitas ${fmt(data.capacity)}.`,
      });
    }

    const names = new Set();
    data.tickets.forEach((ticket, index) => {
      const key = String(ticket.name || "").trim().toLowerCase();
      if (names.has(key)) {
        ctx.addIssue({
          code: "custom",
          path: ["tickets", index, "name"],
          message: "Nama tiket harus unik dalam satu acara.",
        });
      }
      names.add(key);

      if (Number(ticket.maxPerOrder) > Number(ticket.quota)) {
        ctx.addIssue({
          code: "custom",
          path: ["tickets", index, "maxPerOrder"],
          message: "Batas beli tidak boleh melebihi kuota tiket.",
        });
      }
      if (Number(ticket.quota) < Number(ticket.sold || 0)) {
        ctx.addIssue({
          code: "custom",
          path: ["tickets", index, "quota"],
          message: "Kuota tidak boleh lebih kecil dari jumlah tiket terjual.",
        });
      }
      if (
        data.endAt &&
        new Date(localInputToUtc(ticket.saleEnd, data.timezone || "Asia/Jakarta")) >
          new Date(data.endAt)
      ) {
        ctx.addIssue({
          code: "custom",
          path: ["tickets", index, "saleEnd"],
          message: "Penjualan tiket tidak boleh berakhir setelah acara selesai.",
        });
      }
    });

    const series = new Map();
    data.tickets.forEach((ticket, index) => {
      const group = normalizeSeriesKey(ticket.stageGroup);
      if (!group) return;
      const list = series.get(group) || [];
      list.push({ index, start: ticket.saleStart, end: ticket.saleEnd });
      series.set(group, list);
    });
    for (const list of series.values()) {
      for (let a = 0; a < list.length; a += 1) {
        for (let b = a + 1; b < list.length; b += 1) {
          if (list[a].start <= list[b].end && list[b].start <= list[a].end) {
            ctx.addIssue({
              code: "custom",
              path: ["tickets", list[b].index, "saleEnd"],
              message: "Periode jual tidak boleh tumpang tindih dalam seri harga yang sama.",
            });
          }
        }
      }
    }

    (data.addons || []).forEach((addon, index) => {
      if (Number(addon.maxPerOrder) > Number(addon.quota)) {
        ctx.addIssue({
          code: "custom",
          path: ["addons", index, "maxPerOrder"],
          message: "Batas beli add-on tidak boleh melebihi stok.",
        });
      }
      if (Number(addon.quota) < Number(addon.sold || 0)) {
        ctx.addIssue({
          code: "custom",
          path: ["addons", index, "quota"],
          message: "Stok add-on tidak boleh lebih kecil dari jumlah terjual.",
        });
      }
    });
  });

export const DEFAULT_CONTACT_ROLE = "Panitia";

// Normalisasi nomor WhatsApp ke format internasional E.164 (contoh: +6281234567890).
// Mengembalikan "" jika kosong, atau null jika format tidak sah.
export function normalizeInternationalWhatsapp(input = "") {
  const raw = String(input || "").trim();
  if (!raw) return "";
  const idPhone = normalizePhone(raw);
  if (idPhone) return idPhone;
  if (raw.startsWith("+")) {
    const digits = raw.replace(/\D/g, "");
    if (/^[1-9]\d{7,14}$/.test(digits)) {
      return `+${digits}`;
    }
  }
  return null;
}

export const step4Schema = z
  .object({
    refundPolicy: z.enum(
      ["TANPA_REFUND", "REFUND_PENGAJUAN", "REFUND_SEBELUM_HARI_H", "REFUND_FULL"],
      { error: "Kebijakan refund wajib dipilih." }
    ),
    buyerFields: z.object({
      nama: z.boolean(),
      email: z.boolean(),
      phone: z.boolean(),
      tambahan: z.string().optional(),
    }),
    contactRole: z
      .string()
      .trim()
      .max(60, "Jabatan tampil maksimal 60 karakter.")
      .optional(),
    contactPersonName: z
      .string()
      .trim()
      .max(80, "Nama orang maksimal 80 karakter.")
      .optional(),
    enableWhatsappContact: z.boolean().optional(),
    contactWhatsapp: z.string().trim().optional(),
    enableEmailContact: z.boolean().optional(),
    contactEmail: z.string().trim().optional(),
    publicContactConsent: z.boolean().optional(),
    contactName: z.string().trim().optional(),
    faq: z.array(z.object({ question: z.string(), answer: z.string() })).optional(),
  })
  .superRefine((data, ctx) => {
    const whatsappRaw = String(data.contactWhatsapp || "").trim();
    const emailRaw = String(data.contactEmail || "").trim();
    const personName = String(data.contactPersonName || "").trim();

    if (whatsappRaw) {
      const normalized = normalizeInternationalWhatsapp(whatsappRaw);
      if (!normalized) {
        ctx.addIssue({
          code: "custom",
          path: ["contactWhatsapp"],
          message:
            "Nomor WhatsApp tidak valid. Gunakan format internasional, misalnya +6281234567890 atau 081234567890.",
        });
      }
    }

    if (emailRaw && !isEmail(emailRaw)) {
      ctx.addIssue({
        code: "custom",
        path: ["contactEmail"],
        message: "Alamat email organisasi tidak valid.",
      });
    }

    const needsConsent =
      Boolean(personName) ||
      Boolean(whatsappRaw) ||
      Boolean(emailRaw) ||
      Boolean(data.enableWhatsappContact) ||
      Boolean(data.enableEmailContact);

    if (needsConsent && data.publicContactConsent !== true) {
      ctx.addIssue({
        code: "custom",
        path: ["publicContactConsent"],
        message:
          "Centang persetujuan bahwa kontak ini akan tampil di halaman publik acara.",
      });
    }
  });

export const step5Schema = z.object({
  agreedToTerms: z.literal(true, {
    error: "Setuju Syarat & Ketentuan penyelenggara wajib dicentang.",
  }),
});

const stepFields = {
  1: step1Schema,
  2: step2Schema,
  3: step3Schema,
  4: step4Schema,
  5: step5Schema,
};

export function schemaForStep(step) {
  return stepFields[Number(step)] ?? null;
}

// Skema gabungan dipakai ulang di layer penyimpanan ("server" tiruan).
export const publishSchema = step1Schema
  .and(step2Schema)
  .and(step3Schema)
  .and(step4Schema)
  .and(step5Schema)
  .superRefine((data, ctx) => {
    if (!data.posterData && !data.posterUrl) {
      ctx.addIssue({
        code: "custom",
        path: ["posterData"],
        message: "Poster wajib diunggah sebelum publikasi.",
      });
    }
    if (!data.description) {
      ctx.addIssue({
        code: "custom",
        path: ["description"],
        message: "Deskripsi wajib diisi sebelum publikasi.",
      });
    }
    if (!data.terms) {
      ctx.addIssue({
        code: "custom",
        path: ["terms"],
        message: "Syarat & Ketentuan wajib diisi sebelum publikasi.",
      });
    }
    const totalPeople = data.tickets.reduce(
      (sum, ticket) => sum + Number(ticket.quota || 0) * Number(ticket.admits || 1),
      0
    );
    if (totalPeople > data.capacity) {
      ctx.addIssue({
        code: "custom",
        path: ["tickets"],
        message: `Total ${totalPeople.toLocaleString("id-ID")} orang melebihi kapasitas ${Number(data.capacity).toLocaleString("id-ID")}.`,
      });
    }
    for (const [index, ticket] of data.tickets.entries()) {
      if (
        new Date(localInputToUtc(ticket.saleEnd, data.timezone || "Asia/Jakarta")) >
        new Date(data.endAt)
      ) {
        ctx.addIssue({
          code: "custom",
          path: ["tickets", index, "saleEnd"],
          message: "Penjualan tiket tidak boleh berakhir setelah acara selesai.",
        });
      }
      if (ticket.quota < ticket.sold) {
        ctx.addIssue({
          code: "custom",
          path: ["tickets", index, "quota"],
          message: "Kuota tidak boleh lebih kecil dari jumlah tiket yang sudah terjual.",
        });
      }
    }
  });

/**
 * Penanda langkah yang benar-benar sudah lengkap. Draft boleh disimpan
 * dengan isian kurang lengkap, tapi tidak bisa melompati langkah berikutnya.
 */
export function getWizardProgress(form) {
  if (!form) return { 1: false, 2: false, 3: false, 4: false, 5: false, firstIncomplete: 1 };

  const step1 =
    String(form.title || "").trim().length >= 5 &&
    String(form.title || "").trim().length <= 100 &&
    Boolean(form.slug) &&
    Boolean(form.categoryId) &&
    Boolean(form.format) &&
    Boolean(form.posterData || form.posterUrl) &&
    String(form.description || "").trim().length >= 50 &&
    String(form.terms || "").trim().length >= 30;

  const step2 = step2Schema.safeParse(form).success;
  const step3 = step3Schema.safeParse(form).success;
  const step4 = step4Schema.safeParse(form).success;
  const step5 = form.agreedToTerms === true;

  const completed = { 1: step1, 2: step2, 3: step3, 4: step4, 5: step5 };
  const firstIncomplete = [1, 2, 3, 4, 5].find((id) => !completed[id]) ?? 5;
  return { ...completed, firstIncomplete };
}

export function makeEventSlug(title, takenSlugs = []) {
  const base = slugify(title) || "acara-baru";
  let candidate = base;
  let suffix = 2;
  while (takenSlugs.includes(candidate)) {
    candidate = `${base}-${suffix++}`;
  }
  return candidate;
}

export { slugify };
