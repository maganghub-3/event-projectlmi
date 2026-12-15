// Data contoh dashboard EO. Setiap akun EO (penyelenggara) memiliki event
// miliknya sendiri. Data ini disimpan di memori klien (belum pakai database).

import {
  BANK_VERIFICATION,
  VERIFICATION_BADGES,
  VERIFICATION_STATUS,
  requiredDocumentsFor,
} from "@/lib/organizer-profile-config";
import { slugifyOrganizer } from "@/lib/organizer-profile-validation";

export { BANK_OPTIONS } from "@/lib/organizer-profile-config";

export const EO_EVENTS = [
  {
    id: "evt-1",
    penyelenggaraId: "pen-1",
    // slug yang sama dengan event publik di src/app/landing/data.js
    slug: "jakarta-indie-music-vibes-2026",
    title: "Jakarta Indie Music Vibes 2026",
    category: "Musik & Konser",
    date: "14 Des 2026",
    city: "Jakarta Selatan",
    venue: "Bengkel Space SCBD",
    address: "Bengkel Space, SCBD, Jakarta Selatan",
    price: 185000,
    sold: 840,
    quota: 1000,
    status: "aktif",
    balance: 18500000,
    poster:
      "https://images.unsplash.com/photo-1514525253161-7a46d19cd819?auto=format&fit=crop&w=1200&q=80",
    description:
      "Festival musik indie tahunan yang menampilkan 12 band lokal, area kuliner, dan panggung akustik.",
    terms: [
      "Tiket resmi hanya dijual melalui LMI Event dan mitra resmi penyelenggara.",
      "Satu tiket berlaku untuk satu orang dan tidak dapat dipakai bergantian.",
      "Datang 30 menit sebelum jadwal mulai untuk pengambilan wristband.",
      "Penyelenggara berhak menolak masuk peserta yang melanggar ketentuan.",
    ],
    saleStart: "01 Nov 2026",
    saleEnd: "14 Des 2026",
    dailySales: [
      { date: "08 Des", sold: 96, revenue: 17760000 },
      { date: "09 Des", sold: 128, revenue: 23680000 },
      { date: "10 Des", sold: 154, revenue: 28490000 },
      { date: "11 Des", sold: 132, revenue: 24420000 },
      { date: "12 Des", sold: 176, revenue: 32560000 },
      { date: "13 Des", sold: 148, revenue: 27380000 },
      { date: "14 Des", sold: 106, revenue: 19610000 },
    ],
    ticketTypes: [
      {
        id: "tt-1-1",
        name: "Presale 1",
        price: 150000,
        quota: 300,
        sold: 300,
        saleStart: "01 Nov 2026",
        saleEnd: "20 Nov 2026",
      },
      {
        id: "tt-1-2",
        name: "Presale 2",
        price: 185000,
        quota: 500,
        sold: 420,
        saleStart: "21 Nov 2026",
        saleEnd: "10 Des 2026",
      },
      {
        id: "tt-1-3",
        name: "On The Spot",
        price: 225000,
        quota: 200,
        sold: 120,
        saleStart: "11 Des 2026",
        saleEnd: "14 Des 2026",
      },
    ],
  },
];

