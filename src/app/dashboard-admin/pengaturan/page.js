"use client";

import { Suspense, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import Icon from "@/app/landing/Icon";
import Button from "@/components/ui/button";
import { FormSelect } from "@/components/ui/form-select";
import notify from "@/lib/sweetalert";
import {
  appendAuditLog,
  formatRupiah,
  useAdminStore,
} from "@/data/admin-dashboard-store";

function AdminSettingsContent() {
  const searchParams = useSearchParams();
  const initialTab = searchParams.get("tab") === "audit" ? "audit" : "pengaturan";
  const { data, update, reset } = useAdminStore();

  const [tab, setTab] = useState(initialTab);
  const [logSearch, setLogSearch] = useState("");
  const [form, setForm] = useState(null);

  const currentSettings = form || data.settings;

  const setField = (key, value) => {
    setForm({ ...currentSettings, [key]: value });
  };

  const handlePresetChange = (idx, value) => {
    const nextPresets = [...(currentSettings.infaqPresets || [5000, 10000, 15000])];
    nextPresets[idx] = Math.max(0, Number(value) || 0);
    setField("infaqPresets", nextPresets);
  };

  const handleSaveSettings = (e) => {
    e.preventDefault();
    update((prev) => ({
      ...prev,
      settings: currentSettings,
      auditLogs: appendAuditLog(prev, {
        action: "PERBARUI_PENGATURAN",
        entity: "PengaturanSistem",
        target: "Konfigurasi Platform",
        detail: `Biaya platform ${currentSettings.platformFeeType === "PERSEN" ? `${currentSettings.platformFeeValue}%` : formatRupiah(currentSettings.platformFeeValue)} • Infaq ${currentSettings.infaqEnabled ? "Aktif" : "Nonaktif"}.`,
      }),
    }));
    setForm(null);
    notify.success("Pengaturan platform berhasil disimpan.");
  };

  const handleResetDemo = async () => {
    const confirmed = await notify.confirm({
      title: "Reset Data Demo Super Admin?",
      text: "Seluruh perubahan simulasi (verifikasi EO, moderasi event, pencairan, refund, dan pengaturan) akan dikembalikan ke data awal.",
      confirmText: "Ya, Reset Data",
      cancelText: "Batal",
      danger: true,
    });
    if (!confirmed) return;
    reset();
    setForm(null);
    notify.success("Data demo Super Admin berhasil dikembalikan ke awal.");
  };

  const filteredLogs = (data.auditLogs || []).filter((log) => {
    const q = logSearch.trim().toLowerCase();
    if (!q) return true;
    return (
      log.actor.toLowerCase().includes(q) ||
      log.action.toLowerCase().includes(q) ||
      log.entity.toLowerCase().includes(q) ||
      log.target.toLowerCase().includes(q) ||
      log.detail.toLowerCase().includes(q)
    );
  });

  return (
    <div className="space-y-6">
      {/* Tabs */}
      <div className="bg-white p-1.5 sm:p-2 rounded-2xl border border-slate-200/80 shadow-sm grid grid-cols-2 sm:inline-flex gap-1.5">
        <button
          type="button"
          onClick={() => setTab("pengaturan")}
          className={`px-3 sm:px-4 py-2.5 rounded-xl text-xs font-bold text-center whitespace-nowrap transition cursor-pointer ${
            tab === "pengaturan"
              ? "bg-brand-600 text-white shadow-sm"
              : "text-slate-600 hover:bg-slate-100"
          }`}
        >
          <span className="sm:hidden">Konfigurasi</span>
          <span className="hidden sm:inline">Konfigurasi Platform</span>
        </button>
        <button
          type="button"
          onClick={() => setTab("audit")}
          className={`px-3 sm:px-4 py-2.5 rounded-xl text-xs font-bold transition flex items-center justify-center gap-1.5 whitespace-nowrap cursor-pointer ${
            tab === "audit"
              ? "bg-brand-600 text-white shadow-sm"
              : "text-slate-600 hover:bg-slate-100"
          }`}
        >
          <span className="sm:hidden">Log Audit</span>
          <span className="hidden sm:inline">Log Audit Sistem</span>
          <span
            className={`px-1.5 sm:px-2 py-0.5 rounded-full text-[10px] font-extrabold tabular-nums ${
              tab === "audit" ? "bg-white/20 text-white" : "bg-slate-100 text-slate-600"
            }`}
          >
            {data.auditLogs?.length || 0}
          </span>
        </button>
      </div>

      {/* TAB 1: KONFIGURASI PLATFORM */}
      {tab === "pengaturan" && (
        <form onSubmit={handleSaveSettings} className="space-y-6">
          {/* Biaya Platform */}
          <section className="bg-white rounded-3xl border border-slate-200/80 p-6 shadow-sm space-y-4">
            <div className="flex items-start justify-between gap-4">
              <div>
                <h2 className="text-base font-extrabold text-slate-900">Biaya Layanan Platform</h2>
                <p className="text-xs text-slate-500">
                  Diterapkan otomatis pada setiap transaksi tiket berbayar sesuai skema `BiayaPlatform`.
                </p>
              </div>
              <label className="inline-flex items-center gap-2 text-xs font-bold text-slate-700 cursor-pointer">
                <input
                  type="checkbox"
                  checked={Boolean(currentSettings.platformFeeActive)}
                  onChange={(e) => setField("platformFeeActive", e.target.checked)}
                  className="h-4 w-4 rounded border-slate-300 accent-brand-600"
                />
                <span>Aktif</span>
              </label>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1.5">Jenis Biaya</label>
                <FormSelect
                  name="platformFeeType"
                  value={currentSettings.platformFeeType}
                  onValueChange={(val) => setField("platformFeeType", val)}
                  options={[
                    { value: "PERSEN", label: "Persentase (%)" },
                    { value: "NOMINAL", label: "Nominal Tetap (Rp)" },
                  ]}
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1.5">
                  Nilai Biaya ({currentSettings.platformFeeType === "PERSEN" ? "%" : "Rp"})
                </label>
                <input
                  type="number"
                  step={currentSettings.platformFeeType === "PERSEN" ? "0.1" : "500"}
                  min="0"
                  value={currentSettings.platformFeeValue}
                  onChange={(e) => setField("platformFeeValue", Number(e.target.value) || 0)}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-xs font-semibold text-slate-900 focus:outline-none focus:border-brand-500"
                />
              </div>
            </div>
          </section>

          {/* Infaq Kebaikan */}
          <section className="bg-white rounded-3xl border border-slate-200/80 p-6 shadow-sm space-y-4">
            <div className="flex items-start justify-between gap-4">
              <div>
                <h2 className="text-base font-extrabold text-slate-900">Pengaturan Infaq Kebaikan</h2>
                <p className="text-xs text-slate-500">
                  Pengaturan ringkas di bawah bersifat cadangan. Daftar multi-program dan preset nominal checkout kini dikelola langsung di{" "}
                  <Link
                    href="/dashboard-admin/infaq"
                    className="font-bold text-brand-700 hover:underline"
                  >
                    menu Program Infaq
                  </Link>
                  .
                </p>
              </div>
              <label className="inline-flex items-center gap-2 text-xs font-bold text-slate-700 cursor-pointer">
                <input
                  type="checkbox"
                  checked={Boolean(currentSettings.infaqEnabled)}
                  onChange={(e) => setField("infaqEnabled", e.target.checked)}
                  className="h-4 w-4 rounded border-slate-300 accent-brand-600"
                />
                <span>Tampilkan di Checkout</span>
              </label>
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1.5">Nama Program Penyaluran</label>
              <input
                type="text"
                value={currentSettings.infaqProgramName}
                onChange={(e) => setField("infaqProgramName", e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-xs font-semibold text-slate-900 focus:outline-none focus:border-brand-500"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1.5">Nominal Pilihan Cepat (Rp)</label>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                {(currentSettings.infaqPresets || [5000, 10000, 15000]).map((preset, idx) => (
                  <input
                    key={idx}
                    type="number"
                    step="1000"
                    min="0"
                    value={preset}
                    onChange={(e) => handlePresetChange(idx, e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-xs font-semibold text-slate-900 focus:outline-none focus:border-brand-500"
                  />
                ))}
              </div>
            </div>
          </section>

          {/* Operasional & Kontak Bantuan */}
          <section className="bg-white rounded-3xl border border-slate-200/80 p-6 shadow-sm space-y-4">
            <h2 className="text-base font-extrabold text-slate-900">Moderasi & Kontak Bantuan</h2>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1.5">WhatsApp Layanan Bantuan</label>
                <input
                  type="text"
                  value={currentSettings.supportWhatsapp}
                  onChange={(e) => setField("supportWhatsapp", e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-xs font-semibold text-slate-900 focus:outline-none focus:border-brand-500"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1.5">Email Layanan Bantuan</label>
                <input
                  type="email"
                  value={currentSettings.supportEmail}
                  onChange={(e) => setField("supportEmail", e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-xs font-semibold text-slate-900 focus:outline-none focus:border-brand-500"
                />
              </div>
            </div>

            <div className="space-y-2.5 pt-2">
              <label className="flex items-center justify-between p-3.5 rounded-2xl bg-slate-50 border border-slate-200/80 cursor-pointer">
                <div>
                  <p className="text-xs font-bold text-slate-900">Auto-Publish Event EO Terverifikasi</p>
                  <p className="text-[11px] text-slate-500">
                    Jika aktif, event dari EO berstatus Terverifikasi langsung terbit tanpa antrean review manual.
                  </p>
                </div>
                <input
                  type="checkbox"
                  checked={Boolean(currentSettings.autoApproveVerifiedEo)}
                  onChange={(e) => setField("autoApproveVerifiedEo", e.target.checked)}
                  className="h-4 w-4 rounded border-slate-300 accent-brand-600 shrink-0 ml-3"
                />
              </label>

              <label className="flex items-center justify-between p-3.5 rounded-2xl bg-slate-50 border border-slate-200/80 cursor-pointer">
                <div>
                  <p className="text-xs font-bold text-slate-900">Mode Pemeliharaan (Maintenance)</p>
                  <p className="text-[11px] text-slate-500">
                    Menonaktifkan sementara transaksi baru untuk pemeliharaan sistem terjadwal.
                  </p>
                </div>
                <input
                  type="checkbox"
                  checked={Boolean(currentSettings.maintenanceMode)}
                  onChange={(e) => setField("maintenanceMode", e.target.checked)}
                  className="h-4 w-4 rounded border-slate-300 accent-rose-600 shrink-0 ml-3"
                />
              </label>
            </div>
          </section>

          <div className="flex flex-wrap items-center justify-between gap-3">
            <button
              type="button"
              onClick={handleResetDemo}
              className="px-4 py-2.5 rounded-xl text-xs font-bold text-rose-600 hover:bg-rose-50 border border-rose-200 transition"
            >
              Reset Data Demo
            </button>

            <Button type="submit" size="md" rounded="xl">
              Simpan Pengaturan
            </Button>
          </div>
        </form>
      )}

      {/* TAB 2: LOG AUDIT */}
      {tab === "audit" && (
        <section className="bg-white rounded-3xl border border-slate-200/80 p-6 shadow-sm space-y-5">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h2 className="text-lg font-extrabold text-slate-900">Log Audit Aktivitas</h2>
              <p className="text-xs text-slate-500">
                Setiap persetujuan EO, moderasi event, pencairan dana, refund, dan perubahan pengaturan tercatat otomatis.
              </p>
            </div>

            <div className="flex items-center gap-2 bg-slate-50 px-3.5 py-2.5 rounded-xl border border-slate-200 focus-within:bg-white focus-within:border-brand-500 transition w-full sm:w-72">
              <Icon name="search" className="w-4 h-4 text-slate-400 shrink-0" />
              <input
                type="text"
                value={logSearch}
                onChange={(e) => setLogSearch(e.target.value)}
                placeholder="Cari aksi, entitas, target..."
                className="bg-transparent text-xs outline-none w-full text-slate-800 placeholder-slate-400 font-medium"
              />
            </div>
          </div>

          <div className="overflow-x-auto -mx-6 px-6">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="border-b border-slate-100 text-slate-400 uppercase tracking-wider text-[10px]">
                  <th className="pb-3 font-bold">Waktu</th>
                  <th className="pb-3 font-bold">Aktor</th>
                  <th className="pb-3 font-bold">Aksi</th>
                  <th className="pb-3 font-bold">Target</th>
                  <th className="pb-3 font-bold">Rincian</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredLogs.map((log) => (
                  <tr key={log.id} className="hover:bg-slate-50/70 transition-colors">
                    <td className="py-3.5 whitespace-nowrap text-[11px] text-slate-400">{log.createdAt}</td>
                    <td className="py-3.5 whitespace-nowrap font-bold text-slate-800">{log.actor}</td>
                    <td className="py-3.5 whitespace-nowrap">
                      <span className="font-mono text-[10px] font-bold px-2 py-0.5 rounded bg-slate-100 text-slate-700">
                        {log.action}
                      </span>
                    </td>
                    <td className="py-3.5 font-semibold text-slate-900 whitespace-nowrap">{log.target}</td>
                    <td className="py-3.5 text-slate-600">{log.detail}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}
    </div>
  );
}

export default function AdminSettingsPage() {
  return (
    <Suspense fallback={null}>
      <AdminSettingsContent />
    </Suspense>
  );
}
