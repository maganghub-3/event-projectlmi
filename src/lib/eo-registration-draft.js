// Penyimpanan sementara (sessionStorage) untuk alur pendaftaran EO 2 tahap:
// Tahap 1 (/penyelenggara/daftar) -> Informasi EO & PIC
// Tahap 2 (/penyelenggara/daftar/dokumen) -> Unggah Dokumen Legalitas & Rekening

const DRAFT_KEY = "lmi_eo_registration_draft_v1";

export const EO_TYPE_OPTIONS = [
  { value: "KOMUNITAS", label: "Komunitas / Organisasi / Yayasan" },
  { value: "PERORANGAN", label: "Perorangan / Kreator Independen" },
  { value: "PERUSAHAAN", label: "Perusahaan / Badan Usaha (PT / CV)" },
];

export const EO_CATEGORY_OPTIONS = [
  { value: "Kajian & Amal", label: "Kajian, Keagamaan & Amal" },
  { value: "Musik & Konser", label: "Musik & Konser" },
  { value: "Festival & Kuliner", label: "Festival, Kuliner & Bazar" },
  { value: "Workshop & Kelas", label: "Workshop, Seminar & Kelas" },
  { value: "Konferensi & Bisnis", label: "Konferensi, Summit & Bisnis" },
  { value: "Olahraga & Lari", label: "Olahraga & Lari" },
  { value: "Kompetisi & Turnamen", label: "Kompetisi, Lomba & Turnamen" },
  { value: "Komedi & Talkshow", label: "Komedi, Talkshow & Fan Meeting" },
  { value: "Seni & Pameran", label: "Seni, Teater & Pameran" },
  { value: "Anak & Keluarga", label: "Anak, Parenting & Keluarga" },
  { value: "Wisata & Open Trip", label: "Wisata, Open Trip & Retret" },
  { value: "Kampus & Reuni", label: "Event Kampus, Sekolah & Reuni" },
  { value: "Relawan & Sosial", label: "Relawan & Aksi Sosial" },
  { value: "Lainnya", label: "Lainnya" },
];

export const EO_BANK_OPTIONS = [
  {
    value: "Bank Syariah Indonesia (BSI)",
    label: "Bank Syariah Indonesia (BSI)",
  },
  { value: "Bank BCA", label: "Bank BCA" },
  { value: "Bank Mandiri", label: "Bank Mandiri" },
  { value: "Bank BNI", label: "Bank BNI" },
  { value: "Bank BRI", label: "Bank BRI" },
  { value: "CIMB Niaga", label: "CIMB Niaga" },
  { value: "Bank Permata", label: "Bank Permata" },
  { value: "Bank Lainnya", label: "Bank Lainnya" },
];

export const EO_DOCUMENT_SLOTS = {
  PERORANGAN: [
    {
      id: "ktp-pic",
      label: "KTP Penanggung Jawab (PIC)",
      hint: "Foto atau scan KTP asli yang masih berlaku dan terbaca jelas.",
      required: true,
    },
    {
      id: "surat-pernyataan",
      label: "Surat Pernyataan / Izin Penyelenggara",
      hint: "Surat pernyataan kesanggupan penyelenggara acara bertanda tangan.",
      required: true,
    },
    {
      id: "npwp-pribadi",
      label: "NPWP Pribadi",
      hint: "Opsional, disarankan untuk kelancaran administrasi perpajakan.",
      required: false,
    },
  ],
  KOMUNITAS: [
    {
      id: "ktp-pic",
      label: "KTP Ketua / Penanggung Jawab (PIC)",
      hint: "Foto atau scan KTP penanggung jawab komunitas yang masih berlaku.",
      required: true,
    },
    {
      id: "sk-komunitas",
      label: "SK Komunitas / Surat Keterangan Organisasi",
      hint: "Surat pengesahan pengurus, akta yayasan, atau surat izin resmi organisasi.",
      required: true,
    },
    {
      id: "npwp-organisasi",
      label: "NPWP Organisasi / Yayasan",
      hint: "Opsional apabila komunitas belum memiliki NPWP badan.",
      required: false,
    },
  ],
  PERUSAHAAN: [
    {
      id: "ktp-pic",
      label: "KTP Direktur / Penanggung Jawab (PIC)",
      hint: "Foto atau scan KTP penanggung jawab resmi badan usaha.",
      required: true,
    },
    {
      id: "nib-siup",
      label: "NIB / SIUP Izin Usaha",
      hint: "Nomor Induk Berusaha atau izin operasional perusahaan yang berlaku.",
      required: true,
    },
    {
      id: "akta-npwp",
      label: "Akta Pendirian & NPWP Perusahaan",
      hint: "Salinan akta pendirian badan usaha beserta NPWP perusahaan.",
      required: true,
    },
  ],
};

