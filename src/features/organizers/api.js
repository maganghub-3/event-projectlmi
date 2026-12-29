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
  ACTIVATION_INVITE_TTL_HOURS,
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
  if (rawStatus === "MENUNGGU_EO") return EO_APPLICATION_STATUS.MENUNGGU_EO;
  if (rawStatus === "DISETUJUI") return EO_APPLICATION_STATUS.DISETUJUI;
  if (rawStatus === "DITOLAK") return EO_APPLICATION_STATUS.DITOLAK;
  if (rawStatus === "DICABUT") return EO_APPLICATION_STATUS.DICABUT;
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

export function formatWibDateTime(isoDateString) {
  const date = new Date(isoDateString);
  if (Number.isNaN(date.getTime())) return "—";
  const formatted = new Intl.DateTimeFormat("id-ID", {
    day: "numeric",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
    timeZone: "Asia/Jakarta",
  }).format(date);
  return `${formatted.replace(".", ":")} WIB`;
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
  const verifiedBy =
    status === EO_APPLICATION_STATUS.DISETUJUI ||
    status === EO_APPLICATION_STATUS.DITOLAK
      ? record.verifikator?.nama || "Admin"
      : null;
  const verifiedAtLabel = verifiedBy
    ? formatIndonesianDateTime(updatedAtIso).replace(":", ".")
    : "";
  const adminNote = record.catatanAdmin || record.catatan || "";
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
      verifiedBy,
      verifiedAtLabel,
      rejectReason: status === EO_APPLICATION_STATUS.DITOLAK ? adminNote : "",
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
      verifiedBy,
      verifiedAtLabel,
      rejectReason: status === EO_APPLICATION_STATUS.DITOLAK ? adminNote : "",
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
      verifiedBy,
      verifiedAtLabel,
      rejectReason: status === EO_APPLICATION_STATUS.DITOLAK ? adminNote : "",
    },
  ];

  const rekeningDigits = String(record.rekeningBank || "").replace(/\D/g, "");
  const maskedBankNumber =
    rekeningDigits.length > 4
      ? `•••• •••• ${rekeningDigits.slice(-4)}`
      : maskBankNumber(rekeningDigits || record.rekeningBank);
  const inviteIssuedAt = record.diperbaruiPada || submittedAtIso;
  const inviteExpiresAtMs =
    new Date(inviteIssuedAt).getTime() +
    ACTIVATION_INVITE_TTL_HOURS * 60 * 60 * 1000;
  const isInviteExpired =
    status === EO_APPLICATION_STATUS.DISETUJUI &&
    Number.isFinite(inviteExpiresAtMs) &&
    Date.now() > inviteExpiresAtMs;

  // Simpan nomor penuh sementara di memori privat modul (tidak pernah ditaruh di objek UI)
  // agar revealEoBankNumber() tetap berfungsi sampai backend menyediakan endpoint khusus.
  if (rekeningDigits) {
    ephemeralBankVault.set(String(record.id), rekeningDigits);
  }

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
    // Nomor penuh sengaja tidak disertakan di objek tampilan (hanya versi tersamar).
    // TODO (Backend): Backend sebaiknya mengembalikan nomor tersamar, namaBank,
    // namaPemilik, penanda kecocokan nama, jejak pembukaan, dan izin admin.
    rekening: {
      namaBank: record.namaBank || "Rekening Bank Terdaftar",
      nomorRekeningMasked: maskedBankNumber,
      namaPemilik:
        record.namaPemilikRekening ||
        record.namaPenyelenggara ||
        record.namaPic ||
        "—",
      nameMatchStatus: record.kecocokanNamaRekening || "COCOK",
      nameMatchNote:
        record.catatanKecocokanNama ||
        "Nama pemilik rekening sesuai dengan data pengajuan.",
      lastRevealedBy: record.rekeningDibukaOleh || null,
      lastRevealedAt: record.rekeningDibukaPada
        ? formatWibDateTime(record.rekeningDibukaPada)
        : null,
      permissions: {
        canRevealFullNumber: record.izinAdmin?.bolehLihatRekening ?? true,
        canCopyNumber: record.izinAdmin?.bolehSalinRekening ?? true,
      },
      status:
        status === EO_APPLICATION_STATUS.DISETUJUI
          ? "TERVERIFIKASI"
          : "MENUNGGU_VERIFIKASI",
    },
    status,
    catatan: adminNote,
    reviewedBy: record.verifikator?.nama || null,
    verifikator: record.verifikator || null,
    penyelenggara: record.penyelenggara || null,
    pengguna: record.pengguna || null,
    submittedAtIso,
    updatedAtIso,
    submittedDateLabel: formatIndonesianDateShort(submittedAtIso),
    submittedDateTimeLabel: formatIndonesianDateTime(submittedAtIso),
    decidedAtLabel: formatWibDateTime(updatedAtIso),
    submittedRelativeLabel: formatRelativeDaysId(submittedAtIso, now),
    businessDaysWaiting,
    isOverdue,
    // Status undangan aktivasi bawaan saat halaman dimuat (tanpa tautan mentah).
    // TODO (Backend): Baca status undangan aktivasi & waktu kedaluwarsa riil dari backend.
    activationStatus:
      status === EO_APPLICATION_STATUS.DISETUJUI
        ? isInviteExpired
          ? "KEDALUWARSA"
          : "MENUNGGU_AKTIVASI"
        : null,
    activationExpiresAtLabel:
      status === EO_APPLICATION_STATUS.DISETUJUI &&
      Number.isFinite(inviteExpiresAtMs)
        ? formatWibDateTime(new Date(inviteExpiresAtMs).toISOString())
        : "",
    documents,
    uploadedDocsCount: documents.length,
    requiredDocsCount: documents.length,
  };
}

