/**
 * Penyimpanan sisi klien untuk katalog Program Infaq Kebaikan & preset nominal.
 * Dipakai bersama oleh Super Admin (/dashboard-admin/infaq) dan halaman checkout
 * pembeli (/checkout/infaq) sehingga perubahan admin langsung terlihat.
 *
 * Menggunakan pola useSyncExternalStore dengan snapshot ter-cache agar aman
 * untuk React 19 / Next.js 16 cacheComponents.
 *
 * TODO (Backend):
 * - Ganti baca/tulis localStorage ini dengan pemanggilan REST API backend
 *   (/api/admin/infaq/programs dan /api/infaq/programs).
 */

import {
  DEFAULT_INFAQ_PRESET_VALUES,
  INFAQ_PROGRAMS,
  resolveIconTheme,
} from "@/constants/infaq-programs";

const STORAGE_KEY = "lmi-infaq-catalog-v1";
const CATALOG_EVENT = "lmi:infaq-catalog";
const FALLBACK_PRESET_VALUES = [5000, 10000, 15000, 25000, 50000, 100000];
const FALLBACK_ICON_THEME = {
  accentBg: "bg-emerald-50",
  accentText: "text-emerald-700",
  accentRing: "ring-emerald-200/80",
};

function getInitialPresetValues() {
  return Array.isArray(DEFAULT_INFAQ_PRESET_VALUES) &&
    DEFAULT_INFAQ_PRESET_VALUES.length > 0
    ? DEFAULT_INFAQ_PRESET_VALUES
    : FALLBACK_PRESET_VALUES;
}

function getSafeIconTheme(iconKey) {
  return typeof resolveIconTheme === "function"
    ? resolveIconTheme(iconKey)
    : FALLBACK_ICON_THEME;
}

function buildDefaultCatalog() {
  return {
    enabled: true,
    presets: [...getInitialPresetValues()],
    programs: (Array.isArray(INFAQ_PROGRAMS) ? INFAQ_PROGRAMS : []).map(
      (item) => ({ ...item })
    ),
  };
}

const SERVER_SNAPSHOT = buildDefaultCatalog();

let cachedRaw;
let cachedCatalog = SERVER_SNAPSHOT;

function normalizeProgram(raw, fallbackIndex = 0) {
  const iconKey =
    raw?.iconKey && ["heart", "book", "utensils", "droplets"].includes(raw.iconKey)
      ? raw.iconKey
      : "heart";
  const theme = getSafeIconTheme(iconKey);
  return {
    id: String(raw?.id || `infaq-${fallbackIndex + 1}`),
    title: String(raw?.title || "").trim(),
    category: String(raw?.category || "Sosial & Dakwah").trim(),
    badge: raw?.badge ? String(raw.badge).trim() : null,
    description: String(raw?.description || "").trim(),
    impact: String(raw?.impact || "").trim(),
    iconKey,
    accentBg: raw?.accentBg || theme.accentBg,
    accentText: raw?.accentText || theme.accentText,
    accentRing: raw?.accentRing || theme.accentRing,
    active: raw?.active !== false,
    isDefault: Boolean(raw?.isDefault),
    targetAmount: Math.max(0, Math.round(Number(raw?.targetAmount || 0))),
    collectedAmount: Math.max(0, Math.round(Number(raw?.collectedAmount || 0))),
    donorCount: Math.max(0, Math.round(Number(raw?.donorCount || 0))),
    updatedAt: raw?.updatedAt || new Date().toISOString(),
  };
}

function ensureSingleActiveDefault(programs) {
  const list = programs.map((item) => ({ ...item }));
  const currentDefault = list.find((item) => item.isDefault && item.active);
  if (currentDefault) {
    return list.map((item) => ({
      ...item,
      isDefault: item.id === currentDefault.id,
    }));
  }
  const firstActive = list.find((item) => item.active);
  return list.map((item) => ({
    ...item,
    isDefault: firstActive ? item.id === firstActive.id : false,
  }));
}

function normalizePresets(presets) {
  const cleaned = Array.isArray(presets)
    ? presets
        .map((v) => Math.max(0, Math.round(Number(v) || 0)))
        .filter((v) => v >= 1000)
    : [];
  const uniqueSorted = [...new Set(cleaned)].sort((a, b) => a - b);
  return uniqueSorted.length > 0 ? uniqueSorted : [...getInitialPresetValues()];
}

function readRawCatalog() {
  if (typeof window === "undefined") return null;
  try {
    return window.localStorage.getItem(STORAGE_KEY);
  } catch {
    return null;
  }
}

function emitCatalogChange() {
  if (typeof window === "undefined") return;
  window.dispatchEvent(new Event(CATALOG_EVENT));
}

function writeCatalog(nextCatalog) {
  const normalized = {
    enabled: nextCatalog.enabled !== false,
    presets: normalizePresets(nextCatalog.presets),
    programs: ensureSingleActiveDefault(
      (nextCatalog.programs || []).map((item, idx) => normalizeProgram(item, idx))
    ),
  };

  if (typeof window !== "undefined") {
    try {
      const serialized = JSON.stringify(normalized);
      window.localStorage.setItem(STORAGE_KEY, serialized);
      cachedRaw = serialized;
      cachedCatalog = normalized;
    } catch {
      cachedCatalog = normalized;
    }
    emitCatalogChange();
  } else {
    cachedCatalog = normalized;
  }

  return normalized;
}

export function getInfaqCatalogServerSnapshot() {
  return SERVER_SNAPSHOT;
}

