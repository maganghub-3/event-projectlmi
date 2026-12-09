// Lapisan akses data tipis untuk fitur Penyelenggara / Pengajuan EO (Super Admin).
// Seluruh fungsi saat ini membaca data tiruan di @/mocks/eo-applications,
// pengajuan baru dari form pendaftaran EO, serta override keputusan tinjauan di localStorage.

import {
  EO_APPLICATION_STATUS,
  EO_APPLICATION_STATUS_META,
  EO_DEFAULT_PAGE_SIZE,
  EO_REQUIRED_DOC_COUNT_BY_JENIS,
  EO_REVIEW_TARGET_BUSINESS_DAYS,
} from "@/constants/eo-applications";
import { MOCK_EO_APPLICATIONS } from "@/mocks/eo-applications";
import {
  appendAuditLog,
  readAdminStore,
  updateAdminStore,
} from "@/data/admin-dashboard-store";

const OVERRIDES_KEY = "lmi_eo_applications_overrides_v1";
const EO_APPS_EVENT = "lmi:eo-apps-updated";

function readOverrides() {
  if (typeof window === "undefined") return {};
  try {
    const raw = window.localStorage.getItem(OVERRIDES_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === "object" ? parsed : {};
  } catch {
    return {};
  }
}

function writeOverrides(nextMap) {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(OVERRIDES_KEY, JSON.stringify(nextMap));
    window.dispatchEvent(new Event(EO_APPS_EVENT));
    window.dispatchEvent(new Event("lmi:admin-store-updated"));
  } catch {
    // ignore storage quota errors
  }
}

function patchOverride(appId, updater) {
  const all = readOverrides();
  const prev = all[appId] || {};
  const next = typeof updater === "function" ? updater(prev) : { ...prev, ...updater };
  writeOverrides({ ...all, [appId]: next });
  return next;
}

export function subscribeEoApplications(callback) {
  if (typeof window === "undefined") return () => {};
  window.addEventListener(EO_APPS_EVENT, callback);
  window.addEventListener("lmi:admin-store-updated", callback);
  window.addEventListener("storage", callback);
  return () => {
    window.removeEventListener(EO_APPS_EVENT, callback);
    window.removeEventListener("lmi:admin-store-updated", callback);
    window.removeEventListener("storage", callback);
  };
}

function normalizeStatus(rawStatus) {
  if (rawStatus === "MENUNGGU" || rawStatus === "MENUNGGU_TINJAUAN") {
    return EO_APPLICATION_STATUS.MENUNGGU_TINJAUAN;
  }
  if (rawStatus === "REVISI" || rawStatus === "MENUNGGU_EO") {
    return EO_APPLICATION_STATUS.MENUNGGU_EO;
  }
  if (rawStatus === "DISETUJUI") return EO_APPLICATION_STATUS.DISETUJUI;
  if (rawStatus === "DITOLAK") return EO_APPLICATION_STATUS.DITOLAK;
  return EO_APPLICATION_STATUS.MENUNGGU_TINJAUAN;
}

// Hitung selisih hari kerja (Senin–Jumat) antara tanggal pengajuan dan waktu sekarang.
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

function slugPart(str = "") {
  return (
    String(str)
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-|-$/g, "")
      .slice(0, 24) || "berkas"
  );
}