async function fetchStatusTotal(status, search = "") {
  const params = new URLSearchParams({ limit: "1", page: "1" });
  if (status && status !== "SEMUA") params.set("status", status);
  if (search) params.set("search", search);

  try {
    const res = await authFetch(
      `/api/verifikasi-penyelenggara?${params.toString()}`,
      { cache: "no-store" }
    );
    if (!res.ok) return 0;
    const json = await res.json().catch(() => ({}));
    return Number(
      json.meta?.total ?? (Array.isArray(json.data) ? json.data.length : 0)
    );
  } catch {
    return 0;
  }
}

const EO_COUNTS_CACHE_TTL_MS = 20_000;
let eoCountsCache = { search: null, at: 0, counts: null };

function invalidateEoCountsCache() {
  eoCountsCache = { search: null, at: 0, counts: null };
}

/**
 * Ambil daftar pengajuan verifikasi EO langsung dari GET /api/verifikasi-penyelenggara.
 * Mengurangi jumlah request dengan memakai ulang meta.total tab aktif & cache hitungan tab 20 detik.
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

  const hasFreshCounts =
    eoCountsCache.search === cleanSearch &&
    eoCountsCache.counts &&
    Date.now() - eoCountsCache.at < EO_COUNTS_CACHE_TTL_MS;

  const listPromise = authFetch(
    `/api/verifikasi-penyelenggara?${queryParams.toString()}`,
    { cache: "no-store" }
  );

  // Hanya ambil hitungan tab status yang belum ada di cache dan tidak sama dengan tab aktif
  const [listRes, fetchedMenunggu, fetchedDisetujui, fetchedDitolak] =
    await Promise.all([
      listPromise,
      hasFreshCounts || normalizedStatus === "MENUNGGU"
        ? Promise.resolve(null)
        : fetchStatusTotal("MENUNGGU", cleanSearch),
      hasFreshCounts || normalizedStatus === "DISETUJUI"
        ? Promise.resolve(null)
        : fetchStatusTotal("DISETUJUI", cleanSearch),
      hasFreshCounts || normalizedStatus === "DITOLAK"
        ? Promise.resolve(null)
        : fetchStatusTotal("DITOLAK", cleanSearch),
    ]);

  const listJson = await listRes.json().catch(() => ({}));
  if (!listRes.ok) {
    if (listRes.status === 401 || listRes.status === 403) {
      throw new Error(
        "Sesi admin belum aktif atau sudah kedaluwarsa. Silakan keluar lalu masuk kembali menggunakan akun admin."
      );
    }
    throw new Error(
      "Gagal memuat data pengajuan penyelenggara. Silakan coba lagi."
    );
  }

  const listMetaTotal = Number(
    listJson.meta?.total ??
      (Array.isArray(listJson.data) ? listJson.data.length : 0)
  );

  const menungguCount =
    normalizedStatus === "MENUNGGU"
      ? listMetaTotal
      : fetchedMenunggu ?? eoCountsCache.counts?.MENUNGGU ?? 0;
  const disetujuiCount =
    normalizedStatus === "DISETUJUI"
      ? listMetaTotal
      : fetchedDisetujui ?? eoCountsCache.counts?.DISETUJUI ?? 0;
  const ditolakCount =
    normalizedStatus === "DITOLAK"
      ? listMetaTotal
      : fetchedDitolak ?? eoCountsCache.counts?.DITOLAK ?? 0;

  eoCountsCache = {
    search: cleanSearch,
    at: Date.now(),
    counts: {
      MENUNGGU: menungguCount,
      DISETUJUI: disetujuiCount,
      DITOLAK: ditolakCount,
    },
  };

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

const ephemeralBankVault = new Map();

/**
 * Ambil detail 1 pengajuan EO langsung dari GET /api/verifikasi-penyelenggara/[id].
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
        "Sesi admin belum aktif atau sudah kedaluwarsa. Silakan masuk kembali menggunakan akun admin."
      );
    }
    throw new Error(
      "Gagal memuat detail pengajuan penyelenggara. Silakan coba lagi."
    );
  }

  return mapVerifikasiRecord(json.data || json);
}

function mapBackendActivationInvite(
  backendInvite,
  { email = "", emailSent = false } = {}
) {
  if (backendInvite) {
    const expiresAtIso = backendInvite.berlakuSampai || "";
    return {
      status: backendInvite.kedaluwarsa
        ? "KEDALUWARSA"
        : backendInvite.terkirim
        ? "TERKIRIM"
        : "GAGAL_KIRIM",
      email,
      // Tautan aktivasi hanya ditampilkan bila server mengembalikannya saat pengiriman email gagal.
      activationUrl:
        !backendInvite.terkirim && backendInvite.tautanAktivasi
          ? backendInvite.tautanAktivasi
          : "",
      expiresAtIso,
      expiresAtLabel: expiresAtIso ? formatWibDateTime(expiresAtIso) : "",
      ttlHours: ACTIVATION_INVITE_TTL_HOURS,
    };
  }

  return {
    status: emailSent ? "TERKIRIM" : "GAGAL_KIRIM",
    email,
    activationUrl: "",
    expiresAtIso: "",
    expiresAtLabel: "",
    ttlHours: ACTIVATION_INVITE_TTL_HOURS,
  };
}

/**
 * Setujui pengajuan EO via PATCH /api/verifikasi-penyelenggara/[id].
 * Keputusan produk: admin tidak pernah melihat atau menyalin password EO.
 * Field `kataSandiSementara` dan galat teknis email dari backend sengaja diabaikan.
 *
 * TODO (Backend): Ubah PATCH /api/verifikasi-penyelenggara/[id] agar membuat token
 * undangan aktivasi sekali pakai (berlaku 72 jam) alih-alih kata sandi sementara,
 * dan kembalikan `{ undanganAktivasi: { terkirim, tautanAktivasi?, berlakuSampai } }`.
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
      json.error || "Gagal menyetujui pengajuan penyelenggara."
    );
  }

  const mappedItem = mapVerifikasiRecord(json.data);
  invalidateEoCountsCache();
  const emailSent = Boolean(json.email?.terkirim);
  const activationInvite = mapBackendActivationInvite(json.undanganAktivasi, {
    email: mappedItem?.email || "",
    emailSent,
  });

  return {
    item: mappedItem,
    activationInvite,
    message: "Pengajuan disetujui dan undangan aktivasi telah diproses.",
  };
}

/**
 * Kirim ulang undangan aktivasi EO via POST /api/verifikasi-penyelenggara/[id]/kirim-ulang-undangan.
 * TODO (Backend): Pastikan endpoint ini membatalkan tautan lama dan menerbitkan tautan baru 72 jam.
 */
