// Lapisan akses API riil untuk Penyelenggara & Verifikasi EO (Dashboard Super Admin).
// Terhubung langsung ke:
//   - GET    /api/verifikasi-penyelenggara
//   - GET    /api/verifikasi-penyelenggara/[id]
//   - PATCH  /api/verifikasi-penyelenggara/[id]
//   - GET    /api/verifikasi-penyelenggara/[id]/dokumen?jenis=ktp|npwp|legal
//   - GET    /api/penyelenggara
//   - GET    /api/penyelenggara/[id]
//   - PATCH  /api/penyelenggara/[id]
//   - PATCH  /api/profile (ubah kata sandi EO)

import { authFetch } from "@/lib/authClient";
import { maskBankNumber } from "@/lib/organizer-profile-config";
import {
  EO_APPLICATION_STATUS,
  EO_APPLICATION_STATUS_META,
  EO_DEFAULT_PAGE_SIZE,
  EO_REVIEW_TARGET_BUSINESS_DAYS,
} from "@/constants/eo-applications";

function normalizeStatusParam(rawStatus) {
  if (!rawStatus || rawStatus === "SEMUA") return "SEMUA";
  if (rawStatus === "MENUNGGU_TINJAUAN" || rawStatus === "MENUNGGU") {
    return EO_APPLICATION_STATUS.MENUNGGU;
  }
  if (rawStatus === "DISETUJUI") return EO_APPLICATION_STATUS.DISETUJUI;
  if (rawStatus === "DITOLAK") return EO_APPLICATION_STATUS.DITOLAK;
  return EO_APPLICATION_STATUS.MENUNGGU;
}

export function countBusinessDaysSince(isoDateString, now = new Date()) {
  const start = new Date(isoDateString);
  if (Number.isNaN(start.getTime())) return 0;

  const startDay = new Date(
    start.getFullYear(),
    start.getMonth(),
    start.getDate()
  );
  const endDay = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  if (endDay <= startDay) return 0;

  let businessDays = 0;
  const cursor = new Date(startDay);
  while (cursor < endDay) {
    cursor.setDate(cursor.getDate() + 1);
    const dayOfWeek = cursor.getDay();
    if (dayOfWeek !== 0 && dayOfWeek !== 6) {
      businessDays += 1;
    }
  }
  return businessDays;
}