// Susun daftar dokumen lengkap untuk halaman tinjauan agar selalu selaras dengan rasio uploaded/required.
function buildDefaultDocumentsForItem(item) {
  const jenis = item.jenis || "KOMUNITAS";
  const templatesByJenis = {
    PERORANGAN: [
      {
        slotId: "ktp-pic",
        label: "KTP Penanggung Jawab (PIC)",
        hint: "Identitas resmi penanggung jawab sesuai nama pendaftar.",
        ext: "jpg",
        sizeLabel: "640 KB",
        mimeType: "image/jpeg",
      },
      {
        slotId: "surat-pernyataan",
        label: "Surat Pernyataan Penyelenggara",
        hint: "Surat pernyataan kesanggupan bertanda tangan & bermeterai.",
        ext: "pdf",
        sizeLabel: "412 KB",
        mimeType: "application/pdf",
      },
      {
        slotId: "npwp-pribadi",
        label: "NPWP Pribadi / Portofolio Acara",
        hint: "NPWP pribadi atau dokumen pendukung rekam jejak penyelenggaraan.",
        ext: "pdf",
        sizeLabel: "528 KB",
        mimeType: "application/pdf",
      },
    ],
    KOMUNITAS: [
      {
        slotId: "ktp-pic",
        label: "KTP Ketua / Penanggung Jawab (PIC)",
        hint: "Foto/scan KTP penanggung jawab resmi komunitas.",
        ext: "jpg",
        sizeLabel: "590 KB",
        mimeType: "image/jpeg",
      },
      {
        slotId: "sk-komunitas",
        label: "SK Komunitas / Surat Keterangan Organisasi",
        hint: "Surat keputusan pengurus, akta yayasan, atau surat izin organisasi.",
        ext: "pdf",
        sizeLabel: "1.18 MB",
        mimeType: "application/pdf",
      },
      {
        slotId: "npwp-organisasi",
        label: "NPWP Organisasi / Rekomendasi Lembaga",
        hint: "NPWP organisasi atau surat rekomendasi instansi mitra.",
        ext: "pdf",
        sizeLabel: "780 KB",
        mimeType: "application/pdf",
      },
    ],
    PERUSAHAAN: [
      {
        slotId: "ktp-pic",
        label: "KTP Direktur / Penanggung Jawab (PIC)",
        hint: "Identitas direktur atau perwakilan resmi perusahaan.",
        ext: "jpg",
        sizeLabel: "615 KB",
        mimeType: "image/jpeg",
      },
      {
        slotId: "nib-siup",
        label: "NIB / SIUP Izin Usaha",
        hint: "Nomor Induk Berusaha atau izin operasional perusahaan yang aktif.",
        ext: "pdf",
        sizeLabel: "1.04 MB",
        mimeType: "application/pdf",
      },
      {
        slotId: "akta-npwp",
        label: "Akta Pendirian & NPWP Perusahaan",
        hint: "Salinan akta pendirian badan usaha beserta NPWP perusahaan.",
        ext: "pdf",
        sizeLabel: "2.15 MB",
        mimeType: "application/pdf",
      },
    ],
  };

  const templates = templatesByJenis[jenis] || templatesByJenis.KOMUNITAS;
  const requiredCount = Math.max(1, Number(item.requiredDocsCount || templates.length));
  const uploadedCount = Number(item.uploadedDocsCount ?? requiredCount);
  const slug = slugPart(item.organizationName);
  const defaultDocStatus =
    item.status === EO_APPLICATION_STATUS.DISETUJUI
      ? "TERVERIFIKASI"
      : item.status === EO_APPLICATION_STATUS.DITOLAK
      ? "DITOLAK"
      : "MENUNGGU_VERIFIKASI";

  return templates.slice(0, requiredCount).map((tpl, idx) => {
    const isUploaded = idx < uploadedCount;
    return {
      id: `${item.id}-doc-${idx + 1}`,
      slotId: tpl.slotId,
      label: tpl.label,
      hint: tpl.hint,
      required: true,
      file: isUploaded ? `${tpl.slotId}-${slug}.${tpl.ext}` : "",
      sizeLabel: isUploaded ? tpl.sizeLabel : "",
      mimeType: isUploaded ? tpl.mimeType : "",
      uploadedAtLabel: isUploaded ? formatIndonesianDateShort(item.submittedAtIso) : "—",
      status: isUploaded ? defaultDocStatus : "BELUM_DIUNGGAH",
      rejectReason:
        isUploaded && item.status === EO_APPLICATION_STATUS.DITOLAK && idx === 0
          ? item.adminNote?.text || "Berkas tidak sesuai identitas penanggung jawab."
          : "",
    };
  });
}