export async function resendEoActivationInvite(appId, { email = "" } = {}) {
  const res = await authFetch(
    `/api/verifikasi-penyelenggara/${encodeURIComponent(appId)}/kirim-ulang-undangan`,
    { method: "POST" }
  );

  const json = await res.json().catch(() => ({}));
  if (!res.ok) {
    if (res.status === 404 || res.status === 405) {
      throw new Error(
        "Fitur kirim ulang undangan aktivasi belum tersedia di server."
      );
    }
    throw new Error(
      json.error || "Gagal mengirim ulang undangan aktivasi. Silakan coba lagi."
    );
  }

  const emailSent = Boolean(
    json.undanganAktivasi?.terkirim ?? json.email?.terkirim
  );
  const activationInvite = mapBackendActivationInvite(json.undanganAktivasi, {
    email: json.emailTujuan || email,
    emailSent,
  });

  return {
    activationInvite,
    message:
      activationInvite.status === "TERKIRIM"
        ? "Undangan aktivasi baru telah dikirim."
        : "Email undangan belum terkirim.",
  };
}

/**
 * Minta perbaikan data/dokumen ke calon penyelenggara dengan alasan terstruktur.
 * TODO (Backend): Dukung status MENUNGGU_EO di PATCH /api/verifikasi-penyelenggara/[id].
 */
