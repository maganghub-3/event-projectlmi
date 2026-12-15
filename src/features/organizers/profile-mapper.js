import { EVENT_CATEGORIES } from "../../constants/event-categories.js";
import {
  BANK_OPTIONS,
  BANK_VERIFICATION,
  VERIFICATION_STATUS,
  requiredDocumentsFor,
} from "../../lib/organizer-profile-config.js";
import {
  normalizeWhatsapp,
  slugifyOrganizer,
} from "../../lib/organizer-profile-validation.js";

const DEFAULT_PLACEHOLDER_NAME = "Penyelenggara Event";

function formatDateId(iso) {
  if (!iso) return "";
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "";
  return date.toLocaleDateString("id-ID", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
}

export function normalizeRemoteEoType(jenis) {
  const upper = String(jenis || "").trim().toUpperCase();
  if (upper === "PT" || upper === "PERUSAHAAN" || upper === "CV" || upper === "BADAN USAHA") {
    return "perusahaan";
  }
  if (upper === "PERORANGAN" || upper === "INDIVIDU") {
    return "perorangan";
  }
  if (upper === "KOMUNITAS" || upper === "ORGANISASI") {
    return "komunitas";
  }
  return "";
}

export function mapRemoteCategoryToIds(kategoriAcaraUtama) {
  const raw = String(kategoriAcaraUtama || "").trim();
  if (!raw) return [];

  const tokens = raw
    .split(/[,;/]+/)
    .map((part) => part.trim().toLowerCase())
    .filter(Boolean);

  const matched = [];
  for (const token of tokens) {
    const found = EVENT_CATEGORIES.find(
      (cat) =>
        cat.id.toLowerCase() === token ||
        cat.label.toLowerCase() === token ||
        cat.label.toLowerCase().includes(token) ||
        token.includes(cat.id.toLowerCase())
    );
    if (found && !matched.includes(found.id)) {
      matched.push(found.id);
    }
  }
  return matched;
}

export function parseRemoteBankAccount(verifikasi, fallbackHolder = "") {
  if (!verifikasi) return null;

  const rawRekening = verifikasi.rekeningBank;
  if (!rawRekening && !verifikasi.namaBank) return null;

  const rawText = String(rawRekening || "").trim();
  const digits = rawText.replace(/\D/g, "");

  let bankName = String(verifikasi.namaBank || "").trim();
  if (!bankName && rawText) {
    const upper = rawText.toUpperCase();
    const matchedBank = BANK_OPTIONS.find(
      (opt) =>
        upper.includes(opt.label.toUpperCase()) ||
        upper.includes(opt.id.toUpperCase())
    );
    if (matchedBank) {
      bankName = matchedBank.label;
    } else {
      const prefixText = rawText.replace(/[\d\s\-–—:/]+/g, " ").trim();
      if (prefixText) bankName = prefixText;
    }
  }

  const holder = String(
    verifikasi.namaPemilikRekening ||
      verifikasi.namaPenyelenggara ||
      verifikasi.namaPic ||
      fallbackHolder ||
      ""
  ).trim();

  if (!bankName && !digits && !holder) return null;
  return {
    name: bankName,
    number: digits,
    holder,
  };
}

function buildRemoteDocuments(verifikasi, eoType) {
  if (!verifikasi) return [];

  const statusUpper = String(verifikasi.status || "").toUpperCase();
  const docStatus =
    statusUpper === "DISETUJUI"
      ? "Terverifikasi"
      : statusUpper === "DITOLAK"
        ? "Ditolak"
        : "Menunggu verifikasi";

  const uploadedAt = formatDateId(verifikasi.dibuatPada);
  const reason = statusUpper === "DITOLAK" ? verifikasi.catatanAdmin || "" : "";

  const hasKtp = Boolean(verifikasi.ktpPath || verifikasi.dokumen?.ktp || verifikasi.hasKtp);
  const hasNpwp = Boolean(verifikasi.npwpPath || verifikasi.dokumen?.npwp || verifikasi.hasNpwp);
  const hasLegal = Boolean(
    verifikasi.dokumenLegalPath || verifikasi.dokumen?.legal || verifikasi.hasDokumenLegal
  );

  // Petakan 3 jenis unggahan registrasi (ktp, npwp, legal) ke slot dokumen wajib per jenis EO.
  const required = requiredDocumentsFor(eoType);
  const slotSourcesByType = {
    perorangan: [
      { jenis: "ktp", present: hasKtp },
      { jenis: "npwp", present: hasNpwp },
      { jenis: "legal", present: hasLegal },
    ],
    komunitas: [
      { jenis: "legal", present: hasLegal },
      { jenis: "npwp", present: hasNpwp },
      { jenis: "ktp", present: hasKtp },
    ],
    perusahaan: [
      { jenis: "legal", present: hasLegal },
      { jenis: "npwp", present: hasNpwp },
      { jenis: "ktp", present: hasKtp },
    ],
  };

  const sources = slotSourcesByType[eoType] || slotSourcesByType.komunitas;
  const docs = [];

  required.forEach((req, idx) => {
    const source = sources[idx];
    if (!source?.present) return;
    docs.push({
      id: req.id,
      label: req.label,
      status: docStatus,
      uploadedAt,
      reason,
      hasFile: true,
      fromRegistration: true,
      verifikasiId: verifikasi.id ?? null,
      remoteJenis: source.jenis,
    });
  });

  return docs;
}

/**
 * Gabungkan respons `GET /api/penyelenggara/[id]` (beserta relasi `pengguna` dan
 * opsional `verifikasi` saat backend menyertakannya) ke format state ProfileView.
 */
export function mapRemotePenyelenggaraToProfile(remote, existing = {}) {
  if (!remote || typeof remote !== "object") return existing;

  const pengguna = remote.pengguna || null;
  const verifikasi = remote.verifikasi || null;

  const existingNameIsDefault =
    !existing.name || existing.name === DEFAULT_PLACEHOLDER_NAME;

  const name =
    String(remote.nama || verifikasi?.namaPenyelenggara || "").trim() ||
    existing.name ||
    DEFAULT_PLACEHOLDER_NAME;

  const slug =
    !existingNameIsDefault && existing.slug
      ? existing.slug
      : slugifyOrganizer(name);

  const description =
    String(remote.deskripsi ?? "").trim() ||
    String(verifikasi?.deskripsi ?? "").trim() ||
    existing.description ||
    "";

  const publicEmail =
    String(remote.emailKontak ?? "").trim() ||
    String(verifikasi?.emailPic ?? "").trim() ||
    String(pengguna?.email ?? "").trim() ||
    existing.publicEmail ||
    "";

  const rawPhone =
    String(remote.teleponKontak ?? "").trim() ||
    String(verifikasi?.noWaPic ?? "").trim() ||
    String(pengguna?.noHp ?? "").trim() ||
    existing.whatsapp ||
    "";
  const whatsapp = rawPhone ? normalizeWhatsapp(rawPhone) : "";

  const kota =
    String(verifikasi?.kota ?? "").trim() ||
    String(pengguna?.kota ?? "").trim() ||
    existing.kota ||
    "";

  const picName =
    String(verifikasi?.namaPic ?? "").trim() ||
    String(pengguna?.nama ?? "").trim() ||
    existing.picName ||
    "";

  const remoteEoType = normalizeRemoteEoType(verifikasi?.jenisPenyelenggara);
  const eoType = remoteEoType || existing.eoType || "komunitas";

  const remoteCategories = mapRemoteCategoryToIds(verifikasi?.kategoriAcaraUtama);
  const kategori =
    Array.isArray(existing.kategori) && existing.kategori.length > 0
      ? existing.kategori
      : remoteCategories;

  const remoteWebsite = String(verifikasi?.website ?? "").trim();
  const socials = {
    instagram: existing.socials?.instagram || "",
    tiktok: existing.socials?.tiktok || "",
    website: existing.socials?.website || remoteWebsite,
  };

  const remoteStatus = String(remote.status || "").toUpperCase();
  const verifikasiStatus = String(verifikasi?.status || "").toUpperCase();
  let verificationStatus = existing.verificationStatus || VERIFICATION_STATUS.BELUM;
  if (remoteStatus === "NONAKTIF") {
    verificationStatus = VERIFICATION_STATUS.DITANGGUHKAN;
  } else if (verifikasiStatus === "DISETUJUI" || remoteStatus === "AKTIF") {
    verificationStatus = VERIFICATION_STATUS.TERVERIFIKASI;
  } else if (verifikasiStatus === "MENUNGGU") {
    verificationStatus = VERIFICATION_STATUS.MENUNGGU;
  }

  // Dokumen: gabungkan dokumen dari registrasi backend dengan unggahan lokal baru jika ada.
  const remoteDocs = buildRemoteDocuments(verifikasi, eoType);
  const existingDocs = Array.isArray(existing.documents) ? existing.documents : [];
  let documents = existingDocs;
  if (remoteDocs.length > 0) {
    const byId = new Map(remoteDocs.map((doc) => [doc.id, doc]));
    for (const localDoc of existingDocs) {
      if (!byId.has(localDoc.id) || !localDoc.fromRegistration) {
        byId.set(localDoc.id, localDoc);
      }
    }
    documents = Array.from(byId.values());
  }

  // Rekening: pakai data verifikasi backend bila rekening lokal masih kosong.
  const parsedBank = parseRemoteBankAccount(verifikasi, name);
  const hasExistingBank = Boolean(
    existing.bank?.name || existing.bank?.number || existing.bank?.holder
  );
  const bank = hasExistingBank
    ? {
        name: existing.bank.name || parsedBank?.name || "",
        number: existing.bank.number || parsedBank?.number || "",
        holder: existing.bank.holder || parsedBank?.holder || "",
      }
    : parsedBank || existing.bank || { name: "", number: "", holder: "" };

  const bankFromApprovedRegistration =
    !hasExistingBank &&
    Boolean(parsedBank?.number) &&
    (verifikasiStatus === "DISETUJUI" || remoteStatus === "AKTIF");

  const bankVerification = bankFromApprovedRegistration
    ? BANK_VERIFICATION.TERVERIFIKASI
    : existing.bankVerification || "Belum diverifikasi";

  const payoutLocked = bankFromApprovedRegistration
    ? false
    : existing.payoutLocked ?? true;

  const logo =
    String(remote.logo ?? "").trim() ||
    existing.logo ||
    "/images/lmi-logo.png";

  return {
    ...existing,
    name,
    slug,
    picName,
    description,
    logo,
    kota,
    kategori,
    eoType,
    publicEmail,
    whatsapp,
    email: String(pengguna?.email ?? existing.email ?? ""),
    phone: whatsapp,
    socials,
    bank,
    bankVerification,
    payoutLocked,
    verificationStatus,
    documents,
  };
}