function buildDefaultBankForItem(item) {
  const banks = [
    "Bank Syariah Indonesia (BSI)",
    "Bank BCA",
    "Bank Mandiri",
    "Bank BNI",
    "Bank BRI",
  ];
  const seed = String(item.id || "1")
    .split("")
    .reduce((acc, ch) => acc + ch.charCodeAt(0), 0);
  const namaBank = banks[seed % banks.length];
  const last4 = String(1000 + ((seed * 37) % 8999));
  const fullNumber = `714088${last4}`;

  return {
    namaBank,
    nomorRekening: fullNumber,
    nomorRekeningMasked: `•••• ${last4}`,
    namaPemilik:
      item.jenis === "PERUSAHAAN" ? item.organizationName : item.picName,
    status:
      item.status === EO_APPLICATION_STATUS.DISETUJUI
        ? "TERVERIFIKASI"
        : "MENUNGGU_VERIFIKASI",
  };
}

function mapStoreAppToRow(storeApp) {
  const jenis = storeApp.jenis || "KOMUNITAS";
  const requiredDocsCount =
    storeApp.requiredDocsCount || EO_REQUIRED_DOC_COUNT_BY_JENIS[jenis] || 3;
  const uploadedDocsCount = Array.isArray(storeApp.documents)
    ? storeApp.documents.filter((d) => d.file && d.file !== "-").length
    : Number(storeApp.uploadedDocsCount ?? requiredDocsCount);

  const submittedAtIso = storeApp.submittedAtIso || new Date().toISOString();

  return {
    id: storeApp.id,
    organizationName: storeApp.organizationName || storeApp.name || "Tanpa Nama",
    jenis,
    category: storeApp.category || "Lainnya",
    city: storeApp.city || "—",
    portfolio: storeApp.portfolio || "",
    description:
      storeApp.description ||
      "Penyelenggara mengajukan kemitraan resmi untuk mengelola penjualan tiket acara melalui ekosistem LMI Event.",
    picName: storeApp.picName || "—",
    email: storeApp.email || "",
    phone: storeApp.phone || "",
    submittedAtIso,
    uploadedDocsCount,
    requiredDocsCount,
    status: normalizeStatus(storeApp.status),
    reviewedBy: storeApp.reviewedBy || null,
    activeLock: storeApp.activeLock || null,
    duplicateWarning: storeApp.duplicateWarning || null,
    documents: Array.isArray(storeApp.documents)
      ? storeApp.documents.map((d, idx) => ({
          id: d.id || `${storeApp.id}-doc-${idx + 1}`,
          slotId: d.slotId || `doc-${idx + 1}`,
          label: d.label || "Dokumen Legalitas",
          hint: "Dokumen yang diunggah oleh calon penyelenggara.",
          required: true,
          file: d.file && d.file !== "-" ? d.file : "",
          sizeLabel: d.sizeLabel || "—",
          mimeType: d.mimeType || "application/pdf",
          fileUrl: d.fileUrl || "",
          uploadedAtLabel: formatIndonesianDateShort(submittedAtIso),
          status:
            d.file && d.file !== "-"
              ? d.status || "MENUNGGU_VERIFIKASI"
              : "BELUM_DIUNGGAH",
          rejectReason: d.rejectReason || d.alasan || "",
        }))
      : null,
    rekening: storeApp.rekening || null,
    adminNote:
      storeApp.adminNote ||
      (storeApp.reviewNote
        ? {
            text: storeApp.reviewNote,
            author: storeApp.reviewedBy || "superadmin",
            date: formatIndonesianDateShort(submittedAtIso),
          }
        : null),
  };
}