export async function requestEoApplicationRevision(
  appId,
  { reasonLabel, note } = {}
) {
  const combinedNote = [reasonLabel, String(note || "").trim()]
    .filter(Boolean)
    .join(" — ");

  const res = await authFetch(
    `/api/verifikasi-penyelenggara/${encodeURIComponent(appId)}`,
    {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        status: "MENUNGGU_EO",
        ...(combinedNote ? { catatan: combinedNote } : {}),
      }),
    }
  );

  const json = await res.json().catch(() => ({}));
  if (!res.ok) {
    if (res.status === 400 || res.status === 404 || res.status === 405) {
      throw new Error(
        "Permintaan perbaikan belum didukung oleh server saat ini."
      );
    }
    throw new Error(
      json.error || "Gagal mengirim permintaan perbaikan. Silakan coba lagi."
    );
  }

  const mapped = json.data ? mapVerifikasiRecord(json.data) : null;
  return {
    item: mapped,
    status: mapped?.status || EO_APPLICATION_STATUS.MENUNGGU_EO,
    catatan: mapped?.catatan || combinedNote,
    reviewedBy: mapped?.reviewedBy || "Admin",
    decidedAtLabel:
      mapped?.decidedAtLabel || formatWibDateTime(new Date().toISOString()),
    message: "Permintaan perbaikan telah dikirim ke calon penyelenggara.",
  };
}

/**
 * Tolak pengajuan EO via PATCH /api/verifikasi-penyelenggara/[id].
 */
export async function rejectEoApplication(
  appId,
  { reasonLabel = "", note = "" } = {}
) {
  const combinedNote = [reasonLabel, String(note || "").trim()]
    .filter(Boolean)
    .join(" — ");

  const res = await authFetch(
    `/api/verifikasi-penyelenggara/${encodeURIComponent(appId)}`,
    {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        status: "DITOLAK",
        ...(combinedNote ? { catatan: combinedNote } : {}),
      }),
    }
  );

  const json = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(json.error || "Gagal menolak pengajuan penyelenggara.");
  }

  invalidateEoCountsCache();
  return {
    item: mapVerifikasiRecord(json.data),
    message: "Pengajuan penyelenggara telah ditolak.",
  };
}