export const EO_ATTENDEES = [
  {
    id: "ORD-8821",
    eventId: "evt-1",
    name: "Ananda Putri",
    email: "ananda.putri@gmail.com",
    qty: 2,
    total: 370000,
    payment: "QRIS GoPay",
    ticketType: "Presale 2",
    ticketStatus: "valid",
    orderDate: "08 Des 2026",
    checkedIn: true,
  },
  {
    id: "ORD-8819",
    eventId: "evt-1",
    name: "Siti Nurhaliza",
    email: "siti.n@gmail.com",
    qty: 1,
    total: 185000,
    payment: "ShopeePay",
    ticketType: "Presale 2",
    ticketStatus: "ditukar",
    orderDate: "09 Des 2026",
    checkedIn: false,
  },
  {
    id: "ORD-8817",
    eventId: "evt-1",
    name: "Dimas Saputra",
    email: "dimas.saputra@gmail.com",
    qty: 2,
    total: 370000,
    payment: "BCA Virtual Account",
    ticketType: "On The Spot",
    ticketStatus: "valid",
    orderDate: "11 Des 2026",
    checkedIn: false,
  },
  {
    id: "ORD-8816",
    eventId: "evt-1",
    name: "Clara Wijaya",
    email: "clara.wijaya@mail.com",
    qty: 1,
    total: 185000,
    payment: "QRIS GoPay",
    ticketType: "Presale 2",
    ticketStatus: "valid",
    orderDate: "12 Des 2026",
    checkedIn: true,
  },
  {
    id: "ORD-8815",
    eventId: "evt-1",
    name: "Bayu Anggara",
    email: "bayu.anggara@gmail.com",
    qty: 4,
    total: 740000,
    payment: "Kartu Kredit",
    ticketType: "Presale 1",
    ticketStatus: "ditukar",
    orderDate: "12 Des 2026",
    checkedIn: false,
  },
];

export function formatRupiah(value) {
  return `Rp ${Number(value || 0).toLocaleString("id-ID")}`;
}

export const STATUS_LABELS = {
  aktif: "Terbit",
  draft: "Draft",
  menunggu: "Menunggu tinjauan",
  jeda: "Penjualan dijeda",
  ditutup: "Penjualan dijeda",
  batal: "Dibatalkan",
  selesai: "Selesai",
};

export function getStatusLabel(status) {
  return STATUS_LABELS[status] ?? "Draft";
}

export function getStatusVariant(status) {
  if (status === "aktif") return "success";
  if (status === "draft" || status === "menunggu" || status === "jeda" || status === "ditutup") {
    return "warning";
  }
  if (status === "batal") return "destructive";
  return "secondary";
}

// Sumber data event & peserta bersama (disimpan di memori klien).
let eventsStore = EO_EVENTS;
let attendeesStore = EO_ATTENDEES;
let nextEventId =
  Math.max(
    ...EO_EVENTS.map((event) => Number(event.id.replace("evt-", "")))
  ) + 1;

export function getEventsSnapshot(penyelenggaraId) {
  if (!penyelenggaraId) return [];
  return eventsStore.filter(
    (event) => event.penyelenggaraId === penyelenggaraId
  );
}

export function getAttendeesSnapshot() {
  return attendeesStore;
}

export function createEventId() {
  return `evt-${nextEventId++}`;
}

export function addEvent(event) {
  eventsStore = [event, ...eventsStore];
  return getEventsSnapshot(event.penyelenggaraId);
}

export function updateEvent(id, patch) {
  eventsStore = eventsStore.map((event) =>
    event.id === id ? { ...event, ...patch } : event
  );
  return getEventById(id);
}

export function deleteEventById(id) {
  eventsStore = eventsStore.filter((event) => event.id !== id);
}

export function getEventById(id) {
  return eventsStore.find((event) => event.id === id) ?? null;
}

export function isEventOwnedBy(id, penyelenggaraId) {
  const event = getEventById(id);
  return Boolean(event && event.penyelenggaraId === penyelenggaraId);
}

export function getAttendeesByEvent(eventId) {
  return attendeesStore.filter((row) => row.eventId === eventId);
}

export function setAttendeeCheckedIn(orderId, checkedIn) {
  attendeesStore = attendeesStore.map((row) =>
    row.id === orderId
      ? {
          ...row,
          checkedIn,
          ticketStatus: checkedIn ? "sudah masuk" : row.ticketStatus,
        }
      : row
  );
}

export function setAttendeeMerchRedeemed(orderId, merchRedeemed) {
  attendeesStore = attendeesStore.map((row) =>
    row.id === orderId
      ? {
          ...row,
          merchRedeemed: Boolean(merchRedeemed),
        }
      : row
  );
}