function applyOverrideToItem(baseItem, override) {
  if (!override) return baseItem;
  const merged = {
    ...baseItem,
    ...(override.status ? { status: normalizeStatus(override.status) } : {}),
    ...("reviewedBy" in override ? { reviewedBy: override.reviewedBy } : {}),
    ...("activeLock" in override ? { activeLock: override.activeLock } : {}),
    ...("adminNote" in override ? { adminNote: override.adminNote } : {}),
    ...(Array.isArray(override.notesHistory)
      ? { notesHistory: override.notesHistory }
      : {}),
    ...(Array.isArray(override.documents)
      ? { documents: override.documents }
      : {}),
    ...(override.rekening ? { rekening: override.rekening } : {}),
  };

  if (Array.isArray(merged.documents)) {
    merged.uploadedDocsCount = merged.documents.filter(
      (d) => d.file && d.status !== "BELUM_DIUNGGAH"
    ).length;
    merged.requiredDocsCount = Math.max(
      merged.requiredDocsCount || 1,
      merged.documents.length
    );
  }

  return merged;
}

function enrichRow(item, now = new Date()) {
  const businessDaysWaiting = countBusinessDaysSince(item.submittedAtIso, now);
  const isOverdue =
    item.status === EO_APPLICATION_STATUS.MENUNGGU_TINJAUAN &&
    businessDaysWaiting > EO_REVIEW_TARGET_BUSINESS_DAYS;

  const documents =
    Array.isArray(item.documents) && item.documents.length > 0
      ? item.documents
      : buildDefaultDocumentsForItem(item);

  const rekening =
    item.rekening && item.rekening.namaBank && item.rekening.namaBank !== "-"
      ? item.rekening
      : buildDefaultBankForItem(item);

  const notesHistory = Array.isArray(item.notesHistory)
    ? item.notesHistory
    : item.adminNote
    ? [
        {
          id: `${item.id}-note-0`,
          text: item.adminNote.text,
          author: item.adminNote.author,
          date: item.adminNote.date,
          type:
            item.status === EO_APPLICATION_STATUS.MENUNGGU_EO
              ? "REVISI"
              : item.status === EO_APPLICATION_STATUS.DITOLAK
              ? "TOLAK"
              : "CATATAN",
        },
      ]
    : [];

  return {
    ...item,
    portfolio:
      item.portfolio ||
      (item.jenis === "PERUSAHAAN"
        ? `https://${slugPart(item.organizationName)}.co.id`
        : ""),
    description:
      item.description ||
      `${item.organizationName} (${item.city}) mengajukan akun penyelenggara untuk kategori ${item.category || "Acara Umum"} di platform LMI Event.`,
    documents,
    rekening,
    notesHistory,
    submittedDateLabel: formatIndonesianDateShort(item.submittedAtIso),
    submittedRelativeLabel: formatRelativeDaysId(item.submittedAtIso, now),
    businessDaysWaiting,
    isOverdue,
  };
}

// Menggabungkan pengajuan baru dari form pendaftaran EO (bila ada), data tiruan, dan override tinjauan.
function collectAllEoApplications() {
  const store = readAdminStore();
  const overrides = readOverrides();
  const dynamicApps = (store.eoApplications || [])
    .filter((a) => String(a.id || "").startsWith("APP-"))
    .map(mapStoreAppToRow);

  const seenIds = new Set(dynamicApps.map((a) => a.id));
  const merged = [
    ...dynamicApps,
    ...MOCK_EO_APPLICATIONS.filter((m) => !seenIds.has(m.id)),
  ];

  const now = new Date();
  return merged.map((item) =>
    enrichRow(applyOverrideToItem(item, overrides[item.id]), now)
  );
}

/**
 * TODO (Backend): Ganti fungsi tiruan ini dengan endpoint ringkasan lencana sidebar,
 * misalnya GET /api/admin/organizers/sidebar-counts.
 */
export function getPendingEoApplicationsCountSync() {
  return collectAllEoApplications().filter(
    (item) => item.status === EO_APPLICATION_STATUS.MENUNGGU_TINJAUAN
  ).length;
}

/**
 * TODO (Backend): Ganti fungsi tiruan ini dengan panggilan API backend,
 * misalnya GET /api/admin/eo-applications?status=&q=&jenis=&kota=&dari=&sampai=&urut=&arah=&hal=&perHal=.
 */