/**
 * Cabut persetujuan pengajuan EO yang sudah disetujui (mode berbahaya).
 * TODO (Backend): Sediakan POST /api/verifikasi-penyelenggara/[id]/cabut-persetujuan
 * yang menonaktifkan akun, membatalkan undangan aktivasi, dan mencatat log audit.
 */
export async function revokeEoApproval(
  appId,
  { reasonLabel = "", note = "" } = {}
) {
  const combinedNote = [reasonLabel, String(note || "").trim()]
    .filter(Boolean)
    .join(" — ");

  const res = await authFetch(
    `/api/verifikasi-penyelenggara/${encodeURIComponent(appId)}/cabut-persetujuan`,
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        ...(combinedNote ? { catatan: combinedNote } : {}),
      }),
    }
  );

  const json = await res.json().catch(() => ({}));
  if (!res.ok) {
    if (res.status === 404 || res.status === 405) {
      throw new Error("Fitur cabut persetujuan belum tersedia di server.");
    }
    throw new Error(
      json.error || "Gagal mencabut persetujuan penyelenggara."
    );
  }

  const mapped = json.data ? mapVerifikasiRecord(json.data) : null;
  return {
    item: mapped,
    status: mapped?.status || EO_APPLICATION_STATUS.DICABUT,
    catatan: mapped?.catatan || combinedNote,
    reviewedBy: mapped?.reviewedBy || "Admin",
    decidedAtLabel:
      mapped?.decidedAtLabel || formatWibDateTime(new Date().toISOString()),
    message: "Persetujuan penyelenggara telah dicabut.",
  };
}

/**
 * Mengambil alamat pratinjau dokumen sementara (ephemeral Blob URL) dari API backend.
 * Alamat sementara hanya hidup di memori modal dan langsung dibuang saat modal ditutup.
 * Tidak pernah ditulis ke alamat halaman, penyimpanan browser, atau log konsol.
 */
export async function getDocumentPreview(_documentId, { fileUrl = "" } = {}) {
  if (!fileUrl) {
    throw new Error("Berkas dokumen belum tersedia di server.");
  }

  const res = await authFetch(fileUrl, { cache: "no-store" });
  if (!res.ok) {
    throw new Error("Berkas dokumen tidak dapat dimuat dari server.");
  }

  const contentType =
    res.headers.get("content-type") || "application/octet-stream";
  const blob = await res.blob();
  return {
    temporaryUrl: URL.createObjectURL(blob),
    contentType: contentType || blob.type || "",
    expiresInSeconds: 120,
  };
}

/**
 * Membuka nomor rekening penuh selama 30 detik secara terkontrol.
 * Nomor penuh tidak pernah dimasukkan ke daftar, tooltip, URL, penyimpanan browser,
 * log konsol, atau pesan galat.
 *
 * TODO (Backend): Ganti dengan POST /api/verifikasi-penyelenggara/[id]/rekening/buka
 * yang memeriksa peran & izin admin di server, mencatat jejak audit
 * ("Dibuka oleh [admin], [waktu]"), dan mengembalikan nomor penuh sekali pakai.
 */
export async function revealEoBankNumber(
  applicationId,
  { adminName = "Admin" } = {}
) {
  const key = String(applicationId || "");
  const fullNumber = ephemeralBankVault.get(key) || "";

  if (!fullNumber) {
    throw new Error(
      "Nomor rekening lengkap tidak tersedia untuk pengajuan ini."
    );
  }

  return {
    fullNumber,
    revealedBy: adminName,
    revealedAtLabel: formatWibDateTime(new Date().toISOString()),
    ttlSeconds: 30,
  };
}

/**
 * Titik sambung verifikasi ulang admin (2FA) sebelum mengeksekusi aksi keputusan sensitif.
 * TODO (Backend): Ganti langkah konfirmasi tiruan ini dengan tantangan 2FA/TOTP atau
 * verifikasi ulang sesi admin dari backend (jangan simpan kode verifikasi di browser).
 */
