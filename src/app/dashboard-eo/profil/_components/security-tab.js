"use client";

import { useEffect, useState } from "react";
import { Eye, EyeOff, KeyRound, ShieldAlert, ShieldCheck } from "lucide-react";
import Button from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import notify from "@/lib/sweetalert";
import { getSession, saveSession } from "@/lib/session";
import { updateManagedAccountPassword } from "@/features/organizers/api";
import { InlineError, SectionCard } from "./profile-ui";

export default function SecurityTab({
  saved,
  actorName,
  accountEmail,
  session,
  onDirtyChange,
}) {
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showCurrentPw, setShowCurrentPw] = useState(false);
  const [showNewPw, setShowNewPw] = useState(false);
  const [showConfirmPw, setShowConfirmPw] = useState(false);
  const [savingPassword, setSavingPassword] = useState(false);
  const [errors, setErrors] = useState({});

  const dirty = Boolean(currentPassword || newPassword || confirmPassword);

  useEffect(() => {
    onDirtyChange?.(dirty);
    return () => onDirtyChange?.(false);
  }, [dirty, onDirtyChange]);

  const clearError = (key) =>
    setErrors((prev) => {
      if (!prev[key]) return prev;
      const next = { ...prev };
      delete next[key];
      return next;
    });

  const handleSubmit = async (event) => {
    if (event) event.preventDefault();
    setErrors({});

    const nextErrors = {};
    if (!currentPassword) {
      nextErrors.currentPassword = "Kata sandi saat ini wajib diisi.";
    }
    if (!newPassword || newPassword.length < 8) {
      nextErrors.newPassword = "Kata sandi baru minimal 8 karakter.";
    } else if (currentPassword && newPassword === currentPassword) {
      nextErrors.newPassword =
        "Kata sandi baru tidak boleh sama dengan kata sandi saat ini.";
    }
    if (!confirmPassword) {
      nextErrors.confirmPassword = "Konfirmasi kata sandi baru wajib diisi.";
    } else if (newPassword !== confirmPassword) {
      nextErrors.confirmPassword = "Konfirmasi kata sandi tidak cocok.";
    }

    if (Object.keys(nextErrors).length > 0) {
      setErrors(nextErrors);
      return;
    }

    setSavingPassword(true);
    try {
      const targetEmail = accountEmail || saved.email || "";
      const result = await updateManagedAccountPassword(targetEmail, {
        currentPassword,
        newPassword,
      });
      if (!result.ok) {
        setErrors({ currentPassword: result.error });
        notify.error(result.error);
        return;
      }

      const currentSession = getSession();
      if (currentSession?.mustChangePassword) {
        const remember =
          typeof window !== "undefined" &&
          Boolean(window.localStorage.getItem("lmi_session"));
        saveSession(
          { ...currentSession, mustChangePassword: false },
          { remember }
        );
      }

      setCurrentPassword("");
      setNewPassword("");
      setConfirmPassword("");
      notify.success("Kata sandi akun EO berhasil diperbarui.");
    } finally {
      setSavingPassword(false);
    }
  };

  return (
    <div className="space-y-6">
      <SectionCard
        title="Informasi Akun Login"
        subtitle="Akun ini dibuat dari email pendaftaran EO Anda dan digunakan untuk masuk ke Dashboard Penyelenggara."
      >
        <div className="grid grid-cols-1 gap-4 rounded-2xl border border-slate-200 bg-slate-50/70 p-4 text-xs sm:grid-cols-3">
          <div>
            <p className="text-[11px] font-semibold text-slate-500">
              Nama Akun / Organisasi
            </p>
            <p className="mt-1 font-bold text-slate-900">
              {saved.name || actorName || "-"}
            </p>
          </div>
          <div>
            <p className="text-[11px] font-semibold text-slate-500">Email Login</p>
            <p className="mt-1 font-mono font-bold text-slate-900 break-all">
              {accountEmail || saved.email || "-"}
            </p>
          </div>
          <div>
            <p className="text-[11px] font-semibold text-slate-500">Peran Akses</p>
            <span className="mt-1 inline-flex items-center gap-1 rounded-full bg-brand-50 px-2.5 py-0.5 text-[11px] font-bold text-brand-700 ring-1 ring-brand-200">
              <ShieldCheck className="h-3.5 w-3.5" />
              Admin Penyelenggara (EO)
            </span>
          </div>
        </div>
      </SectionCard>

      <SectionCard
        title="Ubah Kata Sandi"
        subtitle="Jika Anda baru pertama kali masuk memakai kata sandi sementara dari email aktivasi, segera ganti dengan kata sandi pribadi yang kuat."
      >
        {session?.mustChangePassword && (
          <div className="mb-5 flex items-start gap-2.5 rounded-2xl border border-amber-200 bg-amber-50 p-3.5 text-xs text-amber-900">
            <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-amber-700" />
            <div>
              <p className="font-bold">Anda masih menggunakan kata sandi sementara</p>
              <p className="mt-0.5 text-[11px] leading-relaxed text-amber-800">
                Masukkan kata sandi sementara yang dikirim melalui email pada kolom
                &ldquo;Kata sandi saat ini&rdquo;, lalu buat kata sandi baru minimal 8
                karakter.
              </p>
            </div>
          </div>
        )}

        <form
          id="eo-change-password-form"
          onSubmit={handleSubmit}
          noValidate
          className="max-w-xl space-y-4"
        >
          <div className="space-y-1.5">
            <label
              htmlFor="eo-current-password"
              className="text-xs font-bold text-slate-700"
            >
              Kata sandi saat ini
            </label>
            <div className="relative">
              <Input
                id="eo-current-password"
                type={showCurrentPw ? "text" : "password"}
                autoComplete="current-password"
                value={currentPassword}
                onChange={(event) => {
                  clearError("currentPassword");
                  setCurrentPassword(event.target.value);
                }}
                placeholder="Masukkan kata sandi saat ini / sementara"
                className="h-11 rounded-xl pr-10 text-xs"
              />
              <button
                type="button"
                onClick={() => setShowCurrentPw((v) => !v)}
                aria-label={
                  showCurrentPw
                    ? "Sembunyikan kata sandi saat ini"
                    : "Tampilkan kata sandi saat ini"
                }
                className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded-lg p-1.5 text-slate-400 transition hover:bg-slate-100 hover:text-slate-700 cursor-pointer"
              >
                {showCurrentPw ? (
                  <EyeOff className="h-4 w-4" />
                ) : (
                  <Eye className="h-4 w-4" />
                )}
              </button>
            </div>
            <InlineError message={errors.currentPassword} />
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div className="space-y-1.5">
              <label
                htmlFor="eo-new-password"
                className="text-xs font-bold text-slate-700"
              >
                Kata sandi baru
              </label>
              <div className="relative">
                <Input
                  id="eo-new-password"
                  type={showNewPw ? "text" : "password"}
                  autoComplete="new-password"
                  value={newPassword}
                  onChange={(event) => {
                    clearError("newPassword");
                    setNewPassword(event.target.value);
                  }}
                  placeholder="Minimal 8 karakter"
                  className="h-11 rounded-xl pr-10 text-xs"
                />
                <button
                  type="button"
                  onClick={() => setShowNewPw((v) => !v)}
                  aria-label={
                    showNewPw
                      ? "Sembunyikan kata sandi baru"
                      : "Tampilkan kata sandi baru"
                  }
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded-lg p-1.5 text-slate-400 transition hover:bg-slate-100 hover:text-slate-700 cursor-pointer"
                >
                  {showNewPw ? (
                    <EyeOff className="h-4 w-4" />
                  ) : (
                    <Eye className="h-4 w-4" />
                  )}
                </button>
              </div>
              <InlineError message={errors.newPassword} />
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="eo-confirm-password"
                className="text-xs font-bold text-slate-700"
              >
                Konfirmasi kata sandi baru
              </label>
              <div className="relative">
                <Input
                  id="eo-confirm-password"
                  type={showConfirmPw ? "text" : "password"}
                  autoComplete="new-password"
                  value={confirmPassword}
                  onChange={(event) => {
                    clearError("confirmPassword");
                    setConfirmPassword(event.target.value);
                  }}
                  placeholder="Ulangi kata sandi baru"
                  className="h-11 rounded-xl pr-10 text-xs"
                />
                <button
                  type="button"
                  onClick={() => setShowConfirmPw((v) => !v)}
                  aria-label={
                    showConfirmPw
                      ? "Sembunyikan konfirmasi kata sandi"
                      : "Tampilkan konfirmasi kata sandi"
                  }
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded-lg p-1.5 text-slate-400 transition hover:bg-slate-100 hover:text-slate-700 cursor-pointer"
                >
                  {showConfirmPw ? (
                    <EyeOff className="h-4 w-4" />
                  ) : (
                    <Eye className="h-4 w-4" />
                  )}
                </button>
              </div>
              <InlineError message={errors.confirmPassword} />
            </div>
          </div>

          <p className="text-[11px] text-slate-500">
            Gunakan kombinasi minimal 8 karakter berupa huruf besar, huruf kecil, angka,
            dan simbol agar akun penyelenggara tetap aman.
          </p>

          <div className="pt-1">
            <Button
              type="submit"
              variant="primary"
              size="sm"
              rounded="xl"
              isLoading={savingPassword}
              leftIcon={<KeyRound className="h-4 w-4" />}
            >
              Simpan Kata Sandi Baru
            </Button>
          </div>
        </form>
      </SectionCard>
    </div>
  );
}