export async function getEoApplications(params = {}) {
  const {
    status = EO_APPLICATION_STATUS.MENUNGGU_TINJAUAN,
    q = "",
    jenis = "ALL",
    city = "ALL",
    dateFrom = "",
    dateTo = "",
    sortBy = "submittedAt",
    sortDir = "asc",
    page = 1,
    pageSize = EO_DEFAULT_PAGE_SIZE,
    simulateError = false,
  } = params;

  await new Promise((resolve) => setTimeout(resolve, 160));

  if (simulateError) {
    throw new Error(
      "Gagal memuat daftar pengajuan EO dari peladen. Periksa koneksi Anda lalu coba kembali."
    );
  }

  const allItems = collectAllEoApplications();

  const cities = Array.from(
    new Set(allItems.map((item) => item.city).filter((c) => c && c !== "—"))
  ).sort((a, b) => a.localeCompare(b, "id"));

  const query = String(q || "").trim().toLowerCase();
  const fromTime = dateFrom ? new Date(`${dateFrom}T00:00:00`).getTime() : null;
  const toTime = dateTo ? new Date(`${dateTo}T23:59:59.999`).getTime() : null;

  const baseFiltered = allItems.filter((item) => {
    if (query) {
      const matchOrg = item.organizationName.toLowerCase().includes(query);
      const matchPic = item.picName.toLowerCase().includes(query);
      if (!matchOrg && !matchPic) return false;
    }
    if (jenis && jenis !== "ALL" && item.jenis !== jenis) {
      return false;
    }
    if (city && city !== "ALL" && item.city !== city) {
      return false;
    }
    const itemTime = new Date(item.submittedAtIso).getTime();
    if (fromTime !== null && !Number.isNaN(fromTime) && itemTime < fromTime) {
      return false;
    }
    if (toTime !== null && !Number.isNaN(toTime) && itemTime > toTime) {
      return false;
    }
    return true;
  });

  const statusCounts = {
    MENUNGGU_TINJAUAN: 0,
    MENUNGGU_EO: 0,
    DISETUJUI: 0,
    DITOLAK: 0,
    SEMUA: baseFiltered.length,
  };

  for (const item of baseFiltered) {
    if (statusCounts[item.status] !== undefined) {
      statusCounts[item.status] += 1;
    }
  }

  const statusFiltered =
    !status || status === "SEMUA"
      ? baseFiltered
      : baseFiltered.filter((item) => item.status === status);

  const dirMultiplier = sortDir === "desc" ? -1 : 1;
  const sorted = [...statusFiltered].sort((a, b) => {
    if (sortBy === "documents") {
      const ratioA =
        a.requiredDocsCount > 0 ? a.uploadedDocsCount / a.requiredDocsCount : 0;
      const ratioB =
        b.requiredDocsCount > 0 ? b.uploadedDocsCount / b.requiredDocsCount : 0;
      if (ratioA !== ratioB) return (ratioA - ratioB) * dirMultiplier;
      return (a.uploadedDocsCount - b.uploadedDocsCount) * dirMultiplier;
    }

    if (sortBy === "status") {
      const orderA = EO_APPLICATION_STATUS_META[a.status]?.sortOrder ?? 99;
      const orderB = EO_APPLICATION_STATUS_META[b.status]?.sortOrder ?? 99;
      if (orderA !== orderB) return (orderA - orderB) * dirMultiplier;
    }

    const timeA = new Date(a.submittedAtIso).getTime();
    const timeB = new Date(b.submittedAtIso).getTime();
    return (timeA - timeB) * dirMultiplier;
  });

  const total = sorted.length;
  const safePageSize = Number(pageSize) || EO_DEFAULT_PAGE_SIZE;
  const totalPages = Math.max(1, Math.ceil(total / safePageSize));
  const safePage = Math.min(Math.max(1, Number(page) || 1), totalPages);
  const startIdx = (safePage - 1) * safePageSize;
  const items = sorted.slice(startIdx, startIdx + safePageSize);

  return {
    items,
    total,
    page: safePage,
    pageSize: safePageSize,
    totalPages,
    statusCounts,
    cities,
    reviewTargetBusinessDays: EO_REVIEW_TARGET_BUSINESS_DAYS,
  };
}

