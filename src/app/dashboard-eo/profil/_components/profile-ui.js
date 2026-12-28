"use client";

import Icon from "@/app/landing/Icon";
import Button from "@/components/ui/button";
import { VERIFICATION_BADGES } from "@/lib/organizer-profile-config";

export const today = () =>
  new Date().toLocaleDateString("id-ID", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });

export function pick(obj, keys) {
  return Object.fromEntries(
    keys.map((key) => [key, obj?.[key] ?? (key === "kategori" ? [] : "")])
  );
}

export function readAsDataURL(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = reject;
    reader.readAsDataURL(file);
  });
}

export function dataUrlToBlob(dataUrl) {
  const [head, base64 = ""] = String(dataUrl).split(",");
  const type = head.match(/data:(.*?);/)?.[1] || "application/octet-stream";
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) bytes[i] = binary.charCodeAt(i);
  return new Blob([bytes], { type });
}

export function docVariant(status) {
  if (status === "Terverifikasi") return "success";
  if (status === "Ditolak" || status === "Kedaluwarsa") return "destructive";
  return "warning";
}

export function verificationVariant(label) {
  if (label === VERIFICATION_BADGES.TERVERIFIKASI) return "success";
  if (label === VERIFICATION_BADGES.DITANGGUHKAN) return "destructive";
  return "warning";
}

export function InlineError({ message, warning = false }) {
  if (!message) return null;
  return (
    <p
      role="alert"
      className={`mt-1 text-[11px] font-semibold ${
        warning ? "text-amber-700" : "text-rose-600"
      }`}
    >
      {message}
    </p>
  );
}

export function SectionCard({ id, title, subtitle, children }) {
  return (
    <section
      id={id}
      className="scroll-mt-24 rounded-3xl border border-slate-200/90 bg-white shadow-sm"
    >
      <div className="p-6">
        <h3 className="text-lg font-extrabold text-slate-900">{title}</h3>
        {subtitle && <p className="text-xs text-slate-500">{subtitle}</p>}
        <div className="mt-5">{children}</div>
      </div>
    </section>
  );
}

export function TabSaveBar({ dirty, label, onSave, saveDisabled = false, onPublic }) {
  return (
    <div className="sticky bottom-3 z-20 flex flex-col gap-3 rounded-2xl border border-slate-200/90 bg-white/95 p-4 shadow-lg shadow-slate-900/5 backdrop-blur-md sm:flex-row sm:items-center sm:justify-between sm:px-5 sm:py-3.5">
      <div
        className={`inline-flex items-center gap-2 text-xs font-bold ${
          dirty ? "text-amber-700" : "text-emerald-700"
        }`}
      >
        <span
          className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-full ${
            dirty ? "bg-amber-100 text-amber-700" : "bg-emerald-100 text-emerald-700"
          }`}
        >
          <Icon name={dirty ? "alert" : "check"} className="h-3.5 w-3.5" />
        </span>
        <span>
          {dirty ? "Perubahan belum disimpan" : "Semua perubahan tersimpan"}
        </span>
      </div>

      <div className="flex flex-col-reverse gap-2 sm:flex-row sm:items-center">
        {onPublic && (
          <Button
            variant="outline"
            size="sm"
            rounded="xl"
            onClick={onPublic}
            className="w-full min-h-10 justify-center sm:w-auto"
            leftIcon={<Icon name="eye" className="h-4 w-4" />}
          >
            Lihat tampilan publik
          </Button>
        )}
        <Button
          variant="primary"
          size="sm"
          rounded="xl"
          onClick={onSave}
          disabled={saveDisabled}
          className="w-full min-h-10 justify-center sm:w-auto"
        >
          {label}
        </Button>
      </div>
    </div>
  );
}
