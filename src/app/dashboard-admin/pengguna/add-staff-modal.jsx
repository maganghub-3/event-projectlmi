"use client";

import { useEffect, useState } from "react";
import {
  Copy,
  Eye,
  EyeOff,
  RefreshCw,
  ShieldCheck,
  UserPlus,
  X,
} from "lucide-react";
import Button from "@/components/ui/button";
import notify from "@/lib/sweetalert";
import { INTERNAL_ADMIN_ROLE_IDS, ROLE_META } from "@/constants/admin-roles";

function generateTempPassword() {
  const upper = "ABCDEFGHJKLMNPQRSTUVWXYZ";
  const lower = "abcdefghijkmnpqrstuvwxyz";
  const digits = "23456789";
  const pick = (pool) => pool[Math.floor(Math.random() * pool.length)];
  return `Lmi${pick(upper)}${pick(lower)}${pick(digits)}${pick(digits)}${pick(lower)}#${pick(digits)}`;
}

export default function AddStaffModal({
  open,
  onClose,
  onSubmit,
  existingEmails = [],
}) {
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [phone, setPhone] = useState("");
  const [division, setDivision] = useState("");
  const [city, setCity] = useState("Surabaya");
  const [role, setRole] = useState("ADMIN_KEUANGAN");
  const [error, setError] = useState("");

  useEffect(() => {
    if (!open) return undefined;
    const onKeyDown = (event) => {
      if (event.key === "Escape") onClose?.();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  const selectedRoleMeta = ROLE_META[role] || ROLE_META.ADMIN_KEUANGAN;

  const handleGeneratePassword = () => {
    setPassword(generateTempPassword());
    setShowPassword(true);
    setError("");
  };

  const handleCopyCredentials = async () => {
    const cleanEmail = email.trim().toLowerCase();
    if (!cleanEmail || !password) {
      notify.info("Isi email dan password terlebih dahulu untuk disalin.");
      return;
    }
    try {
      await navigator.clipboard.writeText(
        `Akun ${selectedRoleMeta.label} LMI Event\nEmail: ${cleanEmail}\nPassword: ${password}`
      );
      notify.toast("Email & password disalin ke clipboard.");
    } catch {
      notify.warning("Gagal menyalin otomatis. Silakan salin manual.");
    }
  };

  const handleSubmit = (event) => {
    event.preventDefault();
    const cleanName = name.trim();
    const cleanEmail = email.trim().toLowerCase();
    const cleanPhone = phone.trim();
    const cleanPassword = password.trim();

    if (cleanName.length < 3) {
      setError("Nama lengkap minimal 3 karakter.");
      return;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      setError("Format email tidak valid.");
      return;
    }
    if (existingEmails.some((item) => item.toLowerCase() === cleanEmail)) {
      setError("Email ini sudah terdaftar pada sistem.");
      return;
    }
    if (cleanPassword.length < 8) {
      setError("Password minimal 8 karakter.");
      return;
    }
    if (cleanPhone.length < 8) {
      setError("Nomor WhatsApp minimal 8 digit.");
      return;
    }

    onSubmit?.({
      name: cleanName,
      email: cleanEmail,
      password: cleanPassword,
      phone: cleanPhone,
      division: division.trim() || selectedRoleMeta.label,
      city: city.trim() || "Surabaya",
      role,
    });
    setName("");
    setEmail("");
    setPassword("");
    setShowPassword(false);
    setPhone("");
    setDivision("");
    setCity("Surabaya");
    setRole("ADMIN_KEUANGAN");
    setError("");
    onClose?.();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4 backdrop-blur-xs"
      onClick={onClose}
      role="presentation"
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="add-staff-modal-title"
        onClick={(event) => event.stopPropagation()}
        className="w-full max-w-lg overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-2xl"
      >
        <div className="flex items-start justify-between gap-3 border-b border-slate-100 px-5 py-4 sm:px-6">
          <div className="flex items-start gap-3">
            <span className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-brand-50 text-brand-700 ring-1 ring-brand-200">
              <UserPlus className="h-4.5 w-4.5" aria-hidden="true" />
            </span>
            <div>
              <h2
                id="add-staff-modal-title"
                className="text-sm font-extrabold text-slate-900 sm:text-base"
              >
                Buat Akun Staf Admin
              </h2>
              <p className="mt-0.5 text-xs text-slate-500">
                Atur email, password login, dan peran akses staf internal secara langsung.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup modal buat akun staf"
            className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl text-slate-400 transition hover:bg-slate-100 hover:text-slate-700 cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <form
          onSubmit={handleSubmit}
          className="max-h-[80vh] overflow-y-auto space-y-4 px-5 py-5 sm:px-6"
        >
          {error && (
            <div
              role="alert"
              className="rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs font-semibold text-rose-700"
            >
              {error}
            </div>
          )}

          <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
            <label className="space-y-1 sm:col-span-2">
              <span className="text-xs font-bold text-slate-700">
                Nama Lengkap <span className="text-rose-500">*</span>
              </span>
              <input
                type="text"
                value={name}
                onChange={(e) => {
                  setName(e.target.value);
                  setError("");
                }}
                placeholder="Contoh: Ahmad Fauzi"
                className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-xs font-medium text-slate-900 outline-none focus:border-brand-500 focus:bg-white"
              />
            </label>

            <label className="space-y-1 sm:col-span-2">
              <span className="text-xs font-bold text-slate-700">
                Email Login <span className="text-rose-500">*</span>
              </span>
              <input
                type="email"
                value={email}
                onChange={(e) => {
                  setEmail(e.target.value);
                  setError("");
                }}
                placeholder="keuangan2@lmi.id"
                className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-xs font-medium text-slate-900 outline-none focus:border-brand-500 focus:bg-white"
              />
            </label>

            <div className="space-y-1 sm:col-span-2">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <label
                  htmlFor="staff-password-input"
                  className="text-xs font-bold text-slate-700"
                >
                  Password Login <span className="text-rose-500">*</span>
                </label>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={handleGeneratePassword}
                    className="inline-flex items-center gap-1 text-[11px] font-bold text-brand-700 hover:underline cursor-pointer"
                  >
                    <RefreshCw className="h-3 w-3" aria-hidden="true" />
                    Buat acak
                  </button>
                  {email.trim() && password && (
                    <button
                      type="button"
                      onClick={handleCopyCredentials}
                      className="inline-flex items-center gap-1 text-[11px] font-bold text-slate-600 hover:text-brand-700 cursor-pointer"
                    >
                      <Copy className="h-3 w-3" aria-hidden="true" />
                      Salin akses
                    </button>
                  )}
                </div>
              </div>
              <div className="relative">
                <input
                  id="staff-password-input"
                  type={showPassword ? "text" : "password"}
                  value={password}
                  onChange={(e) => {
                    setPassword(e.target.value);
                    setError("");
                  }}
                  placeholder="Minimal 8 karakter"
                  className="w-full rounded-xl border border-slate-200 bg-slate-50 py-2.5 pl-3.5 pr-10 text-xs font-medium text-slate-900 outline-none focus:border-brand-500 focus:bg-white"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((prev) => !prev)}
                  aria-label={showPassword ? "Sembunyikan password" : "Lihat password"}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded-lg p-1 text-slate-400 hover:text-slate-700 cursor-pointer"
                >
                  {showPassword ? (
                    <EyeOff className="h-4 w-4" />
                  ) : (
                    <Eye className="h-4 w-4" />
                  )}
                </button>
              </div>
              <p className="text-[10px] text-slate-400">
                Bagikan email &amp; password ini secara aman kepada staf terkait untuk login.
              </p>
            </div>

            <label className="space-y-1">
              <span className="text-xs font-bold text-slate-700">
                Nomor WhatsApp <span className="text-rose-500">*</span>
              </span>
              <input
                type="tel"
                value={phone}
                onChange={(e) => {
                  setPhone(e.target.value);
                  setError("");
                }}
                placeholder="0812-3456-7890"
                className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-xs font-medium text-slate-900 outline-none focus:border-brand-500 focus:bg-white"
              />
            </label>

            <label className="space-y-1">
              <span className="text-xs font-bold text-slate-700">Divisi / Unit</span>
              <input
                type="text"
                value={division}
                onChange={(e) => setDivision(e.target.value)}
                placeholder="Contoh: Keuangan & Penyaluran"
                className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-xs font-medium text-slate-900 outline-none focus:border-brand-500 focus:bg-white"
              />
            </label>

            <label className="space-y-1 sm:col-span-2">
              <span className="text-xs font-bold text-slate-700">Kota Penempatan</span>
              <input
                type="text"
                value={city}
                onChange={(e) => setCity(e.target.value)}
                placeholder="Surabaya"
                className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-xs font-medium text-slate-900 outline-none focus:border-brand-500 focus:bg-white"
              />
            </label>
          </div>

          <div className="space-y-2">
            <p className="text-xs font-bold text-slate-700">
              Pilih Peran Akses <span className="text-rose-500">*</span>
            </p>
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
              {INTERNAL_ADMIN_ROLE_IDS.map((roleId) => {
                const meta = ROLE_META[roleId];
                const active = role === roleId;
                return (
                  <button
                    key={roleId}
                    type="button"
                    onClick={() => setRole(roleId)}
                    className={`rounded-xl border p-3 text-left transition cursor-pointer ${
                      active
                        ? "border-brand-600 bg-brand-50/60 ring-2 ring-brand-100"
                        : "border-slate-200 bg-white hover:border-brand-300"
                    }`}
                  >
                    <p className="text-xs font-extrabold text-slate-900">{meta.label}</p>
                    <p className="mt-0.5 text-[10px] leading-snug text-slate-500">
                      {meta.allowedNavIds.length} modul akses
                    </p>
                  </button>
                );
              })}
            </div>
            <div className="flex items-start gap-2 rounded-xl border border-brand-200/70 bg-brand-50/40 px-3 py-2 text-[11px] text-brand-900">
              <ShieldCheck
                className="mt-0.5 h-3.5 w-3.5 shrink-0 text-brand-600"
                aria-hidden="true"
              />
              <span>{selectedRoleMeta.description}</span>
            </div>
          </div>

          <div className="flex flex-col-reverse gap-2 border-t border-slate-100 pt-4 sm:flex-row sm:justify-end">
            <Button
              type="button"
              variant="outline"
              size="sm"
              rounded="xl"
              onClick={onClose}
              className="w-full sm:w-auto"
            >
              Batal
            </Button>
            <Button
              type="submit"
              variant="primary"
              size="sm"
              rounded="xl"
              className="w-full sm:w-auto"
              leftIcon={<UserPlus className="h-4 w-4" aria-hidden="true" />}
            >
              Buat Akun Staf
            </Button>
          </div>
        </form>
      </div>
    </div>
  );
}