export function formatIndonesianDateShort(isoDateString) {
  const d = new Date(isoDateString);
  if (Number.isNaN(d.getTime())) return "—";
  return d.toLocaleDateString("id-ID", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
}

export function formatIndonesianDateTime(isoDateString) {
  const d = new Date(isoDateString);
  if (Number.isNaN(d.getTime())) return "—";
  return d.toLocaleString("id-ID", {
    day: "numeric",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

export function formatRelativeDaysId(isoDateString, now = new Date()) {
  const d = new Date(isoDateString);
  if (Number.isNaN(d.getTime())) return "";

  const startDay = new Date(d.getFullYear(), d.getMonth(), d.getDate());
  const endDay = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const diffDays = Math.round((endDay - startDay) / (1000 * 60 * 60 * 24));

  if (diffDays <= 0) return "Hari ini";
  if (diffDays === 1) return "Kemarin";
  return `${diffDays} hari lalu`;
}

function mapDocStatusFromApplication(appStatus) {
  if (appStatus === "DISETUJUI") return "TERVERIFIKASI";
  if (appStatus === "DITOLAK") return "DITOLAK";
  return "MENUNGGU_VERIFIKASI";
}

export function mapVerifikasiRecord(record, now = new Date()) {
  if (!record) return null;

  const status = normalizeStatusParam(record.status);
  const submittedAtIso = record.dibuatPada || new Date().toISOString();
  const updatedAtIso = record.diperbaruiPada || submittedAtIso;
  const businessDaysWaiting = countBusinessDaysSince(submittedAtIso, now);
  const isOverdue =
    status === EO_APPLICATION_STATUS.MENUNGGU &&
    businessDaysWaiting > EO_REVIEW_TARGET_BUSINESS_DAYS;

  const docStatus = mapDocStatusFromApplication(status);
  const dokumenUrls = record.dokumen || {};
  const documents = [
    {
      id: `${record.id}-ktp`,
      jenis: "ktp",
      label: "KTP Penanggung Jawab (PIC)",
      hint: "Identitas resmi penanggung jawab penyelenggara (JPG/PNG/WEBP/PDF).",
      required: true,
      file: `ktp-pengajuan-${record.id}`,
      fileUrl:
        dokumenUrls.ktp ||
        `/api/verifikasi-penyelenggara/${record.id}/dokumen?jenis=ktp`,
      uploadedAtLabel: formatIndonesianDateShort(submittedAtIso),
      status: docStatus,
    },
    {
      id: `${record.id}-npwp`,
      jenis: "npwp",
      label: "NPWP Penyelenggara / PIC",
      hint: "Kartu NPWP organisasi atau penanggung jawab (JPG/PNG/WEBP/PDF).",
      required: true,
      file: `npwp-pengajuan-${record.id}`,
      fileUrl:
        dokumenUrls.npwp ||
        `/api/verifikasi-penyelenggara/${record.id}/dokumen?jenis=npwp`,
      uploadedAtLabel: formatIndonesianDateShort(submittedAtIso),
      status: docStatus,
    },
    {
      id: `${record.id}-legal`,
      jenis: "legal",
      label: "Dokumen Legalitas Penyelenggara (PDF)",
      hint: "SK organisasi, surat pernyataan, NIB, atau akta pendirian berformat PDF.",
      required: true,
      file: `dokumen-legal-pengajuan-${record.id}.pdf`,
      mimeType: "application/pdf",
      fileUrl:
        dokumenUrls.legal ||
        `/api/verifikasi-penyelenggara/${record.id}/dokumen?jenis=legal`,
      uploadedAtLabel: formatIndonesianDateShort(submittedAtIso),
      status: docStatus,
    },
  ];

  const rekeningDigits = String(record.rekeningBank || "").replace(/\D/g, "");

  return {
    id: String(record.id),
    rawId: record.id,
    organizationName: record.namaPenyelenggara || "Tanpa Nama",
    jenis: record.jenisPenyelenggara || "",
    category: record.kategoriAcaraUtama || "",
    city: record.kota || "",
    portfolio: record.website || "",
    description: record.deskripsi || "",
    picName: record.namaPic || "",
    email: record.emailPic || record.email || "",
    phone: record.noWaPic || "",
    rekeningBank: rekeningDigits || record.rekeningBank || "",
    rekening: {
      nomorRekening: rekeningDigits || record.rekeningBank || "",
      nomorRekeningMasked: maskBankNumber(rekeningDigits || record.rekeningBank),
      status:
        status === EO_APPLICATION_STATUS.DISETUJUI
          ? "TERVERIFIKASI"
          : "MENUNGGU_VERIFIKASI",
    },
    status,
    catatan: record.catatan || "",
    reviewedBy: record.verifikator?.nama || null,
    verifikator: record.verifikator || null,
    penyelenggara: record.penyelenggara || null,
    pengguna: record.pengguna || null,
    submittedAtIso,
    updatedAtIso,
    submittedDateLabel: formatIndonesianDateShort(submittedAtIso),
    submittedDateTimeLabel: formatIndonesianDateTime(submittedAtIso),
    submittedRelativeLabel: formatRelativeDaysId(submittedAtIso, now),
    businessDaysWaiting,
    isOverdue,
    documents,
    uploadedDocsCount: documents.length,
    requiredDocsCount: documents.length,
  };
}

async function fetchStatusTotal(status, search = "") {
  const params = new URLSearchParams({ limit: "1", page: "1" });
  if (status && status !== "SEMUA") params.set("status", status);
  if (search) params.set("search", search);

  const res = await authFetch(
    `/api/verifikasi-penyelenggara?${params.toString()}`,
    { cache: "no-store" }
  );
  if (!res.ok) return 0;
  const json = await res.json().catch(() => ({}));
  return Number(json.meta?.total ?? (Array.isArray(json.data) ? json.data.length : 0));
}

/**
 * Ambil daftar pengajuan verifikasi EO langsung dari GET /api/verifikasi-penyelenggara.
 */
export async function getEoApplications(params = {}) {
  const {
    status = EO_APPLICATION_STATUS.MENUNGGU,
    q = "",
    dateFrom = "",
    dateTo = "",
    sortBy = "submittedAt",
    sortDir = "desc",
    page = 1,
    pageSize = EO_DEFAULT_PAGE_SIZE,
    simulateError = false,
  } = params;

  if (simulateError) {
    throw new Error(
      "Gagal memuat daftar pengajuan EO dari server. Periksa koneksi Anda lalu coba kembali."
    );
  }

  const normalizedStatus = normalizeStatusParam(status);
  const cleanSearch = String(q || "").trim();
  const safePageSize = Number(pageSize) || EO_DEFAULT_PAGE_SIZE;
  const safePage = Math.max(1, Number(page) || 1);

  const queryParams = new URLSearchParams({
    page: String(safePage),
    limit: String(safePageSize),
  });
  if (normalizedStatus !== "SEMUA") {
    queryParams.set("status", normalizedStatus);
  }
  if (cleanSearch) {
    queryParams.set("search", cleanSearch);
  }

  const [listRes, menungguCount, disetujuiCount, ditolakCount] =
    await Promise.all([
      authFetch(`/api/verifikasi-penyelenggara?${queryParams.toString()}`, {
        cache: "no-store",
      }),
      fetchStatusTotal("MENUNGGU", cleanSearch),
      fetchStatusTotal("DISETUJUI", cleanSearch),
      fetchStatusTotal("DITOLAK", cleanSearch),
    ]);

  const listJson = await listRes.json().catch(() => ({}));
  if (!listRes.ok) {
    if (listRes.status === 401 || listRes.status === 403) {
      throw new Error(
        "Sesi Super Admin belum aktif atau tidak valid (Unauthorized). Silakan keluar lalu login kembali menggunakan akun Super Admin yang terdaftar di server."
      );
    }
    throw new Error(
      listJson.error ||
        `Gagal memuat data pengajuan EO dari server (HTTP ${listRes.status}).`
    );
  }

  const now = new Date();
  let items = (Array.isArray(listJson.data) ? listJson.data : []).map((row) =>
    mapVerifikasiRecord(row, now)
  );

  // Filter rentang tanggal di klien (bila diisi)
  const fromTime = dateFrom ? new Date(`${dateFrom}T00:00:00`).getTime() : null;
  const toTime = dateTo ? new Date(`${dateTo}T23:59:59.999`).getTime() : null;
  if (fromTime !== null || toTime !== null) {
    items = items.filter((item) => {
      const t = new Date(item.submittedAtIso).getTime();
      if (fromTime !== null && !Number.isNaN(fromTime) && t < fromTime) {
        return false;
      }
      if (toTime !== null && !Number.isNaN(toTime) && t > toTime) {
        return false;
      }
      return true;
    });
  }

  // Pengurutan tabel di halaman aktif
  const dirMultiplier = sortDir === "desc" ? -1 : 1;
  items = [...items].sort((a, b) => {
    if (sortBy === "status") {
      const orderA = EO_APPLICATION_STATUS_META[a.status]?.sortOrder ?? 99;
      const orderB = EO_APPLICATION_STATUS_META[b.status]?.sortOrder ?? 99;
      if (orderA !== orderB) return (orderA - orderB) * dirMultiplier;
    }
    const timeA = new Date(a.submittedAtIso).getTime();
    const timeB = new Date(b.submittedAtIso).getTime();
    return (timeA - timeB) * dirMultiplier;
  });

  const meta = listJson.meta || {};
  const total =
    fromTime !== null || toTime !== null
      ? items.length
      : Number(meta.total ?? items.length);
  const totalPages = Math.max(
    1,
    fromTime !== null || toTime !== null
      ? Math.ceil(total / safePageSize)
      : Number(meta.totalPages ?? Math.ceil(total / safePageSize))
  );

  return {
    items,
    total,
    page: Number(meta.page ?? safePage),
    pageSize: safePageSize,
    totalPages,
    statusCounts: {
      MENUNGGU: menungguCount,
      DISETUJUI: disetujuiCount,
      DITOLAK: ditolakCount,
      SEMUA: menungguCount + disetujuiCount + ditolakCount,
    },
    reviewTargetBusinessDays: EO_REVIEW_TARGET_BUSINESS_DAYS,
  };
}

/**
 * Ambil detail 1 pengajuan EO dari GET /api/verifikasi-penyelenggara/[id].
 */
export async function getEoApplicationById(id) {
  const res = await authFetch(
    `/api/verifikasi-penyelenggara/${encodeURIComponent(id)}`,
    { cache: "no-store" }
  );

  if (res.status === 404) return null;

  const json = await res.json().catch(() => ({}));
  if (!res.ok) {
    if (res.status === 401 || res.status === 403) {
      throw new Error(
        "Sesi Super Admin belum aktif atau tidak valid (Unauthorized). Silakan login kembali sebagai Super Admin."
      );
    }
    throw new Error(
      json.error || `Gagal memuat detail pengajuan EO (HTTP ${res.status}).`
    );
  }

  return mapVerifikasiRecord(json.data || json);
}

/**
 * Setujui pengajuan EO & buat akun ADMIN_EVENT via PATCH /api/verifikasi-penyelenggara/[id].
 */
export async function approveEoApplication(appId, { note = "" } = {}) {
  const cleanNote = String(note || "").trim();
  const res = await authFetch(
    `/api/verifikasi-penyelenggara/${encodeURIComponent(appId)}`,
    {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        status: "DISETUJUI",
        ...(cleanNote ? { catatan: cleanNote } : {}),
      }),
    }
  );

  const json = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(
      json.error || "Gagal menyetujui pengajuan dan membuat akun EO."
    );
  }

  return {
    item: mapVerifikasiRecord(json.data),
    akun: json.akun || null,
    email: json.email || { terkirim: false },
    kataSandiSementara: json.kataSandiSementara || "",
    message:
      json.message || "Verifikasi disetujui dan akun EO berhasil dibuat.",
  };
}

/**
 * Tolak pengajuan EO via PATCH /api/verifikasi-penyelenggara/[id].
 */
export async function rejectEoApplication(appId, { note = "" } = {}) {
  const cleanNote = String(note || "").trim();
  const res = await authFetch(
    `/api/verifikasi-penyelenggara/${encodeURIComponent(appId)}`,
    {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        status: "DITOLAK",
        ...(cleanNote ? { catatan: cleanNote } : {}),
      }),
    }
  );

  const json = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(json.error || "Gagal menolak pengajuan EO.");
  }

  return {
    item: mapVerifikasiRecord(json.data),
    message: json.message || "Pengajuan verifikasi ditolak.",
  };
}