/**
 * TODO (Backend): Ganti dengan GET /api/admin/eo-applications/:id
 */
export async function getEoApplicationById(id) {
  await new Promise((resolve) => setTimeout(resolve, 120));
  const allItems = collectAllEoApplications();
  return allItems.find((item) => item.id === id) || null;
}

/**
 * TODO (Backend): Ganti dengan POST /api/admin/eo-applications/:id/lock
 */
export async function claimEoApplicationReview(appId, adminName = "Super Administrator") {
  const current = collectAllEoApplications().find((item) => item.id === appId);
  if (!current) throw new Error("Pengajuan tidak ditemukan.");

  patchOverride(appId, {
    activeLock: { adminName, sinceLabel: "Baru saja" },
  });
  return getEoApplicationById(appId);
}

/**
 * TODO (Backend): Ganti dengan DELETE /api/admin/eo-applications/:id/lock
 */
export async function releaseEoApplicationReview(appId) {
  patchOverride(appId, { activeLock: null });
  return getEoApplicationById(appId);
}

/**
 * TODO (Backend): Ganti dengan PATCH /api/admin/eo-applications/:id/documents/:docId
 */
export async function reviewEoApplicationDocument(
  appId,
  docId,
  { status, rejectReason = "", reviewerName = "Super Administrator" }
) {
  const current = collectAllEoApplications().find((item) => item.id === appId);
  if (!current) throw new Error("Pengajuan tidak ditemukan.");

  const nextDocs = current.documents.map((doc) =>
    doc.id === docId
      ? {
          ...doc,
          status,
          rejectReason: status === "DITOLAK" ? String(rejectReason || "").trim() : "",
        }
      : doc
  );

  patchOverride(appId, { documents: nextDocs });

  const targetDoc = current.documents.find((d) => d.id === docId);
  updateAdminStore((prev) => ({
    ...prev,
    auditLogs: appendAuditLog(prev, {
      actor: reviewerName,
      action: status === "TERVERIFIKASI" ? "VERIFIKASI_DOKUMEN" : "TOLAK_DOKUMEN",
      entity: "PengajuanEO",
      target: `${current.organizationName} — ${targetDoc?.label || docId}`,
      detail:
        status === "TERVERIFIKASI"
          ? `Menyetujui berkas "${targetDoc?.label || docId}".`
          : `Menolak berkas "${targetDoc?.label || docId}": ${rejectReason}`,
    }),
  }));

  return getEoApplicationById(appId);
}

/**
 * TODO (Backend): Ganti dengan POST /api/admin/eo-applications/:id/notes
 */
export async function addEoApplicationNote(
  appId,
  { text, author = "Super Administrator" }
) {
  const current = collectAllEoApplications().find((item) => item.id === appId);
  if (!current) throw new Error("Pengajuan tidak ditemukan.");

  const cleanText = String(text || "").trim();
  const dateLabel = formatIndonesianDateShort(new Date().toISOString());
  const nextNote = { text: cleanText, author, date: dateLabel };
  const nextHistory = [
    {
      id: `note-${Date.now()}`,
      ...nextNote,
      type: "CATATAN",
    },
    ...(current.notesHistory || []),
  ];

  patchOverride(appId, {
    adminNote: nextNote,
    notesHistory: nextHistory,
  });

  return getEoApplicationById(appId);
}

/**
 * TODO (Backend): Ganti dengan POST /api/admin/eo-applications/:id/approve
 * Menyetujui pengajuan, mengaktifkan akun penyelenggara (ADMIN_EVENT), dan mencatat log audit.
 */