export function getEventStats(event) {
  const pct = Math.min(
    100,
    Math.round((event.sold / Math.max(event.quota, 1)) * 100)
  );

  return {
    revenue: event.sold * event.price,
    pct,
    remaining: Math.max(event.quota - event.sold, 0),
  };
}

// Simpan draft wizard ke browser agar tidak hilang saat berpindah langkah.
const DRAFT_KEY = "lmi_event_draft";

export function saveDraft(draft) {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(DRAFT_KEY, JSON.stringify(draft));
  } catch {
    // abaikan
  }
}

export function getDraft() {
  if (typeof window === "undefined") return null;
  try {
    const raw = window.localStorage.getItem(DRAFT_KEY);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

export function clearDraft() {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.removeItem(DRAFT_KEY);
  } catch {
    // abaikan
  }
}

/* ---------------------- Data dashboard tingkat 1 ---------------------- */

export const EO_DASHBOARD_SALES = [
  { date: "08 Des", sold: 112, revenue: 20720000 },
  { date: "09 Des", sold: 146, revenue: 27010000 },
  { date: "10 Des", sold: 184, revenue: 34040000 },
  { date: "11 Des", sold: 158, revenue: 29230000 },
  { date: "12 Des", sold: 210, revenue: 38850000 },
  { date: "13 Des", sold: 176, revenue: 32560000 },
  { date: "14 Des", sold: 132, revenue: 24420000 },
];

export const EO_TASKS = [
  { id: "task-1", label: "Lengkapi rekening bank untuk pencairan", done: false },
  { id: "task-2", label: "Publikasikan acara yang masih berstatus draft", done: false },
  { id: "task-3", label: "Unggah dokumen verifikasi penyelenggara", done: true },
];

const ORDER_STATUS_OVERRIDES = {
  "ORD-8817": "MENUNGGU",
};

export function getOrderStatus(row) {
  return ORDER_STATUS_OVERRIDES[row.id] ?? "DIBAYAR";
}

export const EO_FINANCE_SUMMARY = {
  held: 4250000,
  serviceFeePercent: 5,
  bank: {
    name: "BCA",
    number: "•••• 4821",
    holder: "Kolektif Nada Nusantara",
  },
};

export const EO_PAYOUT_HISTORY = [
  { id: "WD-2026-014", date: "10 Des 2026", amount: 12500000, status: "DICAIRKAN", event: "Jakarta Indie Music Vibes 2026" },
  { id: "WD-2026-013", date: "01 Des 2026", amount: 8200000, status: "DICAIRKAN", event: "Akustik Senja & Kopi Nusantara" },
  { id: "WD-2026-012", date: "18 Nov 2026", amount: 4500000, status: "MENUNGGU", event: "Workshop Manajemen Panggung" },
];

export const EO_DEMOGRAPHICS = {
  cities: [
    { label: "Jakarta", value: 42 },
    { label: "Bandung", value: 24 },
    { label: "Surabaya", value: 18 },
    { label: "Lainnya", value: 16 },
  ],
  ages: [
    { label: "18-24", value: 38 },
    { label: "25-34", value: 44 },
    { label: "35+", value: 18 },
  ],
  payments: [
    { label: "QRIS", value: 46 },
    { label: "Virtual Account", value: 32 },
    { label: "E-Wallet", value: 22 },
  ],
};

// Daftar status dokumen dan bank dipindah ke satu sumber konfigurasi:
// src/lib/organizer-profile-config.js
export { DOCUMENT_STATUSES } from "@/lib/organizer-profile-config";

// Penyelenggara: akun milik orang (PIC); organisasi hanyalah profilnya.
// Data PIC (picName, email akun) tidak pernah dikeluarkan lewat toPublicProfile.
const DEFAULT_PROFILE = {
  "pen-1": {
    name: "Kolektif Nada Nusantara",
    slug: "kolektif-nada-nusantara",
    picName: "Firmansyah Adi",
    description: "Komunitas penyelenggara konser dan festival musik indie di Indonesia.",
    logo: "/images/lmi-logo.png",
    logoData: "",
    banner: "",
    bannerData: "",
    kota: "Jakarta Selatan",
    kategori: ["musik"],
    eoType: "komunitas",
    // Kontak publik terpisah dari email akun.
    publicEmail: "halo@kolektifnada.id",
    whatsapp: "+6281234567890",
    // Email akun PIC — tidak pernah tampil ke publik.
    email: "eo@lmi.id",
    phone: "0812-3456-7890",
    socials: { instagram: "", tiktok: "", website: "" },
    bank: { name: "BCA", number: "1234564821", holder: "Kolektif Nada Nusantara" },
    bankVerification: BANK_VERIFICATION.TERVERIFIKASI,
    payoutLocked: false,
    verificationStatus: VERIFICATION_STATUS.TERVERIFIKASI,
    nameChange: null,
    moderationEnabled: false,
    maxActiveEvents: 5,
    bankHistory: [
      { id: "BH-1", date: "01 Nov 2026", actor: "Super Admin", note: "Rekening awal didaftarkan" },
    ],
    verification: [
      { label: "Surat izin penyelenggara", status: "Terverifikasi" },
      { label: "NPWP organisasi", status: "Terverifikasi" },
    ],
    documents: [
      { id: "surat-izin", label: "Surat izin penyelenggara", status: "Terverifikasi", uploadedAt: "12 Okt 2026", reason: "" },
      { id: "npwp-organisasi", label: "NPWP organisasi", status: "Terverifikasi", uploadedAt: "12 Okt 2026", reason: "" },
      { id: "profil-pengurus", label: "Data pengurus komunitas", status: "Terverifikasi", uploadedAt: "12 Okt 2026", reason: "" },
    ],
  },
  "pen-2": {
    name: "Java Sound Collective",
    slug: "java-sound-collective",
    picName: "Rangga Wicaksana",
    description: "Kolektif musisi dan penyelenggara event jazz lintas kota.",
    logo: "/images/lmi-logo.png",
    logoData: "",
    banner: "",
    bannerData: "",
    kota: "Bandung",
    kategori: ["musik", "seni"],
    eoType: "komunitas",
    publicEmail: "halo@javasound.id",
    whatsapp: "+6281398765432",
    email: "java@lmi.id",
    phone: "0813-9876-5432",
    socials: { instagram: "", tiktok: "", website: "" },
    bank: { name: "Mandiri", number: "9876543210", holder: "Java Sound Collective" },
    bankVerification: BANK_VERIFICATION.MENUNGGU,
    payoutLocked: true,
    verificationStatus: VERIFICATION_STATUS.MENUNGGU,
    nameChange: null,
    moderationEnabled: true,
    maxActiveEvents: null,
    bankHistory: [
      { id: "BH-2", date: "20 Nov 2026", actor: "Java Sound Collective", note: "Rekening diperbarui" },
    ],
    verification: [{ label: "Surat izin penyelenggara", status: "Menunggu verifikasi" }],
    documents: [
      { id: "surat-izin", label: "Surat izin penyelenggara", status: "Menunggu verifikasi", uploadedAt: "20 Nov 2026", reason: "" },
    ],
  },
};

const PROFILE_KEY = "lmi_eo_profiles";

const profileListeners = new Set();
const profileCache = new Map();

function readProfilesRaw() {
  if (typeof window === "undefined") return null;
  try {
    return window.localStorage.getItem(PROFILE_KEY);
  } catch {
    return null;
  }
}

function readProfiles() {
  const raw = readProfilesRaw();
  if (!raw) return {};
  try {
    return JSON.parse(raw);
  } catch {
    return {};
  }
}

function baseProfile() {
  return {
    name: "Penyelenggara Event",
    slug: "",
    picName: "",
    description: "",
    logo: "",
    logoData: "",
    banner: "",
    bannerData: "",
    kota: "",
    kategori: [],
    eoType: "komunitas",
    publicEmail: "",
    whatsapp: "",
    email: "",
    phone: "",
    socials: { instagram: "", tiktok: "", website: "" },
    bank: { name: "", number: "", holder: "" },
    bankVerification: "Belum diverifikasi",
    payoutLocked: true,
    verificationStatus: VERIFICATION_STATUS.BELUM,
    nameChange: null,
    moderationEnabled: false,
    maxActiveEvents: null,
    bankHistory: [],
    verification: [],
    documents: [],
  };
}

// Dokumen verifikasi hanya menyimpan metadata. Alamat/isi berkas tidak pernah
// disimpan di snapshot profil dan tidak pernah dikembalikan ke publik.
export function cleanDocuments(docs) {
  return (Array.isArray(docs) ? docs : []).map(
    ({ url, fileData, data, dataUrl, publicUrl, href, ...rest }) => rest
  );
}

function buildOrganization(penyelenggaraId, saved) {
  const base = DEFAULT_PROFILE[penyelenggaraId] ?? baseProfile();
  if (!saved) return { ...base, documents: cleanDocuments(base.documents) };

  const isLegacyDefaultLogo =
    !DEFAULT_PROFILE[penyelenggaraId] && saved.logo === "/images/lmi-logo.png";

  return {
    ...base,
    ...saved,
    logo: isLegacyDefaultLogo ? "" : (saved.logo ?? base.logo),
    slug: saved.slug ?? (base.slug || slugifyOrganizer(saved.name || base.name)),
    socials: { ...base.socials, ...(saved.socials || {}) },
    bank: { ...base.bank, ...(saved.bank || {}) },
    documents: cleanDocuments(saved.documents ?? base.documents),
    bankHistory: saved.bankHistory ?? base.bankHistory,
    kategori: Array.isArray(saved.kategori) ? saved.kategori : base.kategori || [],
    eoType: saved.eoType ?? base.eoType ?? "komunitas",
  };
}

// Snapshot stabil untuk useSyncExternalStore: tidak ada hydration mismatch.
export function getOrganizationSnapshot(penyelenggaraId) {
  const raw = readProfilesRaw();
  const key = `${penyelenggaraId}||${raw ?? "default"}`;
  if (!profileCache.has(key)) {
    profileCache.set(
      key,
      buildOrganization(penyelenggaraId, raw ? readProfiles()[penyelenggaraId] : null)
    );
  }
  return profileCache.get(key);
}

const serverProfileCache = new Map();

export function getOrganizationServerSnapshot(penyelenggaraId) {
  const key = String(penyelenggaraId ?? "__default__");
  if (!serverProfileCache.has(key)) {
    serverProfileCache.set(key, buildOrganization(penyelenggaraId, null));
  }
  return serverProfileCache.get(key);
}

export function subscribeProfiles(onChange) {
  profileListeners.add(onChange);
  if (typeof window === "undefined") return () => profileListeners.delete(onChange);

  const handleStorage = (event) => {
    if (event.key === PROFILE_KEY) onChange();
  };
  window.addEventListener("storage", handleStorage);

  return () => {
    profileListeners.delete(onChange);
    window.removeEventListener("storage", handleStorage);
  };
}

export function getOrganization(penyelenggaraId) {
  return getOrganizationSnapshot(penyelenggaraId);
}

export function getProfileStatus(profile) {
  if (profile?.verificationStatus === VERIFICATION_STATUS.DITANGGUHKAN) {
    return "Ditangguhkan";
  }
  const docs = profile?.documents ?? profile?.verification ?? [];
  if (docs.some((doc) => doc.status === "Ditolak")) return "Ditolak";
  if (docs.some((doc) => doc.status === "Menunggu verifikasi")) {
    return "Menunggu verifikasi";
  }
  if (docs.some((doc) => doc.status === "Kedaluwarsa")) return "Kedaluwarsa";
  if (docs.length && docs.every((doc) => doc.status === "Terverifikasi")) {
    return "Terverifikasi";
  }
  return "Belum diverifikasi";
}

// Status verifikasi resmi EO. Lencana dikendalikan sistem, tidak ada kolom
// yang bisa diubah EO. Empat status: EO Terverifikasi, Menunggu verifikasi,
// Ditangguhkan, Belum diverifikasi.
export function getVerificationBadge(profile) {
  const status = profile?.verificationStatus;
  // Lencana dikendalikan sistem. Ditangguhkan selalu menang.
  if (status === VERIFICATION_STATUS.DITANGGUHKAN) return VERIFICATION_BADGES.DITANGGUHKAN;

  const derived = getProfileStatus(profile);
  if (derived === "Ditangguhkan") return VERIFICATION_BADGES.DITANGGUHKAN;

  // EO Terverifikasi hanya bila semua dokumen tersimpan Terverifikasi...
  if (derived === "Terverifikasi") return VERIFICATION_BADGES.TERVERIFIKASI;
  // ...atau status resmi ditetapkan admin & belum ada data dokumen.
  if (status === VERIFICATION_STATUS.TERVERIFIKASI && derived === "Belum diverifikasi") {
    return VERIFICATION_BADGES.TERVERIFIKASI;
  }

  // Dokumen menunggu/ditolak/kedaluwarsa -> Menunggu verifikasi.
  if (derived === "Menunggu verifikasi" || derived === "Ditolak" || derived === "Kedaluwarsa") {
    return VERIFICATION_BADGES.MENUNGGU;
  }
  if (status === VERIFICATION_STATUS.MENUNGGU) return VERIFICATION_BADGES.MENUNGGU;
  return VERIFICATION_BADGES.BELUM;
}

export function isVerifiedOrganizer(profile) {
  return (
    profile?.verificationStatus === VERIFICATION_STATUS.TERVERIFIKASI ||
    getVerificationBadge(profile) === VERIFICATION_BADGES.TERVERIFIKASI
  );
}

// Gabungkan dokumen wajib (konfigurasi per jenis EO) dengan status tersimpan.
export function buildDocumentList(profile) {
  const required = requiredDocumentsFor(profile?.eoType);
  const stored = profile?.documents || [];
  const isApprovedAccount =
    profile?.verificationStatus === VERIFICATION_STATUS.TERVERIFIKASI;
  const list = required.map((req) => {
    const found = stored.find((doc) => doc.id === req.id);
    return {
      id: req.id,
      label: found?.label || req.label,
      hint: req.hint,
      required: true,
      status: found?.status || (isApprovedAccount ? "Terverifikasi" : "Belum diunggah"),
      uploadedAt: found?.uploadedAt || "",
      reason: found?.reason || "",
      hasFile: Boolean(found?.hasFile || isApprovedAccount),
      fromRegistration: Boolean(found?.fromRegistration || (!found && isApprovedAccount)),
      verifikasiId: found?.verifikasiId ?? null,
      remoteJenis: found?.remoteJenis ?? null,
    };
  });
  // Dokumen pendukung tambahan yang disimpan EO.
  for (const doc of stored) {
    if (!required.some((req) => req.id === doc.id)) {
      list.push({ ...doc, required: false, hint: "" });
    }
  }
  return list;
}

// Paket data profil yang AMAN untuk ditampilkan ke publik.
// Tidak pernah memuat PIC, email akun, rekening, dokumen, atau pengajuan nama.
export function toPublicProfile(profile) {
  if (!profile) return null;
  return {
    name: profile.name || "Penyelenggara Event",
    slug: profile.slug || slugifyOrganizer(profile.name || ""),
    description: profile.description || "",
    logo: profile.logoData || profile.logo || "",
    banner: profile.bannerData || profile.banner || "",
    kota: profile.kota || "",
    kategori: Array.isArray(profile.kategori) ? profile.kategori : [],
    publicEmail: profile.publicEmail || "",
    whatsapp: profile.whatsapp || "",
    socials: {
      instagram: profile.socials?.instagram || "",
      tiktok: profile.socials?.tiktok || "",
      website: profile.socials?.website || "",
    },
    verification: getVerificationBadge(profile),
  };
}

export const PROFILE_OWNER_IDS = Object.keys(DEFAULT_PROFILE);

function getAllProfileOwnerIds(storedMap = null) {
  const stored = storedMap ?? readProfiles();
  const ids = new Set([
    ...Object.keys(stored || {}),
    ...PROFILE_OWNER_IDS,
  ]);
  return Array.from(ids);
}

// Cache stabil supaya useSyncExternalStore tidak loop (snapshot harus referensial stabil).
const bySlugCache = new Map();

export function getOrganizationBySlug(slug, excludeOwnerId = null) {
  if (!slug) return null;
  const wanted = decodeURIComponent(String(slug)).trim().toLowerCase();
  const raw = readProfilesRaw();
  const cacheKey = `${wanted}||${raw ?? "default"}||${excludeOwnerId || ""}`;
  if (bySlugCache.has(cacheKey)) return bySlugCache.get(cacheKey);

  const stored = raw ? readProfiles() : {};
  const excludeKey = excludeOwnerId != null ? String(excludeOwnerId) : null;
  let result = null;
  for (const ownerId of getAllProfileOwnerIds(stored)) {
    if (excludeKey !== null && String(ownerId) === excludeKey) continue;
    const profile = getOrganizationSnapshot(ownerId);
    const profileSlug = (profile.slug || slugifyOrganizer(profile.name || "")).toLowerCase();
    const derivedFromName = slugifyOrganizer(profile.name || "").toLowerCase();
    if (
      String(ownerId).toLowerCase() === wanted ||
      profileSlug === wanted ||
      (derivedFromName && derivedFromName === wanted)
    ) {
      result = { ownerId, profile };
      break;
    }
  }
  bySlugCache.set(cacheKey, result);
  return result;
}

export function getOrganizationServerSnapshotBySlug() {
  return null;
}

// Slug yang sudah dipakai penyelenggara lain (untuk validasi unik).
export function takenOrganizerSlugs(excludeOwnerId = null) {
  const excludeKey = excludeOwnerId != null ? String(excludeOwnerId) : null;
  return getAllProfileOwnerIds()
    .filter((id) => excludeKey === null || String(id) !== excludeKey)
    .map((id) => {
      const profile = getOrganizationSnapshot(id);
      return (profile.slug || slugifyOrganizer(profile.name || "")).toLowerCase();
    })
    .filter(Boolean);
}

// Adakah acara terbit dari EO ini? Dipakai peringatan perubahan slug.
export function hasPublishedEvents(penyelenggaraId) {
  return getEventsSnapshot(penyelenggaraId).some(
    (event) => event.status === "aktif" || event.status === "PUBLISHED" || event.status === "PUBLISH"
  );
}

export function saveOrganization(penyelenggaraId, profile) {
  if (typeof window === "undefined") return;
  try {
    const all = readProfiles();
    // Berkas verifikasi tidak pernah disimpan di profil; hanya metadata.
    const clean = { ...profile, documents: cleanDocuments(profile?.documents) };
    all[penyelenggaraId] = clean;
    window.localStorage.setItem(PROFILE_KEY, JSON.stringify(all));
    profileListeners.forEach((listener) => listener());
  } catch {
    // abaikan
  }
}

export function duplicateEvent(id) {
  const source = getEventById(id);
  if (!source) return null;

  const newId = createEventId();
  const copy = {
    ...source,
    id: newId,
    title: `${source.title} (Salinan)`,
    status: "draft",
    sold: 0,
    balance: 0,
    dailySales: [],
    ticketTypes: source.ticketTypes.map((ticket, index) => ({
      ...ticket,
      id: `tt-${newId}-${index + 1}`,
      sold: 0,
    })),
  };

  eventsStore = [copy, ...eventsStore];
  return copy;
}