/**
 * Ambil daftar semua Penyelenggara dari GET /api/penyelenggara.
 */
export async function getPenyelenggaraList({
  q = "",
  status = "ALL",
  page = 1,
  limit = 20,
} = {}) {
  const params = new URLSearchParams({
    page: String(Math.max(1, Number(page) || 1)),
    limit: String(Math.min(100, Math.max(1, Number(limit) || 20))),
  });
  if (q.trim()) params.set("q", q.trim());
  if (status && status !== "ALL") params.set("status", status);

  const res = await authFetch(`/api/penyelenggara?${params.toString()}`, {
    cache: "no-store",
  });
  const json = await res.json().catch(() => ({}));
  if (!res.ok) {
    if (res.status === 401 || res.status === 403) {
      throw new Error(
        "Sesi Super Admin belum aktif atau tidak valid (Unauthorized). Silakan login kembali sebagai Super Admin."
      );
    }
    throw new Error(
      json.error || `Gagal memuat daftar penyelenggara (HTTP ${res.status}).`
    );
  }

  return {
    items: Array.isArray(json.data) ? json.data : [],
    meta: json.meta || {
      page: 1,
      limit,
      total: Array.isArray(json.data) ? json.data.length : 0,
      totalPages: 1,
    },
  };
}

/**
 * Ambil detail Penyelenggara dari GET /api/penyelenggara/[id].
 */