export async function approveEoApplication(
  appId,
  { note = "", reviewerName = "Super Administrator" } = {}
) {
  const current = collectAllEoApplications().find((item) => item.id === appId);
  if (!current) throw new Error("Pengajuan tidak ditemukan.");

  const dateLabel = formatIndonesianDateShort(new Date().toISOString());
  const approvedDocs = current.documents.map((doc) =>
    doc.file ? { ...doc, status: "TERVERIFIKASI", rejectReason: "" } : doc
  );
  const approvedBank = { ...current.rekening, status: "TERVERIFIKASI" };
  const cleanNote = String(note || "").trim();

  const nextHistory = cleanNote
    ? [
        {
          id: `note-${Date.now()}`,
          text: cleanNote,
          author: reviewerName,
          date: dateLabel,
          type: "SETUJU",
        },
        ...(current.notesHistory || []),
      ]
    : current.notesHistory || [];

  patchOverride(appId, {
    status: EO_APPLICATION_STATUS.DISETUJUI,
    reviewedBy: reviewerName,
    activeLock: null,
    documents: approvedDocs,
    rekening: approvedBank,
    ...(cleanNote
      ? { adminNote: { text: cleanNote, author: reviewerName, date: dateLabel } }
      : {}),
    notesHistory: nextHistory,
  });

  // Sinkronkan ke direktori Semua Penyelenggara & Data Pengguna pada store Super Admin
  updateAdminStore((prev) => {
    const cleanEmail = String(current.email || "").trim().toLowerCase();
    const existingOrg = (prev.organizers || []).find(
      (o) =>
        o.applicationId === appId ||
        (cleanEmail && o.email.toLowerCase() === cleanEmail)
    );

    const nextOrganizers = existingOrg
      ? prev.organizers.map((o) =>
          o.id === existingOrg.id
            ? {
                ...o,
                status: "AKTIF",
                statusVerifikasi: "TERVERIFIKASI",
                documents: approvedDocs.map((d) => ({
                  id: d.id,
                  slotId: d.slotId || d.id,
                  label: d.label,
                  file: d.file || "-",
                  sizeLabel: d.sizeLabel || "",
                  mimeType: d.mimeType || "",
                  fileUrl: d.fileUrl || "",
                  status: d.status,
                })),
                rekening: approvedBank,
              }
            : o
        )
      : [
          {
            id: `eo-${Date.now()}`,
            applicationId: appId,
            name: current.organizationName,
            slug: slugPart(current.organizationName),
            picName: current.picName,
            phone: current.phone || "—",
            email: current.email || "—",
            jenis: current.jenis,
            category: current.category || "Lainnya",
            city: current.city,
            status: "AKTIF",
            statusVerifikasi: "TERVERIFIKASI",
            submittedAt: current.submittedDateLabel,
            eventsCount: 0,
            totalRevenue: 0,
            namaPengajuan: null,
            documents: approvedDocs.map((d) => ({
              id: d.id,
              slotId: d.slotId || d.id,
              label: d.label,
              file: d.file || "-",
              sizeLabel: d.sizeLabel || "",
              mimeType: d.mimeType || "",
              fileUrl: d.fileUrl || "",
              status: d.status,
            })),
            rekening: approvedBank,
            rekeningHistory: [],
          },
          ...(prev.organizers || []),
        ];

    const userExists =
      cleanEmail &&
      (prev.users || []).some((u) => u.email.toLowerCase() === cleanEmail);

    const nextUsers =
      !cleanEmail || userExists
        ? (prev.users || []).map((u) =>
            cleanEmail && u.email.toLowerCase() === cleanEmail
              ? { ...u, role: "ADMIN_EVENT", status: "AKTIF" }
              : u
          )
        : [
            {
              id: `usr-${Date.now()}`,
              name: current.picName,
              email: cleanEmail,
              phone: current.phone || "—",
              city: current.city,
              role: "ADMIN_EVENT",
              status: "AKTIF",
              ordersCount: 0,
              joinedAt: dateLabel,
            },
            ...(prev.users || []),
          ];

    return {
      ...prev,
      organizers: nextOrganizers,
      users: nextUsers,
      auditLogs: appendAuditLog(prev, {
        actor: reviewerName,
        action: "SETUJUI_PENGAJUAN_EO",
        entity: "PengajuanEO",
        target: current.organizationName,
        detail: `Menyetujui pengajuan & dokumen EO ${current.organizationName} (${current.email}).`,
      }),
    };
  });

  return getEoApplicationById(appId);
}

