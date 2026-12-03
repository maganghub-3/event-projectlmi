// Penyimpanan daftar acara favorit di browser (localStorage), sinkron antar tab
// dan dipakai bersama antara katalog landing dan halaman detail acara.

const STORAGE_KEY = "lmi_favorite_events_v1";
const EMPTY_FAVORITES = {};
const listeners = new Set();
let snapshotCache = null;

function readFavorites() {
  if (typeof window === "undefined") return EMPTY_FAVORITES;
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return EMPTY_FAVORITES;
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === "object" && !Array.isArray(parsed)
      ? parsed
      : EMPTY_FAVORITES;
  } catch {
    return EMPTY_FAVORITES;
  }
}

function writeFavorites(next) {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
  } catch {
    // Abaikan bila penyimpanan browser tidak tersedia.
  }
  snapshotCache = null;
  listeners.forEach((listener) => listener());
}

export function subscribeFavorites(listener) {
  listeners.add(listener);
  if (typeof window === "undefined") return () => listeners.delete(listener);
  const onStorage = (event) => {
    if (event.key === STORAGE_KEY) {
      snapshotCache = null;
      listener();
    }
  };
  window.addEventListener("storage", onStorage);
  return () => {
    listeners.delete(listener);
    window.removeEventListener("storage", onStorage);
  };
}

export function getFavoritesSnapshot() {
  const raw =
    typeof window === "undefined"
      ? null
      : window.localStorage.getItem(STORAGE_KEY);
  const key = raw ?? "default";
  if (!snapshotCache || snapshotCache.key !== key) {
    snapshotCache = { key, value: readFavorites() };
  }
  return snapshotCache.value;
}

export function getFavoritesServerSnapshot() {
  return EMPTY_FAVORITES;
}

export function getFavoriteKey(event) {
  if (!event) return "";
  return String(event.slug || event.id || "");
}

export function isEventFavorite(favorites, event) {
  const key = getFavoriteKey(event);
  if (!key || !favorites) return false;
  return Boolean(favorites[key] || (event.id && favorites[String(event.id)]));
}

export function toggleFavoriteEvent(event) {
  const key = getFavoriteKey(event);
  if (!key) return false;
  const current = { ...readFavorites() };
  const wasFav = Boolean(
    current[key] || (event?.id && current[String(event.id)])
  );
  if (wasFav) {
    delete current[key];
    if (event?.id) delete current[String(event.id)];
  } else {
    current[key] = true;
  }
  writeFavorites(current);
  return !wasFav;
}
