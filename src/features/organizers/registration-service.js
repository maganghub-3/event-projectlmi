// Service adapter terpusat (frontend-only, backend-ready) untuk seluruh jalur:
// 1. Pendaftaran EO publik + unggah berkas awal (/penyelenggara/daftar -> /dashboard-admin/eo/pendaftaran)
// 2. Unggah/pembaruan berkas legalitas dari Dashboard EO (/dashboard-eo/profil -> /dashboard-admin/eo/verifikasi)
// 3. Perubahan rekening pencairan dari Dashboard EO (/dashboard-eo/profil -> /dashboard-admin/eo/rekening)
//
// Saat integrasi backend siap, cukup ubah `USE_REMOTE_EO_API = true` dan sesuaikan
// mapping respons dari endpoint di bawah tanpa mengubah komponen halaman.

import { authFetch } from "@/lib/authClient";
import { maskBankNumber } from "@/lib/organizer-profile-config";
import { formatFileSize } from "@/lib/eo-registration-draft";
import {
  appendAuditLog,
  submitEoApplication,
  updateAdminStore,
} from "@/data/admin-dashboard-store";
import { refreshSidebarCounts } from "@/features/admin/sidebar-counts-context";

export const USE_REMOTE_EO_API = false;

export const EO_API_ENDPOINTS = {
  createApplication: "/api/verifikasi-penyelenggara",
  uploadApplicationDocument: (id) => `/api/verifikasi-penyelenggara/${id}/dokumen`,
  updateOrganizerBank: (id) => `/api/penyelenggara/${id}`,
};

// Penyimpanan sementara objek File mentah di memori tab agar saat backend aktif,
// `FormData` bisa langsung mengirim binary File asli tanpa konversi ulang.
const rawFileRegistry = new Map();

export function registerRawUploadFile(key, file) {
  if (!key || !file) return;
  rawFileRegistry.set(key, file);
}

export function getRegisteredRawUploadFile(key) {
  return key ? rawFileRegistry.get(key) || null : null;
}

export function clearRegisteredRawUploadFiles() {
  rawFileRegistry.clear();
}

function readFileAsDataUrl(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ""));
    reader.onerror = () => reject(new Error("Gagal membaca berkas."));
    reader.readAsDataURL(file);
  });
}

// Kompres gambar besar agar aman disimpan di localStorage pada mode pratinjau frontend.
function compressImageDataUrl(dataUrl, maxWidth = 1200, quality = 0.8) {
  return new Promise((resolve) => {
    if (typeof window === "undefined") {
      resolve(dataUrl);
      return;
    }
    const img = new window.Image();
    img.onload = () => {
      const scale = Math.min(1, maxWidth / Math.max(1, img.width));
      const canvas = document.createElement("canvas");
      canvas.width = Math.round(img.width * scale);
      canvas.height = Math.round(img.height * scale);
      const ctx = canvas.getContext("2d");
      if (!ctx) {
        resolve(dataUrl);
        return;
      }
      ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
      try {
        resolve(canvas.toDataURL("image/jpeg", quality));
      } catch {
        resolve(dataUrl);
      }
    };
    img.onerror = () => resolve(dataUrl);
    img.src = dataUrl;
  });
}

const MAX_INLINE_PREVIEW_BYTES = 1.2 * 1024 * 1024; // ~1.2 MB agar kuota localStorage aman

/**
 * Memproses berkas yang dipilih user menjadi metadata terstandar + `fileUrl` pratinjau
 * yang siap tampil di Dashboard Admin maupun dikirim via FormData ke backend.
 */
