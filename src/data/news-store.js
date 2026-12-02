// Penyimpanan lokal Cerita Event untuk prototipe tanpa backend/database.

export const CATEGORIES = [
  { id: "musik", label: "Konser Musik" },
  { id: "festival", label: "Festival Kuliner" },
  { id: "olahraga", label: "Olahraga & Komunitas" },
  { id: "workshop", label: "Workshop & Summit" },
];

export const STATUS_META = {
  published: {
    label: "Dipublikasikan",
    className: "bg-emerald-50 text-emerald-700 border-emerald-200",
  },
  review: {
    label: "Menunggu Review",
    className: "bg-amber-50 text-amber-700 border-amber-200",
  },
  draft: {
    label: "Draft",
    className: "bg-slate-100 text-slate-600 border-slate-200",
  },
};

const INITIAL_NEWS = [];

const STORAGE_KEY = "lmi_news_items";

let cachedRaw;
let cachedItems = INITIAL_NEWS;
const listeners = new Set();

function readRaw() {
  if (typeof window === "undefined") return null;
  try {
    return window.localStorage.getItem(STORAGE_KEY);
  } catch {
    return null;
  }
}

function parse(raw) {
  if (!raw) return INITIAL_NEWS;
  try {
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : INITIAL_NEWS;
  } catch {
    return INITIAL_NEWS;
  }
}

export function getNewsSnapshot() {
  const raw = readRaw();
  if (raw === cachedRaw) return cachedItems;
  cachedRaw = raw;
  cachedItems = parse(raw);
  return cachedItems;
}

export function getServerNewsSnapshot() {
  return INITIAL_NEWS;
}

export function subscribeNews(onChange) {
  listeners.add(onChange);
  if (typeof window === "undefined") return () => listeners.delete(onChange);

  const handleStorage = (event) => {
    if (event.key === STORAGE_KEY) onChange();
  };
  window.addEventListener("storage", handleStorage);

  return () => {
    listeners.delete(onChange);
    window.removeEventListener("storage", handleStorage);
  };
}

function persist(next) {
  const serialized = JSON.stringify(next);
  if (typeof window === "undefined") throw new Error("Penyimpanan hanya tersedia di browser.");
  // Tulis lebih dulu supaya UI tidak menganggap berhasil jika kuota penuh.
  window.localStorage.setItem(STORAGE_KEY, serialized);
  cachedRaw = serialized;
  cachedItems = next;
  listeners.forEach((listener) => listener());
}

export function getNewsById(id) {
  return getNewsSnapshot().find((item) => item.id === id) ?? null;
}

export function saveNewsItem(payload, editingId = null) {
  const current = getNewsSnapshot();
  const slug = String(payload.slug || "").trim();
  const conflictingSlug = current.some(
    (item) => item.slug?.toLowerCase() === slug.toLowerCase() && item.id !== editingId
  );
  if (conflictingSlug) throw new Error("Slug sudah digunakan. Silakan ubah slug artikel.");
  const next = editingId
    ? current.map((item) => (item.id === editingId ? { ...payload, id: editingId } : item))
    : [{ ...payload, slug, id: `berita-${Date.now()}-${Math.random().toString(36).slice(2, 7)}` }, ...current];
  persist(next);
  return next;
}

export function deleteNewsItem(id) {
  persist(getNewsSnapshot().filter((item) => item.id !== id));
}

export function updateNewsStatus(id, status) {
  persist(getNewsSnapshot().map((item) => item.id === id
    ? { ...item, status, updatedAt: "Baru saja" }
    : item));
}