/**
 * TODO (Backend): Ganti dengan POST /api/admin/eo-applications/:id/request-revision
 */
export async function requestEoApplicationRevision(
  appId,
  { note, reviewerName = "Super Administrator" }
) {
  const current = collectAllEoApplications().find((item) => item.id === appId);
  if (!current) throw new Error("Pengajuan tidak ditemukan.");

  const cleanNote = String(note || "").trim();
  const dateLabel = formatIndonesianDateShort(new Date().toISOString());
  const nextNote = { text: cleanNote, author: reviewerName, date: dateLabel };

  patchOverride(appId, {
    status: EO_APPLICATION_STATUS.MENUNGGU_EO,
    reviewedBy: reviewerName,
    activeLock: null,
    adminNote: nextNote,
    notesHistory: [
      { id: `note-${Date.now()}`, ...nextNote, type: "REVISI" },
      ...(current.notesHistory || []),
    ],
  });

  updateAdminStore((prev) => ({
    ...prev,
    auditLogs: appendAuditLog(prev, {
      actor: reviewerName,
      action: "MINTA_PERBAIKAN_EO",
      entity: "PengajuanEO",
      target: current.organizationName,
      detail: `Meminta perbaikan data/dokumen ke pendaftar: "${cleanNote}".`,
    }),
  }));

  return getEoApplicationById(appId);
}

/**
 * TODO (Backend): Ganti dengan POST /api/admin/eo-applications/:id/reject
 */
export async function rejectEoApplication(
  appId,
  { note, reviewerName = "Super Administrator" }
) {
  const current = collectAllEoApplications().find((item) => item.id === appId);
  if (!current) throw new Error("Pengajuan tidak ditemukan.");

  const cleanNote = String(note || "").trim();
  const dateLabel = formatIndonesianDateShort(new Date().toISOString());
  const nextNote = { text: cleanNote, author: reviewerName, date: dateLabel };

  patchOverride(appId, {
    status: EO_APPLICATION_STATUS.DITOLAK,
    reviewedBy: reviewerName,
    activeLock: null,
    adminNote: nextNote,
    notesHistory: [
      { id: `note-${Date.now()}`, ...nextNote, type: "TOLAK" },
      ...(current.notesHistory || []),
    ],
  });

  updateAdminStore((prev) => ({
    ...prev,
    auditLogs: appendAuditLog(prev, {
      actor: reviewerName,
      action: "TOLAK_PENGAJUAN_EO",
      entity: "PengajuanEO",
      target: current.organizationName,
      detail: `Menolak pengajuan EO ${current.organizationName}: "${cleanNote}".`,
    }),
  }));

  return getEoApplicationById(appId);
}

export function buildEoApprovalMailto(item) {
  const subject = encodeURIComponent(
    `[LMI Event] Pengajuan Penyelenggara "${item.organizationName}" Disetujui`
  );
  const body = encodeURIComponent(
    `Halo ${item.picName},\n\n` +
      `Selamat! Pengajuan pendaftaran dan dokumen legalitas untuk "${item.organizationName}" di LMI Event telah diverifikasi dan DISETUJUI.\n\n` +
      `Informasi akses akun Penyelenggara (EO):\n` +
      `• Email Login: ${item.email}\n` +
      `• Kata Sandi Sementara: (diisi oleh Super Admin)\n` +
      `• Halaman Login: https://lmi.id/authentication/login\n\n` +
      `Silakan masuk ke Dashboard EO untuk mulai membuat dan mempublikasikan event.\n\n` +
      `Salam hangat,\nTim Super Admin LMI Event`
  );
  return `mailto:${item.email}?subject=${subject}&body=${body}`;
}
