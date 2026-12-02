"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { useRequireRole } from "@/lib/useRequireRole";
import { authFetch, clearToken, getToken } from "@/lib/authClient";
import { normalizePhone } from "@/lib/auth-utils";
import { saveSession, clearSession } from "@/lib/session";
import Button from "@/components/ui/button";
import notify from "@/lib/sweetalert";

const inputClass = "mt-2 h-11 w-full rounded-xl border border-slate-200 px-3 text-sm outline-none focus:border-brand-500 focus:ring-2 focus:ring-brand-100";

export default function BuyerProfilePage() {
  const { user } = useRequireRole("buyer");
  const router = useRouter();
  const [profile, setProfile] = useState({ name: "", email: "", whatsapp: "", emailNotifications: true });
  const [sessions, setSessions] = useState([]);
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [fieldErrors, setFieldErrors] = useState({});
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!getToken()) {
      const timer = setTimeout(() => setProfile({ name: user?.name || "", email: user?.email || "", whatsapp: "", emailNotifications: true }), 0);
      return () => clearTimeout(timer);
    }
    let active = true;
    Promise.all([
      authFetch("/api/dashboard-user/profil", { cache: "no-store" }).then((response) => response.json()),
      authFetch("/api/dashboard-user/sesi", { cache: "no-store" }).then((response) => response.json()),
    ]).then(([profileData, sessionData]) => {
      if (!active) return;
      if (profileData.profile) setProfile(profileData.profile);
      setSessions(sessionData.sessions || []);
    }).catch(() => {});
    return () => { active = false; };
  }, [user]);

  const saveProfile = async (event) => {
    event.preventDefault();
    setFieldErrors({});
    if (!profile.name.trim() || profile.name.trim().length < 2) return setFieldErrors({ name: "Nama minimal 2 karakter." });
    if (profile.whatsapp && !/^\+?\d{9,15}$/.test(profile.whatsapp.replace(/[\s()-]/g, "")) && !/^0\d{8,14}$/.test(profile.whatsapp.replace(/[\s()-]/g, ""))) return setFieldErrors({ whatsapp: "Masukkan nomor WhatsApp yang valid." });
    if (!getToken()) return notify.info("Simpan profil setelah masuk dengan akun server.");
    setLoading(true);
    try {
      const response = await authFetch("/api/dashboard-user/profil", { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify(profile) });
      const result = await response.json();
      if (!response.ok) return setFieldErrors({ form: result.error || "Profil belum dapat disimpan." });
      setProfile(result.profile);
      saveSession({ ...user, name: result.profile.name, email: result.profile.email });
      await notify.success("Profil diperbarui.");
    } catch {
      setFieldErrors({ form: "Profil belum dapat disimpan. Coba lagi." });
    } finally {
      setLoading(false);
    }
  };

  const changePassword = async (event) => {
    event.preventDefault();
    setFieldErrors({});
    if (newPassword.length < 8) return setFieldErrors({ newPassword: "Kata sandi baru minimal 8 karakter." });
    if (!getToken()) return notify.info("Perubahan kata sandi tersedia setelah masuk dengan akun server.");
    try {
      const response = await authFetch("/api/dashboard-user/profil/password", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ currentPassword, newPassword }) });
      const result = await response.json();
      if (!response.ok) return setFieldErrors({ password: result.error || "Kata sandi belum dapat diperbarui." });
      await notify.success(result.message);
      clearSession(); clearToken(); router.replace("/authentication/login");
    } catch {
      setFieldErrors({ password: "Kata sandi belum dapat diperbarui. Coba lagi." });
    }
  };

  const logoutEverywhere = async () => {
    const confirmed = await notify.confirm({ title: "Keluar dari semua perangkat?", text: "Semua sesi akun akan dihentikan, termasuk perangkat ini. Kamu perlu masuk kembali.", confirmText: "Keluar dari semua perangkat", cancelText: "Batal", danger: true });
    if (!confirmed) return;
    if (!getToken()) {
      clearSession(); clearToken(); router.replace("/authentication/login");
      return;
    }
    const response = await authFetch("/api/dashboard-user/sesi", { method: "DELETE" });
    if (!response.ok) return notify.error("Sesi perangkat belum dapat dihentikan.");
    clearSession(); clearToken(); router.replace("/authentication/login");
  };

  const downloadData = () => notify.info("TODO: siapkan ekspor data akun setelah format dan aturan hukum ditetapkan.");
  const deleteAccount = async () => {
    const confirmed = await notify.confirm({ title: "Ajukan penghapusan akun?", text: "Penghapusan akun dapat menghilangkan akses ke pesanan dan tiket. Aturan retensi transaksi masih menunggu keputusan hukum.", confirmText: "Lanjutkan", cancelText: "Batal", danger: true });
    if (confirmed) await notify.info("Penghapusan akun belum tersedia. TODO: sambungkan setelah aturan hukum disetujui.");
  };

  return <div className="max-w-3xl">
    <h1 className="text-2xl font-black text-slate-950 sm:text-3xl">Profil &amp; Keamanan</h1>
    <p className="mt-2 text-sm text-slate-500">Kelola informasi akun dan sesi perangkat.</p>
    <form onSubmit={saveProfile} className="mt-6 space-y-5 rounded-2xl border border-slate-200 bg-white p-5 sm:p-7">
      <h2 className="font-extrabold">Informasi profil</h2>
      <label className="block text-sm font-bold">Nama<input value={profile.name} onChange={(event) => setProfile((current) => ({ ...current, name: event.target.value }))} maxLength={150} className={inputClass} />{fieldErrors.name && <span className="mt-1 block text-xs font-medium text-rose-700">{fieldErrors.name}</span>}</label>
      <label className="block text-sm font-bold">Email<div className="mt-2 flex gap-2"><input value={profile.email} readOnly className={`${inputClass} mt-0 bg-slate-50`} /><Button type="button" variant="outline" onClick={() => notify.info("TODO: perubahan email memerlukan verifikasi alamat baru.")}>Ubah email</Button></div></label>
      <label className="block text-sm font-bold">Nomor WhatsApp<input value={profile.whatsapp} onChange={(event) => setProfile((current) => ({ ...current, whatsapp: event.target.value }))} onBlur={(event) => { const normalized = normalizePhone(event.target.value); if (normalized) setProfile((current) => ({ ...current, whatsapp: normalized })); }} placeholder="+6281234567890" className={inputClass} />{fieldErrors.whatsapp && <span className="mt-1 block text-xs font-medium text-rose-700">{fieldErrors.whatsapp}</span>}</label>
      <label className="flex items-start gap-3 text-sm"><input type="checkbox" checked={profile.emailNotifications} onChange={(event) => setProfile((current) => ({ ...current, emailNotifications: event.target.checked }))} className="mt-0.5 accent-brand-600" /><span><span className="font-bold">Notifikasi email</span><span className="mt-1 block text-xs font-normal text-slate-500">Kirim pembaruan pesanan dan acara melalui email.</span></span></label>
      {fieldErrors.form && <p role="alert" className="text-sm font-medium text-rose-700">{fieldErrors.form}</p>}
      <Button type="submit" isLoading={loading}>Simpan perubahan</Button>
    </form>

    <form onSubmit={changePassword} className="mt-5 space-y-4 rounded-2xl border border-slate-200 bg-white p-5 sm:p-7">
      <h2 className="font-extrabold">Ganti kata sandi</h2>
      <label className="block text-sm font-bold">Kata sandi saat ini<input type="password" autoComplete="current-password" value={currentPassword} onChange={(event) => setCurrentPassword(event.target.value)} className={inputClass} /></label>
      <label className="block text-sm font-bold">Kata sandi baru<input type="password" autoComplete="new-password" value={newPassword} onChange={(event) => setNewPassword(event.target.value)} className={inputClass} />{fieldErrors.newPassword && <span className="mt-1 block text-xs text-rose-700">{fieldErrors.newPassword}</span>}</label>
      {fieldErrors.password && <p role="alert" className="text-sm text-rose-700">{fieldErrors.password}</p>}
      <Button type="submit" variant="outline">Perbarui kata sandi</Button>
    </form>

    <section className="mt-5 rounded-2xl border border-slate-200 bg-white p-5 sm:p-7"><div className="flex flex-wrap items-center justify-between gap-3"><div><h2 className="font-extrabold">Perangkat yang masuk</h2><p className="mt-1 text-xs text-slate-500">Daftar sesi aktif akunmu.</p></div><Button variant="danger" size="sm" onClick={logoutEverywhere}>Keluar dari semua perangkat</Button></div>{sessions.length ? <ul className="mt-4 divide-y divide-slate-100">{sessions.map((session) => <li key={session.tokenId} className="flex flex-wrap justify-between gap-2 py-3 text-sm"><span className="min-w-0"><span className="block truncate font-semibold">{session.namaPerangkat}</span><span className="text-xs text-slate-500">Masuk {new Intl.DateTimeFormat("id-ID", { dateStyle: "medium", timeStyle: "short", timeZone: "Asia/Jakarta" }).format(new Date(session.dibuatPada))} WIB</span></span>{session.isCurrent && <span className="h-fit rounded-full bg-brand-50 px-2.5 py-1 text-xs font-bold text-brand-700">Perangkat ini</span>}</li>)}</ul> : <p className="mt-4 text-sm text-slate-500">Tidak ada sesi perangkat aktif yang tercatat.</p>}</section>

    <section className="mt-5 rounded-2xl border border-slate-200 bg-white p-5 sm:p-7"><h2 className="font-extrabold">Data akun</h2><p className="mt-1 text-sm text-slate-500">Unduh salinan data atau ajukan penghapusan akun.</p><div className="mt-4 flex flex-wrap gap-2"><Button variant="outline" onClick={downloadData}>Unduh data saya</Button><Button variant="danger" onClick={deleteAccount}>Hapus akun</Button></div><p className="mt-3 text-xs text-slate-400">TODO: detail ekspor, retensi transaksi, dan penghapusan menunggu keputusan hukum.</p></section>
    <div className="mt-5 rounded-2xl bg-brand-50 p-5"><h2 className="font-extrabold text-brand-900">Ingin menjadi penyelenggara?</h2><p className="mt-1 text-sm text-brand-800">Mulai pendaftaran akun penyelenggara.</p><Button href="/organizer/daftar" variant="secondary" size="sm" className="mt-3">Jadi penyelenggara</Button></div>
    <Link href="/dashboard-user/bantuan" className="mt-5 inline-flex text-sm font-bold text-brand-700">Refund &amp; Bantuan</Link>
  </div>;
}
