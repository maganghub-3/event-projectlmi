"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { ShieldCheck, User } from "lucide-react";
import Icon from "@/app/landing/Icon";
import { useRequireRole } from "@/lib/useRequireRole";
import { authFetch, clearToken, getToken } from "@/lib/authClient";
import { normalizePhone } from "@/lib/auth-utils";
import {
  clearSession,
  saveSession,
  saveUserAvatar,
  userInitials,
} from "@/lib/session";
import Button from "@/components/ui/button";
import AvatarCropModal from "@/components/ui/avatar-crop-modal";
import notify from "@/lib/sweetalert";

const inputBaseClass =
  "h-11 w-full rounded-xl border border-slate-200 px-3 text-sm outline-none focus:border-brand-500 focus:ring-2 focus:ring-brand-100";
const inputClass = `mt-2 ${inputBaseClass}`;

const MAX_FILE_BYTES = 5 * 1024 * 1024; // 5 MB

function readFileAsDataUrl(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error("Gagal membaca file gambar."));
    reader.onload = () => resolve(String(reader.result));
    reader.readAsDataURL(file);
  });
}

export default function BuyerProfilePage() {
  const { user } = useRequireRole("buyer");
  const router = useRouter();
  const fileInputRef = useRef(null);
  const [profile, setProfile] = useState({
    name: "",
    email: "",
    whatsapp: "",
    emailNotifications: true,
  });
  const [activeTab, setActiveTab] = useState("profil");
  const [sessions, setSessions] = useState([]);
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [fieldErrors, setFieldErrors] = useState({});
  const [loading, setLoading] = useState(false);
  const [uploadingPhoto, setUploadingPhoto] = useState(false);
  const [cropSource, setCropSource] = useState(null);

  const avatarUrl = user?.avatarUrl || null;
  const initials = userInitials(profile.name || user?.name || "Pembeli", "PB");

  useEffect(() => {
    if (!getToken()) {
      const timer = setTimeout(
        () =>
          setProfile({
            name: user?.name || "",
            email: user?.email || "",
            whatsapp: user?.whatsapp || "",
            emailNotifications: true,
          }),
        0
      );
      return () => clearTimeout(timer);
    }
    let active = true;
    Promise.all([
      authFetch("/api/dashboard-user/profil", { cache: "no-store" }).then(
        (response) => response.json()
      ),
      authFetch("/api/dashboard-user/sesi", { cache: "no-store" }).then(
        (response) => response.json()
      ),
    ])
      .then(([profileData, sessionData]) => {
        if (!active) return;
        if (profileData.profile) setProfile(profileData.profile);
        setSessions(sessionData.sessions || []);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [user]);

  const handleSelectPhoto = async (event) => {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;

    if (!/^image\/(jpeg|png|webp)$/i.test(file.type)) {
      notify.error("Format foto harus JPG, PNG, atau WebP.");
      return;
    }
    if (file.size > MAX_FILE_BYTES) {
      notify.error("Ukuran file foto maksimal 5 MB.");
      return;
    }

    setUploadingPhoto(true);
    try {
      const rawDataUrl = await readFileAsDataUrl(file);
      setCropSource(rawDataUrl);
    } catch (err) {
      notify.error(err?.message || "Gagal membaca foto profil.");
    } finally {
      setUploadingPhoto(false);
    }
  };

  const handleConfirmCrop = (croppedDataUrl) => {
    saveUserAvatar(user?.email || profile.email, croppedDataUrl);
    setCropSource(null);
    notify.success("Foto profil berhasil diperbarui.");
  };

  const handleRemovePhoto = async () => {
    const confirmed = await notify.confirm({
      title: "Hapus Foto Profil?",
      text: "Foto profil akan dihapus dan kembali menampilkan inisial nama Anda.",
      confirmText: "Ya, Hapus",
      cancelText: "Batal",
      danger: true,
    });
    if (!confirmed) return;
    saveUserAvatar(user?.email || profile.email, null);
    notify.toast("Foto profil dihapus.");
  };

  const saveProfile = async (event) => {
    event.preventDefault();
    setFieldErrors({});
    if (!profile.name.trim() || profile.name.trim().length < 2) {
      return setFieldErrors({ name: "Nama minimal 2 karakter." });
    }
    if (
      profile.whatsapp &&
      !/^\+?\d{9,15}$/.test(profile.whatsapp.replace(/[\s()-]/g, "")) &&
      !/^0\d{8,14}$/.test(profile.whatsapp.replace(/[\s()-]/g, ""))
    ) {
      return setFieldErrors({ whatsapp: "Masukkan nomor WhatsApp yang valid." });
    }
    if (!getToken()) {
      saveSession({
        ...user,
        name: profile.name.trim(),
        whatsapp: profile.whatsapp,
      });
      notify.success("Profil lokal berhasil diperbarui.");
      return;
    }
    setLoading(true);
    try {
      const response = await authFetch("/api/dashboard-user/profil", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(profile),
      });
      const result = await response.json();
      if (!response.ok) {
        return setFieldErrors({
          form: result.error || "Profil belum dapat disimpan.",
        });
      }
      setProfile(result.profile);
      saveSession({
        ...user,
        name: result.profile.name,
        email: result.profile.email,
      });
      notify.success("Profil diperbarui.");
    } catch {
      setFieldErrors({ form: "Profil belum dapat disimpan. Coba lagi." });
    } finally {
      setLoading(false);
    }
  };

  const changePassword = async (event) => {
    event.preventDefault();
    setFieldErrors({});
    if (newPassword.length < 8) {
      return setFieldErrors({
        newPassword: "Kata sandi baru minimal 8 karakter.",
      });
    }
    if (!getToken()) {
      return notify.info(
        "Perubahan kata sandi tersedia setelah masuk dengan akun server."
      );
    }
    try {
      const response = await authFetch("/api/dashboard-user/profil/password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ currentPassword, newPassword }),
      });
      const result = await response.json();
      if (!response.ok) {
        return setFieldErrors({
          password: result.error || "Kata sandi belum dapat diperbarui.",
        });
      }
      await notify.success(result.message);
      clearSession();
      clearToken();
      router.replace("/authentication/login");
    } catch {
      setFieldErrors({
        password: "Kata sandi belum dapat diperbarui. Coba lagi.",
      });
    }
  };

  const logoutEverywhere = async () => {
    const confirmed = await notify.confirm({
      title: "Keluar dari semua perangkat?",
      text: "Semua sesi akun akan dihentikan, termasuk perangkat ini. Kamu perlu masuk kembali.",
      confirmText: "Keluar dari semua perangkat",
      cancelText: "Batal",
      danger: true,
    });
    if (!confirmed) return;
    if (!getToken()) {
      clearSession();
      clearToken();
      router.replace("/authentication/login");
      return;
    }
    const response = await authFetch("/api/dashboard-user/sesi", {
      method: "DELETE",
    });
    if (!response.ok) {
      return notify.error("Sesi perangkat belum dapat dihentikan.");
    }
    clearSession();
    clearToken();
    router.replace("/authentication/login");
  };

  return (
    <div className="mx-auto max-w-3xl space-y-5">
      <div>
        <h1 className="text-2xl font-black text-slate-950 sm:text-3xl">
          Profil &amp; Keamanan
        </h1>
        <p className="mt-1.5 text-sm text-slate-500">
          Kelola foto profil, informasi akun, kata sandi, dan sesi perangkat.
        </p>
      </div>

      {/* KARTU TERPADU DENGAN 2 TAB: INFORMASI PROFIL & KEAMANAN */}
      <div className="overflow-hidden rounded-3xl border border-slate-200/80 bg-white shadow-sm">
        {/* Tab Header */}
        <div
          role="tablist"
          aria-label="Pengaturan profil dan keamanan"
          className="flex border-b border-slate-100 bg-slate-50/70 px-4 sm:px-7 pt-2 gap-1 sm:gap-2"
        >
          {[
            { id: "profil", label: "Informasi Profil", icon: User },
            { id: "keamanan", label: "Keamanan & Kata Sandi", icon: ShieldCheck },
          ].map((tab) => {
            const TabIcon = tab.icon;
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => {
                  setActiveTab(tab.id);
                  setFieldErrors({});
                }}
                className={`relative inline-flex items-center gap-2 px-3.5 py-3 text-xs sm:text-sm font-bold transition-colors cursor-pointer ${
                  active
                    ? "text-brand-700"
                    : "text-slate-500 hover:text-slate-800"
                }`}
              >
                <TabIcon
                  className={`h-4 w-4 ${active ? "text-brand-600" : "text-slate-400"}`}
                  aria-hidden="true"
                />
                <span>{tab.label}</span>
                {active && (
                  <span
                    aria-hidden="true"
                    className="absolute inset-x-2 bottom-0 h-0.5 rounded-full bg-brand-600"
                  />
                )}
              </button>
            );
          })}
        </div>

        {/* Tab 1: Foto & Informasi Profil */}
        {activeTab === "profil" && (
          <form onSubmit={saveProfile} className="space-y-5 p-5 sm:p-7">
            <div className="flex flex-col items-start gap-5 border-b border-slate-100 pb-6 sm:flex-row sm:items-center">
              {/* Preview Avatar */}
              <div className="relative shrink-0">
                <div className="flex h-24 w-24 items-center justify-center overflow-hidden rounded-full bg-brand-600 text-2xl font-black text-white shadow-md ring-4 ring-brand-50">
                  {avatarUrl ? (
                    /* eslint-disable-next-line @next/next/no-img-element */
                    <img
                      src={avatarUrl}
                      alt={profile.name || "Foto profil"}
                      className="h-full w-full object-cover"
                    />
                  ) : (
                    <span>{initials}</span>
                  )}
                </div>

                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  disabled={uploadingPhoto}
                  aria-label="Unggah foto profil"
                  className="absolute right-0 bottom-0 flex h-8 w-8 items-center justify-center rounded-full border-2 border-white bg-brand-600 text-white shadow-md transition hover:bg-brand-700 disabled:opacity-60 cursor-pointer"
                >
                  <Icon name="camera" className="h-4 w-4" />
                </button>
              </div>

              {/* Info & Tombol Aksi */}
              <div className="min-w-0 flex-1 space-y-2">
                <div>
                  <h2 className="text-base font-extrabold text-slate-900">
                    Foto Profil
                  </h2>
                  <p className="mt-0.5 text-xs leading-relaxed text-slate-500">
                    Foto ini ditampilkan pada header akun pembeli Anda. Format JPG, PNG, atau WebP (maks. 5 MB).
                  </p>
                </div>

                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  onChange={handleSelectPhoto}
                  className="hidden"
                />

                <div className="flex flex-wrap items-center gap-2 pt-1">
                  <Button
                    type="button"
                    size="sm"
                    rounded="xl"
                    isLoading={uploadingPhoto}
                    onClick={() => fileInputRef.current?.click()}
                  >
                    {avatarUrl ? "Ganti Foto" : "Unggah Foto"}
                  </Button>

                  {avatarUrl && (
                    <button
                      type="button"
                      onClick={handleRemovePhoto}
                      className="rounded-xl border border-rose-200 px-3.5 py-2 text-xs font-bold text-rose-600 transition hover:bg-rose-50 cursor-pointer"
                    >
                      Hapus Foto
                    </button>
                  )}
                </div>
              </div>
            </div>

            <h2 className="font-extrabold text-slate-900">Informasi profil</h2>
            <label className="block text-sm font-bold text-slate-800">
              Nama
              <input
                value={profile.name}
                onChange={(event) =>
                  setProfile((current) => ({
                    ...current,
                    name: event.target.value,
                  }))
                }
                maxLength={150}
                className={inputClass}
              />
              {fieldErrors.name && (
                <span className="mt-1 block text-xs font-medium text-rose-700">
                  {fieldErrors.name}
                </span>
              )}
            </label>

            <label className="block text-sm font-bold text-slate-800">
              Email
              <div className="mt-2 flex items-center gap-2">
                <input
                  value={profile.email}
                  readOnly
                  className={`${inputBaseClass} min-w-0 flex-1 bg-slate-50`}
                />
                <button
                  type="button"
                  onClick={() =>
                    notify.info(
                      "Perubahan email memerlukan verifikasi alamat baru."
                    )
                  }
                  className="h-11 shrink-0 whitespace-nowrap rounded-xl border border-slate-200 bg-white px-4 text-xs font-bold text-slate-700 transition hover:border-brand-300 hover:bg-brand-50 hover:text-brand-700 cursor-pointer"
                >
                  Ubah email
                </button>
              </div>
            </label>

            <label className="block text-sm font-bold text-slate-800">
              Nomor WhatsApp
              <input
                value={profile.whatsapp}
                onChange={(event) =>
                  setProfile((current) => ({
                    ...current,
                    whatsapp: event.target.value,
                  }))
                }
                onBlur={(event) => {
                  const normalized = normalizePhone(event.target.value);
                  if (normalized) {
                    setProfile((current) => ({
                      ...current,
                      whatsapp: normalized,
                    }));
                  }
                }}
                placeholder="+6281234567890"
                className={inputClass}
              />
              {fieldErrors.whatsapp && (
                <span className="mt-1 block text-xs font-medium text-rose-700">
                  {fieldErrors.whatsapp}
                </span>
              )}
            </label>

            <label className="flex items-start gap-3 text-sm">
              <input
                type="checkbox"
                checked={profile.emailNotifications}
                onChange={(event) =>
                  setProfile((current) => ({
                    ...current,
                    emailNotifications: event.target.checked,
                  }))
                }
                className="mt-0.5 accent-brand-600"
              />
              <span>
                <span className="font-bold text-slate-800">Notifikasi email</span>
                <span className="mt-1 block text-xs font-normal text-slate-500">
                  Kirim pembaruan pesanan dan acara melalui email.
                </span>
              </span>
            </label>

            {fieldErrors.form && (
              <p role="alert" className="text-sm font-medium text-rose-700">
                {fieldErrors.form}
              </p>
            )}
            <div className="pt-1">
              <Button type="submit" isLoading={loading}>
                Simpan perubahan
              </Button>
            </div>
          </form>
        )}

        {/* Tab 2: Keamanan (Ganti Kata Sandi + Perangkat yang Masuk) */}
        {activeTab === "keamanan" && (
          <div className="divide-y divide-slate-100 p-5 sm:p-7 space-y-6">
            <form onSubmit={changePassword} className="space-y-4 pb-6">
              <div>
                <h2 className="font-extrabold text-slate-900">Ganti kata sandi</h2>
                <p className="mt-0.5 text-xs text-slate-500">
                  Setelah kata sandi diperbarui, Anda akan diminta masuk kembali demi keamanan akun.
                </p>
              </div>
              <label className="block text-sm font-bold text-slate-800">
                Kata sandi saat ini
                <input
                  type="password"
                  autoComplete="current-password"
                  value={currentPassword}
                  onChange={(event) => setCurrentPassword(event.target.value)}
                  className={inputClass}
                />
              </label>
              <label className="block text-sm font-bold text-slate-800">
                Kata sandi baru
                <input
                  type="password"
                  autoComplete="new-password"
                  value={newPassword}
                  onChange={(event) => setNewPassword(event.target.value)}
                  className={inputClass}
                />
                {fieldErrors.newPassword && (
                  <span className="mt-1 block text-xs text-rose-700">
                    {fieldErrors.newPassword}
                  </span>
                )}
              </label>
              {fieldErrors.password && (
                <p role="alert" className="text-sm text-rose-700">
                  {fieldErrors.password}
                </p>
              )}
              <div className="pt-1">
                <Button type="submit">Perbarui kata sandi</Button>
              </div>
            </form>

            <section className="pt-2">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h2 className="font-extrabold text-slate-900">
                    Perangkat yang masuk
                  </h2>
                  <p className="mt-1 text-xs text-slate-500">
                    Daftar sesi aktif akunmu.
                  </p>
                </div>
                <Button variant="danger" size="sm" onClick={logoutEverywhere}>
                  Keluar dari semua perangkat
                </Button>
              </div>
              {sessions.length ? (
                <ul className="mt-4 divide-y divide-slate-100">
                  {sessions.map((session) => (
                    <li
                      key={session.tokenId}
                      className="flex flex-wrap justify-between gap-2 py-3 text-sm"
                    >
                      <span className="min-w-0">
                        <span className="block truncate font-semibold">
                          {session.namaPerangkat}
                        </span>
                        <span className="text-xs text-slate-500">
                          Masuk{" "}
                          {new Intl.DateTimeFormat("id-ID", {
                            dateStyle: "medium",
                            timeStyle: "short",
                            timeZone: "Asia/Jakarta",
                          }).format(new Date(session.dibuatPada))}{" "}
                          WIB
                        </span>
                      </span>
                      {session.isCurrent && (
                        <span className="h-fit rounded-full bg-brand-50 px-2.5 py-1 text-xs font-bold text-brand-700">
                          Perangkat ini
                        </span>
                      )}
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="mt-4 text-sm text-slate-500">
                  Tidak ada sesi perangkat aktif yang tercatat.
                </p>
              )}
            </section>
          </div>
        )}
      </div>

      <Link
        href="/dashboard-user/bantuan"
        className="inline-flex text-sm font-bold text-brand-700 hover:underline"
      >
        Refund &amp; Bantuan
      </Link>

      {/* Modal Sesuaikan Foto Profil (Geser & Zoom) */}
      <AvatarCropModal
        imageSrc={cropSource}
        onCancel={() => setCropSource(null)}
        onConfirm={handleConfirmCrop}
      />
    </div>
  );
}
