"use client";

import { useEffect, useState } from "react";

const STORAGE_KEY = "lmi_super_admin_store_v2";
const UPDATE_EVENT = "lmi:admin-store-updated";

export const INITIAL_ADMIN_DATA = {
  eoApplications: [],
  organizers: [],
  events: [],
  transactions: [],
  refunds: [],
  payouts: [],
  users: [],

  settings: {
    platformFeeType: "PERSEN",
    platformFeeValue: 3.5,
    platformFeeActive: true,
    infaqEnabled: true,
    infaqProgramName: "Program Pendidikan & Kemanusiaan LMI",
    infaqPresets: [5000, 10000, 15000],
    autoApproveVerifiedEo: false,
    maintenanceMode: false,
    supportWhatsapp: "0811-3000-4500",
    supportEmail: "bantuan@lmievent.id",
  },

  auditLogs: [],
};

function cloneInitial() {
  return JSON.parse(JSON.stringify(INITIAL_ADMIN_DATA));
}

export function readAdminStore() {
  if (typeof window === "undefined") return cloneInitial();
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return cloneInitial();
    const parsed = JSON.parse(raw);
    return { ...cloneInitial(), ...parsed };
  } catch {
    return cloneInitial();
  }
}

export function writeAdminStore(nextData) {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(nextData));
    window.dispatchEvent(new Event(UPDATE_EVENT));
  } catch {
    // Abaikan jika penyimpanan browser penuh.
  }
}

export function updateAdminStore(updater) {
  const current = readAdminStore();
  const next = updater(current);
  writeAdminStore(next);
  return next;
}

export function resetAdminStore() {
  const fresh = cloneInitial();
  writeAdminStore(fresh);
  return fresh;
}

export function appendAuditLog(
  state,
  { action, entity, target, detail, actor = "Super Administrator" }
) {
  const now = new Date();
  const formatted = now.toLocaleString("id-ID", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
  const newLog = {
    id: `log-${Date.now()}`,
    actor,
    action,
    entity,
    target,
    detail,
    createdAt: formatted,
  };
  return [newLog, ...(state.auditLogs || [])].slice(0, 60);
}

export function useAdminStore() {
  const [data, setData] = useState(INITIAL_ADMIN_DATA);

  useEffect(() => {
    const sync = () => setData(readAdminStore());
    sync();
    window.addEventListener(UPDATE_EVENT, sync);
    window.addEventListener("storage", sync);
    return () => {
      window.removeEventListener(UPDATE_EVENT, sync);
      window.removeEventListener("storage", sync);
    };
  }, []);

  return {
    data,
    update: updateAdminStore,
    reset: resetAdminStore,
  };
}

export function getAdminCounts(data) {
  const pendingEoApplications = (data.eoApplications || []).filter(
    (a) => a.status === "MENUNGGU" || a.status === "MENUNGGU_TINJAUAN"
  ).length;
  const pendingEoDocs = (data.organizers || []).filter(
    (o) => o.statusVerifikasi === "MENUNGGU"
  ).length;
  const pendingEoBankOrName = (data.organizers || []).filter(
    (o) =>
      o.rekening?.status === "MENUNGGU_VERIFIKASI" || Boolean(o.namaPengajuan)
  ).length;

  const pendingEos =
    pendingEoApplications + pendingEoDocs + pendingEoBankOrName;
  const totalOrganizers = (data.organizers || []).length;

  const pendingEvents = (data.events || []).filter(
    (e) => e.status === "PENDING_REVIEW"
  ).length;
  const pendingRefunds = (data.refunds || []).filter(
    (r) => r.status === "DIAJUKAN"
  ).length;
  const pendingPayouts = (data.payouts || []).filter(
    (p) => p.status === "MENUNGGU"
  ).length;

  return {
    pendingEoApplications,
    pendingEoDocs,
    pendingEoBankOrName,
    pendingEos,
    totalOrganizers,
    pendingEvents,
    pendingRefunds,
    pendingPayouts,
    totalActionable:
      pendingEos + pendingEvents + pendingRefunds + pendingPayouts,
  };
}

export function formatRupiah(amount) {
  const num = Number(amount || 0);
  return new Intl.NumberFormat("id-ID", {
    style: "currency",
    currency: "IDR",
    maximumFractionDigits: 0,
  }).format(num);
}

export function downloadCsv(filename, headers, rows) {
  const escapeCell = (val) => {
    const str = String(val ?? "");
    if (str.includes(",") || str.includes('"') || str.includes("\n")) {
      return `"${str.replace(/"/g, '""')}"`;
    }
    return str;
  };
  const csv = [
    headers.map(escapeCell).join(","),
    ...rows.map((r) => r.map(escapeCell).join(",")),
  ].join("\n");
  const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.setAttribute("download", filename);
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}