export async function verifyAdminReauthStep({ confirmFn, actionLabel }) {
  if (typeof confirmFn !== "function") return true;
  return confirmFn({
    title: "Verifikasi Ulang Admin",
    text: `Langkah keamanan tambahan sebelum melanjutkan "${actionLabel}". Konfirmasikan bahwa Anda adalah admin yang berwenang untuk keputusan ini.`,
    icon: "info",
    confirmText: "Verifikasi & Lanjutkan",
    cancelText: "Batal",
  });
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
        "Sesi admin belum aktif atau sudah kedaluwarsa. Silakan masuk kembali menggunakan akun admin."
      );
    }
    throw new Error("Gagal memuat daftar penyelenggara. Silakan coba lagi.");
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
 * Cari profil publik Penyelenggara (status AKTIF) berdasarkan slug atau ID
 * melalui endpoint publik GET /api/penyelenggara (tanpa perlu login).
 */
export async function getPublicPenyelenggaraBySlug(slug) {
  const raw = decodeURIComponent(String(slug || "")).trim().toLowerCase();
  if (!raw) return null;

  const toSlug = (text) =>
    String(text || "")
      .toLowerCase()
      .normalize("NFKD")
      .replace(/[^\w\s-]/g, "")
      .trim()
      .replace(/[\s_]+/g, "-")
      .replace(/-+/g, "-");

  // Bila parameter berupa ID numerik, coba ambil langsung dari GET /api/penyelenggara/[id].
  if (/^\d+$/.test(raw)) {
    try {
      const directRes = await fetch(`/api/penyelenggara/${encodeURIComponent(raw)}`, {
        credentials: "omit",
        cache: "no-store",
      });
      if (directRes.ok) {
        const directJson = await directRes.json().catch(() => null);
        if (directJson?.id) return directJson;
      }
    } catch {
      // Lanjut fallback pencarian daftar publik.
    }
  }

  const MAX_PAGES = 5;
  for (let page = 1; page <= MAX_PAGES; page += 1) {
    try {
      const res = await fetch(`/api/penyelenggara?page=${page}&limit=100`, {
        credentials: "omit",
        cache: "no-store",
      });
      if (!res.ok) return null;
      const json = await res.json().catch(() => ({}));
      const items = Array.isArray(json.data) ? json.data : [];

      const match = items.find((item) => {
        const nameSlug = toSlug(item.nama);
        const explicitSlug = String(item.slug || "").trim().toLowerCase();
        return (
          String(item.id) === raw ||
          nameSlug === raw ||
          (explicitSlug && explicitSlug === raw)
        );
      });
      if (match) return match;

      const totalPages = Number(json.meta?.totalPages || 1);
      if (page >= totalPages || items.length === 0) break;
    } catch {
      return null;
    }
  }

  return null;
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
 * Perbarui profil Penyelenggara via PUT /api/penyelenggara/[id].
 *
 * TODO (Backend): Saat ini kolom `penyelenggara.logo` bertipe `VarChar(255)` dan
 * belum ada endpoint unggah file biner untuk logo/banner EO (berbeda dengan poster
 * event di `POST /api/events/[id]/poster`). Lihat spesifikasi usulan lengkap di:
 *   docs/backend-eo-logo-upload.md
 * Usulan endpoint:
 *   - POST /api/penyelenggara/[id]/logo  (multipart/form-data, field `logo`)
 *   - GET  /api/penyelenggara/[id]/logo/file?name=...  (publik, melayani gambar)
 */
export async function updatePenyelenggaraProfile(
  id,
  {
    nama,
    logo,
    deskripsi,
    emailKontak,
    teleponKontak,
    website,
    jenisPenyelenggara,
    kategoriAcaraUtama,
    kota,
    namaBank,
    nomorRekening,
    namaPemilikRekening,
  } = {}
) {
  const payload = {};
  if (nama !== undefined) payload.nama = nama;
  if (deskripsi !== undefined) payload.deskripsi = deskripsi;
  if (emailKontak !== undefined) payload.emailKontak = emailKontak || null;
  if (teleponKontak !== undefined) payload.teleponKontak = teleponKontak || null;
  if (website !== undefined) payload.website = website || null;
  if (jenisPenyelenggara !== undefined) {
    payload.jenisPenyelenggara = jenisPenyelenggara || null;
  }
  if (kategoriAcaraUtama !== undefined) {
    payload.kategoriAcaraUtama = kategoriAcaraUtama || null;
  }
  if (kota !== undefined) payload.kota = kota || null;
  if (namaBank !== undefined) payload.namaBank = namaBank || null;
  if (nomorRekening !== undefined) payload.nomorRekening = nomorRekening || null;
  if (namaPemilikRekening !== undefined) {
    payload.namaPemilikRekening = namaPemilikRekening || null;
  }
  // Kolom `logo` di database bertipe VarChar(255), jadi hanya kirim URL/path pendek (bukan data URI).
  if (logo === "" || logo === null) {
    payload.logo = null;
  } else if (
    typeof logo === "string" &&
    logo.trim() &&
    !logo.startsWith("data:") &&
    logo.length <= 255
  ) {
    payload.logo = logo.trim();
  }

  const res = await authFetch(`/api/penyelenggara/${encodeURIComponent(id)}`, {
    method: "PUT",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
  const json = await res.json().catch(() => ({}));
  if (!res.ok) {
    const err = new Error(
      json.error || "Gagal menyimpan profil penyelenggara ke server."
    );
    err.status = res.status;
    throw err;
  }
  return json;
}

/**
 * Ambil daftar pengajuan perubahan data sensitif penyelenggara
 * dari GET /api/penyelenggara/pengajuan (SUPER_ADMIN semua, ADMIN_EVENT milik sendiri).
 */
export async function getPengajuanPerubahanList({ status = "" } = {}) {
  const params = new URLSearchParams();
  if (status && status !== "SEMUA") {
    params.set("status", status);
  }
  const qs = params.toString();
  const res = await authFetch(
    `/api/penyelenggara/pengajuan${qs ? `?${qs}` : ""}`,
    { cache: "no-store" }
  );
  const json = await res.json().catch(() => []);
  if (!res.ok) {
    if (res.status === 401 || res.status === 403) {
      throw new Error(
        "Sesi belum aktif atau tidak memiliki akses untuk melihat pengajuan perubahan."
      );
    }
    throw new Error(
      json?.error || "Gagal memuat daftar pengajuan perubahan penyelenggara."
    );
  }
  return Array.isArray(json) ? json : Array.isArray(json?.data) ? json.data : [];
}

/**
 * Setujui atau tolak pengajuan perubahan data sensitif penyelenggara
 * via PATCH /api/penyelenggara/pengajuan/[id] (khusus SUPER_ADMIN).
 */
export async function reviewPengajuanPerubahan(
  id,
  { status, catatanAdmin = "" } = {}
) {
  const cleanNote = String(catatanAdmin || "").trim();
  const res = await authFetch(
    `/api/penyelenggara/pengajuan/${encodeURIComponent(id)}`,
    {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        status,
        ...(cleanNote ? { catatanAdmin: cleanNote } : {}),
      }),
    }
  );
  const json = await res.json().catch(() => ({}));
  if (!res.ok) {
    const err = new Error(
      json.error || "Gagal memproses pengajuan perubahan penyelenggara."
    );
    err.status = res.status;
    throw err;
  }
  return json;
}

/**
 * Sinkronkan metadata akun pengguna aktif (nama PIC, noHp, kota) via PATCH /api/profile.
 */
export async function syncCurrentUserProfileMeta({ nama, noHp, kota } = {}) {
  const payload = {};
  if (nama !== undefined) payload.nama = String(nama || "").trim();
  if (noHp !== undefined) payload.noHp = noHp || null;
  if (kota !== undefined) payload.kota = kota || null;
  if (Object.keys(payload).length === 0) return null;

  const res = await authFetch("/api/profile", {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
  const json = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(json.error || "Gagal memperbarui informasi akun.");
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
