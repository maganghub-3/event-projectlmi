"use client";

import { toast as sonnerToast } from "sonner";

/**
 * ============================================================================
 * NOTIFIKASI & KONFIRMASI TERPUSAT (SONNER + SWEETALERT2)
 * ============================================================================
 * Semua kebutuhan notifikasi/konfirmasi di aplikasi cukup import dari file ini:
 *
 *   import notify from "@/lib/sweetalert";
 *
 *   // Toast kecil non-blocking (Sonner):
 *   notify.toast("Login berhasil!");
 *   notify.success("Berhasil disimpan");
 *   notify.error("Gagal memproses");
 *   notify.warning("Stok tiket hampir habis");
 *   notify.info("Info singkat");
 *
 *   // Dialog konfirmasi & alert modal (SweetAlert2):
 *   const ok = await notify.confirm({ title: "Hapus data?" });
 *   await notify.alert({ title: "Informasi", icon: "info" });
 *   await notify.loading("Memproses...");
 *   await notify.close();
 * ============================================================================
 */

const BRAND = "#3b4197";
const CANCEL = "#94a3b8";
const DANGER = "#e11d48";

let swalPromise = null;

function getSwal() {
  if (!swalPromise) {
    swalPromise = import("sweetalert2").then((mod) => mod.default);
  }
  return swalPromise;
}

/* -------------------------------------------------------------------------- */
/* Notifikasi toast kecil non-blocking (Sonner)                               */
/* -------------------------------------------------------------------------- */

/**
 * Menampilkan toast kecil di pojok layar menggunakan Sonner.
 *
 * @param {string} message
 * @param {{ icon?: "success"|"error"|"warning"|"info", timer?: number, description?: string }} [options]
 */
export function toast(message, options = {}) {
  const { icon, timer = 3500, description } = options;
  const sonnerOpts = {
    duration: timer,
    ...(description ? { description } : {}),
  };

  let id;
  if (icon === "success") id = sonnerToast.success(message, sonnerOpts);
  else if (icon === "error") id = sonnerToast.error(message, sonnerOpts);
  else if (icon === "warning") id = sonnerToast.warning(message, sonnerOpts);
  else if (icon === "info") id = sonnerToast.info(message, sonnerOpts);
  else id = sonnerToast.success(message, sonnerOpts);

  return Promise.resolve(id);
}

export function success(message, options = {}) {
  return toast(message, { ...options, icon: "success" });
}

export function error(message, options = {}) {
  return toast(message, { ...options, icon: "error" });
}

export function warning(message, options = {}) {
  return toast(message, { ...options, icon: "warning" });
}

export function info(message, options = {}) {
  return toast(message, { ...options, icon: "info" });
}

/* -------------------------------------------------------------------------- */
/* Konfirmasi (modal, blocking — dipakai saat aksi sudah terhubung backend)    */
/* -------------------------------------------------------------------------- */

/**
 * @returns {Promise<boolean>} true jika user menekan tombol konfirmasi
 */
export async function confirmAction({
  title,
  text,
  html,
  icon = "question",
  confirmText = "Ya, Lanjutkan",
  cancelText = "Batal",
  danger = false,
} = {}) {
  const Swal = await getSwal();

  const result = await Swal.fire({
    icon,
    title,
    text: html ? undefined : text,
    html,
    width: "min(720px, 94vw)",
    padding: "2.5rem 2.5rem 2rem",
    showCancelButton: true,
    confirmButtonText: confirmText,
    cancelButtonText: cancelText,
    confirmButtonColor: danger ? DANGER : BRAND,
    cancelButtonColor: CANCEL,
    reverseButtons: true,
    focusCancel: true,
    customClass: {
      popup: "lmi-confirm",
      title: "lmi-confirm-title",
      htmlContainer: "lmi-confirm-text",
      confirmButton: "lmi-confirm-btn",
      cancelButton: "lmi-confirm-btn",
    },
  });

  return result.isConfirmed;
}

/* -------------------------------------------------------------------------- */
/* Alert sederhana & loading                                                   */
/* -------------------------------------------------------------------------- */

export async function alert({
  title,
  text,
  html,
  icon = "info",
  confirmText = "Oke",
} = {}) {
  const Swal = await getSwal();

  return Swal.fire({
    icon,
    title,
    text: html ? undefined : text,
    html,
    width: "min(640px, 94vw)",
    padding: "2.5rem 2.5rem 2rem",
    confirmButtonText: confirmText,
    confirmButtonColor: BRAND,
    customClass: {
      popup: "lmi-confirm",
      title: "lmi-confirm-title",
      htmlContainer: "lmi-confirm-text",
      confirmButton: "lmi-confirm-btn",
    },
  });
}

export async function loading(title = "Memproses...") {
  const Swal = await getSwal();

  return Swal.fire({
    title,
    allowOutsideClick: false,
    allowEscapeKey: false,
    showConfirmButton: false,
    didOpen: () => Swal.showLoading(),
  });
}

export async function close() {
  const Swal = await getSwal();
  Swal.close();
}

const notify = {
  toast,
  success,
  error,
  warning,
  info,
  confirm: confirmAction,
  alert,
  loading,
  close,
};

export default notify;