export async function getPenyelenggaraById(id) {
  const res = await authFetch(`/api/penyelenggara/${encodeURIComponent(id)}`, {
    cache: "no-store",
  });
  if (res.status === 404) return null;
  const json = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(json.error || "Gagal memuat detail penyelenggara.");
  }
  return json;
}

/**
 * Ubah status aktif/nonaktif Penyelenggara via PATCH /api/penyelenggara/[id].
 */
export async function updatePenyelenggaraStatus(id, status) {
  const res = await authFetch(`/api/penyelenggara/${encodeURIComponent(id)}`, {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ status }),
  });
  const json = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(json.error || "Gagal memperbarui status penyelenggara.");
  }
  return json;
}

/**
 * Ubah kata sandi akun aktif (EO / Pembeli / Admin) via PATCH /api/profile.
 */
export async function updateManagedAccountPassword(
  _email,
  { currentPassword = "", newPassword = "" } = {}
) {
  if (!currentPassword) {
    return { ok: false, error: "Kata sandi saat ini wajib diisi." };
  }
  if (String(newPassword).length < 6) {
    return { ok: false, error: "Kata sandi baru minimal 6 karakter." };
  }

  try {
    const res = await authFetch("/api/profile", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        kataSandiLama: currentPassword,
        kataSandiBaru: newPassword,
      }),
    });
    const json = await res.json().catch(() => ({}));
    if (!res.ok) {
      return {
        ok: false,
        error: json.error || "Gagal memperbarui kata sandi.",
      };
    }
    return { ok: true };
  } catch {
    return {
      ok: false,
      error: "Tidak dapat terhubung ke server untuk mengubah kata sandi.",
    };
  }
}