export async function prepareDocumentUpload(file, slot) {
  const rawFileKey = `${slot.id}-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
  registerRawUploadFile(rawFileKey, file);

  let fileUrl = "";
  try {
    if (String(file.type || "").startsWith("image/")) {
      const rawUrl = await readFileAsDataUrl(file);
      fileUrl = await compressImageDataUrl(rawUrl);
    } else if (file.size <= MAX_INLINE_PREVIEW_BYTES) {
      fileUrl = await readFileAsDataUrl(file);
    }
  } catch {
    fileUrl = "";
  }

  return {
    slotId: slot.id,
    label: slot.label,
    file: file.name,
    sizeBytes: file.size,
    sizeLabel: formatFileSize(file.size),
    mimeType: file.type || "application/octet-stream",
    fileUrl,
    rawFileKey,
  };
}

/**
 * Jalur 1: Kirim pendaftaran EO baru + berkas legalitas + rekening awal
 * dari halaman publik `/penyelenggara/daftar/dokumen` ke Dashboard Super Admin.
 */
export async function submitEoRegistration(payload) {
  const docs = Array.isArray(payload.documents) ? payload.documents : [];

  if (USE_REMOTE_EO_API) {
    const createRes = await authFetch(EO_API_ENDPOINTS.createApplication, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        namaOrganisasi: payload.name,
        jenis: payload.jenis,
        kategori: payload.category,
        kota: payload.city,
        portofolio: payload.portfolio,
        deskripsi: payload.description,
        namaPic: payload.picName,
        email: payload.email,
        telepon: payload.phone,
        rekening: payload.rekening,
      }),
    });
    const createdJson = await createRes.json().catch(() => ({}));
    if (!createRes.ok) {
      throw new Error(createdJson.error || "Gagal mengirim pengajuan EO ke server.");
    }

    const remoteId = createdJson.id || createdJson.data?.id;
    for (const doc of docs) {
      const rawFile = getRegisteredRawUploadFile(doc.rawFileKey);
      if (!remoteId || !rawFile) continue;
      const formData = new FormData();
      formData.append("slotId", doc.slotId || "");
      formData.append("label", doc.label || "Dokumen Legalitas");
      formData.append("file", rawFile);
      const docRes = await authFetch(
        EO_API_ENDPOINTS.uploadApplicationDocument(remoteId),
        { method: "POST", body: formData }
      );
      if (!docRes.ok) {
        const docErr = await docRes.json().catch(() => ({}));
        throw new Error(docErr.error || `Gagal mengunggah berkas ${doc.label}.`);
      }
    }

    clearRegisteredRawUploadFiles();
    refreshSidebarCounts();
    return createdJson.data || createdJson;
  }

  // Mode frontend (localStorage) — langsung masuk antrean Pengajuan EO Super Admin.
  const created = submitEoApplication({
    ...payload,
    documents: docs.map((doc) => ({
      id: doc.id,
      slotId: doc.slotId,
      label: doc.label,
      file: doc.file,
      sizeBytes: doc.sizeBytes,
      sizeLabel: doc.sizeLabel,
      mimeType: doc.mimeType,
      fileUrl: doc.fileUrl || "",
    })),
  });

  if (typeof window !== "undefined") {
    window.dispatchEvent(new Event("lmi:eo-apps-updated"));
  }
  clearRegisteredRawUploadFiles();
  refreshSidebarCounts();
  return created;
}

function mapEoTypeToAdminJenis(eoType = "") {
  const upper = String(eoType || "").toUpperCase();
  if (upper.includes("PERUSAHAAN") || upper.includes("PT") || upper.includes("CV")) {
    return "PERUSAHAAN";
  }
  if (upper.includes("PERORANGAN") || upper.includes("INDIVIDU")) {
    return "PERORANGAN";
  }
  return "KOMUNITAS";
}

function mapDocStatusToAdmin(status = "") {
  const lower = String(status || "").toLowerCase();
  if (lower.includes("terverifikasi")) return "TERVERIFIKASI";
  if (lower.includes("tolak")) return "DITOLAK";
  if (lower.includes("menunggu")) return "MENUNGGU_VERIFIKASI";
  return "BELUM_DIUNGGAH";
}

/**
 * Jalur 2: Sinkronkan berkas legalitas yang diunggah dari Dashboard EO (`/dashboard-eo/profil`)
 * agar langsung muncul di antrean Super Admin (`/dashboard-admin/eo/verifikasi`).
 */
export async function syncEoDocumentsToAdmin({
  organizerId,
  organizationName,
  slug,
  picName,
  email,
  phone,
  city,
  eoType,
  category,
  documents = [],
  bank = null,
}) {
  const normalizedDocs = documents.map((doc, idx) => ({
    id: doc.id || `doc-eo-${Date.now()}-${idx + 1}`,
    slotId: doc.id || `doc-${idx + 1}`,
    label: doc.label || "Dokumen Legalitas",
    file: doc.file || (doc.hasFile ? `${doc.id || "dokumen"}.pdf` : "-"),
    sizeLabel: doc.sizeLabel || "",
    mimeType: doc.mimeType || "",
    fileUrl: doc.fileUrl || "",
    status: doc.hasFile ? mapDocStatusToAdmin(doc.status) : "BELUM_DIUNGGAH",
    alasan: doc.reason || "",
  }));

  const hasPendingDoc = normalizedDocs.some(
    (doc) => doc.status === "MENUNGGU_VERIFIKASI"
  );

  if (USE_REMOTE_EO_API && organizerId) {
    for (const doc of normalizedDocs) {
      const rawFile = getRegisteredRawUploadFile(doc.rawFileKey);
      if (!rawFile) continue;
      const formData = new FormData();
      formData.append("slotId", doc.slotId);
      formData.append("label", doc.label);
      formData.append("file", rawFile);
      await authFetch(EO_API_ENDPOINTS.uploadApplicationDocument(organizerId), {
        method: "POST",
        body: formData,
      });
    }
    refreshSidebarCounts();
    return { ok: true };
  }

  const nowDate = new Date().toLocaleDateString("id-ID", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
  const cleanEmail = String(email || "").trim().toLowerCase();
  const cleanName = String(organizationName || "Penyelenggara").trim();

  updateAdminStore((prev) => {
    const existing = (prev.organizers || []).find(
      (org) =>
        (organizerId && org.id === organizerId) ||
        (cleanEmail && String(org.email || "").toLowerCase() === cleanEmail) ||
        org.name.toLowerCase() === cleanName.toLowerCase()
    );

    const nextRekening = existing?.rekening || {
      namaBank: bank?.name || "-",
      nomorRekening: String(bank?.number || "").replace(/\D/g, ""),
      nomorRekeningMasked: bank?.number ? maskBankNumber(bank.number) : "-",
      namaPemilik: bank?.holder || picName || cleanName,
      status: bank?.number ? "MENUNGGU_VERIFIKASI" : "BELUM_DIVERIFIKASI",
    };

    const nextOrganizers = existing
      ? prev.organizers.map((org) =>
          org.id === existing.id
            ? {
                ...org,
                name: cleanName || org.name,
                picName: picName || org.picName,
                city: city || org.city,
                jenis: mapEoTypeToAdminJenis(eoType || org.jenis),
                statusVerifikasi: hasPendingDoc ? "MENUNGGU" : org.statusVerifikasi,
                documents: normalizedDocs,
              }
            : org
        )
      : [
          {
            id: organizerId || `eo-${Date.now()}`,
            name: cleanName,
            slug: slug || cleanName.toLowerCase().replace(/[^a-z0-9]+/g, "-"),
            picName: picName || cleanName,
            phone: phone || "-",
            email: cleanEmail || "-",
            jenis: mapEoTypeToAdminJenis(eoType),
            category: category || "Lainnya",
            city: city || "-",
            status: "AKTIF",
            statusVerifikasi: hasPendingDoc ? "MENUNGGU" : "BELUM",
            submittedAt: nowDate,
            eventsCount: 0,
            totalRevenue: 0,
            namaPengajuan: null,
            documents: normalizedDocs,
            rekening: nextRekening,
            rekeningHistory: [],
          },
          ...(prev.organizers || []),
        ];

    return {
      ...prev,
      organizers: nextOrganizers,
      auditLogs: appendAuditLog(prev, {
        actor: picName || cleanName,
        action: "UNGGAH_DOKUMEN_EO",
        entity: "DokumenPenyelenggara",
        target: cleanName,
        detail: `Mengunggah ${normalizedDocs.filter((d) => d.file && d.file !== "-").length} berkas legalitas untuk verifikasi Super Admin.`,
      }),
    };
  });

  refreshSidebarCounts();
  return { ok: true };
}

/**
 * Jalur 3: Sinkronkan pembaruan rekening pencairan dari Dashboard EO (`/dashboard-eo/profil`)
 * agar langsung masuk antrean Super Admin / Admin Keuangan (`/dashboard-admin/eo/rekening`).
 */
export async function syncEoBankToAdmin({
  organizerId,
  organizationName,
  slug,
  picName,
  email,
  phone,
  city,
  eoType,
  bank,
}) {
  const digits = String(bank?.number || "").replace(/\D/g, "");
  const masked = maskBankNumber(digits);
  const bankPayload = {
    namaBank: String(bank?.name || "-").trim(),
    nomorRekening: digits,
    nomorRekeningMasked: masked,
    namaPemilik: String(bank?.holder || picName || organizationName || "-").trim(),
    status: "MENUNGGU_VERIFIKASI",
    rejectReason: "",
  };

  if (USE_REMOTE_EO_API && organizerId) {
    const res = await authFetch(EO_API_ENDPOINTS.updateOrganizerBank(organizerId), {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ rekening: bankPayload }),
    });
    if (!res.ok) {
      const err = await res.json().catch(() => ({}));
      throw new Error(err.error || "Gagal mengirim perubahan rekening.");
    }
    refreshSidebarCounts();
    return { ok: true };
  }

  const nowDate = new Date().toLocaleDateString("id-ID", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
  const cleanEmail = String(email || "").trim().toLowerCase();
  const cleanName = String(organizationName || "Penyelenggara").trim();

  updateAdminStore((prev) => {
    const existing = (prev.organizers || []).find(
      (org) =>
        (organizerId && org.id === organizerId) ||
        (cleanEmail && String(org.email || "").toLowerCase() === cleanEmail) ||
        org.name.toLowerCase() === cleanName.toLowerCase()
    );

    const nextOrganizers = existing
      ? prev.organizers.map((org) =>
          org.id === existing.id
            ? { ...org, rekening: bankPayload }
            : org
        )
      : [
          {
            id: organizerId || `eo-${Date.now()}`,
            name: cleanName,
            slug: slug || cleanName.toLowerCase().replace(/[^a-z0-9]+/g, "-"),
            picName: picName || cleanName,
            phone: phone || "-",
            email: cleanEmail || "-",
            jenis: mapEoTypeToAdminJenis(eoType),
            category: "Lainnya",
            city: city || "-",
            status: "AKTIF",
            statusVerifikasi: "MENUNGGU",
            submittedAt: nowDate,
            eventsCount: 0,
            totalRevenue: 0,
            namaPengajuan: null,
            documents: [],
            rekening: bankPayload,
            rekeningHistory: [],
          },
          ...(prev.organizers || []),
        ];

    return {
      ...prev,
      organizers: nextOrganizers,
      auditLogs: appendAuditLog(prev, {
        actor: picName || cleanName,
        action: "PENGAJUAN_REKENING_EO",
        entity: "RekeningPenyelenggara",
        target: cleanName,
        detail: `Mengajukan verifikasi rekening ${bankPayload.namaBank} (${masked}) a.n. ${bankPayload.namaPemilik}.`,
      }),
    };
  });

  refreshSidebarCounts();
  return { ok: true };
}