export function getInfaqCatalogSnapshot() {
  if (typeof window === "undefined") return SERVER_SNAPSHOT;
  const raw = readRawCatalog();
  if (raw === cachedRaw) return cachedCatalog;
  cachedRaw = raw;

  if (!raw) {
    cachedCatalog = SERVER_SNAPSHOT;
    return cachedCatalog;
  }

  try {
    const parsed = JSON.parse(raw);
    const programs =
      Array.isArray(parsed?.programs) && parsed.programs.length > 0
        ? ensureSingleActiveDefault(
            parsed.programs.map((item, idx) => normalizeProgram(item, idx))
          )
        : SERVER_SNAPSHOT.programs;
    cachedCatalog = {
      enabled: parsed?.enabled !== false,
      presets: normalizePresets(parsed?.presets),
      programs,
    };
  } catch {
    cachedCatalog = SERVER_SNAPSHOT;
  }

  return cachedCatalog;
}

export function subscribeInfaqCatalog(onChange) {
  if (typeof window === "undefined") return () => {};
  const handleStorage = (event) => {
    if (!event.key || event.key === STORAGE_KEY) onChange();
  };
  window.addEventListener("storage", handleStorage);
  window.addEventListener(CATALOG_EVENT, onChange);
  return () => {
    window.removeEventListener("storage", handleStorage);
    window.removeEventListener(CATALOG_EVENT, onChange);
  };
}

function slugifyId(text) {
  const base = String(text || "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 32);
  return base || "program-infaq";
}

export function createInfaqProgram(payload) {
  const current = getInfaqCatalogSnapshot();
  const baseId = slugifyId(payload.title);
  const exists = current.programs.some((item) => item.id === baseId);
  const id = exists ? `${baseId}-${Date.now().toString(36).slice(-4)}` : baseId;
  const theme = getSafeIconTheme(payload.iconKey);

  const newProgram = normalizeProgram({
    id,
    title: payload.title,
    category: payload.category,
    badge: payload.badge || null,
    description: payload.description,
    impact: payload.impact,
    iconKey: payload.iconKey || "heart",
    accentBg: theme.accentBg,
    accentText: theme.accentText,
    accentRing: theme.accentRing,
    active: payload.active !== false,
    isDefault: Boolean(payload.isDefault) && payload.active !== false,
    targetAmount: payload.targetAmount || 0,
    collectedAmount: 0,
    donorCount: 0,
    updatedAt: new Date().toISOString(),
  });

  const nextPrograms = newProgram.isDefault
    ? [
        ...current.programs.map((item) => ({ ...item, isDefault: false })),
        newProgram,
      ]
    : [...current.programs, newProgram];

  writeCatalog({ ...current, programs: nextPrograms });
  return newProgram;
}

export function updateInfaqProgram(id, payload) {
  const current = getInfaqCatalogSnapshot();
  const theme = getSafeIconTheme(payload.iconKey);
  const wantsDefault = Boolean(payload.isDefault) && payload.active !== false;

  const nextPrograms = current.programs.map((item) => {
    if (item.id !== id) {
      return wantsDefault ? { ...item, isDefault: false } : item;
    }
    return normalizeProgram({
      ...item,
      title: payload.title,
      category: payload.category,
      badge: payload.badge || null,
      description: payload.description,
      impact: payload.impact,
      iconKey: payload.iconKey || item.iconKey,
      accentBg: theme.accentBg,
      accentText: theme.accentText,
      accentRing: theme.accentRing,
      active: payload.active !== false,
      isDefault: wantsDefault,
      targetAmount: payload.targetAmount ?? item.targetAmount,
      updatedAt: new Date().toISOString(),
    });
  });

  writeCatalog({ ...current, programs: nextPrograms });
}

export function toggleInfaqProgramActive(id) {
  const current = getInfaqCatalogSnapshot();
  const nextPrograms = current.programs.map((item) => {
    if (item.id !== id) return item;
    const nextActive = !item.active;
    return {
      ...item,
      active: nextActive,
      isDefault: nextActive ? item.isDefault : false,
      updatedAt: new Date().toISOString(),
    };
  });
  writeCatalog({ ...current, programs: nextPrograms });
}

export function setDefaultInfaqProgram(id) {
  const current = getInfaqCatalogSnapshot();
  const target = current.programs.find((item) => item.id === id);
  if (!target) return;
  const nextPrograms = current.programs.map((item) => ({
    ...item,
    active: item.id === id ? true : item.active,
    isDefault: item.id === id,
    updatedAt: item.id === id ? new Date().toISOString() : item.updatedAt,
  }));
  writeCatalog({ ...current, programs: nextPrograms });
}

export function moveInfaqProgram(id, direction) {
  const current = getInfaqCatalogSnapshot();
  const list = [...current.programs];
  const index = list.findIndex((item) => item.id === id);
  if (index < 0) return;
  const targetIndex = direction === "up" ? index - 1 : index + 1;
  if (targetIndex < 0 || targetIndex >= list.length) return;
  const [moved] = list.splice(index, 1);
  list.splice(targetIndex, 0, moved);
  writeCatalog({ ...current, programs: list });
}

export function deleteInfaqProgram(id) {
  const current = getInfaqCatalogSnapshot();
  const nextPrograms = current.programs.filter((item) => item.id !== id);
  writeCatalog({ ...current, programs: nextPrograms });
}

export function setInfaqCatalogEnabled(enabled) {
  const current = getInfaqCatalogSnapshot();
  writeCatalog({ ...current, enabled: Boolean(enabled) });
}

export function updateInfaqPresets(nextPresets) {
  const current = getInfaqCatalogSnapshot();
  writeCatalog({ ...current, presets: nextPresets });
}

export function resetInfaqCatalog() {
  writeCatalog(buildDefaultCatalog());
}