export function getDocumentSlotsByJenis(jenis) {
  return EO_DOCUMENT_SLOTS[jenis] || EO_DOCUMENT_SLOTS.KOMUNITAS;
}

export const INITIAL_EO_DRAFT = {
  name: "",
  jenis: "KOMUNITAS",
  category: "Sosial & Keagamaan",
  city: "",
  portfolio: "",
  description: "",
  picName: "",
  email: "",
  phone: "",
  bankName: "Bank Syariah Indonesia (BSI)",
  bankNumber: "",
  bankHolder: "",
  documents: {},
};

const DRAFT_EVENT = "lmi:eo-draft-updated";

let cachedRaw = undefined;
let cachedSnapshot = INITIAL_EO_DRAFT;

function parseDraftRaw(raw) {
  if (!raw) return INITIAL_EO_DRAFT;
  try {
    const parsed = JSON.parse(raw);
    return {
      ...INITIAL_EO_DRAFT,
      ...parsed,
      documents:
        parsed &&
        typeof parsed.documents === "object" &&
        parsed.documents !== null
          ? parsed.documents
          : {},
    };
  } catch {
    return INITIAL_EO_DRAFT;
  }
}

export function getEoDraftSnapshot() {
  if (typeof window === "undefined") return INITIAL_EO_DRAFT;
  try {
    const raw = window.sessionStorage.getItem(DRAFT_KEY);
    if (raw !== cachedRaw) {
      cachedRaw = raw;
      cachedSnapshot = parseDraftRaw(raw);
    }
    return cachedSnapshot;
  } catch {
    return INITIAL_EO_DRAFT;
  }
}

export function getEoDraftServerSnapshot() {
  return INITIAL_EO_DRAFT;
}

export function subscribeEoDraft(callback) {
  if (typeof window === "undefined") return () => {};
  window.addEventListener(DRAFT_EVENT, callback);
  window.addEventListener("storage", callback);
  return () => {
    window.removeEventListener(DRAFT_EVENT, callback);
    window.removeEventListener("storage", callback);
  };
}

export function readEoDraft() {
  return getEoDraftSnapshot();
}

export function writeEoDraft(partial) {
  if (typeof window === "undefined") return;
  try {
    const current = getEoDraftSnapshot();
    const next = {
      ...current,
      ...partial,
      documents:
        partial && "documents" in partial
          ? partial.documents || {}
          : current.documents || {},
    };
    const serialized = JSON.stringify(next);
    window.sessionStorage.setItem(DRAFT_KEY, serialized);
    cachedRaw = serialized;
    cachedSnapshot = next;
    window.dispatchEvent(new Event(DRAFT_EVENT));
  } catch {
    // ignore sessionStorage quota errors
  }
}

export function clearEoDraft() {
  if (typeof window === "undefined") return;
  try {
    window.sessionStorage.removeItem(DRAFT_KEY);
    cachedRaw = null;
    cachedSnapshot = INITIAL_EO_DRAFT;
    window.dispatchEvent(new Event(DRAFT_EVENT));
  } catch {
    // ignore
  }
}

export function isStep1Complete(draft) {
  if (!draft) return false;
  const digits = String(draft.phone || "").replace(/\D/g, "");
  return (
    String(draft.name || "").trim().length >= 3 &&
    Boolean(String(draft.city || "").trim()) &&
    String(draft.description || "").trim().length >= 20 &&
    String(draft.picName || "").trim().length >= 2 &&
    /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(draft.email || "").trim()) &&
    digits.length >= 9
  );
}

export function formatFileSize(bytes = 0) {
  const num = Number(bytes || 0);
  if (num < 1024) return `${num} B`;
  if (num < 1024 * 1024) return `${(num / 1024).toFixed(1)} KB`;
  return `${(num / (1024 * 1024)).toFixed(2)} MB`;
}