export function buildEoCredentialsCopyText(
  item,
  { temporaryPassword = "" } = {}
) {
  const loginOrigin =
    typeof window !== "undefined"
      ? window.location.origin
      : "https://event.lmizakat.id";
  const loginUrl = `${loginOrigin}/authentication/login`;
  const accountName = item.pengguna?.nama || item.organizationName;

  return [
    `Informasi Akun Penyelenggara (EO) LMI Event`,
    `• Nama Akun: ${accountName}`,
    `• Email Login: ${item.email}`,
    ...(temporaryPassword
      ? [`• Kata Sandi Sementara: ${temporaryPassword}`]
      : []),
    `• Halaman Login: ${loginUrl}`,
    ``,
    `Demi keamanan, silakan ubah kata sandi Anda setelah masuk melalui Dashboard EO → Profil Organisasi → Keamanan Akun.`,
  ].join("\n");
}

export function buildEoApprovalMailto(item, { temporaryPassword = "" } = {}) {
  const loginOrigin =
    typeof window !== "undefined"
      ? window.location.origin
      : "https://event.lmizakat.id";
  const loginUrl = `${loginOrigin}/authentication/login`;
  const accountName = item.pengguna?.nama || item.organizationName;

  const subject = encodeURIComponent(
    `[LMI Event] Akun Penyelenggara "${accountName}" Telah Aktif`
  );
  const body = encodeURIComponent(
    `Halo ${accountName},\n\n` +
      `Selamat! Pengajuan pendaftaran dan dokumen legalitas untuk "${accountName}" di LMI Event telah diverifikasi dan DISETUJUI.\n\n` +
      `Berikut detail akses akun Penyelenggara (EO) Anda:\n` +
      `• Nama Akun: ${accountName}\n` +
      `• Email Login: ${item.email}\n` +
      (temporaryPassword
        ? `• Kata Sandi Sementara: ${temporaryPassword}\n`
        : "") +
      `• Halaman Login: ${loginUrl}\n\n` +
      `Silakan masuk ke Dashboard EO untuk mulai membuat dan mempublikasikan event. Demi keamanan akun, segera ubah kata sandi Anda di menu Profil Organisasi → Keamanan Akun.\n\n` +
      `Salam hangat,\nTim Super Admin LMI Event`
  );
  return `mailto:${item.email}?subject=${subject}&body=${body}`;
}
